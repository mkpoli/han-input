/** @typedef {{ src: string, w: number, h: number }} Cut A cut of the print, black on clear, under `/thanh-hoa/`. */
/** @typedef {{ id: string, leaf: string, page: string, local: Cut, gloss?: Cut, vi: string[], zh: string[] }} Song
 * `local` is the text in the local speech, `gloss` the book's own 譯 into Vietnamese, `vi` the 1973 edition's Quốc Ngữ. */
/** @typedef {{ zh: string, vi: string, read?: string, song?: number, page?: string, at: number, by?: number }} Word
 * `at` and `by` are the cells of the local character and of its gloss on the sheet. */
/** @typedef {{ id: string, han: string, vi: string, songs: Song[], note?: Song, words: Word[], sheet: Cut }} District */

export const CELL = 100

/** Where a cell stands on the sheet, in CSS percentages. @param {Cut} sheet @param {number} n */
export function cellAt(sheet, n) {
  const across = sheet.w / CELL, down = sheet.h / CELL
  const x = across > 1 ? n % across / (across - 1) : 0, y = down > 1 ? Math.floor(n / across) / (down - 1) : 0
  return { size: `${across * 100}% ${down * 100}%`, position: `${+(x * 100).toFixed(4)}% ${+(y * 100).toFixed(4)}%` }
}

/** @type {Promise<District[]> | undefined} */
let pending
export const loadThanhHoa = () => (pending ??= import('../../data/thanh-hoa.json')
  .then(file => /** @type {District[]} */ (/** @type {unknown} */ (file.default)))
  .catch(error => { pending = undefined; throw error }))
