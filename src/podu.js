import poduData from '../data/podu.json' with { type: 'json' }

/** @typedef {'voicing' | 'tone' | 'both'} PoduType */
/** @typedef {'transitivity' | 'causative' | 'nominalization' | 'denominal' | 'putative'} PoduPolarity */
/** @typedef {'guangyun' | 'jiyun' | 'qunjing' | 'shiwen' | 'shuowen' | 'other'} DictKind */

/**
 * @typedef {{
 *   id: string,
 *   title: string,
 *   author: string,
 *   year: string,
 *   note: string,
 * }} PoduSource
 */

/**
 * @typedef {{
 *   label: string,
 *   graph?: string,
 *   oc: { ocm: string, bs: string, zz: string },
 *   mc: { fanqie: string, status: string, tupa: string, baxter: string },
 *   gloss: string,
 *   dicts: { work: string, quote: string }[],
 *   corpus: { source: string, text: string, note?: string }[],
 *   dialects: { mandarin: string, cantonese: string, wu?: string, minnan?: string, hakka?: string },
 *   sinoxenic: { goon?: string, kanon?: string, korean?: string, vietnamese?: string },
 * }} PoduReading
 */

/**
 * @typedef {{
 *   id: string,
 *   head: string,
 *   chars: string[],
 *   featured: boolean,
 *   type: PoduType,
 *   polarity: PoduPolarity,
 *   subtype: string,
 *   summaryZh: string,
 *   summaryEn: string,
 *   imageNoteZh?: string,
 *   imageNoteEn?: string,
 *   readings: PoduReading[],
 * }} PoduEntry
 */

/** @type {readonly PoduType[]} */
export const PODU_TYPES = ['voicing', 'tone', 'both']

/** @type {readonly PoduPolarity[]} */
export const PODU_POLARITIES = ['transitivity', 'causative', 'nominalization', 'denominal', 'putative']

/** @type {readonly PoduSource[]} */
export const PODU_SOURCES = poduData.sources

/** @type {readonly PoduEntry[]} */
export const PODU_ENTRIES = /** @type {PoduEntry[]} */ (poduData.entries)

/**
 * Classify a dictionary citation title for visual source highlighting.
 * @param {string} work
 * @returns {DictKind}
 */
export function dictKindOf(work) {
  if (work.includes('廣韻') || work.includes('广韵')) return 'guangyun'
  if (work.includes('集韻') || work.includes('集韵')) return 'jiyun'
  if (work.includes('羣經音辨') || work.includes('群經音辨')) return 'qunjing'
  if (work.includes('釋文') || work.includes('释文')) return 'shiwen'
  if (work.includes('說文') || work.includes('说文') || work.includes('段玉裁')) return 'shuowen'
  return 'other'
}

/**
 * Count entries per morphological type.
 * @param {readonly PoduEntry[]} entries
 * @returns {Map<PoduType, number>}
 */
export function typeCounts(entries) {
  /** @type {Map<PoduType, number>} */
  const counts = new Map()
  for (const t of PODU_TYPES) counts.set(t, 0)
  for (const entry of entries) {
    counts.set(entry.type, (counts.get(entry.type) ?? 0) + 1)
  }
  return counts
}

/**
 * Count entries per semantic polarity.
 * @param {readonly PoduEntry[]} entries
 * @returns {Map<PoduPolarity, number>}
 */
export function polarityCounts(entries) {
  /** @type {Map<PoduPolarity, number>} */
  const counts = new Map()
  for (const p of PODU_POLARITIES) counts.set(p, 0)
  for (const entry of entries) {
    counts.set(entry.polarity, (counts.get(entry.polarity) ?? 0) + 1)
  }
  return counts
}

/**
 * Group entries by morphological type or semantic polarity, preserving canonical order.
 * @param {readonly PoduEntry[]} entries
 * @param {'type' | 'polarity'} mode
 * @returns {{ key: string, entries: PoduEntry[] }[]}
 */
export function groupPodu(entries, mode) {
  const keys = mode === 'polarity' ? PODU_POLARITIES : PODU_TYPES
  /** @type {Map<string, PoduEntry[]>} */
  const buckets = new Map(keys.map(k => [k, []]))
  for (const entry of entries) {
    const k = mode === 'polarity' ? entry.polarity : entry.type
    buckets.get(k)?.push(entry)
  }
  return keys
    .map(key => ({ key, entries: buckets.get(key) ?? [] }))
    .filter(g => g.entries.length > 0)
}

/**
 * Filter 破讀字 entries by morphological type, polarity, featured flag, and free-text query.
 * @param {readonly PoduEntry[]} entries
 * @param {{ type?: 'all' | PoduType, polarity?: 'all' | PoduPolarity, featuredOnly?: boolean, query?: string }} [options]
 * @returns {PoduEntry[]}
 */
export function filterPodu(entries, options = {}) {
  const { type = 'all', polarity = 'all', featuredOnly = false, query = '' } = options
  const q = query.trim().toLowerCase()
  return entries.filter(entry => {
    if (type !== 'all' && entry.type !== type) return false
    if (polarity !== 'all' && entry.polarity !== polarity) return false
    if (featuredOnly && !entry.featured) return false
    if (!q) return true
    if (entry.head.toLowerCase().includes(q)) return true
    if (entry.chars.some(c => c.toLowerCase().includes(q))) return true
    if (entry.subtype.toLowerCase().includes(q)) return true
    if (entry.summaryZh.toLowerCase().includes(q) || entry.summaryEn.toLowerCase().includes(q)) return true
    for (const r of entry.readings) {
      if (
        r.label.toLowerCase().includes(q) ||
        r.gloss.toLowerCase().includes(q) ||
        r.mc.fanqie.toLowerCase().includes(q) ||
        r.mc.status.toLowerCase().includes(q) ||
        r.mc.tupa.toLowerCase().includes(q) ||
        r.mc.baxter.toLowerCase().includes(q) ||
        r.oc.ocm.toLowerCase().includes(q) ||
        r.oc.bs.toLowerCase().includes(q) ||
        r.oc.zz.toLowerCase().includes(q)
      ) {
        return true
      }
      if (Object.values(r.dialects).some(v => v && v.toLowerCase().includes(q))) return true
      if (Object.values(r.sinoxenic).some(v => v && v.toLowerCase().includes(q))) return true
      if (r.dicts.some(d => d.work.toLowerCase().includes(q) || d.quote.toLowerCase().includes(q))) return true
      if (r.corpus.some(c => c.source.toLowerCase().includes(q) || c.text.toLowerCase().includes(q) || (c.note && c.note.toLowerCase().includes(q)))) {
        return true
      }
    }
    return false
  })
}
