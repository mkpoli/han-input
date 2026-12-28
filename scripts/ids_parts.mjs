// The parts under the first operator of a description in the ids-input corpus, whichever source wrote it.

/** Operands by operator. @type {Map<string, number>} */
const OPERANDS = new Map([...'⿰⿱⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽'].map(operator => [operator, 2]))
OPERANDS.set('⿲', 3).set('⿳', 3).set('⿾', 1).set('⿿', 1).set('〾', 1)
// The first operand without the second: neither is a part of the character, but both belong to the description.
const SUBTRACTION = '㇯'
OPERANDS.set(SUBTRACTION, 2)
/** The operator a token stands for; CHISE writes a special form of ⿻ as `&U-i001+2FFB;`. @param {string} token */
const operatorOf = token => {
  const code = /^&U-i\d+\+(2FF[0-9A-F]);$/.exec(token)?.[1]
  return code ? String.fromCodePoint(parseInt(code, 16)) : token
}
/** @param {string} token */
const operandsOf = token => OPERANDS.get(operatorOf(token)) ?? 0

/** One part: BabelStone's number `{53}`, an entity `&CDP-8BC0;`, zi.tools' stroke chain `#(丨-一㇄)`, or a character. */
const PART = String.raw`\{\d+\}|&[^;]+;|#\([^)]*\)|[^\x00-\x7F]`
/** zi.tools' marks (`data/baishi-ids.ebnf` in ids-input): `{?0𠀗}` before a description, `[1:]` after an operator,
 * the regional form after a part, `H` or `.`, and the forms a description is for at its end, `(.,J)`. */
const MARK = String.raw`^\{\??\d?[^\x00-\x7F][A-Z]?\}|\[[^\]]*\]|[A-Za-z\d.]+|\([a-zA-Z\d.,]*\)$`
const TOKEN = new RegExp(`(${PART})|${MARK}`, 'gu')

/**
 * The parts of the first operator, each without its marks, or none when the description is one part or does not read.
 * @param {string} description
 * @returns {{ operator: string, parts: string[] }}
 */
export function topParts(description) {
  const none = { operator: '', parts: [] }
  /** @type {string[]} */
  const tokens = []
  let end = 0
  for (const match of description.matchAll(TOKEN)) {
    if (match.index !== end) return none
    end += match[0].length
    if (match[1]) tokens.push(match[1])
  }
  if (end !== description.length) return none
  const operator = operatorOf(tokens[0] ?? '')
  if (operator === SUBTRACTION) return none
  let at = 1
  const read = () => {
    const from = at
    for (let open = 1; open > 0 && at < tokens.length; open--) open += operandsOf(tokens[at++])
    return tokens.slice(from, at).join('')
  }
  const parts = Array.from({ length: OPERANDS.get(operator) ?? 0 }, read)
  // A description cut short leaves a part empty, or one too short that only a count of operands shows.
  const needed = tokens.reduce((sum, token) => sum + operandsOf(token), 1)
  return parts.length && at === tokens.length && needed === tokens.length ? { operator, parts } : none
}
