// Kangxi 214 radicals and curated independent split radicals (allographs and compound sub-radicals).

/** The 214 Kangxi radical code points (U+2F00..U+2FD5). */
export const KANGXI_RADICALS = Array.from({ length: 214 }, (_, i) => String.fromCodePoint(0x2F00 + i))

/**
 * @typedef {{
 *   id: string,
 *   parent: number,
 *   glyph: string,
 *   parts: readonly string[],
 *   strokes: number,
 *   kind: 'compound' | 'allograph',
 * }} SplitRadical
 */

/**
 * Curated split radicals that can be browsed independently from their Kangxi parent.
 * - `compound`: semantic or structural sub-radicals (e.g. 男 from 田, 林 from 木, 炎 from 火)
 * - `allograph`: positional or simplified radical forms (e.g. 忄 from 心, 氵 from 水, 灬 from 火)
 *
 * @type {readonly SplitRadical[]}
 */
export const SPLIT_RADICALS = Object.freeze([
  // Compound sub-radicals
  { id: '102.男', parent: 102, glyph: '男', parts: ['男'], strokes: 7, kind: 'compound' },
  { id: '102.由', parent: 102, glyph: '由', parts: ['由'], strokes: 5, kind: 'compound' },
  { id: '102.甲', parent: 102, glyph: '甲', parts: ['甲'], strokes: 5, kind: 'compound' },
  { id: '102.申', parent: 102, glyph: '申', parts: ['申'], strokes: 5, kind: 'compound' },
  { id: '102.番', parent: 102, glyph: '番', parts: ['番'], strokes: 12, kind: 'compound' },
  { id: '75.林', parent: 75, glyph: '林', parts: ['林'], strokes: 8, kind: 'compound' },
  { id: '75.束', parent: 75, glyph: '束', parts: ['束'], strokes: 7, kind: 'compound' },
  { id: '75.果', parent: 75, glyph: '果', parts: ['果'], strokes: 8, kind: 'compound' },
  { id: '30.吅', parent: 30, glyph: '吅', parts: ['吅'], strokes: 6, kind: 'compound' },
  { id: '30.古', parent: 30, glyph: '古', parts: ['古'], strokes: 5, kind: 'compound' },
  { id: '30.品', parent: 30, glyph: '品', parts: ['品'], strokes: 9, kind: 'compound' },
  { id: '30.㗊', parent: 30, glyph: '㗊', parts: ['㗊'], strokes: 12, kind: 'compound' },
  { id: '10.光', parent: 10, glyph: '光', parts: ['光'], strokes: 6, kind: 'compound' },
  { id: '10.先', parent: 10, glyph: '先', parts: ['先'], strokes: 6, kind: 'compound' },
  { id: '10.克', parent: 10, glyph: '克', parts: ['克'], strokes: 7, kind: 'compound' },
  { id: '40.𪧇', parent: 40, glyph: '𪧇', parts: ['𪧇'], strokes: 7, kind: 'compound' },
  { id: '44.尾', parent: 44, glyph: '尾', parts: ['尾'], strokes: 7, kind: 'compound' },
  { id: '86.炎', parent: 86, glyph: '炎', parts: ['炎'], strokes: 8, kind: 'compound' },
  { id: '72.旦', parent: 72, glyph: '旦', parts: ['旦'], strokes: 5, kind: 'compound' },
  { id: '32.坐', parent: 32, glyph: '坐', parts: ['坐'], strokes: 7, kind: 'compound' },

  // Allograph / positional splits
  { id: '9.亻', parent: 9, glyph: '亻', parts: ['亻'], strokes: 2, kind: 'allograph' },
  { id: '9.𠆢', parent: 9, glyph: '𠆢', parts: ['𠆢'], strokes: 2, kind: 'allograph' },
  { id: '18.刂', parent: 18, glyph: '刂', parts: ['刂'], strokes: 2, kind: 'allograph' },
  { id: '61.忄', parent: 61, glyph: '忄', parts: ['忄'], strokes: 3, kind: 'allograph' },
  { id: '64.扌', parent: 64, glyph: '扌', parts: ['扌'], strokes: 3, kind: 'allograph' },
  { id: '66.攵', parent: 66, glyph: '攵', parts: ['攵'], strokes: 4, kind: 'allograph' },
  { id: '85.氵', parent: 85, glyph: '氵', parts: ['氵'], strokes: 3, kind: 'allograph' },
  { id: '86.灬', parent: 86, glyph: '灬', parts: ['灬'], strokes: 4, kind: 'allograph' },
  { id: '94.犭', parent: 94, glyph: '犭', parts: ['犭'], strokes: 3, kind: 'allograph' },
  { id: '96.王', parent: 96, glyph: '王', parts: ['王'], strokes: 4, kind: 'allograph' },
  { id: '113.礻', parent: 113, glyph: '礻', parts: ['礻'], strokes: 4, kind: 'allograph' },
  { id: '120.糹', parent: 120, glyph: '糹', parts: ['糹'], strokes: 6, kind: 'allograph' },
  { id: '120.纟', parent: 120, glyph: '纟', parts: ['纟'], strokes: 3, kind: 'allograph' },
  { id: '122.罒', parent: 122, glyph: '罒', parts: ['罒'], strokes: 5, kind: 'allograph' },
  { id: '140.艹', parent: 140, glyph: '艹', parts: ['艹'], strokes: 3, kind: 'allograph' },
  { id: '145.衤', parent: 145, glyph: '衤', parts: ['衤'], strokes: 5, kind: 'allograph' },
  { id: '149.讠', parent: 149, glyph: '讠', parts: ['讠'], strokes: 2, kind: 'allograph' },
  { id: '167.釒', parent: 167, glyph: '釒', parts: ['釒'], strokes: 8, kind: 'allograph' },
  { id: '167.钅', parent: 167, glyph: '钅', parts: ['钅'], strokes: 5, kind: 'allograph' },
  { id: '184.飠', parent: 184, glyph: '飠', parts: ['飠'], strokes: 8, kind: 'allograph' },
  { id: '184.饣', parent: 184, glyph: '饣', parts: ['饣'], strokes: 3, kind: 'allograph' },
])

/** @type {Map<number, SplitRadical[]>} */
const splitsByParent = new Map()
for (const entry of SPLIT_RADICALS) {
  const list = splitsByParent.get(entry.parent)
  if (list) list.push(entry)
  else splitsByParent.set(entry.parent, [entry])
}

/**
 * The split radicals with the wiki's decisions applied: a published character joins the compound
 * splits, or a listed one goes back under its Kangxi radical.
 * @param {readonly import('./wiki.js').Revision[]} heads
 * @param {(glyph: string) => number} strokesOf
 * @returns {readonly SplitRadical[]}
 */
export function withRadicalRevisions(heads, strokesOf) {
  const list = [...SPLIT_RADICALS]
  for (const { action, data } of heads) {
    if (action === 'suggest' || action === 'remove' || data?.kind !== 'radical') continue
    const { parent, glyph, split } = data
    const id = `${parent}.${glyph}`
    const at = list.findIndex(entry => entry.id === id)
    if (!split) {
      if (at >= 0) list.splice(at, 1)
    } else if (at < 0) {
      list.push({ id, parent, glyph, parts: [glyph], strokes: strokesOf(glyph), kind: 'compound' })
    }
  }
  return list
}

/**
 * @param {number} radical 1-based Kangxi radical index
 * @param {readonly SplitRadical[]} [splits]
 * @returns {readonly SplitRadical[]}
 */
export function splitsForRadical(radical, splits) {
  return splits ? splits.filter(entry => entry.parent === radical) : splitsByParent.get(radical) ?? []
}

/** @param {number} radical @param {readonly SplitRadical[]} [splits] @returns {boolean} */
export function hasSplitRadicals(radical, splits) {
  return splitsForRadical(radical, splits).length > 0
}

/** @param {number} radical @param {string} glyph @param {readonly SplitRadical[]} [splits] @returns {SplitRadical | null} */
export function findSplitRadical(radical, glyph, splits) {
  if (!glyph) return null
  return splitsForRadical(radical, splits).find(entry => entry.glyph === glyph) ?? null
}

/**
 * Parse `/radicals?q=` query strings:
 * - `"102"` -> Kangxi radical 102
 * - `"102.男"` -> split radical 男 under Kangxi radical 102
 * - `"102.男:all"` -> compound split radical 男 across all Kangxi radicals
 * - `"102.-"` -> Kangxi radical 102 excluding its split radicals
 * - optional `+<component>` suffix to filter by a secondary IDS component (e.g. `"85.氵+木"`, `"140+日"`)
 *
 * @param {string} q
 * @param {readonly SplitRadical[]} [splits]
 * @returns {{ radical: number, split: SplitRadical | null, remainder: boolean, allRadicals: boolean, filter: string }}
 */
export function parseRadicalQuery(q, splits) {
  if (!q) return { radical: 0, split: null, remainder: false, allRadicals: false, filter: '' }
  const trimmed = q.trim()
  const plusIdx = trimmed.indexOf('+')
  const head = plusIdx >= 0 ? trimmed.slice(0, plusIdx) : trimmed
  const rawFilter = plusIdx >= 0 ? trimmed.slice(plusIdx + 1).trim() : ''
  const filter = rawFilter ? ([...rawFilter][0] ?? '') : ''

  const match = /^(\d+)(?:\.(.+))?$/.exec(head)
  if (!match) return { radical: 0, split: null, remainder: false, allRadicals: false, filter: '' }
  const radical = Number(match[1])
  if (!Number.isInteger(radical) || radical < 1 || radical > 214) {
    return { radical: 0, split: null, remainder: false, allRadicals: false, filter: '' }
  }
  const suffix = match[2] ?? ''
  if (!suffix) return { radical, split: null, remainder: false, allRadicals: false, filter }
  if (suffix === '-') return { radical, split: null, remainder: hasSplitRadicals(radical, splits), allRadicals: false, filter }
  const wantsAll = suffix.endsWith(':all')
  const glyph = wantsAll ? suffix.slice(0, -4) : suffix
  const split = findSplitRadical(radical, glyph, splits)
  return {
    radical,
    split,
    remainder: false,
    allRadicals: Boolean(wantsAll && split?.kind === 'compound'),
    filter,
  }
}

/**
 * Format a parsed radical selection back into a `/radicals?q=` string.
 * @param {{ radical: number, split?: SplitRadical | null, remainder?: boolean, allRadicals?: boolean, filter?: string }} state
 * @param {readonly SplitRadical[]} [splits]
 * @returns {string}
 */
export function formatRadicalQuery({ radical, split = null, remainder = false, allRadicals = false, filter = '' }, splits) {
  if (!radical || radical < 1 || radical > 214) return ''
  let base = String(radical)
  if (split) {
    base = split.id
    if (allRadicals && split.kind === 'compound') base += ':all'
  } else if (remainder && hasSplitRadicals(radical, splits)) {
    base += '.-'
  }
  const cleanFilter = filter ? ([...filter.trim()][0] ?? '') : ''
  return cleanFilter ? `${base}+${cleanFilter}` : base
}

/**
 * Group characters of a Kangxi radical (or one of its split sub-radicals / remainder)
 * by residual stroke count, optionally intersected with a secondary component filter.
 *
 * @param {Map<string, { strokes: number, radical: string }>} rows
 * @param {number} radical
 * @param {{
 *   split?: SplitRadical | null,
 *   memberSet?: ReadonlySet<string> | null,
 *   excludeSet?: ReadonlySet<string> | null,
 *   allRadicals?: boolean,
 *   filterGlyph?: string,
 *   filterSet?: ReadonlySet<string> | null,
 * }} [options]
 * @returns {[number, string[]][]}
 */
export function groupByResidualStrokes(rows, radical, options = {}) {
  if (!radical || radical < 1 || radical > 214) return []
  const { split = null, memberSet = null, excludeSet = null, allRadicals = false, filterGlyph = '', filterSet = null } = options
  const crossRadical = Boolean(split?.kind === 'compound' && allRadicals)
  /** @type {Map<number, string[]>} */
  const byRest = new Map()
  for (const [char, row] of rows) {
    if (!row.radical) continue
    const [radPart, restPart] = row.radical.split('.')
    if (!crossRadical && parseInt(radPart, 10) !== radical) continue
    if (split) {
      if (char !== split.glyph && !memberSet?.has(char)) continue
    } else if (excludeSet) {
      if (excludeSet.has(char)) continue
    }
    if (filterGlyph) {
      if (char !== filterGlyph && !filterSet?.has(char)) continue
    }
    let key = parseInt(restPart, 10) || 0
    if (split?.kind === 'compound' && row.strokes > 0) {
      key = Math.max(0, row.strokes - split.strokes)
    }
    const list = byRest.get(key)
    if (list) list.push(char)
    else byRest.set(key, [char])
  }
  return [...byRest].sort((a, b) => a[0] - b[0])
}
