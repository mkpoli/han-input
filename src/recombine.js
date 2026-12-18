// The parts of a few characters, put back together in other ways. 舟扎 gives 舟, 扌 and 乚, and so
// ⿰扌舟 and ⿰舟乚 among the shapes a reader may have meant.

/** Arrangements whose operands stand apart, so each operand is a part a reader can name. Overlaid
 * (⿻) and transformed (⿾⿿〾) shapes stay whole. */
const SPLIT = new Set('⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿼⿽㇯')
const ARITY = /** @type {Record<string, number>} */ ({ '⿲': 3, '⿳': 3, '⿾': 1, '⿿': 1, '〾': 1 })
const OPERATORS = new Set('⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽⿾⿿〾㇯')
const TOKEN = /\{\d+\}|&[^;]+;|./gsu

/** @typedef {{ text: string, from: number }} Element */

/**
 * The operands of a description that puts them side by side or one around another, in written order.
 * @param {string} notation @returns {string[]}
 */
export function operandsOf(notation) {
  const tokens = notation.match(TOKEN) ?? []
  const operator = tokens[0]
  if (!operator || !SPLIT.has(operator)) return []
  /** @type {string[]} */
  const operands = []
  let at = 1
  /** Skip one whole operand, returning its text. @returns {string} */
  const read = () => {
    const start = at
    let need = 1
    while (need > 0 && at < tokens.length) {
      const token = tokens[at++]
      need += OPERATORS.has(token) ? (ARITY[token] ?? 2) - 1 : -1
    }
    return tokens.slice(start, at).join('')
  }
  for (let n = 0; n < (ARITY[operator] ?? 2); n++) operands.push(read())
  if (at !== tokens.length) return []
  return operands
}

/** An operand written out as a description of its own has no character to search by. @param {string} operand */
const single = operand => [...operand].length === 1 && !OPERATORS.has(operand)

/**
 * Each character of the query, then the parts its descriptions split it into, marked with the
 * character they came from.
 * @param {string[]} chars @param {string[][]} notations one list per character
 * @returns {{ elements: Element[], written: Set<string> }} the elements, and the runs each character already writes
 */
export function elementsOf(chars, notations) {
  /** @type {Element[]} */
  const elements = []
  const seen = new Set()
  const written = new Set()
  /** @param {string} text @param {number} from */
  const add = (text, from) => {
    if (seen.has(text)) return
    seen.add(text)
    elements.push({ text, from })
  }
  chars.forEach((char, from) => add(char, from))
  chars.forEach((char, from) => {
    for (const notation of notations[from] ?? []) {
      const operands = operandsOf(notation)
      for (const operand of operands) if (single(operand) && operand !== char) add(operand, from)
      for (let at = 0; at + 1 < operands.length; at++) written.add(operands[at] + operands[at + 1])
    }
  })
  for (let at = 0; at + 1 < chars.length; at++) written.add(chars[at] + chars[at + 1])
  return { elements, written }
}

/**
 * Every ordered pair of elements that mixes characters, or puts one character's parts in an order
 * none of its descriptions uses. A character is not paired with its own parts.
 * @param {Element[]} elements @param {Set<string>} written @param {string[]} chars
 * @returns {string[][]}
 */
export function recombinations(elements, written, chars) {
  /** @type {string[][]} */
  const out = []
  for (const a of elements) {
    for (const b of elements) {
      if (a === b || written.has(a.text + b.text)) continue
      if (a.from === b.from && (chars.includes(a.text) || chars.includes(b.text))) continue
      out.push([a.text, b.text])
    }
  }
  return out
}
