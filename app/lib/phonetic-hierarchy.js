// Community-edited phonetic-component parent-child hierarchy relationships
// (e.g. 亭 -> 丁 as a 2nd-level sub-phonophore under 丁).
import { isTableInference } from './series.js'
import { seriesHead } from './merged-phonetics.js'
import { curatedRoles } from './curated-roles.js'
import { jiyunSeries } from './jiyun-series.js'

/** @typedef {import('./roles.js').Entry} Entry */
/** @typedef {{part:string, parent:string, link:boolean, source:string, note?:string}} HierarchyRule */
/** @typedef {{inferred:boolean, sourceId:string|number, community?:boolean, source?:string, note?:string}} HierarchyEdge */
/** @typedef {Map<string, Map<string, HierarchyEdge>>} HierarchyGraph */

/** @type {readonly HierarchyRule[]} */
let communityRules = []

/** Replace the community hierarchy decisions the series pages use.
 * @param {readonly HierarchyRule[]} rules oldest first */
export function setCommunityHierarchy(rules) {
  communityRules = [...new Map(rules.map(rule => [rule.part + ' ' + rule.parent, rule])).values()]
}

/** Community hierarchy rules currently loaded, oldest first. */
export const currentHierarchyRules = () => communityRules

/** `sourceId` of the links read from 《集韻聲系》. */
export const JIYUN = 'jiyun'

/** Characters whose phonetic an editor has set. */
const curated = new Set(curatedRoles.map(([char]) => char))

/** Build base parent-child phonetic edges (child -> parent) from character analyses.
 * @param {readonly Entry[]} source
 * @param {boolean} [excludeTableInferences]
 * @returns {HierarchyGraph} */
export function buildBaseHierarchy(source, excludeTableInferences = false) {
  /** @type {HierarchyGraph} */
  const edges = new Map()
  for (const { id, mappedChar, composition } of source) {
    const child = seriesHead(mappedChar)
    if (!child || !composition) continue
    if (excludeTableInferences && isTableInference(composition)) continue
    for (const { role, part, inferred } of composition.parts) {
      if (role !== 'phonetic') continue
      const parent = seriesHead(part)
      if (!parent || child === parent) continue
      let targets = edges.get(child)
      if (!targets) edges.set(child, targets = new Map())
      const prior = targets.get(parent)
      if (!prior || (prior.inferred && !inferred)) targets.set(parent, { inferred, sourceId: id })
    }
  }
  return edges
}

/** Return the cycle path `[child, parent, ..., child]` if adding `child -> parent`
 * would close a loop in `edges` (which maps each node to its parents), or `null` otherwise.
 * @param {ReadonlyMap<string, ReadonlyMap<string, unknown>>} edges
 * @param {string} child
 * @param {string} parent
 * @returns {string[] | null} */
export function findHierarchyCycle(edges, child, parent) {
  if (!child || !parent) return null
  if (child === parent) return [child, parent]
  /** @type {Map<string, string | null>} */
  const via = new Map([[parent, null]])
  const queue = [parent]
  for (let i = 0; i < queue.length; i++) {
    const node = queue[i]
    for (const next of edges.get(node)?.keys() ?? []) {
      if (next === child) {
        const trail = [child]
        for (let cur = /** @type {string | null} */ (node); cur !== null; cur = via.get(cur) ?? null) {
          trail.push(cur)
        }
        trail.push(child)
        return trail.reverse()
      }
      if (!via.has(next)) {
        via.set(next, node)
        queue.push(next)
      }
    }
  }
  return null
}

/** Deduplicate hierarchy rules by canonical `(seriesHead(part), seriesHead(parent))`,
 * keeping the latest decision for each pair.
 * @param {readonly HierarchyRule[]} rules oldest first
 * @returns {Array<{child:string, parent:string, rule:HierarchyRule}>} */
function latestCanonicalRules(rules) {
  /** @type {Map<string, {child:string, parent:string, rule:HierarchyRule}>} */
  const map = new Map()
  for (const rule of rules) {
    const child = seriesHead(rule.part)
    const parent = seriesHead(rule.parent)
    if (!child || !parent || child === parent) continue
    map.set(child + ' ' + parent, { child, parent, rule })
  }
  return [...map.values()]
}

/** Whether the latest community hierarchy rule explicitly unlinks `part -> parent`.
 * @param {string | undefined} part
 * @param {string | undefined} parent
 * @param {readonly HierarchyRule[]} [rules] */
export function isHierarchyUnlinked(part, parent, rules = communityRules) {
  if (!part || !parent || !rules.length) return false
  const child = seriesHead(part)
  const target = seriesHead(parent)
  if (!child || !target || child === target) return false
  let unlinked = false
  for (const rule of rules) {
    if (seriesHead(rule.part) === child && seriesHead(rule.parent) === target) {
      unlinked = !rule.link
    }
  }
  return unlinked
}

/** Canonical parent phonophores explicitly linked to `part` by community hierarchy rules.
 * @param {string | undefined} part
 * @param {readonly HierarchyRule[]} [rules]
 * @returns {string[]} */
export function communityHierarchyParents(part, rules = communityRules) {
  if (!part || !rules.length) return []
  const child = seriesHead(part)
  if (!child) return []
  /** @type {Map<string, boolean>} */
  const state = new Map()
  for (const rule of rules) {
    if (seriesHead(rule.part) !== child) continue
    const parent = seriesHead(rule.parent)
    if (!parent || parent === child) continue
    state.set(parent, rule.link)
  }
  return [...state.entries()].filter(([, linked]) => linked).map(([parent]) => parent)
}

/** Characters that readers' rules link to one phonetic, as series heads.
 * @param {string} parent */
export function communityHierarchyChildren(parent, rules = communityRules) {
  const target = seriesHead(parent)
  return new Set(rules.map(rule => seriesHead(rule.part)).filter(part => communityHierarchyParents(part, rules).includes(target)))
}

/** Add the levels of 《集韻聲系》. A link is left out when an editor has set the phonetic
 * of the character, when readers unlinked the pair, or when it would close a loop.
 * @param {HierarchyGraph} edges changed in place
 * @param {ReadonlySet<string>} unlinked `child parent` pairs */
function addJiyunLinks(edges, unlinked) {
  for (const [head, children] of jiyunSeries) {
    const parent = seriesHead(head)
    for (const part of children) {
      const child = seriesHead(part)
      if (child === parent || curated.has(part) || unlinked.has(child + ' ' + parent)) continue
      const prior = edges.get(child)?.get(parent)
      if (prior && !prior.inferred) continue
      if (!prior && findHierarchyCycle(edges, child, parent)) continue
      let targets = edges.get(child)
      if (!targets) edges.set(child, targets = new Map())
      targets.set(parent, { inferred: false, sourceId: JIYUN })
    }
  }
}

/** Complete a base hierarchy graph with the community hierarchy rules (oldest first)
 * and the 《集韻聲系》 levels.
 * Unlinks run first so replacing an existing parent never trips a false cycle;
 * links that would still close a loop are set aside. 《集韻聲系》 comes last, so a
 * reader's decision wins over it.
 * @param {ReadonlyMap<string, ReadonlyMap<string, HierarchyEdge>>} base
 * @param {readonly HierarchyRule[]} [rules]
 * @returns {HierarchyGraph} */
export function applyHierarchyRules(base, rules = communityRules) {
  /** @type {HierarchyGraph} */
  const edges = new Map()
  for (const [child, parents] of base) edges.set(child, new Map(parents))
  const latest = latestCanonicalRules(rules)
  for (const { child, parent, rule } of latest) {
    if (rule.link) continue
    const targets = edges.get(child)
    if (!targets) continue
    targets.delete(parent)
    if (!targets.size) edges.delete(child)
  }
  for (const { child, parent, rule } of latest) {
    if (!rule.link) continue
    if (findHierarchyCycle(edges, child, parent)) continue
    let targets = edges.get(child)
    if (!targets) edges.set(child, targets = new Map())
    targets.set(parent, { inferred: false, sourceId: 'community', community: true, source: rule.source, note: rule.note })
  }
  addJiyunLinks(edges, new Set(latest.filter(({ rule }) => !rule.link).map(({ child, parent }) => child + ' ' + parent)))
  return edges
}

/** Check whether linking `part -> parent` would create a cycle in the effective
 * hierarchy graph. When reparenting, pass `ignoreEdge: [part, previousParent]`
 * so the edge being replaced is excluded from the cycle check.
 * @param {readonly Entry[]} source
 * @param {string} part
 * @param {string} parent
 * @param {{excludeTableInferences?:boolean, ignoreEdge?:[string, string], rules?:readonly HierarchyRule[]}} [options]
 * @returns {string[] | null} */
export function wouldCreateHierarchyCycle(source, part, parent, options = {}) {
  const child = seriesHead(part)
  const target = seriesHead(parent)
  if (!child || !target) return null
  const edges = applyHierarchyRules(
    buildBaseHierarchy(source, options.excludeTableInferences),
    options.rules ?? communityRules,
  )
  if (options.ignoreEdge) {
    const [oldPart, oldParent] = options.ignoreEdge
    const oldChild = seriesHead(oldPart)
    const oldTarget = seriesHead(oldParent)
    const targets = edges.get(oldChild)
    if (targets) {
      targets.delete(oldTarget)
      if (!targets.size) edges.delete(oldChild)
    }
  }
  return findHierarchyCycle(edges, child, target)
}

/** Whether a hierarchy rule is currently in force in `edges`.
 * @param {ReadonlyMap<string, ReadonlyMap<string, HierarchyEdge>>} edges
 * @param {Pick<HierarchyRule, 'part' | 'parent' | 'link'>} rule */
export function isHierarchyRuleInForce(edges, rule) {
  const child = seriesHead(rule.part)
  const parent = seriesHead(rule.parent)
  if (!child || !parent || child === parent) return !rule.link
  const linked = Boolean(edges.get(child)?.has(parent))
  return rule.link ? linked : !linked
}
