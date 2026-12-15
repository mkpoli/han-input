import { loadDialects, withUsages } from './dialects.js'
import { dialectRoom } from './wiki.svelte.js'

/** @typedef {{ id:string, base:number, data:import('../../src/wiki.js').Usage }} Draft */
export const dialect = $state({
  failed: false,
  editor: /** @type {Draft | null} */ (null),
})
let original = $state.raw(/** @type {import('./dialects.js').Dialects | null} */ (null))
const view = $derived(original && withUsages(original, dialectRoom().active))
export const dialectView = () => view
const sources = $derived(new Map(original?.entries.flatMap(entry => entry.rows.map(row => [row.id, row]))))
/** @param {string} id */
export const dialectSource = id => sources.get(id)

export async function startDialects() {
  dialect.failed = false
  try { original = await loadDialects() } catch { dialect.failed = true }
}

/** @param {string} key @param {string[]} sets @param {import('./dialects.js').DialectRow} [row] */
export function editUsage(key, sets, row) {
  const id = row?.id ?? 'new-' + crypto.randomUUID()
  dialect.editor = {
    id, base: dialectRoom().current(id)?.rev ?? 0,
    data: { kind: 'dialect', key, sets: [...sets], def: row?.def ?? '', note: row?.note ?? '', source: row?.source ?? '',
      readings: row?.readings?.length ? row.readings.map(([place,form]) => [place,form]) : [['','']] },
  }
}
