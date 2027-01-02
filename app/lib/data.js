// The static files, each fetched once when first needed. Gzip is undone here, since the hosting
// serves the .gz files as they are.
import { charBucket, codeBucket, fold, nestBucket, partBucket, pinyinDigits, runBucket, wordBucket } from '../../src/fold.js'
import { disambiguateMethodNames } from '../../src/method-names.js'
import { withCuratedRoles } from './curated-roles.js'
import { withTwoPhonetics } from './two-phonetics.js'
import { createVariantStore } from 'han-variants'
import { parseComponentVariants, parseLayoutVariants } from 'han-variants/components'
import { buildComponentIndex } from 'han-variants/derive'
import { deriveFromWritings } from '../../src/variants.js'
import { charShardKey } from '../../src/dictionary-trace.js'
import { parseSealCutIndex } from '../../src/seal-cuts.js'
import { hasHan, SIMPLIFIED } from '../../src/script.js'
import { blockOf } from '../../src/variation.js'
import { dataUrl } from '../../src/data-url.js'

/** @typedef {'high' | 'low'} FetchPriority */

/** @param {string} path @param {FetchPriority} [priority] @param {boolean} [required] a missing file is an error, not an empty one
 * @returns {Promise<string>} empty for a file that does not exist */
async function readGz(path, priority, required = false) {
  /** @type {RequestInit & { priority?: FetchPriority }} */
  const init = priority ? { priority } : {}
  const response = await fetch(dataUrl(path), init)
  // A missing file is answered with the app's own page, so that is what a miss looks like.
  if (response.status === 404 || (response.ok && (response.headers.get('content-type') ?? '').includes('text/html'))) {
    if (required) throw new Error(`Search data unavailable: ${path}`)
    return ''
  }
  if (!response.ok) throw new Error(`Search data unavailable: ${path}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return new TextDecoder().decode(bytes)
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).text()
}

/** @template T @param {(key: string) => Promise<T>} load */
function once(load) {
  /** @type {Map<string, Promise<T>>} */
  const held = new Map()
  return (/** @type {string} */ key) => {
    let promise = held.get(key)
    if (!promise) held.set(key, promise = load(key).catch(error => { held.delete(key); throw error }))
    return promise
  }
}

/**
 * @typedef {{ id: string, family: string, names: { en: string, zh?: string, hans?: string, ja?: string, ko?: string }, keys?: string, about?: string,
 *   source: { name: string, url: string, licence: string, attribution?: string, version?: string, note?: string }, codes: number, chars: number }} Method
 */

/** @type {Promise<Method[]> | null} */
let methods = null
/** @returns {Promise<Method[]>} */
export const loadMethods = () => (methods ??= fetch(dataUrl('methods.json')).then(response => /** @type {Promise<Method[]>} */ (response.json())).then(disambiguateMethodNames))

/** @typedef {[part:string, head:string, tradition:string, tier:'A'|'B'|'C', exact:number, toneless:number, partMembers:number, headMembers:number, shared:string]} PhoneticCandidate */
/** @type {Promise<PhoneticCandidate[]> | undefined} */
let phoneticCandidates
/** Suggested phonetic merges from the data build, strongest first. */
export const loadPhoneticCandidates = () => (phoneticCandidates ??= fetch(dataUrl('phonetic-candidates.json')).then(response => {
  if (!response.ok || !(response.headers.get('content-type') ?? '').includes('json')) throw new Error('unavailable')
  return response.json()
}).catch(error => { phoneticCandidates = undefined; throw error }))

const codeFile = once(bucket => readGz(`c/${bucket}.gz`))
const charFile = once(bucket => readGz(`x/${bucket}.gz`))
const wordFile = once(bucket => readGz(`m/${bucket}.gz`))
const partFile = once(bucket => readGz(`p/${bucket}.gz`))
// Every bucket is written, so a missing one is unavailable data rather than a part with nothing nested.
const nestFile = once(bucket => readGz(`n/${bucket}.gz`, undefined, true))
const writingFile = once(bucket => readGz(`i/${bucket}.gz`))
const runFile = once(bucket => readGz(`g/${bucket}.gz`))
const schemeFile = once(path => readGz(path))
const requiredSchemeFile = once(path => readGz(path, undefined, true))
const readingFile = once(bucket => readGz(`r/${bucket}.gz`))
const charReadingFile = once(shard => readGz(`y/${shard}.gz`))
const charDictFile = once(shard => readGz(`q/${shard}.gz`, 'high').then(body => (body ? JSON.parse(body) : null)))

/** @typedef {{ method: string, code: string, chars: string[], exact: boolean, literal: boolean }} CodeHit */

/** Every code, in any method, that begins with this text. @param {string} text @returns {Promise<CodeHit[]>} */
export async function findCodes(text) {
  const query = fold(text)
  if (!query) return []
  const body = await codeFile(codeBucket(query))
  const typed = text.normalize('NFC').toLowerCase()
  const seen = new Set()
  /** @type {CodeHit[]} */
  const hits = []
  for (const line of body.split('\n')) {
    if (!line.startsWith(query)) continue
    const [folded, code, method, chars] = line.split('\t')
    // A pinyin code is filed under its plain and its digit form, and one query can match both.
    const key = `${method}\t${code}`
    if (seen.has(key)) continue
    seen.add(key)
    hits.push({ method, code, chars: [...chars], exact: folded === query, literal: code.normalize('NFC').toLowerCase() === typed })
  }
  return hits
}

/** Every code of a character, by method. @param {string} char @returns {Promise<Map<string, string[]>>} */
export async function codesOf(char) {
  const body = await charFile(charBucket(char))
  /** @type {Map<string, string[]>} */
  const out = new Map()
  for (const line of body.split('\n')) {
    if (!line.startsWith(char)) continue
    const [own, method, ...codes] = line.split('\t')
    if (own === char) out.set(method, codes)
  }
  return out
}

/** @type {((text: string) => string) | null} */
let toSimplified = null

/** A Han query's simplified form, loaded only when a Han meaning is searched. @param {string} text */
async function simplified(text) {
  if (!hasHan(text)) return text
  try {
    const convert = toSimplified ??= (await import('opencc-js/t2cn')).Converter(SIMPLIFIED)
    return convert(text)
  } catch {
    return text
  }
}

/** The characters whose gloss uses a word, in either script. @param {string} text @returns {Promise<string[]>} */
export async function findMeaning(text) {
  const word = text.toLowerCase()
  const simple = await simplified(word)
  const queries = simple === word ? [word] : [word, simple]
  const bodies = await Promise.all(queries.map(query => wordFile(wordBucket(query))))
  /** @type {string[]} */
  const out = []
  const seen = new Set()
  for (let i = 0; i < queries.length; i++) {
    const row = bodies[i].split('\n').find(line => line.startsWith(`${queries[i]}\t`))
    if (!row) continue
    for (const char of row.split('\t')[1]) {
      if (seen.has(char)) continue
      seen.add(char)
      out.push(char)
    }
  }
  return out
}

/** @typedef {{ notation: string, regions: string, sources: string[] }} Description */

/** How a character is written, once per description, with the sources that give it. @param {string} char @returns {Promise<Description[]>} */
export async function descriptionsOf(char) {
  const body = await writingFile(charBucket(char))
  const out = []
  for (const line of body.split('\n')) {
    if (!line.startsWith(char)) continue
    const [own, notation, regions, sources] = line.split('\t')
    if (own !== char || !notation) continue
    out.push({ notation, regions: regions ?? '', sources: sources ? sources.split(',') : [] })
  }
  return out
}

/** The characters written with a part, at any depth. @param {string} part @returns {Promise<string[]>} */
export async function findPart(part) {
  const body = await partFile(partBucket(part))
  const row = body.split('\n').find(line => line.startsWith(`${part}\t`))
  return row ? [...row.split('\t')[1]] : []
}

/**
 * For each character holding a part below the top, the direct part that holds it, as 儻 holds 黑
 * through 黨. @param {string} part @returns {Promise<Map<string, string>>} */
export async function nestedPart(part) {
  const body = await nestFile(nestBucket(part))
  const row = body.split('\n').find(line => line.startsWith(`${part}\t`))
  /** @type {Map<string, string>} */
  const via = new Map()
  for (const run of row ? row.split('\t')[1].split(',') : []) {
    const [holder, ...held] = [...run]
    for (const char of held) via.set(char, holder)
  }
  return via
}

/**
 * The characters a source writes with this run of parts. Each source spells a part its own way, so
 * the caller asks for every spelling it knows.
 * @param {string} run @returns {Promise<string[]>} */
export async function findRun(run) {
  return (await readRun(run)).chars
}

/**
 * The characters written with a run of parts, and among them those described by one operator over
 * just that run, each with its operator.
 * @param {string} run @returns {Promise<{ chars: string[], whole: { char: string, operator: string }[] }>} */
export async function readRun(run) {
  const body = await runFile(runBucket(run))
  const row = body.split('\n').find(line => line.startsWith(`${run}\t`))
  if (!row) return { chars: [], whole: [] }
  const [, chars, whole = ''] = row.split('\t')
  const pairs = [...whole]
  /** @type {{ char: string, operator: string }[]} */
  const out = []
  for (let at = 0; at + 1 < pairs.length; at += 2) out.push({ operator: pairs[at], char: pairs[at + 1] })
  return { chars: [...chars], whole: out }
}

/** @typedef {import('../../src/variants.js').Variants} Variants */
/** @type {Promise<Variants> | null} */
let variants = null
/** Spellings of a part, and the characters Unicode calls the same. @param {FetchPriority} [priority] @returns {Promise<Variants>} */
export const loadVariants = priority => (variants ??= readGz('variants.json.gz', priority).then(body => body
  ? JSON.parse(body)
  : { sources: [], component: {}, character: {} }).catch(error => { variants = null; throw error }))

const hanVariantStore = createVariantStore(async block => {
  try {
    const response = await fetch(dataUrl(`variants/${block}.tsv`))
    if (response.status === 404 || !response.ok) {
      await response.body?.cancel().catch(() => {})
      return null
    }
    const contentType = (response.headers.get('content-type') ?? '').toLowerCase()
    if (contentType.includes('text/html')) {
      await response.body?.cancel().catch(() => {})
      return null
    }
    return await response.text()
  } catch {
    return null
  }
})

/** Attributed variant links from `han-variants` (Unihan, CJKVI, yitizi, OpenCC, Wikidata, MJ, HNG, RCC). @param {string} char @param {import('han-variants').LookupOptions} [options] */
export async function loadHanVariants(char, options = {}) {
  if ([...char].length !== 1) return []
  try {
    return (await hanVariantStore.lookup(char, options)).links
  } catch {
    return []
  }
}

/** @type {Promise<{ componentIndex: import('han-variants/derive').ComponentIndex, layouts: import('han-variants/components').LayoutAlternation[] } | null> | null} */
let deriveRules = null

/** Lazily loads `han-variants` component substitution and layout alternation rules. */
export const loadDeriveRules = () => (deriveRules ??= Promise.all([
  readGz('variants-meta/components.tsv.gz', 'low'),
  readGz('variants-meta/layouts.tsv.gz', 'low'),
]).then(([comp, lay]) => {
  if (!comp || !lay) {
    deriveRules = null
    return null
  }
  return {
    componentIndex: buildComponentIndex(parseComponentVariants(comp), 3),
    layouts: parseLayoutVariants(lay).filter(r => r.count >= 3),
  }
}).catch(() => { deriveRules = null; return null }))

/**
 * Generates 1-step structural 異寫字 variants for a character's attested IDS writings,
 * excluding any attested IDS variant targets (`excludeIds`).
 * @param {readonly string[]} notations
 * @param {number} [limit]
 * @param {readonly string[]} [excludeIds]
 * @returns {Promise<import('han-variants/derive').DerivedVariant[]>}
 */
export async function deriveStructuralVariants(notations, limit = 12, excludeIds = []) {
  if (!notations.length) return []
  const rules = await loadDeriveRules()
  if (!rules) return []
  return deriveFromWritings(notations, rules.componentIndex, rules.layouts, limit, excludeIds)
}

/** @typedef {{ rank: number, strokes: number, radical: string }} CharRow */
/** @type {Promise<Map<string, CharRow>> | null} */
let charRows = null
/** How common each character is, its stroke count and its radical. */
export const loadChars = () => (charRows ??= readGz('chars.tsv.gz').then(body => {
  /** @type {Map<string, CharRow>} */
  const map = new Map()
  for (const line of body.split('\n')) {
    const [char, rank, strokes, radical] = line.split('\t')
    map.set(char, { rank: Number(rank), strokes: Number(strokes), radical })
  }
  return map
}).catch(error => { charRows = null; throw error }))

/** @type {Promise<import('../../src/variation.js').Index> | null} */
let variationIndex = null
/** The characters with registered variation sequences. */
export const loadVariationIndex = () => (variationIndex ??= readGz('vs/index.json.gz', undefined, true).then(body => JSON.parse(body)).catch(error => { variationIndex = null; throw error }))
/** The characters Adobe-Japan1 registers more forms of than Hanyo-Denshi and Moji_Joho. */
export const loadVariationCollections = () => variationCollections('')
const variationCollections = once(() => readGz('vs/collections.json.gz', undefined, true).then(body => /** @type {import('../../src/variation-collections.js').Compared} */ (JSON.parse(body))))
const variationFile = once(block => readGz(`vs/f/${block}.json.gz`, undefined, true).then(body => /** @type {import('../../src/variation.js').Block} */ (JSON.parse(body))))
/** The sequences and outlines of the 256 code points around a character. @param {string} char */
export const loadVariationBlock = char => variationFile(blockOf(char))

/** @typedef {{ code: string, folded: string, digits: string, chars: string[] }} SchemeRow */

/** One method's whole table, for typing in it key by key. @param {string} id @returns {Promise<SchemeRow[]>} */
export async function loadScheme(id) {
  return loadTable(`s/${id}.tsv.gz`)
}

/** The same table where the page cannot do without it: a missing file is an error and is asked for again next time.
 * @param {string} id @returns {Promise<SchemeRow[]>} */
export const loadRequiredScheme = id => loadTable(`s/${id}.tsv.gz`, requiredSchemeFile)

/** One variety's whole table of readings. @param {number | string} n @returns {Promise<SchemeRow[]>} */
export const loadVariety = n => loadTable(`d/${n}.tsv.gz`)

/** @param {string} path @param {(path: string) => Promise<string>} [file] @returns {Promise<SchemeRow[]>} */
async function loadTable(path, file = schemeFile) {
  const body = await file(path)
  return body.split('\n').filter(Boolean).map(line => {
    const [code, chars] = line.split('\t')
    return { code, folded: fold(code), digits: /[̀-̌]/.test(code.normalize('NFD')) ? pinyinDigits(code) : '', chars: [...chars] }
  }).sort((a, b) => a.folded.length - b.folded.length || (a.folded < b.folded ? -1 : 1))
}

/**
 * @typedef {{ n: number, name: string, short: string, version: string, atlas: string, order: string, region: string, place: string, at: string, source: string, refs: string, author: string, chars: number }} Variety
 */
/** @type {Promise<Variety[]> | null} */
let varieties = null
/** Every variety in 漢字音典. @param {FetchPriority} [priority] @returns {Promise<Variety[]>} */
export const loadVarieties = priority => (varieties ??= fetch(dataUrl('varieties.json'), /** @type {RequestInit} */ (priority ? { priority } : {})).then(response => response.json()))

/** @typedef {{ n: number, form: string, chars: string[] }} ReadingHit */

/** A reading, whole, in any variety. @param {string} text @returns {Promise<ReadingHit[]>} */
export async function findReadings(text) {
  const query = fold(text)
  if (!query) return []
  const body = await readingFile(codeBucket(query))
  /** @type {ReadingHit[]} */
  const hits = []
  const prefix = `${query}\t`
  for (const line of body.split('\n')) {
    if (!line.startsWith(prefix)) continue
    const [, form, n, chars] = line.split('\t')
    hits.push({ n: Number(n), form, chars: [...chars] })
  }
  return hits
}

/** A character's readings in every variety that has it. @param {string} char @returns {Promise<{ n: number, forms: string[] }[]>} */
export async function readingsOf(char) {
  const body = await charReadingFile(((char.codePointAt(0) ?? 0) >> 5).toString(16))
  const out = []
  for (const line of body.split('\n')) {
    if (!line.startsWith(char)) continue
    const [own, n, ...forms] = line.split('\t')
    if (own === char) out.push({ n: Number(n), forms })
  }
  return out
}

/** @typedef {{ 母: string, 呼: string, 等: string, 類: string, 韻: string, 聲: string, 描述: string, 反切: string, 字: string }} RhymeRow */
/** @type {Promise<RhymeRow[]> | null} */
let rhymes = null
/** Every small rhyme of the Guangyun. @returns {Promise<RhymeRow[]>} */
export const loadRhymes = () => (rhymes ??= readGz('rhymes.json.gz').then(body => JSON.parse(body)))

/**
 * Verbatim entries and Glyph Atlas cut-image metadata for one character across classical corpora, if attested.
 * @param {string} char
 * @returns {Promise<import('../../src/dictionary-trace.js').RawCharPayload | null>}
 */
export async function charDictionaryEntries(char) {
  const key = charShardKey(char)
  if (!key) return null
  const shard = await charDictFile(key)
  return shard?.[char] ?? null
}

/** @type {Promise<import('../../src/seal-cuts.js').SealCutIndex | null> | null} */
let sealCuts = null
/** Small Seal edition cut index (11,328 characters across Unicode 18.0 and CODH books). @returns {Promise<import('../../src/seal-cuts.js').SealCutIndex | null>} */
export const loadSealCuts = () => (
  sealCuts ??= readGz('seal-cuts.json.gz')
    .then(body => parseSealCutIndex(JSON.parse(body)))
    .catch(() => null)
)

// A compact row per analysed character, read only for component searches.
const roleFile = once(async path => {
  const body = await readGz(path)
  if (!body) throw new Error('Component index unavailable')
  return body.replace(/\n+$/,'').split('\n').map(line => line.split('\t'))
})
export const loadBouyeiForms = () => roleFile('bouyei-forms.tsv.gz')
export const loadRoleRows = () => roleFile('roles.tsv.gz').then(rows => withTwoPhonetics(withCuratedRoles(rows)))

/** Reading tables for the series view retain the source spellings and order.
 * @param {string} id */
export async function loadSeriesTable(id) {
  const rows = await roleFile(`s/${id}.tsv.gz`)
  return rows.map(([code,chars]) => ({code,chars:[...chars]}))
}
