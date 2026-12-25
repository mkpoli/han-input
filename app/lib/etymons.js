/** @typedef {import('../../scripts/sources/etymons.mjs').EtymonEntry} EtymonEntry */
/** @typedef {'vi' | 'za'} Lang */
/** @typedef {{ lang: Lang | '', text: string }} Filters */

/** @type {Promise<EtymonEntry[]> | undefined} */
let pending
/** The etymon table, fetched when the page first needs it. */
export const loadEtymons = () => (pending ??= import('../../data/etymons.json')
  .then(file => /** @type {EtymonEntry[]} */ (/** @type {unknown} */ (file.default.entries)))
  .catch(error => { pending = undefined; throw error }))

/** @param {string} query @returns {Filters} */
export function etymonFilters(query) {
  const [, lang = '', text] = /^(?:lang:(vi|za)(?: |$))?(.*)$/su.exec(query) ?? ['', '', query]
  return { lang: /** @type {Lang | ''} */ (lang), text }
}

/** @param {Filters} filters */
export const etymonQuery = ({ lang, text }) => [lang && `lang:${lang}`, text].filter(Boolean).join(' ')

/** @param {string} text */
const plain = text => text.normalize('NFC').toLowerCase()
/** Without tone and vowel marks, so an unmarked query finds every spelling. @param {string} text */
const bare = text => plain(text).normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')

/**
 * How well a row answers one search term, or 0. A Han character matches the written forms and the
 * etymon; a spelling matches from its start; a word of the gloss matches whole.
 * @param {EtymonEntry} row @param {string} term @returns {number}
 */
function score(row, term) {
  if (/\p{Script=Han}/u.test(term)) {
    if (row.chars.includes(term)) return 5
    return row.etymon === term || row.alt?.includes(term) ? 4 : 0
  }
  const asked = plain(term), word = plain(row.word)
  if (word === asked) return 5
  const unmarked = bare(term) === asked
  if (unmarked && bare(word) === asked) return 4
  if (unmarked ? bare(word).startsWith(asked) : word.startsWith(asked)) return 2
  return plain(row.gloss).split(/[^\p{L}\p{N}]+/u).includes(asked) ? 3 : 0
}

/** Rows that answer every term, best first. @param {EtymonEntry[]} rows @param {Filters} filters */
export function findEtymons(rows, { lang, text }) {
  const terms = text.trim().split(/\s+/).filter(Boolean)
    // Characters typed together are separate questions of the same row.
    .flatMap(term => /^\p{Script=Han}+$/u.test(term) ? [...term] : [term])
  return rows.filter(row => !lang || row.lang === lang)
    .map(row => ({ row, scores: terms.map(term => score(row, term)) }))
    .filter(({ scores }) => scores.every(value => value > 0))
    .map(({ row, scores }) => ({ row, total: scores.reduce((sum, value) => sum + value, 0) }))
    .sort((a, b) => b.total - a.total)
    .map(({ row }) => row)
}

/** The Wiktionary entry a row was read from. @param {EtymonEntry} row */
export const wiktionaryUrl = ({ word, lang }) => `https://en.wiktionary.org/wiki/${encodeURIComponent(word)}#${lang === 'vi' ? 'Vietnamese' : 'Zhuang'}`
/** @param {string} id */
export const woldUrl = id => `https://wold.clld.org/word/${id}`
