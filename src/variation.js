// The table of variation sequences: what a query asks for, which characters a filter keeps, and how
// the forms of one character are named, grouped and folded. scripts/build_variation_sequences.py builds the data.

/** @typedef {'font' | 'glyphwiki' | 'description'} Ground why two sequences count as the same */
/** @typedef {'noto-jp' | 'noto-kr' | 'ipamj' | 'glyphwiki' | 'nomnatong'} Witness */
/** @typedef {{ vs: string, font: [Witness, number], registered?: 1, plain?: Witness[] }} OwnSequence a sequence a font assigns itself */
/** @typedef {{ id: Witness, name: string, version: string, sequences: number, unregistered: number, chars: string }} OwnFont */
/**
 * @typedef {{ vs: string, in: [number, string][], wiki?: number, glyph?: string, dump?: 1, font?: [Witness, number],
 *   ids?: string, loose?: 1, same?: Partial<Record<Ground, number[]>>, plain?: Witness[] }} Sequence
 */
/** @typedef {{ outlines: string[], chars: Record<string, { plain: number | null, sequences: Sequence[], own?: OwnSequence[] }> }} Block */
/** @typedef {[char: string, sequences: number, forms: number, counts: number[]]} IndexRow `counts` holds how many sequences each collection of the index registers */
/**
 * @typedef {{ ivd: string, ucd: string, collections: string[], chars: IndexRow[], fonts: OwnFont[],
 *   counts: { sequences: number, characters: number, registrations: number, forms: number, glyphwiki: number, font: number,
 *     without: number, shared: number, plain: number, same: Record<Ground, [sequences: number, groups: number]> } }} Index
 */

/**
 * The rows of the index with the characters only a font has sequences of, which count none and no form.
 * @param {Index} index @returns {IndexRow[]}
 */
export function withOwn(index) {
  const known = new Set(index.chars.map(([char]) => char))
  const added = new Set(index.fonts.flatMap(({ chars }) => [...chars]).filter(char => !known.has(char)))
  return [...index.chars, ...[...added].map(char => /** @type {IndexRow} */ ([char, 0, 0, index.collections.map(() => 0)]))]
    .sort((a, b) => (a[0].codePointAt(0) ?? 0) - (b[0].codePointAt(0) ?? 0))
}

/** @param {string} char */
export const blockOf = char => ((char.codePointAt(0) ?? 0) >> 8).toString(16)

/** The names of what a form is drawn from. @type {Record<Witness, string>} */
export const WITNESS_NAMES = { 'noto-jp': 'Noto Serif CJK JP', 'noto-kr': 'Noto Serif CJK KR', ipamj: 'IPAmj Mincho', glyphwiki: 'GlyphWiki', nomnatong: 'Nom Na Tong' }

/** The number a selector is called by: U+FE00 is VS1 and U+E0100 VS17. @param {string} code */
export function selectorNumber(code) {
  const point = parseInt(code, 16)
  return point >= 0xE0100 ? point - 0xE0100 + 17 : point - 0xFE00 + 1
}

/** @param {string} char @param {string} code */
export const withSelector = (char, code) => char + String.fromCodePoint(parseInt(code, 16))

/** @param {number} point */
const isSelector = point => (point >= 0xFE00 && point <= 0xFE0F) || (point >= 0xE0100 && point <= 0xE01EF)

const PART = 'part:'
const IDEOGRAPH = /[\p{Ideographic}\u2E80-\u2FDF\u31C0-\u31EF]/u

/**
 * What a query asks for: characters typed or given by code point, or the characters holding a part.
 * @param {string} query @returns {{ chars: string[], part: string }}
 */
export function parseQuery(query) {
  const text = query.trim()
  if (text.startsWith(PART)) return { chars: [], part: [...text.slice(PART.length)].filter(char => IDEOGRAPH.test(char)).at(-1) ?? '' }
  /** @type {string[]} */
  const chars = []
  const rest = text.replace(/(?:U\+|&#x|\\u\{?)([0-9A-F]{4,6})[;}]?/gi, (_, hex) => {
    const point = parseInt(hex, 16)
    return point <= 0x10FFFF && (point < 0xD800 || point > 0xDFFF) ? String.fromCodePoint(point) : ''
  })
  for (const char of /^[0-9A-F]{4,5}$/i.test(rest) ? String.fromCodePoint(parseInt(rest, 16)) : rest) {
    if (/\p{Ideographic}/u.test(char) && !isSelector(char.codePointAt(0) ?? 0) && !chars.includes(char)) chars.push(char)
  }
  return { chars, part: '' }
}

/** The text of a query without the mark of a part search. @param {string} query */
export const queryText = query => query.trimStart().startsWith(PART) ? query.trimStart().slice(PART.length) : query

/** @param {string} char */
export const partQuery = char => PART + char

/** @typedef {'differ' | 'more' | 'fewer'} Relation how the count of the first collection stands to that of the second */
/** @typedef {{ a: number, b: number, relation: Relation, both?: boolean }} Comparison `both` leaves out characters one of the two has no sequence of */

/** @param {number[]} counts @param {Comparison} comparison */
export function countsCompare(counts, { a, b, relation, both = false }) {
  const first = counts[a] ?? 0, second = counts[b] ?? 0
  if (both && !(first && second)) return false
  return relation === 'more' ? first > second : relation === 'fewer' ? first < second : first !== second
}

/** The short names of the collections; the others go by their own. @type {Record<string, string>} */
export const SHORT_NAMES = { 'Adobe-Japan1': 'AJ1', 'Hanyo-Denshi': 'HD', Moji_Joho: 'MJ' }

/**
 * @typedef {{ chars?: string[], part?: ReadonlySet<string> | null, collection?: number, radical?: number, strokes?: number, forms?: number, own?: ReadonlySet<string> | null, compare?: Comparison | null }} Filter
 * `own` keeps the characters a font has sequences of; without it a character of no registered sequence shows only when typed.
 * `compare` keeps the characters two collections register different numbers of sequences of.
 * `collection` is an index into the list of collections, -1 for all; `forms` the least number of different forms.
 */

/**
 * The characters a filter keeps, in code point order; typed characters keep the order they were typed in.
 * @param {IndexRow[]} rows @param {Filter} filter @param {(char: string) => { strokes: number, radical: string } | undefined} about
 */
export function filterRows(rows, filter, about) {
  const { chars = [], part = null, collection = -1, radical = 0, strokes = 0, forms = 0, own = null, compare = null } = filter
  const kept = rows.filter(([char, sequences, different, counts]) => {
    if (own ? !own.has(char) : !sequences && !chars.length) return false
    if (chars.length && !chars.includes(char)) return false
    if (part && !part.has(char)) return false
    if (collection >= 0 && !counts[collection]) return false
    if (compare && !countsCompare(counts, compare)) return false
    if (different < forms) return false
    if (!radical && !strokes) return true
    const row = about(char)
    return Boolean(row) && (!radical || parseInt(row?.radical ?? '', 10) === radical) && (!strokes || row?.strokes === strokes)
  })
  return chars.length ? kept.sort((a, b) => chars.indexOf(a[0]) - chars.indexOf(b[0])) : kept
}

/** The grounds that make two sequences one form. A shared description is weaker, and folds nothing. */
export const FOLDING = /** @type {const} */ (['font', 'glyphwiki'])

/**
 * The sequences of a character with those of one form behind the first of it.
 * @param {Sequence[]} sequences @returns {{ sequence: Sequence, others: string[] }[]}
 */
export function foldForms(sequences) {
  /** @type {{ held: Sequence[], marks: Set<string> }[]} */
  let forms = []
  for (const sequence of sequences) {
    const marks = new Set(FOLDING.flatMap(ground => (sequence.same?.[ground] ?? []).map(number => `${ground}${number}`)))
    // One sequence can join two forms kept apart until now: by the font to the one, by GlyphWiki to the other.
    const joined = forms.filter(form => [...marks].some(mark => form.marks.has(mark)))
    if (!joined.length) {
      forms.push({ held: [sequence], marks })
      continue
    }
    for (const form of joined) {
      if (form !== joined[0]) joined[0].held.push(...form.held)
      for (const mark of form.marks) marks.add(mark)
    }
    joined[0].held.push(sequence)
    joined[0].marks = marks
    forms = forms.filter(form => form === joined[0] || !joined.includes(form))
  }
  return forms.map(({ held }) => {
    const order = [...held].sort((a, b) => sequences.indexOf(a) - sequences.indexOf(b))
    return { sequence: order[0], others: order.slice(1).map(({ vs }) => vs) }
  })
}

/** @typedef {'all' | 'different' | 'collections'} View the sequences in one run, those of one form folded, or a band for each collection */

/** Collections that stand in one band, as most sequences of the one are registered in the other too. */
const TOGETHER = [['Hanyo-Denshi', 'Moji_Joho']]

/**
 * The sequences of a character in a band for each collection, in the order of the index. A sequence registered in two bands stands in both.
 * @param {Sequence[]} sequences @param {string[]} collections
 * @returns {{ collections: { name: string, count: number }[], sequences: Sequence[] }[]}
 */
export function bandsOf(sequences, collections) {
  const grouped = collections.filter(name => !TOGETHER.some(names => names.indexOf(name) > 0))
    .map(name => TOGETHER.find(names => names[0] === name) ?? [name])
  return grouped.map(names => {
    const places = names.map(name => collections.indexOf(name))
    const held = sequences.filter(sequence => sequence.in.some(([at]) => places.includes(at)))
    return {
      collections: names.map((name, k) => ({ name, count: sequences.filter(sequence => sequence.in.some(([at]) => at === places[k])).length })),
      sequences: held,
    }
  }).filter(band => band.sequences.length)
}

/**
 * The outlines two forms are laid over each other with: of one font where both have it, since two
 * fonts' drawings of one shape differ everywhere.
 * @param {{ wiki: number | null | undefined, font?: Sequence['font'] }} a @param {{ wiki: number | null | undefined, font?: Sequence['font'] }} b
 * @returns {{ witness: Witness, a: number, b: number } | null}
 */
export function comparedOutlines(a, b) {
  if (a.font && b.font && a.font[0] === b.font[0]) return { witness: a.font[0], a: a.font[1], b: b.font[1] }
  if (a.wiki != null && b.wiki != null) return { witness: 'glyphwiki', a: a.wiki, b: b.wiki }
  return null
}

/** Where the registered form of a sequence can be seen: the chart of its collection, or the code chart of its compatibility ideograph.
 * @param {string} edition @param {string} collection @param {string} name */
export function chartUrl(edition, collection, name) {
  if (collection !== 'Standardized') return `https://www.unicode.org/ivd/data/${edition}/IVD_Charts_${collection}.pdf`
  return `https://www.unicode.org/charts/PDF/${parseInt(name.slice(2), 16) >= 0x2F800 ? 'U2F800' : 'UF900'}.pdf`
}
