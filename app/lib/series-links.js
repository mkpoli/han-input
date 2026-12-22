import { roleGroups } from './roles.js'
import { seriesHead } from './merged-phonetics.js'
import { applyHierarchyRules, buildBaseHierarchy } from './phonetic-hierarchy.js'

/** @typedef {import('./roles.js').Entry} Entry */
/** @typedef {{first:string, second:string, inferred:boolean, sourceId:string|number, count:number, community?:boolean, source?:string, note?:string}} SeriesLink */

/** Look up the second-level phonetic component's own analysis across scripts
 * (second -> first, e.g. 蓮 -> 連), apply community hierarchy rules, then count
 * series members in the selected view. Never traverse recursively.
 * @param {Entry[]} source
 * @param {Entry[]} entries
 * @param {import('./series.js').Filters} filters
 * @returns {SeriesLink[]} */
export function seriesLinks(source, entries, filters) {
  const focus = filters.phonetic
  if (!focus) return []
  const allEdges = applyHierarchyRules(buildBaseHierarchy(source, filters.excludeTableInferences))
  /** @type {Map<string,Map<string,import('./phonetic-hierarchy.js').HierarchyEdge>>} */
  const edges = new Map()
  for (const [second, targets] of allEdges) {
    for (const [first, analysis] of targets) {
      if (second !== focus && first !== focus) continue
      let filtered = edges.get(second)
      if (!filtered) edges.set(second, filtered = new Map())
      filtered.set(first, analysis)
    }
  }
  if (!edges.size) return []
  const candidates = entries.filter(e => e.composition?.parts.some(p => p.role === 'phonetic' && edges.has(seriesHead(p.part))))
  /** @type {import('./roles.js').RoleClue[]} */
  const clues = [{role:'phonetic',part:''}]
  if (filters.semantic) clues.push({role:'semantic',part:filters.semantic})
  const {series} = roleGroups(candidates,clues,filters.evidence,{...filters,byCharacter:true})
  /** @type {Map<string, number>} */
  const counts = new Map(series.map(({part, count}) => [part, count]))
  const links = []
  for (const [second, targets] of edges) {
    const count = counts.get(second) ?? 0
    for (const [first, analysis] of targets) {
      if (!count && !analysis.community) continue
      links.push({first, second, ...analysis, count})
    }
  }
  return links.sort((a,b) => Number(b.second === focus) - Number(a.second === focus) || Number(a.inferred) - Number(b.inferred)
    || b.count - a.count || a.second.localeCompare(b.second,'zh-Hant') || a.first.localeCompare(b.first,'zh-Hant'))
}

/** Find attested variant forms of the focused phonetic component that have
 * matching members in the current filtered view, without merging series.
 * @param {Entry[]} entries
 * @param {import('./series.js').Filters} filters
 * @param {Iterable<string>} targets
 * @returns {{part:string, count:number}[]} */
export function seriesVariantLinks(entries, filters, targets) {
  const focus = filters.phonetic
  if (!focus) return []
  const allowed = new Set([...targets].map(part => part ? seriesHead(part) : '').filter(part => part && part !== focus))
  if (!allowed.size) return []
  const candidates = entries.filter(e => e.composition?.parts.some(p => p.role === 'phonetic' && allowed.has(seriesHead(p.part))))
  if (!candidates.length) return []
  /** @type {import('./roles.js').RoleClue[]} */
  const clues = [{role:'phonetic', part:''}]
  if (filters.semantic) clues.push({role:'semantic', part:filters.semantic})
  const {series} = roleGroups(candidates, clues, filters.evidence, {...filters, byCharacter:true})
  return series
    .filter(group => allowed.has(group.part))
    .map(({part, count}) => ({part, count}))
}

/** Collect 1st- through Nth-level phonetic heads derived from the focused
 * phonetic component across scripts (e.g. 古 → 胡 → 湖 for levels 1 → 2 → 3).
 * Returns a map from phonetic head to its shortest derivation level.
 * @param {Entry[]} source
 * @param {import('./series.js').Filters} filters
 * @returns {Map<string, import('./series.js').PhoneticDepth>} */
export function seriesDescendants(source, filters) {
  const focus = filters.phonetic
  /** @type {Map<string, import('./series.js').PhoneticDepth>} */
  const levels = new Map()
  if (!focus) return levels
  levels.set(focus, 1)
  if (filters.levels <= 1) return levels
  const edges = applyHierarchyRules(buildBaseHierarchy(source, filters.excludeTableInferences))
  /** @type {Map<string, Set<string>>} */
  const children = new Map()
  for (const [child, parents] of edges) {
    for (const parent of parents.keys()) {
      let next = children.get(parent)
      if (!next) children.set(parent, next = new Set())
      next.add(child)
    }
  }
  let frontier = [focus]
  for (let depth = 2; depth <= filters.levels; depth++) {
    const level = /** @type {import('./series.js').PhoneticDepth} */ (depth)
    /** @type {string[]} */
    const next = []
    for (const parent of frontier) {
      for (const child of children.get(parent) ?? []) {
        if (levels.has(child)) continue
        levels.set(child, level)
        next.push(child)
      }
    }
    frontier = next
    if (!frontier.length) break
  }
  return levels
}
