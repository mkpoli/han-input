// Arithmetic composition: characters written with + - * / \ < > @ ? and brackets. The signs are not one
// system. The Korean History Database uses + for left-right and * for a combination without a fixed
// position; CBETA's general formula uses * for left-right, @ for containment, and -+ for a
// replacement. Nguyễn Quang Hồng uses + for left-right, \ for a part inside another, < and > for the side
// that encloses, and vt for a shortened part. A sign that does not fix a position is marked.
// Sources: https://db.history.go.kr/resources/unicode/help/help07.jsp (Korean) and
// https://cbetaonline.dila.edu.tw/doc/en/02-04_create_word.php (CBETA) and
// https://storage-vnportal.vnpt.vn/vass/hannom/images_upload/pdf_1410.pdf, p. 46 (Vietnamese).

/** @typedef {'korean' | 'general' | 'vietnamese'} Notation */
/** @typedef {'plus' | 'minus' | 'star' | 'slash' | 'at' | 'backslash' | 'less' | 'greater'} Operator */
/** @typedef {{ code: 'empty' | 'expected-operand' | 'unexpected' | 'unclosed' | 'trailing' | 'foreign-sign' | 'outside', at: number }} Problem */

export const NOTATIONS = /** @type {const} */ (['korean', 'general', 'vietnamese'])

/** @type {{ notation: Notation, signs: { char: string, relation: string, operator?: Operator }[] }[]} */
export const ARITHMETIC_SIGNS = [
  {
    notation: 'korean',
    signs: [
      { char: '+', relation: 'horizontal', operator: 'plus' },
      { char: '-', relation: 'delete', operator: 'minus' },
      { char: '/', relation: 'vertical', operator: 'slash' },
      { char: '*', relation: 'combine', operator: 'star' },
    ],
  },
  {
    notation: 'general',
    signs: [
      { char: '*', relation: 'horizontal', operator: 'star' },
      { char: '/', relation: 'vertical', operator: 'slash' },
      { char: '@', relation: 'contain', operator: 'at' },
      { char: '-', relation: 'delete', operator: 'minus' },
      { char: '+', relation: 'replace', operator: 'plus' },
      { char: '?', relation: 'unknown' },
    ],
  },
  {
    notation: 'vietnamese',
    signs: [
      { char: '+', relation: 'horizontal', operator: 'plus' },
      { char: '/', relation: 'vertical', operator: 'slash' },
      { char: '\\', relation: 'inside', operator: 'backslash' },
      { char: '<', relation: 'leftEncloses', operator: 'less' },
      { char: '>', relation: 'rightEncloses', operator: 'greater' },
      { char: 'vt', relation: 'shortened' },
    ],
  },
]

// `<` and `>` name the enclosing part and leave the kind of enclosure open. These parts take the kind they
// have in ids-input's corpus; 両, which encloses nothing there, follows NGWU YOH (2026-12-28). Any other gives ⿺ on the left, as 尾 and 辶 do in the paper's other cases of
// `<`, and ⿹ on the right, as 飞 does in its two cases of `>`.
const ENCLOSURE = new Map([['⿸', '疒广厂尸户戶戸虍鹿麻辰'], ['⿵', '門门鬥冂几戊齊両兩两'], ['⿷', '匚匸'], ['⿴', '囗衣行'],
  ['⿹', '勹气戈弋飞'], ['⿺', '辶⻌⻍⻎廴走尾風风鬼毛尢麥鼠']]
  .flatMap(([sign, parts]) => [...parts].map(part => /** @type {[string, string]} */ ([part, sign]))))

// The paper says a vt part loses its left side "etc.", and equates 爲 vt with 乄. These are its four
// cases; the paper does not draw the remainder of 钱, 懷 and 能, which is what the rule leaves of them.
const SHORTENED = new Map([['钱', '戋'], ['懷', '褱'], ['能', '⿱匕匕'], ['爲', '乄']])

const WIDE = new Map([['＋', '+'], ['－', '-'], ['／', '/'], ['＊', '*'], ['＠', '@'], ['？', '?'], ['＼', '\\'], ['＜', '<'], ['＞', '>']])
/** Every sign of one character; a notation reports those it does not have. */
const SIGNS = new Set(ARITHMETIC_SIGNS.flatMap(item => item.signs.map(sign => sign.char)).filter(char => char.length === 1))
const MARKER = new Set(['▼', '▽'])
/** A sign of any notation. A question mark also stands in running text. @param {string} char */
const isSign = char => char !== '?' && char !== '？' && SIGNS.has(WIDE.get(char) ?? char)
const COMPONENT = /[\p{Script=Han}\p{Co}]/u

/** @param {string} notation */
const signsOf = notation => new Set(ARITHMETIC_SIGNS.find(item => item.notation === notation)?.signs.map(sign => sign.char) ?? [])
/** @param {string} notation @param {string} char */
const operatorOf = (notation, char) => ARITHMETIC_SIGNS.find(item => item.notation === notation)?.signs.find(sign => sign.char === char)?.operator

/** The vt after a part or a closed group. */
const SHORT_MARK = /(?<=[\p{Script=Han}\p{Co})）}｝]\s*)[vｖ][tｔ]/giu
/** The paper writes * before the braces, in place of the character itself. */
const PLACEHOLDER = /^\s*[*＊]\s*(?=[{｛])/u

/** Whether a text is an arithmetic formula of any notation: it needs a sign and only components
 * or signs. Latin letters, digits and colons rule it out, so codes and dates stay codes.
 * @param {string} text @param {Notation} [notation] */
export function isArithmetic(text, notation) {
  const allowed = notation ? [notation] : NOTATIONS
  const plainText = allowed.includes('vietnamese') ? text.replace(PLACEHOLDER, '').replace(SHORT_MARK, '') : text
  const chars = [...plainText.trim()]
  if (!chars.length) return false
  const signs = new Set(allowed.flatMap(item => [...signsOf(item)]))
  const hasSign = chars.some(char => signs.has(WIDE.get(char) ?? char) || (allowed.includes('korean') && MARKER.has(char)) || (allowed.includes('general') && '[]()'.includes(char)))
  if (!hasSign && !(allowed.includes('vietnamese') && text.search(SHORT_MARK) >= 0)) return false
  return chars.every(char => {
    const plain = WIDE.get(char) ?? char
    return signs.has(plain) || /\s/u.test(char) || COMPONENT.test(char) || (allowed.includes('general') && '?[]()（）'.includes(char)) || (allowed.includes('korean') && (MARKER.has(char) || '(){}[]（）｛｝［］'.includes(char))) || (allowed.includes('vietnamese') && '(){}（）｛｝'.includes(char))
  })
}

/** @typedef {{ type: 'operand', char: string, unknown?: boolean } | { type: 'operator', id: Operator } | { type: 'open' } | { type: 'close' } | { type: 'short' } | { type: 'foreign' }} Token */

/** In CBETA's notation [] holds one formula in running text. More brackets, or a sign outside them, make a formula that
 * cannot be read whole. @param {string} text @param {Notation} notation @returns {{ tokens: Token[], marker: boolean, separator: boolean, text: string, problem?: Problem }} */
function tokenize(text, notation) {
  let body = text
  let separator = false
  /** @type {Problem | undefined} */
  let problem
  if (notation === 'general') {
    const start = body.indexOf('[')
    const end = body.indexOf(']')
    if (start >= 0 && end > start) {
      const extra = [...body.matchAll(/./gsu)].find(({ 0: char, index }) => index !== start && index !== end
        && ('[]'.includes(char) || ((index < start || index > end) && (MARKER.has(char) || isSign(char)))))
      if (extra) problem = { code: 'outside', at: extra.index }
      body = body.slice(start + 1, end)
      separator = true
    } else if (end >= 0) problem = { code: 'unexpected', at: end }
    else if (start >= 0) problem = { code: 'unclosed', at: start }
  }
  if (notation === 'vietnamese') body = body.replace(PLACEHOLDER, '')
  body = body.replace(SHORT_MARK, '\0')
  /** @type {Token[]} */
  const tokens = []
  let marker = false
  for (const char of body) {
    if (/\s/u.test(char)) continue
    const plain = WIDE.get(char) ?? char
    if (notation === 'korean' && MARKER.has(char)) { marker = true; continue }
    if (char === '\0') { tokens.push({ type: notation === 'vietnamese' ? 'short' : 'foreign' }); continue }
    if (notation === 'vietnamese' && '(（{｛'.includes(char)) { tokens.push({ type: 'open' }); continue }
    if (notation === 'vietnamese' && ')）}｝'.includes(char)) { tokens.push({ type: 'close' }); continue }
    const operator = operatorOf(notation, plain)
    if (operator) { tokens.push({ type: 'operator', id: operator }); continue }
    if (notation === 'korean' && (char === '(' || char === '（' || char === '{' || char === '｛' || char === '[' || char === '［')) { tokens.push({ type: 'open' }); continue }
    if (notation === 'korean' && (char === ')' || char === '）' || char === '}' || char === '｝' || char === ']' || char === '］')) { tokens.push({ type: 'close' }); continue }
    if (notation === 'general' && (char === '(' || char === '（')) { tokens.push({ type: 'open' }); continue }
    if (notation === 'general' && (char === ')' || char === '）')) { tokens.push({ type: 'close' }); continue }
    if (notation === 'general' && plain === '?') { tokens.push({ type: 'operand', char: '?', unknown: true }); continue }
    if (COMPONENT.test(char)) { tokens.push({ type: 'operand', char }); continue }
    if (SIGNS.has(plain) || MARKER.has(char)) { tokens.push({ type: 'foreign' }); continue }
    tokens.push({ type: 'operand', char })
  }
  return { tokens, marker, separator, text: body, problem }
}

/** @typedef {{ op: Operator, left: Node, right: Node } | { op: 'replace', left: Node, removed: Node, added: Node } | { op: 'short', part: Node } | { char: string, unknown?: boolean }} Node */

class ArithmeticError extends Error {
  /** @param {Problem['code']} code @param {number} at */
  constructor(code, at) {
    super(code)
    this.code = code
    this.at = at
  }
}

/** @param {Token[]} tokens @param {Notation} notation */
function parse(tokens, notation) {
  let index = 0
  const peek = () => tokens[index]
  const startsFactor = () => peek()?.type === 'operand' || peek()?.type === 'open'

  /** @returns {Node} */
  function factor() {
    const part = plainFactor()
    if (peek()?.type !== 'short') return part
    index++
    return { op: 'short', part }
  }

  /** @returns {Node} */
  function plainFactor() {
    const token = peek()
    if (token?.type === 'operand') { index++; return token.unknown ? { char: token.char, unknown: true } : { char: token.char } }
    if (token?.type === 'open') {
      index++
      const node = expression()
      if (peek()?.type !== 'close') throw new ArithmeticError('unclosed', index)
      index++
      return node
    }
    throw new ArithmeticError('expected-operand', index)
  }

  /** @returns {Node} */
  function term() {
    let node = factor()
    while (true) {
      const token = peek()
      if (token?.type !== 'operator') break
      if (token.id === 'star' || token.id === 'slash' || (notation === 'general' && token.id === 'at') || token.id === 'backslash' || token.id === 'less' || token.id === 'greater') {
        index++
        node = { op: token.id, left: node, right: factor() }
        continue
      }
      break
    }
    return node
  }

  /** @returns {Node} */
  function expression() {
    let node = term()
    while (true) {
      const token = peek()
      if (notation === 'korean' && token?.type === 'operator' && (token.id === 'plus' || token.id === 'minus')) {
        index++
        node = { op: token.id, left: node, right: term() }
        continue
      }
      if (notation === 'vietnamese' && token?.type === 'operator' && token.id === 'plus') {
        index++
        node = { op: token.id, left: node, right: term() }
        continue
      }
      if (notation === 'korean' && startsFactor()) {
        // The Korean database lets + be left out, so two parts in a row are left-right.
        node = { op: 'plus', left: node, right: term() }
        continue
      }
      if (notation === 'general' && token?.type === 'operator' && token.id === 'minus') {
        index++
        const removed = term()
        const after = peek()
        if (after?.type === 'operator' && after.id === 'plus') {
          index++
          node = { op: 'replace', left: node, removed, added: term() }
        } else node = { op: 'minus', left: node, right: removed }
        continue
      }
      break
    }
    return node
  }

  if (!peek()) throw new ArithmeticError('empty', 0)
  const foreign = tokens.findIndex(token => token.type === 'foreign')
  if (foreign >= 0) throw new ArithmeticError('foreign-sign', foreign)
  const node = expression()
  if (index < tokens.length) throw new ArithmeticError(peek()?.type === 'close' ? 'unexpected' : 'trailing', index)
  return node
}

/** @param {Operator} operator @param {Notation} notation */
function idsOf(operator, notation) {
  if (operator === 'plus') return '⿰'
  if (operator === 'star') return notation === 'general' ? '⿰' : '⿻'
  if (operator === 'minus') return '㇯'
  if (operator === 'slash') return '⿱'
  if (operator === 'at') return '⿴'
  return ''
}

/** What is left of a shortened part, where the paper's rule and cases tell. @param {{ part: Node }} node */
const shortened = ({ part }) => 'char' in part ? SHORTENED.get(part.char) : undefined

/** @param {Node} node */
const enclosureOf = node => 'char' in node ? ENCLOSURE.get(node.char) : undefined

/** 行 opens into 彳 and 亍 around the part put inside it. @param {{ left: Node }} node */
const opensAround = ({ left }) => 'char' in left && left.char === '行'

/** @param {Node} node @param {Notation} notation @returns {string} */
function toIds(node, notation) {
  if ('char' in node) return node.char
  if (node.op === 'short') return shortened(node) ?? `〾${toIds(node.part, notation)}`
  if (node.op === 'backslash') return opensAround(node) ? `⿲彳${toIds(node.right, notation)}亍` : `⿴${toIds(node.left, notation)}${toIds(node.right, notation)}`
  if (node.op === 'less') return `${enclosureOf(node.left) ?? '⿺'}${toIds(node.left, notation)}${toIds(node.right, notation)}`
  if (node.op === 'greater') return `${enclosureOf(node.right) ?? '⿹'}${toIds(node.right, notation)}${toIds(node.left, notation)}`
  if (node.op === 'replace') return `⿻㇯${toIds(node.left, notation)}${toIds(node.removed, notation)}${toIds(node.added, notation)}`
  return `${idsOf(node.op, notation)}${toIds(node.left, notation)}${toIds(node.right, notation)}`
}

/** Parts of the result, in reading order. Deletion drops its right side; replacement drops the
 * replaced part and adds the new one. An unknown part is not searchable, nor is the rest of a shortened one. @param {Node} node @returns {string[]} */
function toParts(node) {
  if ('char' in node) return node.unknown ? [] : [node.char]
  if (node.op === 'minus') return toParts(node.left)
  if (node.op === 'greater') return [...toParts(node.right), ...toParts(node.left)]
  if (node.op === 'short') return [...shortened(node) ?? ''].filter(char => COMPONENT.test(char))
  if (node.op === 'backslash' && opensAround(node)) return ['彳', ...toParts(node.right), '亍']
  if (node.op === 'replace') return [...toParts(node.left), ...toParts(node.added)]
  return [...toParts(node.left), ...toParts(node.right)]
}

/** @param {Node} node @returns {string[]} */
function toOperands(node) {
  if ('char' in node) return [node.char]
  if (node.op === 'short') return toOperands(node.part)
  if (node.op === 'replace') return [...toOperands(node.left), ...toOperands(node.removed), ...toOperands(node.added)]
  return [...toOperands(node.left), ...toOperands(node.right)]
}

/** @param {Node} node @param {Set<string>} found */
function notesOf(node, found) {
  if ('char' in node) { if (node.unknown) found.add('unknown'); return }
  found.add(node.op)
  if (node.op === 'short') { notesOf(node.part, found); return }
  notesOf(node.left, found)
  if (node.op === 'replace') { notesOf(node.removed, found); notesOf(node.added, found) } else notesOf(node.right, found)
}

/**
 * @typedef {object} ArithmeticConversion
 * @property {string} ids
 * @property {string[]} parts parts of the result, used by search
 * @property {string[]} operands every part written, including a deleted or unknown one
 * @property {('combine' | 'subtract' | 'contain' | 'replace' | 'unknown' | 'variant' | 'separator' | 'inside' | 'enclose' | 'shortened')[]} notes readings that need care
 * @property {boolean} variant
 * @property {boolean} separator whether [] held the formula in running text
 * @property {Problem[]} problems
 */

/** @param {Set<string>} found @param {Notation} notation @param {boolean} variant @param {boolean} separator */
function notesList(found, notation, variant, separator) {
  /** @type {ArithmeticConversion['notes']} */
  const notes = []
  if (notation === 'korean' && found.has('star')) notes.push('combine')
  if (found.has('minus')) notes.push('subtract')
  if (notation === 'general' && found.has('at')) notes.push('contain')
  if (notation === 'general' && found.has('replace')) notes.push('replace')
  if (found.has('backslash')) notes.push('inside')
  if (found.has('less') || found.has('greater')) notes.push('enclose')
  if (found.has('short')) notes.push('shortened')
  if (found.has('unknown')) notes.push('unknown')
  if (variant) notes.push('variant')
  if (separator) notes.push('separator')
  return notes
}

/** Convert an arithmetic formula to IDS. `*`/`@`/`+` map to the closest IDS relation; the notes say
 * where the source leaves the position open. @param {string} text @param {Notation} [notation] @returns {ArithmeticConversion} */
export function convertArithmetic(text, notation = 'korean') {
  const { tokens, marker, separator, problem } = tokenize(text, notation)
  try {
    if (problem) throw new ArithmeticError(problem.code, problem.at)
    const node = parse(tokens, notation)
    /** @type {Set<string>} */
    const found = new Set()
    notesOf(node, found)
    const notes = notesList(found, notation, marker, separator)
    return { ids: toIds(node, notation), parts: toParts(node), operands: toOperands(node), notes, variant: marker, separator, problems: [] }
  } catch (error) {
    if (!(error instanceof ArithmeticError)) throw error
    return { ids: '', parts: [], operands: [], notes: marker ? ['variant'] : [], variant: marker, separator, problems: [{ code: error.code, at: error.at }] }
  }
}
