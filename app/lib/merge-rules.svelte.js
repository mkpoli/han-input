import { Room, pageRoom } from './wiki.svelte.js'
import { route } from './route.svelte.js'
import { mergeId } from '../../src/wiki.js'
import { setCommunityRules } from './merged-phonetics.js'

/** @typedef {import('../../src/wiki.js').Merge} Merge */
/** @typedef {import('../../src/wiki.js').Revision} Revision */
/** @typedef {{part:string, head:string, merge:boolean, source:string, note:string}} RuleDraft */

// The 聲符一覽 page owns the merge decisions; other pages read the same topic.
const shared = new Room('page:/phonetics')
export const rulesRoom = () => route.page === 'phonetics' ? pageRoom() : shared

/** Published decisions, oldest first. */
const rows = $derived(rulesRoom().active
  .filter(row => row.data.kind === 'merge')
  .sort((a, b) => a.rev - b.rev))
const rules = $derived(rows.map(row => /** @type {Merge} */ (row.data)))

/** The decisions in force. Reading this inside a derived value also brings the
 * series grouping up to date, so call it before any `seriesHead` work. */
export function mergeRules() {
  setCommunityRules(rules)
  return rules
}

/** Published decision rows, newest first, for the rules table. */
export const ruleRows = () => [...rows].reverse()

/** Connect to the decisions from a page that is not 聲符一覽. */
export const followRules = () => route.page === 'phonetics' ? undefined : shared.connect()

/** Publish a decision on one pair.
 * @param {string} part @param {string} head @param {boolean} merge @param {string} source @param {string} [note] */
export function decide(part, head, merge, source, note) {
  const room = rulesRoom()
  const id = mergeId(part, head)
  return room.write({ id, base: room.current(id)?.rev ?? 0, action: 'publish',
    data: { kind: 'merge', part, head, merge, source, ...(note ? { note } : {}) } })
}
