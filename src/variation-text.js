// The variation sequences of a running text: which it holds, and the text with one of them changed or taken out.

const SEQUENCE = /(\p{Ideographic})([\uFE00-\uFE0F\u{E0100}-\u{E01EF}]*)/gu

/** @param {string} selectors the first selector counts, since a character takes one */
const codeOf = selectors => selectors ? /** @type {number} */ (selectors.codePointAt(0)).toString(16).toUpperCase() : ''

/**
 * The Han characters of a text with the selector each stands with, in the order they first occur.
 * `at` is the place of the first occurrence among the Han characters, which a change of selector leaves as it is.
 * @param {string} text @returns {{ char: string, vs: string, count: number, at: number }[]}
 */
export function textSequences(text) {
  /** @type {Map<string, { char: string, vs: string, count: number, at: number }>} */
  const found = new Map()
  let at = 0
  for (const [, char, selectors] of text.matchAll(SEQUENCE)) {
    const vs = codeOf(selectors)
    const held = found.get(char + vs)
    if (held) held.count++
    else found.set(char + vs, { char, vs, count: 1, at })
    at++
  }
  return [...found.values()]
}

/**
 * The text with every occurrence of one sequence given another selector, or none. Other sequences of the character stay.
 * @param {string} text @param {string} char @param {string} from the selector now, '' for none @param {string} to
 */
export function changeSelector(text, char, from, to) {
  return text.replace(SEQUENCE, (whole, base, selectors) => base !== char || codeOf(selectors) !== from
    ? whole : to ? base + String.fromCodePoint(parseInt(to, 16)) : base)
}

/** The text without the selectors of its Han characters; those of emoji and other scripts stay. @param {string} text */
export const stripSelectors = text => text.replace(SEQUENCE, '$1')
