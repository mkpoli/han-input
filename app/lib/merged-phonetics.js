// Phonetic components filed under another component's series. Each pair is an
// editorial grouping; docs/materials.md cites the source.
// Kept out of src/ so that adding a pair does not invalidate the built data.
export const editorialSource = 'NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-18'
export const mergedPhonetics = new Map([
  ['𪟽','𠤕'],['𱢒','曩'],['𱤽','歷'],['𭁈','與'],['𪜀','羅'],['𱺵','羅'],
  ['𱽐','葻'],['𱑏','舉'],['𲋄','風'],['𠬠','𠬛'],['𬢱','議'],
  ['𦥷','興'],['𡆫','圍'],
])

/** @typedef {{part:string, head:string, merge:boolean, source:string, note?:string}} MergeRule */

/** @type {Map<string, string>} */
let effective = new Map(mergedPhonetics)

/** The editorial table with community decisions applied. A decision to keep a pair apart
 * removes the pair; a decision to merge files the part under the head.
 * @param {readonly MergeRule[]} rules oldest first
 * @returns {Map<string, string>} */
export function applyRules(rules) {
  const merges = new Map(mergedPhonetics)
  for (const {part, head, merge} of rules) {
    if (!merge) { if (merges.get(part) === head) merges.delete(part); continue }
    // A merge whose head already leads back to the part would close a loop; it waits
    // until the pair that makes the loop is kept apart.
    if (follow(merges, head) === part) continue
    merges.set(part, head)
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

