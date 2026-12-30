// Chinese–Vietnamese–Zhuang (漢京壯) trilingual comparison data and filtering,
// modeled on 《三千字》 (Tam thiên tự).
import trilingualData from '../data/trilingual.json' with { type: 'json' }

/**
 * @typedef {{
 *   kind: 'old' | 'north' | 'south' | 'jing',
 *   reading: string,
 *   source?: string,
 * }} ViDialectRow
 *
 * @typedef {{
 *   word: string,
 *   ipa: string,
 *   forms?: string[],
 *   senseZh?: string,
 *   senseEn?: string,
 *   multiWord?: boolean,
 *   dialectal?: boolean,
 *   source: 'wiktionary',
 *   wiktEdition: 'en' | 'zh',
 * }} ZhuangItem
 *
 * @typedef {{
 *   group: 'zhuang-survey' | 'bouyei' | 'tay' | 'nung' | 'caolan' | 'giay',
 *   place: string,
 *   reading: string,
 *   forms?: string[],
 *   source: string,
 * }} SurveyItem
 *
 * @typedef {{
 *   index: number,
 *   section: 'opening' | 'survey',
 *   char: string,
 *   en: string,
 *   pinghua: { readings: string[], level?: number, derived?: boolean },
 *   vi: {
 *     sv: string,
 *     svIpa: string,
 *     word: string,
 *     ipaHanoi: string,
 *     ipaSaigon: string,
 *     rhyme?: string,
 *     nom?: string[],
 *     nomBooks?: number,
 *     noteKey?: string,
 *     dialects?: ViDialectRow[],
 *   },
 *   zhuang: ZhuangItem[],
 *   surveys?: SurveyItem[],
 * }} TrilingualEntry
 */

/** @typedef {'all' | 'opening' | 'surveys' | 'vi-dialects'} TrilingualFilter */

export const TRILINGUAL_FILTERS = /** @type {readonly TrilingualFilter[]} */ ([
  'all',
  'opening',
  'surveys',
  'vi-dialects',
])

export const TRILINGUAL_SOURCES = /** @type {Record<string, string>} */ (trilingualData.sources)
export const TRILINGUAL_ENTRIES = /** @type {readonly TrilingualEntry[]} */ (trilingualData.entries)

/** @param {string} text */
function normalize(text) {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/**
 * Count entries per filter tab.
 * @param {readonly TrilingualEntry[]} entries
 * @returns {Record<TrilingualFilter, number>}
 */
export function trilingualCounts(entries) {
  return {
    all: entries.length,
    opening: entries.filter(e => e.section === 'opening').length,
    surveys: entries.filter(e => Boolean(e.surveys?.length)).length,
    'vi-dialects': entries.filter(e => Boolean(e.vi.dialects?.length)).length,
  }
}

/**
 * Filter entries by section/feature chip and free-text query across all three languages.
 * @param {readonly TrilingualEntry[]} entries
 * @param {{ filter?: TrilingualFilter, query?: string }} [options]
 * @returns {TrilingualEntry[]}
 */
export function filterTrilingual(entries, { filter = 'all', query = '' } = {}) {
  const q = query.trim()
  const qFold = q ? normalize(q) : ''

  return entries.filter(entry => {
    if (filter === 'opening' && entry.section !== 'opening') return false
    if (filter === 'surveys' && !entry.surveys?.length) return false
    if (filter === 'vi-dialects' && !entry.vi.dialects?.length) return false

    if (!qFold) return true
    const haystack = [
      String(entry.index),
      entry.char,
      entry.en,
      ...entry.pinghua.readings,
      entry.vi.sv,
      entry.vi.svIpa,
      entry.vi.word,
      entry.vi.ipaHanoi,
      entry.vi.ipaSaigon,
      entry.vi.rhyme ?? '',
      entry.vi.noteKey ?? '',
      ...(entry.vi.nom ?? []),
      ...(entry.vi.dialects?.flatMap(d => [d.reading, d.source ?? '']) ?? []),
      ...entry.zhuang.flatMap(z => [z.word, z.ipa, z.senseZh ?? '', z.senseEn ?? '', ...(z.forms ?? [])]),
      ...(entry.surveys?.flatMap(s => [s.place, s.reading, s.source, ...(s.forms ?? [])]) ?? []),
    ].join(' ')

    return haystack.includes(q) || normalize(haystack).includes(qFold)
  })
}
