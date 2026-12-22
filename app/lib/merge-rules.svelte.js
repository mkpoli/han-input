import { untrack } from 'svelte'
import { Room, pageRoom } from './wiki.svelte.js'
import { route } from './route.svelte.js'
import { setCommunityRules } from './merged-phonetics.js'
import { setCommunityHierarchy } from './phonetic-hierarchy.js'

/** @typedef {import('../../src/wiki.js').Merge} Merge */
/** @typedef {import('../../src/wiki.js').Hierarchy} Hierarchy */
/** @typedef {import('../../src/wiki.js').Revision} Revision */
/** @typedef {{part:string, head:string, merge:boolean, source:string, note:string}} RuleDraft */
/** @typedef {{part:string, parent:string, link:boolean, source:string, note:string, previousParent?:string}} HierarchyDraft */

// The 聲符一覽 page owns the merge decisions; other pages read the same topic.
const shared = new Room('page:/phonetics')
export const rulesRoom = () => route.page === 'phonetics' ? pageRoom() : shared

/** Published decisions, oldest first. */
const rows = $derived(rulesRoom().active
  .filter(row => row.data.kind === 'merge')
  .sort((a, b) => a.rev - b.rev))
// Comments and suggestions in the room leave this key alone, so series grouping
// recomputes only when a decision changes.
const key = $derived(rows.map(row => row.rev).join(','))
const rules = $derived.by(() => {
  void key
  const next = untrack(() => rows.map(row => /** @type {Merge} */ (row.data)))
  setCommunityRules(next)
  return next
})

/** The decisions in force. Reading this inside a derived value keeps the series
 * grouping in step with them, so call it before any `seriesHead` work. */
export const mergeRules = () => rules

/** Published decision rows, newest first, for the rules table. */
export const ruleRows = () => { void key; return untrack(() => [...rows].reverse()) }

/** Published hierarchy decisions, oldest first. */
const hierarchyRowsRaw = $derived(rulesRoom().active
  .filter(row => row.data.kind === 'hierarchy')
  .sort((a, b) => a.rev - b.rev))
const hierarchyKey = $derived(hierarchyRowsRaw.map(row => row.rev).join(','))
const hierarchyList = $derived.by(() => {
  void hierarchyKey
  const next = untrack(() => hierarchyRowsRaw.map(row => /** @type {Hierarchy} */ (row.data)))
  setCommunityHierarchy(next)
  return next
})

/** Hierarchy decisions in force. Read this inside a derived value before `seriesLinks`
 * or `seriesDescendants` so level grouping recomputes when hierarchy rules change. */
export const hierarchyRules = () => hierarchyList

/** Published hierarchy decision rows, newest first, for the rules table. */
export const hierarchyRuleRows = () => { void hierarchyKey; return untrack(() => [...hierarchyRowsRaw].reverse()) }

let followers = 0
/** @type {(() => void) | undefined} */
let stop
/** Connect to the decisions from any view that groups series; views share one connection. */
export function followRules() {
  if (route.page === 'phonetics') return
  if (followers++ === 0) stop = shared.connect()
  return () => { if (--followers === 0) { stop?.(); stop = undefined } }
}
