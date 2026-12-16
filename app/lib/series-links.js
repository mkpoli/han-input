import { roleGroups } from './roles.js'

/** @typedef {import('./roles.js').Entry} Entry */
/** @typedef {{first:string, second:string, inferred:boolean, count:number}} SeriesLink */

/** Look up the first-level component's own analysis across scripts, then
 * count only series members in the selected view. Never traverse recursively.
 * @param {Entry[]} source
 * @param {Entry[]} entries
 * @param {import('./series.js').Filters} filters
 * @returns {SeriesLink[]} */
export function seriesLinks(source, entries, filters) {
  const focus = filters.phonetic
  if (!focus) return []
  /** @type {Map<string,Map<string,boolean>>} */
  const edges = new Map()
  for (const {mappedChar:first,composition} of source) {
    if (!first || !composition) continue
    for (const {role,part:second,inferred} of composition.parts) {
      if (role !== 'phonetic' || !second || first === second || (first !== focus && second !== focus)) continue
      let targets = edges.get(first)
      if (!targets) edges.set(first, targets = new Map())
      targets.set(second, (targets.get(second) ?? true) && inferred)
    }
  }
  if (!edges.size) return []
  const candidates = entries.filter(e => e.composition?.parts.some(p => p.role === 'phonetic' && edges.has(p.part)))
  /** @type {import('./roles.js').RoleClue[]} */
  const clues = [{role:'phonetic',part:''}]
  if (filters.semantic) clues.push({role:'semantic',part:filters.semantic})
  const {series} = roleGroups(candidates,clues,filters.evidence,{...filters,byCharacter:true})
  const links = []
  for (const {part:first,count} of series) {
    for (const [second,inferred] of edges.get(first) ?? []) links.push({first,second,inferred,count})
  }
  return links.sort((a,b) => Number(b.first === focus) - Number(a.first === focus) || Number(a.inferred) - Number(b.inferred))
}
