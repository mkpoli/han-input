// Generates app/lib/simplified-phonetics.js from Unihan kTraditionalVariant, han-variants
// shinjitai relations, and roles.tsv.gz. Every simplified phonetic component whose Unihan
// kTraditionalVariant excludes itself (leaving out independent characters like 云, 干, 里)
// and resolves to a single traditional phonetic component present in roles.tsv.gz is filed
// under that head. Japanese shinjitai components not in Big5 (leaving out repurposed
// traditional characters like 欠, 予, 芸, 糸, 豊) whose han-variants shinjitai relation
// (Jōyō Kanji / OpenCC / jp-* schemes) resolves to a single Big5 traditional phonetic
// component in roles.tsv.gz are also filed under their traditional head.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createFileStore } from 'han-variants/node'
import { CACHE } from './lib.mjs'
import { readUnihan } from './sources/unihan.mjs'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'app', 'lib', 'simplified-phonetics.js')

const isCompat = (/** @type {string} */ char) => {
  const cp = char.codePointAt(0) ?? 0
  return (cp >= 0xF900 && cp <= 0xFAFF) || (cp >= 0x2F800 && cp <= 0x2FA1F)
}

/** @returns {string} */
function rolesPath() {
  const built = join(ROOT, 'app', 'public', 'data', 'roles.tsv.gz')
  if (existsSync(built)) return built
  const cacheDir = join(CACHE, '.built-data')
  if (existsSync(cacheDir)) {
    const latest = readdirSync(cacheDir)
      .map(name => join(cacheDir, name, 'roles.tsv.gz'))
      .filter(existsSync)
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0]
    if (latest) return latest
  }
  throw new Error('roles.tsv.gz not found; run `bun run build:data` first')
}

/** @param {string} path @returns {Set<string>} */
export function phoneticParts(path) {
  /** @type {Set<string>} */
  const parts = new Set()
  for (const line of gunzipSync(readFileSync(path)).toString('utf8').trimEnd().split('\n')) {
    const [, , phonetic] = line.split('\t')
    if (phonetic && [...phonetic].length === 1) parts.add(phonetic)
  }
  return parts
}

/**
 * Derive simplified → traditional phonetic component pairs from Unihan kTraditionalVariant.
 * @param {ReadonlySet<string>} parts single-character phonetic components in roles.tsv.gz
 * @param {ReadonlyMap<string, string>} kTraditionalVariant Unihan kTraditionalVariant map
 * @returns {[string, string][]}
 */
export function deriveSimplifiedPhonetics(parts, kTraditionalVariant) {
  /** @type {[string, string][]} */
  const pairs = []
  for (const part of parts) {
    const value = kTraditionalVariant.get(part)
    if (!value) continue
    const forms = value.split(' ').map(code => String.fromCodePoint(parseInt(code.slice(2), 16)))
    // Characters that also stand for themselves in traditional orthography (e.g. 云, 干, 里) stay separate.
    if (forms.includes(part)) continue
    const heads = forms.filter(form => parts.has(form))
    if (heads.length === 1) pairs.push([part, heads[0]])
  }
  return pairs.sort((a, b) => (a[0].codePointAt(0) ?? 0) - (b[0].codePointAt(0) ?? 0))
}

/**
 * Collect attested Japanese shinjitai → traditional candidate targets from a `han-variants` lookup.
 * Restricts to Jōyō Kanji, OpenCC, and `jp-*` Japanese simplification schemes to exclude unrelated
 * archival/dialectal variants in general variant tables.
 * @param {import('han-variants').VariantStore} store
 * @param {string} char
 * @returns {Promise<string[]>}
 */
export async function shinjitaiTargets(store, char) {
  const entry = await store.lookup(char)
  if (!entry) return []
  return entry.links
    .filter(link =>
      link.kind === 'char'
      && link.relations.some(rel => rel.relation === 'shinjitai' && rel.dir === '<')
      && (link.sources.includes('joyokanjihyo') || link.sources.includes('opencc') || /\bjp-/.test(link.note ?? ''))
    )
    .map(link => link.target)
}

/**
 * Derive Japanese shinjitai → traditional phonetic component pairs from `han-variants` `shinjitai`
 * relations, excluding Big5 characters (repurposed independent characters such as 欠, 予, 芸, 糸, 豊)
 * and CJK Compatibility Ideographs, and requiring the traditional head to be in Big5.
 * @param {ReadonlySet<string>} parts single-character phonetic components in roles.tsv.gz
 * @param {ReadonlySet<string>} big5 characters present in Unihan kBigFive
 * @param {(char: string) => readonly string[] | Promise<readonly string[]>} targetsFor shinjitai targets lookup
 * @param {ReadonlySet<string>} [exclude] parts already covered by simplifiedPhonetics
 * @returns {Promise<[string, string][]>}
 */
export async function deriveShinjitaiPhonetics(parts, big5, targetsFor, exclude = new Set()) {
  /** @type {[string, string][]} */
  const pairs = []
  for (const part of parts) {
    if (exclude.has(part) || isCompat(part) || big5.has(part)) continue
    const targets = await targetsFor(part)
    const heads = [...new Set(targets)].filter(trad =>
      trad !== part && [...trad].length === 1 && parts.has(trad) && !exclude.has(trad) && !isCompat(trad) && big5.has(trad)
    )
    if (heads.length === 1) pairs.push([part, heads[0]])
  }
  return pairs.sort((a, b) => (a[0].codePointAt(0) ?? 0) - (b[0].codePointAt(0) ?? 0))
}

/** @param {readonly [string, string][]} pairs */
function formatRows(pairs) {
  const lines = []
  for (let i = 0; i < pairs.length; i += 10) {
    lines.push('  ' + pairs.slice(i, i + 10).map(([p, h]) => `['${p}','${h}']`).join(',') + ',')
  }
  return lines
}

/** @param {readonly [string, string][]} simplified @param {readonly [string, string][]} shinjitai */
export function formatModule(simplified, shinjitai) {
  return [
    '// Simplified and Japanese shinjitai phonetic components filed under their traditional head.',
    '// Generated by scripts/build_simplified_phonetics.mjs from Unihan 18.0.0, han-variants shinjitai, and roles.tsv.gz.',
    '// Independent characters (self-standing in kTraditionalVariant such as 云, 干, 里, or in Big5 such as 欠, 予, 芸) are excluded.',
    '// Kept out of src/ so that updating pairs does not invalidate the built data.',
    '/** @type {readonly [string, string][]} */',
    'export const simplifiedPhonetics = [',
    ...formatRows(simplified),
    ']',
    '',
    '/** @type {readonly [string, string][]} */',
    'export const shinjitaiPhonetics = [',
    ...formatRows(shinjitai),
    ']',
    '',
  ].join('\n')
}

async function main() {
  const parts = phoneticParts(rolesPath())
  const unihan = await readUnihan()
  const simplified = deriveSimplifiedPhonetics(parts, unihan.get('kTraditionalVariant') ?? new Map())
  const big5 = new Set((unihan.get('kBigFive') ?? new Map()).keys())
  const store = createFileStore()
  const shinjitai = await deriveShinjitaiPhonetics(parts, big5, char => shinjitaiTargets(store, char), new Set(simplified.map(([p]) => p)))
  writeFileSync(OUT, formatModule(simplified, shinjitai))
  console.log(`wrote ${simplified.length} simplified and ${shinjitai.length} shinjitai phonetic pairs to app/lib/simplified-phonetics.js`)
}

if (import.meta.main) await main()
