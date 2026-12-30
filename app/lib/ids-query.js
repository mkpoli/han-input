// Pure helpers for identifying IDS (ideographic description sequence) search terms
// without pulling Vite ?url data imports into unit tests.

/** Ideographic Description Characters (U+2FF0–U+2FFF) and stroke subtraction (U+31EF). */
export const IDC_RE = /[\u2FF0-\u2FFF\u31EF]/u
const WILDCARD_RE = /[⬚？?]/u
const NOM_MARK_RE = /([\u{16FF0}\u{16FF1}])$/u

/** @typedef {{ described: ReadonlySet<string>, contains: ReadonlySet<string> }} IdsTermMatch */
/** @typedef {Map<string, IdsTermMatch>} IdsMatchMap */

/** Whether a string contains any IDS operator. @param {string} text */
export const hasIdsOperator = text => IDC_RE.test(text)

/** Splits a trailing Vietnamese Nôm reading mark (U+16FF0 / U+16FF1) from a term. @param {string} term */
export function splitNomMark(term) {
  const match = term.match(NOM_MARK_RE)
  return match ? { base: term.slice(0, -match[0].length), mark: match[1] } : { base: term, mark: '' }
}

/** Returns unique whitespace/punctuation-delimited query tokens that contain an IDS operator (with any trailing Nôm mark stripped). @param {string} text */
export const idsQueryTerms = text => [...new Set(
  text.split(/[\s,，、;；]+/u)
    .filter(term => Boolean(term) && hasIdsOperator(term))
    .map(term => splitNomMark(term).base),
)]

/** Whether an unencoded IDS string matches an IDS query term, supporting ⬚ / ? / ？ wildcards.
 * @param {string} idsText @param {string} queryTerm */
export function matchesIdsText(idsText, queryTerm) {
  if (!WILDCARD_RE.test(queryTerm)) return idsText.includes(queryTerm)
  const pattern = queryTerm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[⬚？?]/gu, '.+')
  return new RegExp(pattern, 'u').test(idsText)
}
