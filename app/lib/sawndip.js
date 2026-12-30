import { loadRequiredScheme } from './data.js'
import { hasHan } from '../../src/script.js'
import { hasIdsOperator, matchesIdsText } from './ids-query.js'

/** @typedef {import('../../scripts/sources/sawndip-words.mjs').SawndipWord} SawndipWord */
/** @typedef {{ form: string, sources: ('table' | 'wiktionary')[], note?: import('../../scripts/sources/sawndip-words.mjs').SawndipNote }} SawndipForm */
/** @typedef {{ word: string, en: string[], zh: string[], hans: string[], rest: string[], forms: SawndipForm[], senses?: PlacedSense[], kin?: string[], wuming?: WumingReading[] }} SawndipEntry `kin` lists the Bouyei and Tày characters beside the readings. `senses` has the readings by place, with the characters judged to go with them */
/** @typedef {import('../../scripts/sources/sawndip-places.mjs').PlacedSense} PlacedSense */
/** A word Li Fang-kuei heard at 馬頭 in 武鳴: tone by his number, his Chinese meaning, page.
 * @typedef {{ sound: string, tone: number, zh: string, page: number }} WumingReading */
/** @typedef {'form' | 'meaning' | 'part'} SawndipMatch */

/** Joins the character table and the Wiktionary words.
 * @param {{ code: string, chars: string[] }[]} table @param {SawndipWord[]} words @param {PlacedSense[]} [places]
 * @param {[string, string, number, string, number][]} [wuming] word, sound, tone, meaning, page
 * @returns {SawndipEntry[]} */
export function joinSawndip(table, words, places = [], wuming = []) {
  /** @type {Map<string, SawndipEntry & { at: Map<string, SawndipForm> }>} */
  const entries = new Map()
  /** @param {string} word */
  const entry = word => {
    let row = entries.get(word)
    if (!row) entries.set(word, row = { word, en: [], zh: [], hans: [], rest: [], forms: [], at: new Map() })
    return row
  }
  /** @param {string} word @param {string} form @param {'table' | 'wiktionary'} source */
  const add = (word, form, source) => {
    const row = entry(word), known = row.at.get(form)
    if (known) { if (!known.sources.includes(source)) known.sources.push(source); return known }
    /** @type {SawndipForm} */
    const item = { form, sources: [source] }
    row.at.set(form, item)
    row.forms.push(item)
    return item
  }
  for (const { code, chars } of table) for (const char of chars) add(code, char, 'table')
  for (const { word, en = [], zh = [], hans = zh, rest = [], forms = [], notes = {} } of words) {
    const row = entry(word)
    row.en = en
    row.zh = zh
    row.hans = hans
    row.rest = rest
    for (const form of forms) {
      const item = add(word, form, 'wiktionary')
      if (notes[form]) item.note = notes[form]
    }
  }
  for (const sense of places) {
    const row = entry(sense.word)
    ;(row.senses ??= []).push(sense)
    const beside = [...sense.bouyei?.forms ?? [], ...sense.tay?.flatMap(item => item.entries.map(([form]) => form)) ?? []]
    row.kin = [...new Set([...row.kin ?? [], ...beside.flatMap(form => (/[⿰-⿿㇯]/u.test(form) ? [form] : [...form].filter(hasHan)))])]
  }
  for (const [word, sound, tone, zh, page] of wuming) (entry(word).wuming ??= []).push({ sound, tone, zh, page })
  return [...entries.values()].filter(row => row.forms.length)
    .map(({ at: _, ...row }) => ({ ...row, forms: row.forms.sort((a, b) => Number(isDescription(a.form)) - Number(isDescription(b.form))) }))
    .sort((a, b) => (a.word < b.word ? -1 : 1))
}

/** A character without a code is given by its parts. @param {string} form */
export const isDescription = form => [...form].length > 1

/** @type {Promise<SawndipEntry[]> | undefined} */
let pending
/** The whole dictionary, put together when the page first needs it. */
export const loadSawndip = () => (pending ??= Promise.all([
  loadRequiredScheme('sawndip'),
  import('../../data/sawndip-words.json').then(file => /** @type {SawndipWord[]} */ (/** @type {unknown} */ (file.default))),
  import('../../data/sawndip-places.json').then(file => /** @type {PlacedSense[]} */ (/** @type {unknown} */ (file.default))),
  import('../../data/sawndip-wuming.json').then(file => /** @type {[string, string, number, string, number][]} */ (/** @type {unknown} */ (file.default))),
]).then(([table, words, places, wuming]) => joinSawndip(table, words, places, wuming)).catch(error => { pending = undefined; throw error }))

/** @param {string} text */
const plain = text => text.normalize('NFC').toLowerCase()

/**
 * How a row answers one term: the kind of match and its strength, strongest first.
 * @param {SawndipEntry} row @param {string} term @param {ReadonlySet<string>} holders characters written with the term as a part
 * @param {(text: string) => string} simple @param {import('./ids-query.js').IdsTermMatch | undefined} idsHit
 * @returns {[SawndipMatch, number] | null}
 */
function match(row, term, holders, simple, idsHit) {
  if (hasIdsOperator(term)) {
    if (row.forms.some(item => item.form === term || Boolean(idsHit?.described.has(item.form)))) return ['form', 9]
    if (row.kin?.some(form => form === term || Boolean(idsHit?.described.has(form)))) return ['form', 5]
    return [...row.forms.map(({ form }) => form), ...row.kin ?? []].some(
      form => (isDescription(form) && matchesIdsText(form, term)) || Boolean(idsHit?.contains.has(form)),
    ) ? ['part', 2] : null
  }
  const asked = simple(plain(term))
  const han = hasHan(term)
  if (!han) {
    if (row.word === asked) return ['form', 9]
    if (row.word.split(' ').includes(asked)) return ['form', 6]
  } else if (row.forms.some(item => item.form === term)) return ['form', 9]
  else if (row.kin?.includes(term)) return ['form', 5]
  const notes = row.forms.flatMap(item => (item.note ? [item.note.en, item.note.zh, item.note.hans ?? ''] : []))
  const meanings = [...row.en, ...row.zh, ...row.hans, ...row.wuming?.map(item => item.zh) ?? [], ...notes].map(text => simple(plain(text)))
  if (meanings.some(text => text.replace(/（[^）]*）|\([^)]*\)/g, '').split(/[，、；,;。]+/).some(part => part.trim().replace(/^(?:to|a|an|the) |的$/g, '') === asked))) return ['meaning', han ? 10 : 8]
  if (han ? meanings.some(text => text.includes(asked)) : meanings.some(text => text.split(/[^\p{L}\p{N}]+/u).includes(asked))) return ['meaning', 4]
  if (!han) return row.word.startsWith(asked) ? ['form', 3] : null
  return [...row.forms.map(({ form }) => form), ...row.kin ?? []].some(form => holders.has(form) || (isDescription(form) && form.includes(term))) ? ['part', 2] : null
}

/** The rows that answer every term, best first, each with the way it answers the first.
 * @param {SawndipEntry[]} rows @param {string} text @param {Map<string, ReadonlySet<string>>} [parts] holders of each character asked for
 * @param {(text: string) => string} [simple] @param {import('./ids-query.js').IdsMatchMap} [idsMatches]
 * @returns {{ row: SawndipEntry, by: SawndipMatch | '' }[]} */
export function findSawndip(rows, text, parts = new Map(), simple = value => value, idsMatches = new Map()) {
  const terms = sawndipTerms(text)
  // Words with readings by place come first while nothing is asked for.
  if (!terms.length) return [...rows.filter(row => row.senses), ...rows.filter(row => !row.senses)].map(row => ({ row, by: '' }))
  return rows.flatMap(row => {
    const found = terms.map(term => match(row, term, parts.get(term) ?? new Set(), simple, idsMatches.get(term)))
    if (found.some(item => !item)) return []
    const hits = /** @type {[SawndipMatch, number][]} */ (found)
    return [{ row, by: hits[0][0], total: hits.reduce((sum, [, score]) => sum + score, 0) }]
  }).sort((a, b) => b.total - a.total).map(({ row, by }) => ({ row, by }))
}

/** @param {string} text */
export const sawndipTerms = text => text.split(/[\s,，、;；]+/u).filter(Boolean)
