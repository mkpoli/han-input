// Suggests phonetic components to file under another component's series, for the 聲符一覽 page.
//   phonetic-candidates.json  [part, head, tradition, tier, readings shared with tone, without tone, part members, head members, shared readings]
// A pair is suggested when the two series share Sawndip, Chữ Nôm or Bouyei readings and the
// components are written variants of each other, or an extension-block form shares a part and
// a layout with the head. Tier A: Unihan names the head as the part's traditional form.
// Tier B: another written-variant link. Tier C: shape alone. Run after build.mjs.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createFileStore } from 'han-variants/node'
import { readUnihan } from './sources/unihan.mjs'
import { tables } from '../src/role-source.js'
import { fetchOnce } from './lib.mjs'

const OUT = join(import.meta.dirname, '..', 'app', 'public', 'data')
const BABELSTONE = 'https://www.babelstone.co.uk/CJK/IDS.TXT'
const OPERATORS = /[⿰-⿿㇯]/u
const STRONG = new Set(['z', 'equivalent', 'overlap', 'shinjitai', 'regional', 'compatibility', 'ids-variant', 'simplified'])
const WRITTEN = new Set([...STRONG, 'variant', 'reduction'])

const gz = (/** @type {string} */ path) => gunzipSync(readFileSync(join(OUT, path))).toString('utf8').trimEnd().split('\n').map(line => line.split('\t'))

/** @type {Map<string, Set<string>>} */
const members = new Map()
for (const [char, , phonetic] of gz('roles.tsv.gz')) {
  if (!phonetic || [...phonetic].length !== 1) continue
  if (!members.has(phonetic)) members.set(phonetic, new Set())
  members.get(phonetic)?.add(char)
}

/** @type {Map<string, Map<string, Set<string>>>} */
const readings = new Map()
for (const [tradition, ids] of Object.entries(tables)) {
  /** @type {Map<string, Set<string>>} */
  const index = new Map()
  for (const id of ids) {
    for (const [code, chars] of gz(join('s', id + '.tsv.gz'))) {
      for (const char of chars ?? '') {
        if (!index.has(char)) index.set(char, new Set())
        index.get(char)?.add(code.toLowerCase())
      }
    }
  }
  readings.set(tradition, index)
}

/** @type {Map<string, string>} */
const ids = new Map()
for (const line of readFileSync(await fetchOnce(BABELSTONE, 'babelstone-IDS.TXT'), 'utf8').split(/\r?\n/)) {
  const [, char, body] = line.split('\t')
  if (char && body && !ids.has(char)) ids.set(char, body.replace(/^\^/, '').replace(/\$.*$/, ''))
}
/** @param {string} char @returns {[string, Set<string>]} */
function shape(char) {
  const description = ids.get(char) ?? ''
  if (!OPERATORS.test(description[0] ?? '')) return ['', new Set()]
  return [description[0], new Set([...description.slice(1)].filter(part => !OPERATORS.test(part)))]
}

const unihan = await readUnihan()
/** Traditional forms of a simplified character; one that also stands for itself (云) is left out. */
const traditional = new Map()
for (const [char, value] of unihan.get('kTraditionalVariant') ?? []) {
  const forms = value.split(' ').map(code => String.fromCodePoint(parseInt(code.slice(2), 16)))
  if (!forms.includes(char)) traditional.set(char, new Set(forms))
}

const store = createFileStore()
/** Written variants that are phonetic components, with whether a firm relation names them. */
const variants = new Map()
for (const part of members.keys()) {
  /** @type {Map<string, boolean>} */
  const linked = new Map()
  for (const link of (await store.lookup(part, { writtenOnly: true })).links) {
    if (!members.has(link.target) || link.target === part) continue
    const kinds = new Set(link.relations.map(relation => relation.relation))
    if (![...kinds].some(kind => WRITTEN.has(kind))) continue
    // A lone 'variant' from one source is too loose (可/古, 句/勾).
    if (![...kinds].some(kind => STRONG.has(kind)) && link.sources.length < 2) continue
    linked.set(link.target, true)
  }
  variants.set(part, linked)
}

/** URO first, then extensions, then compatibility forms. @param {string} char */
function rank(char) {
  const code = char.codePointAt(0) ?? 0
  const block = code >= 0x4E00 && code <= 0x9FFF ? 0 : code >= 0x3400 && code <= 0x4DBF ? 1
    : (code >= 0xF900 && code <= 0xFAFF) || (code >= 0x2F800 && code <= 0x2FA1F) ? 3 : 2
  return block * 0x110000 + code
}
/** @param {string} a @param {string} b */
function headOf(a, b) {
  if (traditional.get(a)?.has(b) && !traditional.get(b)?.has(a)) return b
  if (traditional.get(b)?.has(a) && !traditional.get(a)?.has(b)) return a
  return rank(a) <= rank(b) ? a : b
}
const toneless = (/** @type {string} */ reading) => reading.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')

/** @param {string} part @param {Map<string, Set<string>>} index @param {boolean} [own] */
function seriesReadings(part, index, own = false) {
  const set = new Set(own ? index.get(part) ?? [] : [])
  for (const member of members.get(part) ?? []) for (const reading of index.get(member) ?? []) set.add(reading)
  return set
}
/** @param {string} part @param {Map<string, Set<string>>} index */
const withReadings = (part, index) => [...members.get(part) ?? []].filter(member => index.has(member)).length

/** @type {Map<string, (string | number)[]>} */
const best = new Map()
for (const part of members.keys()) {
  const [layout, parts] = shape(part)
  /** @type {Set<string>} */
  const heads = new Set(variants.get(part)?.keys())
  if (parts.size && rank(part) >= 0x110000) {
    for (const other of members.keys()) {
      if (other === part) continue
      const [otherLayout, otherParts] = shape(other)
      if (otherLayout === layout && [...parts].some(p => otherParts.has(p))) heads.add(other)
    }
  }
  for (const head of heads) {
    // One written inside the other is a second-level phonetic, not a variant.
    if (parts.has(head) || shape(head)[1].has(part) || headOf(part, head) !== head) continue
    for (const [tradition, index] of readings) {
      const mine = seriesReadings(part, index)
      if (!mine.size) continue
      const theirs = seriesReadings(head, index, true)
      const exact = [...mine].filter(reading => theirs.has(reading))
      const loose = new Set([...theirs].map(toneless))
      const near = [...new Set([...mine].map(toneless))].filter(reading => loose.has(reading))
      if (!near.length) continue
      const tier = traditional.get(part)?.has(head) && exact.length >= 2 ? 'A' : variants.get(part)?.has(head) ? 'B' : 'C'
      const row = [part, head, tradition, tier, exact.length, near.length, withReadings(part, index), withReadings(head, index), (exact.length ? exact : near).sort().slice(0, 6).join(' ')]
      const key = part + head
      const old = best.get(key)
      if (!old || Number(row[4]) * 100 + Number(row[5]) > Number(old[4]) * 100 + Number(old[5])) best.set(key, row)
    }
  }
}

const rows = [...best.values()].sort((a, b) => String(a[3]).localeCompare(String(b[3])) || Number(b[4]) - Number(a[4]) || Number(b[5]) - Number(a[5]))
writeFileSync(join(OUT, 'phonetic-candidates.json'), JSON.stringify(rows))
console.log('phonetic candidates', rows.length, Object.fromEntries(['A', 'B', 'C'].map(tier => [tier, rows.filter(row => row[3] === tier).length])))
