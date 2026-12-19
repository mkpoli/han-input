// Phonetic components filed under another component's series. Each pair is an
// editorial grouping; docs/materials.md cites the source.
// Kept out of src/ so that adding a pair does not invalidate the built data.
/** @type {Array<[string, Array<[string, string]>]>} the date of each request, and its pairs */
const editorial = [
  ['2026-12-18', [
    ['𪟽','𠤕'],['𱢒','曩'],['𱤽','歷'],['𭁈','與'],['𪜀','羅'],['𱺵','羅'],
    ['𱽐','葻'],['𱑏','舉'],['𲋄','風'],['𠬠','𠬛'],['𬢱','議'],
    ['𦥷','興'],['𡆫','圍'],
  ]],
  ['2026-12-19', [['㪯','舉'],['対','對']]],
]
export const mergedPhonetics = new Map(editorial.flatMap(([, pairs]) => pairs))
/** Part → the source of its editorial pair. */
export const editorialSources = new Map(editorial.flatMap(([date, pairs]) =>
  pairs.map(([part]) => [part, `NGWU YOH, Glyph Atlas chat, 中文 room, ${date}`])))

/** @typedef {{part:string, head:string, merge:boolean, source:string, note?:string}} MergeRule */

/** @type {Map<string, string>} */
let effective = new Map(mergedPhonetics)

/** The editorial table with community decisions applied. A decision to keep a pair apart
 * removes the pair; a decision to merge files the part under the head.
 * @param {readonly MergeRule[]} rules oldest first
 * @returns {Map<string, string>} */
export function applyRules(rules) {
  const merges = new Map(mergedPhonetics)
  // The latest decision on a pair stands.
  rules = [...new Map(rules.map(rule => [rule.part + ' ' + rule.head, rule])).values()]
  // Keeping pairs apart first lets a merge that an earlier pair blocked take effect
  // once that pair is kept apart.
  for (const {part, head, merge} of rules) if (!merge && merges.get(part) === head) merges.delete(part)
  for (const {part, head, merge} of rules) {
    // A merge whose head already leads through the part would close a loop.
    if (merge && !path(merges, head).has(part)) merges.set(part, head)
  }
  return merges
}

/** Replace the community decisions the series pages use.
 * @param {readonly MergeRule[]} rules oldest first */
export function setCommunityRules(rules) {
  effective = applyRules(rules)
}

/** Every merge in force: part → head, after community decisions. */
export const currentMerges = () => effective

/** The component a phonetic series is filed under. Follows a merged head that was
 * itself merged. @param {string} part */
export const seriesHead = part => follow(effective, part)

/** Every component on the way from a part to its head, both included.
 * @param {ReadonlyMap<string, string>} merges @param {string} part */
function path(merges, part) {
  const seen = new Set([part])
  for (let next = merges.get(part); next && !seen.has(next); next = merges.get(next)) seen.add(next)
  return seen
}

/** @param {ReadonlyMap<string, string>} merges @param {string} part */
function follow(merges, part) {
  const seen = new Set([part])
  let head = part
  for (let next = merges.get(head); next && !seen.has(next); next = merges.get(head)) {
    seen.add(next)
    head = next
  }
  return head
}

