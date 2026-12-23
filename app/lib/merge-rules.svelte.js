import { untrack } from 'svelte'
import { Room, pageRoom } from './wiki.svelte.js'
import { route } from './route.svelte.js'
import { setCommunityRules } from './merged-phonetics.js'
import { setCommunityHierarchy } from './phonetic-hierarchy.js'
import { hierarchyId } from '../../src/wiki.js'
import { isHan } from '../../src/fold.js'
import { say } from './clip.svelte.js'
import { t } from './i18n.svelte.js'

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

/** @type {Set<string>} */
const pendingUnlinks = new Set()

/** Publish a hierarchy unlink immediately without opening the modal editor.
 * Returns true if published (or already in flight), false if the write failed
 * so the caller can fall back to the modal editor.
 * @param {string} part
 * @param {string} parent
 * @returns {Promise<boolean>} */
export async function quickUnlinkHierarchy(part, parent) {
  const child = part.trim(), target = parent.trim()
  if ([...child].length !== 1 || [...target].length !== 1 || !isHan(child) || !isHan(target) || child === target) return false
  const id = hierarchyId(child, target)
  if (pendingUnlinks.has(id)) return true
  pendingUnlinks.add(id)
  const room = rulesRoom()
  const payload = /** @type {const} */ ({ kind: 'hierarchy', part: child, parent: target, link: false, source: '' })
  try {
    try {
      await room.write({ id, base: room.current(id)?.rev ?? 0, action: 'publish', data: payload })
    } catch (e) {
      if (!(e instanceof Error && e.message === 'wiki.conflict')) return false
      const latest = room.current(id)
      if (!latest) return false
      if (latest.data.kind === 'hierarchy' && !latest.data.link) {
        say(`${child} ✕ ${target} · ${t('phonetics.unlinked')}`)
        return true
      }
      await room.write({ id, base: latest.rev, action: 'publish', data: payload })
    }
    say(`${child} ✕ ${target} · ${t('phonetics.unlinked')}`)
    return true
  } catch {
    return false
  } finally {
    pendingUnlinks.delete(id)
  }
}

/** Remove an existing community merge or hierarchy rule (reverts to the base data;
 * revision history is preserved in the wiki log).
 * @param {string} id
 * @returns {Promise<boolean>} */
export async function removeCommunityRule(id) {
  if (!id || pendingUnlinks.has(id)) return false
  const room = rulesRoom()
  const current = room.current(id)
  if (!current || current.action === 'remove') return false
  pendingUnlinks.add(id)
  try {
    await room.write({ id, base: current.rev, action: 'remove' })
    say(t('wiki.saved'))
    return true
  } catch {
    return false
  } finally {
    pendingUnlinks.delete(id)
  }
}
