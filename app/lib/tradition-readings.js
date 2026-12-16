import { fold } from '../../src/fold.js'

/** @typedef {Pick<import('./data.js').SchemeRow, 'chars'|'code'|'folded'>} ReadingRow */

/** Preserve the first occurrence of each character and the spellings in the table.
 * @param {ReadingRow[]} rows */
function collect(rows) {
  /** @type {Map<string,string>} */
  const notes = new Map()
  for (const { code, chars } of rows) {
    for (const char of chars) {
      const previous = notes.get(char)
      if (!previous) notes.set(char, code)
      else if (code && !previous.split(' · ').includes(code)) notes.set(char, previous + ' · ' + code)
    }
  }
  return { chars:[...notes.keys()], notes }
}

/** @param {ReadingRow[]} rows */
export function indexReadings(rows) {
  // The Rime-Hannom table has inline comments and a dash for missing readings.
  // Allow d for đ as in the traditions list, keeping the source spelling visible.
  const index = rows.map(row => {
    const code = row.code === '-' ? '' : row.code.split('#', 1)[0].trim()
    const key = code === row.code ? row.folded : fold(code)
    return { chars:row.chars, code, folded:key.replaceAll('đ', 'd') }
  })
  const all = collect(index)
  return (/** @type {string} */ input) => {
    const query = input.trim()
    if (!query) return all
    const chars = [...new Set([...query].filter(char => all.notes.has(char)))]
    if (chars.length) return { chars, notes:all.notes }

    const needle = fold(query).replaceAll('đ', 'd')
    if (!needle) return collect([])
    // The loader orders shorter keys first. Prefer an exact spelling to
    // another reading with the same normalized key.
    const exact = []
    const related = []
    for (const row of index) {
      if (row.code === query) exact.push(row)
      else if (row.folded.startsWith(needle)) related.push(row)
    }
    return collect([...exact, ...related])
  }
}
