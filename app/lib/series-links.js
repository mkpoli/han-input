import { isTableInference } from './series.js'
import { roleGroups } from './roles.js'
import { seriesHead } from './merged-phonetics.js'

/** @typedef {import('./roles.js').Entry} Entry */
/** @typedef {{first:string, second:string, inferred:boolean, sourceId:string|number, count:number}} SeriesLink */

/** Look up the second-level phonetic component's own analysis across scripts
 * (second -> first, e.g. 蓮 -> 連), then count only series members in the
 * selected view. Never traverse recursively.
 * @param {Entry[]} source
 * @param {Entry[]} entries
 * @param {import('./series.js').Filters} filters
 * @returns {SeriesLink[]} */
export function seriesLinks(source, entries, filters) {
  const focus = filters.phonetic
  if (!focus) return []
  /** @type {Map<string,Map<string,{inferred:boolean,sourceId:string|number}>>} */
  const edges = new Map()
  for (const {id,mappedChar,composition} of source) {
    const second = seriesHead(mappedChar)
    if (!second || !composition) continue
    if (filters.excludeTableInferences && isTableInference(composition)) continue
    for (const {role,part,inferred} of composition.parts) {
      const first = seriesHead(part)
      if (role !== 'phonetic' || !first || second === first || (second !== focus && first !== focus)) continue
      let targets = edges.get(second)
      if (!targets) edges.set(second, targets = new Map())
      const prior = targets.get(first)
      if (!prior || (prior.inferred && !inferred)) targets.set(first, {inferred,sourceId:id})
    }
  }
  if (!edges.size) return []
  const candidates = entries.filter(e => e.composition?.parts.some(p => p.role === 'phonetic' && edges.has(seriesHead(p.part))))
  /** @type {import('./roles.js').RoleClue[]} */
  const clues = [{role:'phonetic',part:''}]
  if (filters.semantic) clues.push({role:'semantic',part:filters.semantic})
  const {series} = roleGroups(candidates,clues,filters.evidence,{...filters,byCharacter:true})
  const links = []
  for (const {part:second,count} of series) {
    for (const [first,analysis] of edges.get(second) ?? []) links.push({first,second,...analysis,count})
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
  /** @type {Map<string, Set<string>>} */
  const children = new Map()
  for (const {mappedChar, composition} of source) {
    const child = seriesHead(mappedChar)
    if (!child || !composition) continue
    if (filters.excludeTableInferences && isTableInference(composition)) continue
    for (const {role, part} of composition.parts) {
      if (role !== 'phonetic') continue
      const parent = seriesHead(part)
      if (!parent || parent === child) continue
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
