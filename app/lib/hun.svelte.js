import { pageRoom } from './wiki.svelte.js'
import { draftOf, indexHun, loadHun, mergeDrafts, parseDrafts, sameDraft } from './hun.js'

const KEY = 'han-input:hun:v1'

/** @returns {import('./hun.js').Reading[]} */
function readDrafts() {
  const raw = localStorage.getItem(KEY)
  if (!raw) return []
  const { drafts, damaged } = parseDrafts(raw)
  if (damaged) {
    try { localStorage.setItem(KEY + ':backup', raw) } catch { /* The intact drafts are still readable. */ }
  }
  return drafts
}

export const hun = $state({
  data: /** @type {import('./hun.js').Hun | null} */ (null),
  failed: false,
  drafts: /** @type {import('./hun.js').Reading[]} */ ([]),
  storageError: false,
  shared: false,
  editor: /** @type {import('./hun.js').Reading | null} */ (null),
})

const shared = $derived(pageRoom().active.flatMap(row => row.data.kind === 'hun' ? [row.data] : []))
const index = $derived(hun.data ? indexHun(hun.data, hun.drafts, shared) : { readings: [], other: [] })
export const hunIndex = () => index

export function refreshDrafts() {
  try {
    hun.drafts = readDrafts()
    hun.storageError = false
  } catch { hun.storageError = true }
}

export async function startHun() {
  refreshDrafts()
  hun.failed = false
  try { hun.data = await loadHun() } catch { hun.failed = true }
}

/** @param {import('./hun.js').Reading} row @param {boolean} [discard]
 * @param {import('./hun.js').Reading | null} expected */
export function updateDraft(row, discard = false, expected = row) {
  try {
    const drafts = readDrafts()
    if (!sameDraft(drafts.find(item => item.id === row.id), expected ?? undefined)) {
      hun.drafts = drafts
      hun.storageError = false
      return false
    }
    const next = drafts.filter(item => item.id !== row.id)
    if (!discard) next.unshift(draftOf(row))
    localStorage.setItem(KEY, JSON.stringify(next))
    hun.drafts = next
    hun.storageError = false
    return true
  } catch {
    hun.storageError = true
    return false
  }
}

/** @param {import('./hun.js').Reading[]} incoming
 * @param {boolean | ReadonlyMap<string, import('./hun.js').Reading>} [overwrite] */
export function importDrafts(incoming, overwrite = false) {
  try {
    const current = readDrafts()
    const merged = mergeDrafts(current, incoming, overwrite)
    if (merged.added || merged.replaced) {
      localStorage.setItem(KEY, JSON.stringify(merged.drafts))
    }
    hun.drafts = merged.drafts
    hun.storageError = false
    return { ok: true, ...merged }
  } catch {
    hun.storageError = true
    return { ok: false, drafts: hun.drafts, added: 0, replaced: 0, unchanged: 0, conflicts: 0, conflicting: /** @type {import('./hun.js').Reading[]} */ ([]) }
  }
}

/** @param {string} char @param {import('./hun.js').DisplayRow} [row] */
export function editHun(char, row) {
  const editor = row ? draftOf(row) : { id: '', char, dialect: '', reading: '', source: '' }
  if (row?.unclassified) editor.source = ''
  editor.base = row?.draft ? row.base ?? 0 : pageRoom().current('hun-' + editor.id)?.rev ?? 0
  hun.shared = false
  hun.editor = editor
}
