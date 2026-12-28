/** @typedef {'sense-sound' | 'sense' | 'sound' | 'fanqie' | 'marked-sound' | 'marked-sense' | 'marked-both' | 'sign' | 'loan'} BaiwenKind */
/** @typedef {{ ids: string, short?: true, char?: string, ipa: string, kind: BaiwenKind, sense?: string[], sound?: string[], mark?: string[], zh?: string, hans?: string, word?: string, wordHans?: string, page: number, at: string }} BaiwenEntry
 * One use of one character: `at` is the table and the number of the row in the book. The book prints
 * a `short` one with strokes left out, and `ids` describes it in full. */

/** The ways of making a character, in the order of the book; `loan` is a second use of a made character. */
export const KINDS = /** @type {const} */ (['sense-sound', 'sense', 'sound', 'fanqie', 'marked-sound', 'marked-sense', 'marked-both', 'sign', 'loan'])

/** @type {Promise<BaiwenEntry[]> | undefined} */
let pending
export const loadBaiwen = () => (pending ??= import('../../data/baiwen.json')
  .then(file => /** @type {BaiwenEntry[]} */ (/** @type {unknown} */ (file.default)))
  .catch(error => { pending = undefined; throw error }))

/** A reading as it is typed: tones as plain digits, without the mark under a syllabic v. @param {string} text */
export const plainReading = text => text.normalize('NFD').replace(/\u0329/g, '').normalize('NFC').toLowerCase()
  .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹]/g, digit => String('⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(digit)))

/** The entries every term of the query fits: by reading, meaning, part or character.
 * @param {BaiwenEntry[]} entries @param {string} query @returns {BaiwenEntry[]} */
export function findBaiwen(entries, query) {
  const terms = query.trim().split(/\s+/).filter(Boolean)
  if (!terms.length) return entries
  return entries.filter(entry => terms.every(term => {
    if (term === entry.char || term === entry.ids) return true
    if (/\p{Script=Han}/u.test(term)) return [entry.zh, entry.hans, entry.word, entry.wordHans].some(text => text?.includes(term)) || [...term].every(char => entry.ids.includes(char) || [entry.sense, entry.sound, entry.mark].some(parts => parts?.includes(char)))
    return plainReading(entry.ipa).startsWith(plainReading(term))
  }))
}
