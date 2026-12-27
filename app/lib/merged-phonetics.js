// Phonetic components filed under another component's series. Each pair is an
// editorial grouping, a Unihan kTraditionalVariant simplified → traditional
// mapping, a han-variants shinjitai → traditional mapping, or a han-variants
// variant of a 《說文解字》 headword;
// docs/materials.md cites the sources.
// Kept out of src/ so that adding a pair does not invalidate the built data.
import { shinjitaiPhonetics, simplifiedPhonetics } from './simplified-phonetics.js'

/** @type {Array<[string, Array<[string, string]>]>} the date of each request, and its pairs */
const editorial = [
  ['2026-12-18', [
    ['𪟽','𠤕'],['𱢒','曩'],['𱤽','歷'],['𭁈','與'],['𪜀','羅'],['𱺵','羅'],
    ['𱽐','葻'],['𱑏','舉'],['𲋄','風'],['𠬠','𠬛'],['𬢱','議'],
    ['𦥷','興'],['𡆫','圍'],
  ]],
  ['2026-12-19', [['㪯','舉'],['対','對']]],
  ['2026-12-22', [['𤰞','卑']]],
  ['2026-12-23', [['𥝢','利']]],
]
/** Written variants of one component, under the form 《說文解字》 has as headword or names in its analyses. */
const variantPairs = /** @type {Array<[string, string]>} */ ([
  ['匀','勻'],['啇','啻'],['术','朮'],['户','戶'],['𠔉','𢍏'],['旉','尃'],['臱','𦤝'],
  ['間','閒'],['臯','皋'],['𪏯','黎'],['𫝹','念'],['𢦏','𢦒'],['𠩵','厤'],
  ['𤇾','熒'],['豙','𧱏'],['亏','于'],['𣪊','㱿'],['𤰇','𤰈'],['𠳋','𨺫'],['𡱒','𡱂'],
  ['亐','于'],['亨','亯'],['覀','襾'],['冫','仌'],['於','烏'],['昬','昏'],['𢑚','申'],
  ['尔','尒'],['龹','𢍏'],
])
const variantSource = 'han-variants · 《說文解字》, read in 漢字音典 MCPDict 20261104'
const simplifiedSource = 'NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-20 · Unihan 18.0.0 kTraditionalVariant'
const shinjitaiSource = 'NGWU YOH, Glyph Atlas chat, 中文 room, 2026-12-20 · han-variants shinjitai (excluding Big5)'
const handPairs = [...editorial.flatMap(([, pairs]) => pairs), ...variantPairs]
const handParts = new Set(handPairs.map(([part]) => part))
const autoSimplified = simplifiedPhonetics.filter(([part]) => !handParts.has(part))
const simplifiedParts = new Set([...handParts, ...autoSimplified.map(([part]) => part)])
const autoShinjitai = shinjitaiPhonetics.filter(([part]) => !simplifiedParts.has(part))
export const mergedPhonetics = new Map([
  ...handPairs,
  ...autoSimplified,
  ...autoShinjitai,
])
/** Part → the source of its editorial pair. */
export const editorialSources = new Map([
  ...editorial.flatMap(([date, pairs]) =>
    pairs.map(([part]) => /** @type {[string, string]} */ ([part, `NGWU YOH, Glyph Atlas chat, 中文 room, ${date}`]))),
  ...variantPairs.map(([part]) => /** @type {[string, string]} */ ([part, variantSource])),
  ...autoSimplified.map(([part]) => /** @type {[string, string]} */ ([part, simplifiedSource])),
  ...autoShinjitai.map(([part]) => /** @type {[string, string]} */ ([part, shinjitaiSource])),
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

