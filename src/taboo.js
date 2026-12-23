// Pure helpers for the historical taboo-character (避諱字) reference table.

/**
 * @typedef {'jin' | 'tang' | 'song' | 'liao' | 'qing' | 'sage' | 'goryeo' | 'vietnam' | 'japan'} TabooDynasty
 *
 * @typedef {{
 *   id: string,
 *   title: string,
 *   titleEn: string,
 *   url?: string,
 * }} TabooSource
 *
 * @typedef {{
 *   id: string,
 *   char: string,
 *   tabooForm: string,
 *   witnessImg?: string,
 *   dynasty: TabooDynasty,
 *   ruler: string,
 *   rulerEn: string,
 *   kind: 'stroke-omission' | 'component-omission' | 'substitution',
 *   omissionZh: string,
 *   omissionEn: string,
 *   related: string[],
 *   sourceId: string,
 *   citation: string,
 * }} TabooEntry
 *
 * @typedef {{
 *   sources: TabooSource[],
 *   entries: TabooEntry[],
 * }} TabooDataset
 */

export const TABOO_DYNASTIES = /** @type {const} */ ([
  'jin',
  'tang',
  'song',
  'liao',
  'qing',
  'sage',
  'goryeo',
  'vietnam',
  'japan',
])

/**
 * Format a single character's Unicode scalar value as `U+XXXX`.
 * @param {string} ch
 * @returns {string}
 */
export function codePointHex(ch) {
  if (!ch) return ''
  const cp = ch.codePointAt(0)
  return cp === undefined ? '' : `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
}

/**
 * Filter taboo-character entries by search query, dynasty, and witness/form filter.
 * @param {readonly TabooEntry[]} entries
 * @param {{ query?: string, dynasty?: string, filter?: 'all' | 'encoded' | 'witness', sourcesById?: ReadonlyMap<string, TabooSource> }} [opts]
 * @returns {TabooEntry[]}
 */
export function filterTabooEntries(entries, { query = '', dynasty = 'all', filter = 'all', sourcesById } = {}) {
  const q = query.trim().toLowerCase()
  const qHex = q.replace(/^u\+/, '')
  return entries.filter(entry => {
    if (dynasty !== 'all' && entry.dynasty !== dynasty) return false
    if (filter === 'encoded' && !entry.tabooForm) return false
    if (filter === 'witness' && !entry.witnessImg) return false
    if (!q) return true
    const charHex = codePointHex(entry.char).slice(2).toLowerCase()
    const formHex = codePointHex(entry.tabooForm).slice(2).toLowerCase()
    const src = sourcesById?.get(entry.sourceId)
    return (
      entry.char.includes(query.trim()) ||
      (entry.tabooForm && entry.tabooForm.includes(query.trim())) ||
      entry.related.some(ch => ch.includes(query.trim())) ||
      entry.ruler.toLowerCase().includes(q) ||
      entry.rulerEn.toLowerCase().includes(q) ||
      entry.omissionZh.toLowerCase().includes(q) ||
      entry.omissionEn.toLowerCase().includes(q) ||
      entry.citation.toLowerCase().includes(q) ||
      (src?.title.toLowerCase().includes(q) ?? false) ||
      (src?.titleEn.toLowerCase().includes(q) ?? false) ||
      (qHex && (charHex.includes(qHex) || (formHex && formHex.includes(qHex))))
    )
  })
}

/**
 * Count entries per dynasty.
 * @param {readonly TabooEntry[]} entries
 * @returns {Map<string, number>}
 */
export function countByDynasty(entries) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const entry of entries) {
    counts.set(entry.dynasty, (counts.get(entry.dynasty) ?? 0) + 1)
  }
  return counts
}
