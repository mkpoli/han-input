const PAIRS = new Map(['「」', '『』', '《》', '〈〉', '（）', '〔〕'].map(([open, close]) => [open, close]))
const CLOSERS = new Set(PAIRS.values())

/**
 * One source within a citation. `work` is the author, title and year; `locus` the leaf, page or entry.
 * `body` holds what the source says as quotations and remarks.
 * @typedef {{ work: string, locus: string, body: { quote: boolean, text: string }[] }} CitationPart
 */

/** Positions of the characters of `marks` that stand outside every bracket.
 * @param {string} text @param {string} marks */
function outside(text, marks) {
  const found = []
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    if (PAIRS.has(text[i])) depth++
    else if (CLOSERS.has(text[i])) depth--
    else if (depth === 0 && marks.includes(text[i])) found.push(i)
  }
  return found
}

/** Index of the bracket that closes the one at `start`. @param {string} text @param {number} start */
function closing(text, start) {
  let depth = 0
  for (let i = start; i < text.length; i++) {
    if (PAIRS.has(text[i])) depth++
    else if (CLOSERS.has(text[i]) && --depth === 0) return i
  }
  return -1
}

/** @param {string} text @returns {CitationPart['body']} */
function bodyOf(text) {
  if (text[0] !== '「') return [{ quote: false, text }]
  const end = closing(text, 0)
  const rest = text.slice(end + 1)
  // A quoted sentence may run straight into a remark; a short quoted word belongs to the sentence around it.
  const sentence = end >= 10 || /[。…]/.test(text[end - 1])
  if (end < 0 || (rest && !/^[。，；]/.test(rest) && !sentence)) return [{ quote: false, text }]
  const remark = rest.replace(/^[。，；]/, '')
  return [{ quote: true, text: text.slice(0, end + 1) }, ...(remark ? [{ quote: false, text: remark }] : [])]
}

/** Whether a stretch of text opens with a new source instead of remarking on the last one. @param {string} text */
const opensSource = text => /^(?!字形|書影)又?(?:[^，。：「]{0,24}《|IRG )/.test(text)

/**
 * Split a citation into its sources for display.
 * @param {string} citation
 * @returns {CitationPart[]}
 */
export function citationParts(citation) {
  const cuts = outside(citation, '；。').filter(i => opensSource(citation.slice(i + 1))).map(i => [i, i + 1])
  for (const { index } of citation.matchAll(/(?<=。」)(?=又|(?![亦據])[^，。：；「」》]{0,8}《)/g)) if (outside(citation.slice(0, index) + '|', '|').length && opensSource(citation.slice(index))) cuts.push([index, index])
  cuts.sort((a, b) => a[0] - b[0])
  const starts = [0, ...cuts.map(cut => cut[1])]
  return starts.map((start, n) => {
    const text = citation.slice(start, cuts[n]?.[0] ?? citation.length).replace(/^又/, '')
    const [colon] = outside(text, '：')
    const head = colon === undefined ? text : text.slice(0, colon)
    const [, work, locus] = head.match(/^((?:[^《〈（]|（\d{4}）)*(?:〈[^〉]*〉|《[^》]*》)(?:（[^（）《〈]*）)?(?:、[^《〈（]*(?:〈[^〉]*〉|《[^》]*》)(?:（[^（）《〈]*）)?)*|[^《〈（]+(?=（))(.*)$/s) ?? [, head, '']
    return { work: work.replace(/。$/, ''), locus: locus.trim().replace(/。$/, ''), body: colon === undefined ? [] : bodyOf(text.slice(colon + 1)) }
  })
}
