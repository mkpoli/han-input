import raw from '../data/doublets.json' with { type: 'json' }

/** @typedef {'go' | 'kan' | 'to' | 'kanyo'} MorphemeStratum */
/** @typedef {'go' | 'kan' | 'mixed' | 'to'} DoubletColumn */

/**
 * @typedef {object} ReadingPart
 * @property {string} k
 * @property {string} r
 * @property {MorphemeStratum} s
 */

/**
 * @typedef {object} DoubletReading
 * @property {string} kana
 * @property {ReadingPart[]} parts
 * @property {{ en: string, ja: string, zhHant: string, zhHans: string, ko: string }} gloss
 */

/**
 * @typedef {object} DoubletEntry
 * @property {string} word
 * @property {DoubletReading[]} [go]
 * @property {DoubletReading[]} [kan]
 * @property {DoubletReading[]} [mixed]
 * @property {DoubletReading[]} [to]
 */

/**
 * @typedef {object} DoubletSource
 * @property {string} id
 * @property {string} author
 * @property {string} work
 * @property {string} workEn
 * @property {string} publisher
 * @property {string} year
 */

/**
 * @typedef {object} RyukyuanForm
 * @property {string} kana
 * @property {string} phon
 * @property {string} [register]
 * @property {number} page
 */

/**
 * @typedef {object} RyukyuanDoubletEntry
 * @property {string} word
 * @property {string} etymon
 * @property {RyukyuanForm} native
 * @property {RyukyuanForm} yamato
 * @property {{ en: string, ja: string, zhHant: string, zhHans: string, ko: string }} gloss
 */

export const DOUBLET_COLUMNS = /** @type {const} */ (['go', 'kan', 'mixed', 'to'])

/** @type {DoubletEntry[]} */
export const DOUBLETS = /** @type {DoubletEntry[]} */ (raw.entries)

/** @type {RyukyuanDoubletEntry[]} */
export const RYUKYUAN_DOUBLETS = /** @type {RyukyuanDoubletEntry[]} */ (raw.ryukyuan ?? [])

/** @type {DoubletSource[]} */
export const DOUBLET_SOURCES = /** @type {DoubletSource[]} */ (raw.sources)

/**
 * Map UI locale tag to gloss key.
 * @param {string} locale
 * @returns {'en' | 'ja' | 'zhHant' | 'zhHans' | 'ko'}
 */
export function glossKey(locale) {
  if (locale === 'ja') return 'ja'
  if (locale === 'ko') return 'ko'
  if (locale === 'zh-Hans') return 'zhHans'
  if (locale === 'zh-Hant') return 'zhHant'
  return 'en'
}

/**
 * Count entries containing at least one reading in each column.
 * @param {DoubletEntry[]} [entries]
 * @returns {Map<DoubletColumn, number>}
 */
export function columnCounts(entries = DOUBLETS) {
  /** @type {Map<DoubletColumn, number>} */
  const counts = new Map(DOUBLET_COLUMNS.map(c => [c, 0]))
  for (const e of entries) {
    for (const col of DOUBLET_COLUMNS) {
      if (e[col]?.length) counts.set(col, (counts.get(col) ?? 0) + 1)
    }
  }
  return counts
}

/**
 * Filter doublet entries by search query and optional stratum column.
 * @param {DoubletEntry[]} entries
 * @param {{ query?: string, column?: 'all' | DoubletColumn }} [opts]
 * @returns {DoubletEntry[]}
 */
export function filterDoublets(entries, opts = {}) {
  const q = (opts.query ?? '').trim().toLowerCase()
  const col = opts.column ?? 'all'
  return entries.filter(entry => {
    if (col !== 'all' && !(entry[col]?.length)) return false
    if (!q) return true
    if (entry.word.toLowerCase().includes(q)) return true
    for (const c of DOUBLET_COLUMNS) {
      for (const r of entry[c] ?? []) {
        if (r.kana.toLowerCase().includes(q)) return true
        for (const text of Object.values(r.gloss)) {
          if (text.toLowerCase().includes(q)) return true
        }
      }
    }
    return false
  })
}

/**
 * Filter Ryukyuan doublet entries by search query.
 * @param {RyukyuanDoubletEntry[]} entries
 * @param {string} [query]
 * @returns {RyukyuanDoubletEntry[]}
 */
export function filterRyukyuanDoublets(entries, query = '') {
  const q = query.trim().toLowerCase()
  if (!q) return entries
  return entries.filter(entry =>
    entry.word.toLowerCase().includes(q) ||
    entry.etymon.toLowerCase().includes(q) ||
    entry.native.kana.toLowerCase().includes(q) ||
    entry.native.phon.toLowerCase().includes(q) ||
    entry.yamato.kana.toLowerCase().includes(q) ||
    entry.yamato.phon.toLowerCase().includes(q) ||
    Object.values(entry.gloss).some(text => text.toLowerCase().includes(q)),
  )
}
