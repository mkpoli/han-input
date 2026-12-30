// The parts of a few characters, put back together in other ways. 舟扎 gives 舟, 扌 and 乚, and so
// ⿰扌舟, ⿱扌舟 and ⿰舟乚 among the shapes a reader may have meant, in any arrangement.

/** Arrangements whose operands stand apart, so each operand is a part a reader can name. Overlaid
 * (⿻) and transformed (⿾⿿〾) shapes stay whole. */
const SPLIT = new Set('⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿼⿽㇯')
const ARITY = /** @type {Record<string, number>} */ ({ '⿲': 3, '⿳': 3, '⿾': 1, '⿿': 1, '〾': 1 })
const OPERATORS = new Set('⿰⿱⿲⿳⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽⿾⿿〾㇯')
const TOKEN = /\{\d+\}|&[^;]+;|[⿰-⿿㇯〾](?:\[[^\]]*\])?|./gsu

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
      const head = token[0]
      need += OPERATORS.has(head) ? (ARITY[head] ?? 2) - 1 : -1
    }
    return tokens.slice(start, at).join('')
  }
  for (let n = 0; n < (ARITY[operator] ?? 2); n++) operands.push(read())
  if (at !== tokens.length) return []
  return operands
}

/** The parts a description names at any nesting, each once. @param {string} notation @returns {string[]} */
export const leavesOf = notation => [...new Set((notation.match(TOKEN) ?? []).filter(token => !OPERATORS.has(token[0])))]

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
      written.add(operands.join(''))
    }
  })
  for (let at = 0; at + 1 < chars.length; at++) written.add(chars[at] + chars[at + 1])
  written.add(chars.join(''))
  return { elements, written }
}

/**
 * Every ordered pair of elements that mixes characters, or puts one character's parts in an order
 * none of its descriptions uses, and every ordered triple that mixes characters. A character is not
 * combined with its own parts.
 * @param {Element[]} elements @param {Set<string>} written @param {string[]} chars @param {2 | 3} size
 * @returns {string[][]}
 */
export function recombinations(elements, written, chars, size = 2) {
  /** @type {string[][]} */
  const out = []
  /** @param {Element[]} picked */
  const extend = picked => {
    if (picked.length === size) {
      if (written.has(picked.map(element => element.text).join(''))) return
      if (size > 2 && new Set(picked.map(element => element.from)).size < 2) return
      out.push(picked.map(element => element.text))
      return
    }
    for (const next of elements) {
      if (picked.includes(next)) continue
      if (picked.some(element => element.from === next.from && (chars.includes(element.text) || chars.includes(next.text)))) continue
      extend([...picked, next])
    }
  }
  extend([])
  return out
}

/**
 * The unordered pairs of elements from different characters, for finding characters that hold both
 * within two levels.
 * @param {Element[]} elements @returns {string[][]}
 */
export function crossPairs(elements) {
  /** @type {string[][]} */
  const out = []
  elements.forEach((a, at) => {
    for (const b of elements.slice(at + 1)) if (a.from !== b.from) out.push([a.text, b.text])
  })
  return out
}
