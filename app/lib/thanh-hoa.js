/** @typedef {{ src: string, w: number, h: number }} Cut A cut of the print, black on clear, under `/thanh-hoa/`. */
/** @typedef {{ id: string, leaf: string, page: string, local: Cut, gloss?: Cut, vi: string[], zh: string[] }} Song
 * `local` is the text in the local speech, `gloss` the book's own 譯 into Vietnamese, `vi` the 1973 edition's Quốc Ngữ. */
/** @typedef {{ zh: string, vi: string, read?: string, song?: number, page?: string, local: Spelling, gloss: Spelling }} Word
 * `local` is the word in the local speech, `gloss` the Vietnamese beside it. */
/** @typedef {{ print?: number, hand?: number, form?: string, unsure?: boolean, handForm?: string, handUnsure?: boolean }} Spelling
 * `print` and `hand` are cells on the sheet, from the print and from the manuscript. `form` is the encoded character of the print, or its components where it has none; `handForm` records the manuscript's character when it differs from the print. */
/** @typedef {{ id: string, han: string, vi: string, songs: Song[], note?: Song, words: Word[], sheet: Cut }} District */

export const CELL = 100

/** Where a cell stands on the sheet, in CSS percentages. @param {Cut} sheet @param {number} n */
export function cellAt(sheet, n) {
  const across = sheet.w / CELL, down = sheet.h / CELL
  const x = across > 1 ? n % across / (across - 1) : 0, y = down > 1 ? Math.floor(n / across) / (down - 1) : 0
  return { size: `${across * 100}% ${down * 100}%`, position: `${+(x * 100).toFixed(4)}% ${+(y * 100).toFixed(4)}%` }
}

/** The words of a district by song, or by page where the book glosses them. @param {Word[]} words */
export function wordGroups(words) {
  /** @type {{ key: string, song?: number, page?: string, words: (Word & { index: number })[] }[]} */
  const groups = []
  for (let i = 0; i < words.length; i++) {
    const word = words[i]
    const key = `${word.song ?? ''}/${word.page ?? ''}`
    if (groups.at(-1)?.key !== key) groups.push({ key, song: word.song, page: word.page, words: [] })
    groups.at(-1)?.words.push({ ...word, index: i + 1 })
  }
  return groups
}

/** @type {Promise<District[]> | undefined} */
let pending
export const loadThanhHoa = () => (pending ??= import('../../data/thanh-hoa.json')
  .then(file => /** @type {District[]} */ (/** @type {unknown} */ (file.default)))
  .catch(error => { pending = undefined; throw error }))
