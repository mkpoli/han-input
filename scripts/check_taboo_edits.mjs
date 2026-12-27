// Run with bun scripts/check_taboo_edits.mjs [origin] after changing data/taboo.json, and before a deploy.
// A saved page edit of /taboo replaces its table entry, so a later correction in the table stays invisible.
// Once the entry holds the content of an edit, put the number of that edit in its `savedRev`: the page then shows the entry.
// Lists every saved edit with the fields that differ from the table. Reads only; exits 1 when any differ.
import data from '../data/taboo.json' with { type: 'json' }
import { applyTabooRevision, entryCategory, holdsSavedEdit } from '../src/taboo.js'

/** @typedef {import('../src/taboo.js').TabooEntry} TabooEntry */
/** @typedef {{ rev: number, id: string, action: string, data: import('../src/wiki.js').Taboo }} SavedEdit */
/** @typedef {{ field: string, table: unknown, page: unknown }} Difference */

/** @param {TabooEntry} entry @returns {Record<string, unknown>} */
const shown = ({ savedRev, ...entry }) => ({ ...entry, category: entryCategory(entry) })

/**
 * @param {readonly TabooEntry[]} entries
 * @param {readonly SavedEdit[]} edits
 * @returns {{ rev: number, id: string, state: 'held' | 'same' | 'differs' | 'removed' | 'page-only', differences: Difference[] }[]}
 */
export function compareSavedEdits(entries, edits) {
  const byId = new Map(entries.map(entry => [entry.id, entry]))
  return edits.map(({ rev, id: key, action, data: saved }) => {
    const id = key.replace(/^taboo-/, '')
    const entry = byId.get(id)
    if (holdsSavedEdit(entry, rev)) return { rev, id, state: 'held', differences: [] }
    if (!entry) return { rev, id, state: action === 'remove' ? 'removed' : 'page-only', differences: [] }
    if (action === 'remove') return { rev, id, state: 'removed', differences: [{ field: 'entry', table: entry.char, page: undefined }] }
    const table = shown(entry)
    const page = shown(applyTabooRevision(entry, id, saved))
    const differences = [...new Set([...Object.keys(table), ...Object.keys(page)])]
      .filter(field => !Bun.deepEquals(table[field], page[field]))
      .map(field => ({ field, table: table[field], page: page[field] }))
    return { rev, id, state: differences.length ? 'differs' : 'same', differences }
  })
}

/** @param {string} origin @returns {Promise<SavedEdit[]>} */
async function savedEdits(origin) {
  /** @type {SavedEdit[]} */
  const edits = []
  for (;;) {
    const after = edits.at(-1)?.rev ?? 0
    const res = await fetch(`${origin}/api/wiki?topic=${encodeURIComponent('page:/taboo')}&after=${after}`)
    if (!res.ok) throw new Error(`Expected the saved edits of /taboo, got ${res.status}`)
    const rows = /** @type {SavedEdit[]} */ (await res.json())
    if (!rows.length) return edits
    edits.push(...rows)
  }
}

if (import.meta.main) {
  const rows = compareSavedEdits(/** @type {TabooEntry[]} */ (data.entries), await savedEdits(process.argv[2] ?? 'https://han.mkpo.li'))
  for (const { rev, id, state, differences } of rows) {
    console.log(`${String(rev).padStart(4)}  ${state.padEnd(9)}  ${id}`)
    for (const { field, table, page } of differences) console.log(`        ${field}: table ${JSON.stringify(table) ?? '-'} | page ${JSON.stringify(page) ?? '-'}`)
  }
  if (rows.some(row => row.differences.length)) process.exit(1)
}
