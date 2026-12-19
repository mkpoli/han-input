// Edits signed-in readers make to the 略字 page, each with a source: a correspondence added (リ for
// 𠂤, for every record or for one), a correspondence struck from one record, or a record marked as no
// abbreviation. The worker checks an edit with `editProblem`; the page lays the standing edits over
// the derived rows.

import { composeKeepingCompatibility } from '../../src/compose-text.js'

/** @typedef {'add' | 'remove' | 'exclude'} Action */
/** @typedef {{ action: Action, abbr: string, full: string, record: string, source: string, note: string }} Draft */
/** @typedef {Draft & { id: number, mine: boolean, name: string, at: number }} Edit */
/** @typedef {import('./abbreviations.js').Row} Row */
/** @typedef {import('./abbreviations.js').Pair} Pair */
/** @typedef {(a: string, b: string) => boolean} Same */

export const ACTIONS = /** @type {const} */ (['add', 'remove', 'exclude'])
export const PART_MAX = 40
export const SOURCE_MAX = 300
export const NOTE_MAX = 500
const RECORD = /^R\+[0-9A-F]{4,6}$/
// Invisible characters would make two parts or credits that look the same differ.
const PART = /^[^\p{Cc}\p{Cf}\p{Cs}\p{Z}]+$/u
const CONTROL = /[\0-\x09\x0B-\x1F\x7F-\x9F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/

/** Compatibility ideographs keep their own shapes, as the page's descriptions do. @param {unknown} value */
const text = value => typeof value === 'string' ? composeKeepingCompatibility(value).trim() : ''

/** An edit as the worker stores it, read from a request body. @param {unknown} body @returns {Draft} */
export function draftOf(body) {
  const item = body && typeof body === 'object' ? /** @type {Record<string, unknown>} */ (body) : {}
  return {
    action: /** @type {Action} */ (text(item.action)),
    abbr: text(item.abbr).replace(/\s+/gu, ''),
    full: text(item.full).replace(/\s+/gu, ''),
    record: text(item.record).toUpperCase(),
    source: text(item.source),
    note: text(item.note),
  }
}

/** What is wrong with an edit, or null. @param {Draft} draft @returns {'action' | 'record' | 'parts' | 'source' | 'note' | null} */
export function editProblem(draft) {
  if (!ACTIONS.includes(draft.action)) return 'action'
  if (draft.record && !RECORD.test(draft.record)) return 'record'
  if (draft.action === 'exclude') {
    if (!draft.record) return 'record'
    if (draft.abbr || draft.full) return 'parts'
  } else {
    for (const part of [draft.abbr, draft.full]) if (!part || [...part].length > PART_MAX || !PART.test(part)) return 'parts'
    if (draft.abbr === draft.full) return 'parts'
    if (draft.action === 'remove' && !draft.record) return 'record'
  }
  if (!draft.source || [...draft.source].length > SOURCE_MAX || CONTROL.test(draft.source) || draft.source.includes('\n')) return 'source'
  if ([...draft.note].length > NOTE_MAX || CONTROL.test(draft.note)) return 'note'
  return null
}

/** Two edits that say the same thing. @param {Draft} a @param {Draft} b */
export const sameEdit = (a, b) => a.action === b.action && a.abbr === b.abbr && a.full === b.full && a.record === b.record

/**
 * What the edits say about one record: the pairs added for it, each derived or added pair that is
 * struck, and whether the record is marked as no abbreviation.
 * @param {Row} row @param {Edit[]} edits @param {Same} same
 */
export function rowEdits(row, edits, same) {
  const mine = edits.filter(edit => edit.record === row.entry.code)
  const derived = row.targets.flatMap(target => target.alignment?.kind === 'component' ? target.alignment.pairs : [])
  const matches = (/** @type {Pair} */ a, /** @type {Pair} */ b) => same(a.abbr, b.abbr) && same(a.full, b.full)
  const added = mine.filter(edit => edit.action === 'add' && !derived.some(pair => matches(pair, edit)))
    .filter((edit, at, list) => list.findIndex(other => matches(other, edit)) === at)
  const removals = mine.filter(edit => edit.action === 'remove')
  return {
    added,
    excluded: mine.find(edit => edit.action === 'exclude') ?? null,
    /** The removal that stands against a pair, if any. @param {Pair} pair */
    removal: pair => removals.find(edit => matches(edit, pair)) ?? null,
  }
}

/** Correspondences added without a record, for one abbreviated part when a part is given.
 * @param {Edit[]} edits @param {Same} same @param {string} [part] */
export function generalPairs(edits, same, part = '') {
  return edits.filter(edit => edit.action === 'add' && !edit.record && (!part || same(edit.abbr, part)))
}
