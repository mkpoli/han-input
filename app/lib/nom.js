import { wordScore } from './etymons.js'

/** @typedef {{ id: string, title: string, year: string, place: 'image' | 'page', url: string,
 *   edition: string, imprint: string[],
 *   unread?: { copy: string[], source: string, url: string }[] }} NomBook
 * `edition` names the edition in short; `imprint` gives its printer or block-holder, its date as printed and the copy's shelfmark;
 * `unread` lists other editions a source describes, whose spellings are not in the table. */
/** A character without a code has its parts in `ids` instead of `char`. */
/** @typedef {{ char?: string, ids?: string, n: number, head?: string, vol?: number, page?: number,
 *   text?: string, textAt?: { n: number, page?: number } }} NomUse
 * `text` quotes the book's own definition; `textAt` is its place when that is another page. */
/** One attested Nôm spelling in a modern dictionary.
 * @typedef {{ char?: string, ids?: string, pua?: string, variant?: boolean, marker?: string }} NomModernEntry */
/** A word's entry in one modern dictionary.
 * @typedef {{ head: string, entries: NomModernEntry[] }} NomModernUse */
/** @typedef {{ word: string, gloss?: Record<string, string>, uses: Record<string, NomUse>, modern?: Record<string, NomModernUse> }} NomWord */
/** Modern Nôm dictionaries queried via nomfoundation.org.
 * @typedef {{ id: string, title: string, lang: string, by: string, url: string }} NomLookup */
/** @typedef {{ books: NomBook[], lookups: NomLookup[], words: NomWord[] }} NomTable */

/** @type {Promise<NomTable> | undefined} */
let pending
/** The words and the dated books that write them, fetched when the page first needs them. */
export const loadNom = () => (pending ??= import('../../data/nom-words.json')
  .then(file => /** @type {NomTable} */ (/** @type {unknown} */ (file.default)))
  .catch(error => { pending = undefined; throw error }))

/** Words that match any typed spelling or character, best first. @param {NomWord[]} words @param {string} text */
export function findNom(words, text) {
  const terms = text.split(/[\s,，、;；]+/u).filter(Boolean)
    .flatMap(term => term.match(/\p{Script=Han}[\u{16FF0}\u{16FF1}]?|\P{Script=Han}+/gu) ?? [])
  if (!terms.length) return words
  /** @param {NomModernEntry} entry @param {string} term @param {boolean} marked */
  const matchesModern = (entry, term, marked) => marked
    ? entry.char === term
    : entry.char === term || Boolean(entry.char?.startsWith(term)) || Boolean(entry.ids?.includes(term))
  /** @param {NomWord} row @param {string} term */
  const score = (row, term) => {
    if (!/\p{Script=Han}/u.test(term)) return wordScore(row.word, term)
    const marked = /[\u{16FF0}\u{16FF1}]/u.test(term)
    const hit = (!marked && Object.values(row.uses).some(use => use.char === term || use.ids?.includes(term)))
      || Object.values(row.modern ?? {}).some(use => use.entries.some(entry => matchesModern(entry, term, marked)))
    return hit ? 5 : 0
  }
  return words.map(row => ({ row, best: Math.max(...terms.map(term => score(row, term))) }))
    .filter(({ best }) => best > 0)
    .sort((a, b) => b.best - a.best)
    .map(({ row }) => row)
}

/** The page of the scan a spelling was read from. @param {NomBook} book @param {NomUse} use */
export const scanUrl = (book, use) => book.url.replace('{vol}', String(use.vol ?? '')).replace('{n}', String(use.n))
