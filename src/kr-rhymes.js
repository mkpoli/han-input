import raw from '../data/kr-rhymes.json' with { type: 'json' }

/** @typedef {'dong1' | 'dong2' | 'araea' | 'rimu' | 'dgju1'} KrRhymeGroup */
/** @typedef {'palatal' | 'araea' | 'zloss' | 'sok' | 'dgju'} KrRhymeFeature */

/**
 * @typedef {object} KrRhymeAttest
 * @property {string} src
 * @property {string} form
 * @property {string} gloss
 */

/**
 * @typedef {object} KrRhymeEntry
 * @property {string} char
 * @property {KrRhymeGroup} group
 * @property {string} meta
 * @property {string} [dgju]
 * @property {string} [hdje]
 * @property {string} [hdjeSok]
 * @property {string} [sush]
 * @property {string} [gjju]
 * @property {KrRhymeFeature[]} [features]
 * @property {KrRhymeAttest[]} attest
 */

export const KR_RHYME_GROUPS = /** @type {const} */ (['dong1', 'dong2', 'araea', 'rimu', 'dgju1'])
export const KR_RHYME_FEATURES = /** @type {const} */ (['palatal', 'sok', 'araea', 'zloss', 'dgju'])

export const KR_RHYME_BOOKS = raw.books
export const KR_RHYME_ATTEST_SOURCES = raw.attestSources
/** @type {KrRhymeEntry[]} */
export const KR_RHYME_ENTRIES = /** @type {KrRhymeEntry[]} */ (raw.entries)

export const ATTEST_SOURCE_BY_ID = new Map(KR_RHYME_ATTEST_SOURCES.map(s => [s.id, s]))

/**
 * Assign a per-row color slot (0..3) so identical Hangul readings in one row share a color
 * and distinct readings receive distinct colors.
 * @param {KrRhymeEntry} entry
 * @returns {Map<string, number>}
 */
export function rowReadingColors(entry) {
  /** @type {Map<string, number>} */
  const map = new Map()
  for (const reading of [entry.hdje, entry.sush, entry.gjju, entry.dgju, entry.hdjeSok]) {
    if (reading && !map.has(reading)) {
      map.set(reading, map.size % 4)
    }
  }
  return map
}

/**
 * Count entries per rhyme group.
 * @param {KrRhymeEntry[]} [entries]
 * @returns {Map<KrRhymeGroup, number>}
 */
export function groupCounts(entries = KR_RHYME_ENTRIES) {
  /** @type {Map<KrRhymeGroup, number>} */
  const counts = new Map(KR_RHYME_GROUPS.map(g => [g, 0]))
  for (const e of entries) counts.set(e.group, (counts.get(e.group) ?? 0) + 1)
  return counts
}

/**
 * Filter entries by rhyme group, phonological feature, and free-text query.
 * @param {KrRhymeEntry[]} entries
 * @param {{ group?: 'all' | KrRhymeGroup, feature?: 'all' | KrRhymeFeature, query?: string }} [opts]
 * @returns {KrRhymeEntry[]}
 */
export function filterKrRhymes(entries, opts = {}) {
  const group = opts.group ?? 'all'
  const feature = opts.feature ?? 'all'
  const q = (opts.query ?? '').trim().normalize('NFD').toLowerCase()
  return entries.filter(e => {
    if (group !== 'all' && e.group !== group) return false
    if (feature !== 'all' && !(e.features?.includes(feature))) return false
    if (!q) return true
    if (e.char.normalize('NFD').toLowerCase().includes(q) || e.meta.normalize('NFD').toLowerCase().includes(q)) return true
    for (const r of [e.dgju, e.hdje, e.hdjeSok, e.sush, e.gjju]) {
      if (r && r.normalize('NFD').toLowerCase().includes(q)) return true
    }
    for (const a of e.attest) {
      if (a.form.normalize('NFD').toLowerCase().includes(q) || a.gloss.normalize('NFD').toLowerCase().includes(q)) return true
    }
    return false
  })
}
