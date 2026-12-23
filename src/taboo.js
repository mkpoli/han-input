// Pure helpers for the historical taboo-character (避諱字) reference table.

/**
 * @typedef {'jin' | 'tang' | 'five-dynasties' | 'song' | 'liao' | 'qing' | 'sage' | 'goryeo' | 'joseon' | 'vietnam-tran' | 'vietnam-le' | 'vietnam-mac' | 'vietnam-nguyen' | 'vietnam-new-nguyen' | 'japan-edo' | 'japan-meiji' | 'ryukyu-sho2'} TabooDynasty
 * @typedef {'stroke-omission' | 'component-omission' | 'component-substitution' | 'substitution' | 'blank'} TabooKind
 * @typedef {'primary' | 'secondary' | 'inferred'} TabooEvidenceTier
 * @typedef {'kaishu' | 'lishu' | 'zhuanshu'} TabooScript
 *
 * @typedef {{
 *   id: string,
 *   dynasty?: string,
 *   dynastyEn?: string,
 *   author?: string,
 *   authorEn?: string,
 *   work: string,
 *   workEn: string,
 *   edition?: string,
 *   editionEn?: string,
 *   publisher?: string,
 *   publisherEn?: string,
 *   year?: string,
 *   pages?: string,
 *   url?: string,
 * }} TabooSource
 *
 * @typedef {{
 *   id: string,
 *   char: string,
 *   tabooForm: string,
 *   altForms?: string[],
 *   ids?: string,
 *   formIds?: Record<string, string>,
 *   ivd?: string,
 *   evidence?: TabooEvidenceTier,
 *   script?: TabooScript,
 *   witnessImg?: string,
 *   dynasty: TabooDynasty,
 *   ruler: string,
 *   rulerEn: string,
 *   kind: TabooKind,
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

export const TABOO_KINDS = /** @type {const} */ ([
  'stroke-omission',
  'component-omission',
  'component-substitution',
  'substitution',
  'blank',
])
export const TABOO_EVIDENCE_TIERS = /** @type {const} */ (['primary', 'secondary', 'inferred'])
export const TABOO_SCRIPTS = /** @type {const} */ (['kaishu', 'lishu', 'zhuanshu'])

export const TABOO_DYNASTY_GROUPS = /** @type {const} */ ([
  { id: 'china', dynasties: ['jin', 'tang', 'five-dynasties', 'song', 'liao', 'qing'] },
  { id: 'sage', dynasties: ['sage'] },
  { id: 'korea', dynasties: ['goryeo', 'joseon'] },
  { id: 'vietnam', dynasties: ['vietnam-tran', 'vietnam-le', 'vietnam-mac', 'vietnam-nguyen', 'vietnam-new-nguyen'] },
  { id: 'japan', dynasties: ['japan-edo', 'japan-meiji'] },
  { id: 'ryukyu', dynasties: ['ryukyu-sho2'] },
])

export const TABOO_DYNASTIES = /** @type {const} */ ([
  'jin',
  'tang',
  'five-dynasties',
  'song',
  'liao',
  'qing',
  'sage',
  'goryeo',
  'joseon',
  'vietnam-tran',
  'vietnam-le',
  'vietnam-mac',
  'vietnam-nguyen',
  'vietnam-new-nguyen',
  'japan-edo',
  'japan-meiji',
  'ryukyu-sho2',
])

/**
 * Return all encoded Unicode taboo forms for an entry, deduplicated in order.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms'>} entry
 * @returns {string[]}
 */
export function allTabooForms(entry) {
  /** @type {string[]} */
  const out = []
  for (const form of [entry.tabooForm, ...(entry.altForms ?? [])]) {
    if (form && !out.includes(form)) out.push(form)
  }
  return out
}

/**
 * Return the IDS formula paired with a specific encoded taboo form, if any.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms' | 'ids' | 'formIds'>} entry
 * @param {string} form
 * @returns {string}
 */
export function idsForForm(entry, form) {
  const mapped = entry.formIds?.[form]
  if (mapped) return mapped
  const forms = allTabooForms(entry)
  if (forms.length === 1 && form === forms[0] && entry.ids) return entry.ids
  return ''
}

/**
 * Return the entry-level / witness-image IDS when not already displayed on an encoded form.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms' | 'ids' | 'formIds'>} entry
 * @returns {string}
 */
export function witnessIds(entry) {
  if (!entry.ids) return ''
  const forms = allTabooForms(entry)
  if (forms.length === 0) return entry.ids
  if (forms.some(f => idsForForm(entry, f) === entry.ids)) return ''
  return entry.ids
}

/**
 * Group entries by encoded taboo form to surface many-to-many reuse across dynasties/rulers.
 * @param {readonly TabooEntry[]} entries
 * @returns {Map<string, TabooEntry[]>}
 */
export function entriesByTabooForm(entries) {
  /** @type {Map<string, TabooEntry[]>} */
  const map = new Map()
  for (const entry of entries) {
    for (const form of allTabooForms(entry)) {
      const list = map.get(form)
      if (list) list.push(entry)
      else map.set(form, [entry])
    }
  }
  return map
}

/**
 * Return other entries that share at least one encoded taboo form with `entry`.
 * @param {TabooEntry} entry
 * @param {ReadonlyMap<string, TabooEntry[]>} byForm
 * @returns {TabooEntry[]}
 */
export function sharedFormPeers(entry, byForm) {
  /** @type {TabooEntry[]} */
  const peers = []
  const seen = new Set([entry.id])
  for (const form of allTabooForms(entry)) {
    for (const other of byForm.get(form) ?? []) {
      if (!seen.has(other.id)) {
        seen.add(other.id)
        peers.push(other)
      }
    }
  }
  return peers
}

/**
 * Whether `cp` is a Unicode Variation Selector (SVS U+FE00..U+FE0F or IVS U+E0100..U+E01EF).
 * @param {number} cp
 */
export function isVariationSelector(cp) {
  return (cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef)
}

/**
 * Whether `glyph` is a single Unicode scalar or a base scalar + Variation Selector (IVD/SVS).
 * @param {string} glyph
 */
export function isTabooGlyph(glyph) {
  const chars = [...glyph]
  if (chars.length === 1) return !isVariationSelector(chars[0].codePointAt(0) ?? 0)
  if (chars.length === 2) {
    const base = chars[0].codePointAt(0) ?? 0
    const vs = chars[1].codePointAt(0) ?? 0
    return !isVariationSelector(base) && isVariationSelector(vs)
  }
  return false
}

/**
 * Format a single character or IVD/SVS sequence as `U+XXXX` (space-separated for sequences).
 * @param {string} ch
 * @returns {string}
 */
export function codePointHex(ch) {
  if (!ch) return ''
  return [...ch]
    .map(c => {
      const cp = c.codePointAt(0)
      return cp === undefined ? '' : `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
    })
    .filter(Boolean)
    .join(' ')
}

/**
 * Whether `entry` has an encoded Ideographic Variation Selector (IVS, U+E0100..U+E01EF) sequence.
 * @param {Pick<TabooEntry, 'tabooForm' | 'altForms'>} entry
 * @returns {boolean}
 */
export function hasIvdForm(entry) {
  return allTabooForms(entry).some(f =>
    [...f].some(c => {
      const cp = c.codePointAt(0) ?? 0
      return cp >= 0xe0100 && cp <= 0xe01ef
    }),
  )
}

/**
 * Format a structured `TabooSource` into a readable bibliographic string.
 * @param {TabooSource} src
 * @param {boolean} [isEnglish]
 * @returns {string}
 */
export function formatTabooSource(src, isEnglish = false) {
  if (isEnglish) {
    const creator = [src.authorEn ?? src.author, src.dynastyEn ? `(${src.dynastyEn})` : ''].filter(Boolean).join(' ')
    const details = [src.editionEn ?? src.edition, src.publisherEn ?? src.publisher, src.year, src.pages].filter(Boolean).join(', ')
    const head = [creator, src.workEn].filter(Boolean).join(', ')
    return details ? `${head} (${details})` : head
  }
  const creator = [src.dynasty, src.author].filter(Boolean).join('・')
  const details = [src.edition, src.publisher, src.year, src.pages].filter(Boolean).join('，')
  const head = `${creator}《${src.work}》`
  return details ? `${head}（${details}）` : head
}

/**
 * Collect searchable lowercase text from all structured fields of a `TabooSource`.
 * @param {TabooSource | undefined} src
 * @returns {string}
 */
function sourceSearchText(src) {
  if (!src) return ''
  return [
    src.dynasty,
    src.dynastyEn,
    src.author,
    src.authorEn,
    src.work,
    src.workEn,
    src.edition,
    src.editionEn,
    src.publisher,
    src.publisherEn,
    src.year,
    src.pages,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()
}

/**
 * Filter taboo-character entries by search query, dynasty, taboo method, and witness/form filter.
 * @param {readonly TabooEntry[]} entries
 * @param {{ query?: string, dynasty?: string, kind?: string, filter?: 'all' | 'encoded' | 'ivd' | 'witness', sourcesById?: ReadonlyMap<string, TabooSource> }} [opts]
 * @returns {TabooEntry[]}
 */
export function filterTabooEntries(entries, { query = '', dynasty = 'all', kind = 'all', filter = 'all', sourcesById } = {}) {
  const q = query.trim().toLowerCase()
  const qHex = q.replace(/^u\+/, '')
  return entries.filter(entry => {
    const forms = allTabooForms(entry)
    if (dynasty !== 'all' && entry.dynasty !== dynasty) return false
    if (kind !== 'all' && entry.kind !== kind) return false
    if (filter === 'encoded' && !forms.length) return false
    if (filter === 'ivd' && !hasIvdForm(entry)) return false
    if (filter === 'witness' && !entry.witnessImg) return false
    if (!q) return true
    const charHex = codePointHex(entry.char).slice(2).toLowerCase()
    const formHexes = forms.flatMap(f =>
      [...f].map(c => (c.codePointAt(0)?.toString(16).padStart(4, '0') ?? '').toLowerCase()),
    )
    const srcText = sourceSearchText(sourcesById?.get(entry.sourceId))
    return (
      entry.char.includes(query.trim()) ||
      forms.some(f => f.includes(query.trim())) ||
      (entry.ids?.includes(query.trim()) ?? false) ||
      Object.values(entry.formIds ?? {}).some(v => v.includes(query.trim())) ||
      (entry.ivd?.toLowerCase().includes(q) ?? false) ||
      entry.related.some(ch => ch.includes(query.trim())) ||
      entry.ruler.toLowerCase().includes(q) ||
      entry.rulerEn.toLowerCase().includes(q) ||
      entry.omissionZh.toLowerCase().includes(q) ||
      entry.omissionEn.toLowerCase().includes(q) ||
      entry.citation.toLowerCase().includes(q) ||
      srcText.includes(q) ||
      (qHex && (charHex.includes(qHex) || formHexes.some(h => h && h.includes(qHex))))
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

/**
 * Count entries per taboo method.
 * @param {readonly TabooEntry[]} entries
 * @returns {Map<string, number>}
 */
export function countByKind(entries) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const entry of entries) {
    counts.set(entry.kind, (counts.get(entry.kind) ?? 0) + 1)
  }
  return counts
}
