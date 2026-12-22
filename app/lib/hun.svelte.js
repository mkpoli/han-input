import { account, loadAccount } from './account.svelte.js'
import { pageRoom } from './wiki.svelte.js'
import { chunkDraftBatch, draftOf, indexHun, loadHun, mergeDrafts, parseDrafts, readingForEdit, sameDraft, visibleHun } from './hun.js'

const KEY = 'han-input:hun:v1'

/** @returns {import('./hun.js').Reading[]} */
function readLocalDrafts() {
  const raw = localStorage.getItem(KEY)
  if (!raw) return []
  const { drafts, damaged } = parseDrafts(raw)
  if (damaged) {
    try { localStorage.setItem(KEY + ':backup', raw) } catch { /* The intact drafts are still readable. */ }
  }
  return drafts
}

/** Remove only current localStorage drafts that match the server copy, preserving any edits
 * made in another tab while migration was in flight.
 * @param {import('./hun.js').Reading[]} serverDrafts */
function pruneMigratedLocal(serverDrafts) {
  let currentLocal
  try { currentLocal = readLocalDrafts() } catch { return }
  const serverById = new Map(serverDrafts.map(row => [row.id, row]))
  const remaining = currentLocal.filter(row => {
    const remote = serverById.get(row.id)
    return !remote || !sameDraft(row, remote)
  })
  try {
    if (remaining.length) localStorage.setItem(KEY, JSON.stringify(remaining))
    else localStorage.removeItem(KEY)
  } catch { /* Server copy is already saved. */ }
}

export const hun = $state({
  data: /** @type {import('./hun.js').Hun | null} */ (null),
  failed: false,
  drafts: /** @type {import('./hun.js').Reading[]} */ ([]),
  storageError: false,
  synced: false,
  syncing: false,
  shared: false,
  draftsOnly: false,
  editor: /** @type {import('./hun.js').DisplayRow | null} */ (null),
})

const shared = $derived(pageRoom().active.flatMap(row => row.data.kind === 'hun' ? [row.data] : []))
const index = $derived(hun.data ? indexHun(hun.data, hun.drafts, shared) : { readings: [], other: [], drafts: [] })
/** @param {string} [char] */
export const hunIndex = (char) => visibleHun(index, hun.draftsOnly, char)

let syncToken = 0
/** @type {string | null | undefined} */
let syncedSub
/** @type {Set<string>} */
const migratedSubs = new Set()

/** @param {import('./hun.js').Reading[]} drafts */
function setDrafts(drafts) {
  hun.drafts = drafts
  if (!drafts.length) hun.draftsOnly = false
  hun.storageError = false
}

/** @param {string} id @param {import('./hun.js').Reading | null} serverDraft */
function applyServerDraft(id, serverDraft) {
  const rest = hun.drafts.filter(item => item.id !== id)
  setDrafts(serverDraft ? [draftOf(serverDraft), ...rest] : rest)
}

/** Refresh drafts from the server when signed in, or from localStorage when signed out.
 * @param {{ force?: boolean }} [options] */
export async function refreshDrafts(options = {}) {
  const sub = account.person?.sub ?? null
  if (!sub) {
    syncToken++
    syncedSub = null
    hun.synced = false
    hun.syncing = false
    try {
      setDrafts(readLocalDrafts())
    } catch {
      setDrafts([])
      hun.storageError = true
    }
    return
  }
  if (!options.force && syncedSub === sub && hun.synced) return
  const token = ++syncToken
  hun.syncing = true
  try {
    let localDrafts = /** @type {import('./hun.js').Reading[]} */ ([])
    if (!migratedSubs.has(sub)) {
      try { localDrafts = readLocalDrafts() } catch { localDrafts = [] }
    }
    /** @type {import('./hun.js').Reading[]} */
    let drafts = []
    if (localDrafts.length) {
      const chunks = chunkDraftBatch(localDrafts, false)
      for (const chunk of chunks) {
        const response = await fetch('/api/hun/drafts', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(chunk),
        })
        if (token !== syncToken || account.person?.sub !== sub) return
        if (response.status === 401) {
          syncedSub = null
          hun.synced = false
          try { setDrafts(readLocalDrafts()) } catch { setDrafts([]); hun.storageError = true }
          return
        }
        if (!response.ok) {
          hun.storageError = true
          return
        }
        const body = await response.json()
        if (token !== syncToken || account.person?.sub !== sub) return
        drafts = Array.isArray(body?.drafts) ? body.drafts.map(draftOf) : []
      }
      migratedSubs.add(sub)
      pruneMigratedLocal(drafts)
    } else {
      const response = await fetch('/api/hun/drafts', { credentials: 'same-origin' })
      if (token !== syncToken || account.person?.sub !== sub) return
      if (response.status === 401) {
        syncedSub = null
        hun.synced = false
        try { setDrafts(readLocalDrafts()) } catch { setDrafts([]); hun.storageError = true }
        return
      }
      if (!response.ok) {
        hun.storageError = true
        return
      }
      const body = await response.json()
      if (token !== syncToken || account.person?.sub !== sub) return
      drafts = Array.isArray(body?.drafts) ? body.drafts.map(draftOf) : []
    }
    syncedSub = sub
    hun.synced = true
    setDrafts(drafts)
  } catch {
    if (token === syncToken) hun.storageError = true
  } finally {
    if (token === syncToken) hun.syncing = false
  }
}

export async function startHun() {
  const accountReady = loadAccount().then(() => refreshDrafts({ force: true }))
  hun.failed = false
  try { hun.data = await loadHun() } catch { hun.failed = true }
  await accountReady
}

/** @param {import('./hun.js').Reading} row @param {boolean} [discard]
 * @param {import('./hun.js').Reading | null} [expected]
 * @returns {Promise<boolean>} */
export async function updateDraft(row, discard = false, expected = row) {
  if (account.person) {
    const sub = account.person.sub
    const token = ++syncToken
    try {
      const response = discard
        ? await fetch(`/api/hun/drafts?id=${encodeURIComponent(row.id)}`, {
            method: 'DELETE',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ expected: expected ?? null }),
          })
        : await fetch('/api/hun/drafts', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ draft: draftOf(row), expected: expected ?? null }),
          })
      if (account.person?.sub !== sub) return false
      if (response.status === 409) {
        const body = await response.json().catch(() => null)
        if (account.person?.sub !== sub) return false
        if (body && 'draft' in body) {
          syncToken = Math.max(syncToken, token) + 1
          applyServerDraft(row.id, body.draft)
          return false
        }
        hun.storageError = true
        return false
      }
      if (response.status === 204 || response.status === 404) {
        syncToken = Math.max(syncToken, token) + 1
        setDrafts(hun.drafts.filter(item => item.id !== row.id))
        return true
      }
      if (!response.ok) {
        hun.storageError = true
        return false
      }
      const body = await response.json()
      if (account.person?.sub !== sub) return false
      const saved = body?.draft ? draftOf(body.draft) : draftOf(row)
      syncToken = Math.max(syncToken, token) + 1
      setDrafts([saved, ...hun.drafts.filter(item => item.id !== saved.id)])
      return true
    } catch {
      if (account.person?.sub === sub) hun.storageError = true
      return false
    }
  }
  try {
    const drafts = readLocalDrafts()
    if (!sameDraft(drafts.find(item => item.id === row.id), expected ?? undefined)) {
      setDrafts(drafts)
      return false
    }
    const next = drafts.filter(item => item.id !== row.id)
    if (!discard) next.unshift(draftOf(row))
    localStorage.setItem(KEY, JSON.stringify(next))
    setDrafts(next)
    return true
  } catch {
    hun.storageError = true
    return false
  }
}

/** @param {import('./hun.js').Reading[]} incoming
 * @param {boolean | ReadonlyMap<string, import('./hun.js').Reading>} [overwrite] */
export async function importDrafts(incoming, overwrite = false) {
  if (account.person) {
    const sub = account.person.sub
    const token = ++syncToken
    const chunks = chunkDraftBatch(incoming, overwrite)
    let added = 0
    let replaced = 0
    let unchanged = 0
    let conflicts = 0
    let latestDrafts = hun.drafts
    let syncedAny = false
    const applyCommitted = () => {
      if (!syncedAny || account.person?.sub !== sub) return
      if (token === syncToken) {
        syncToken++
        setDrafts(latestDrafts)
      } else {
        void refreshDrafts({ force: true })
      }
    }
    try {
      for (const chunk of chunks) {
        const response = await fetch('/api/hun/drafts', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(chunk),
        })
        if (account.person?.sub !== sub || !response.ok) {
          applyCommitted()
          if (account.person?.sub === sub) hun.storageError = true
          return { ok: false, drafts: hun.drafts, added, replaced, unchanged, conflicts, conflicting: /** @type {import('./hun.js').Reading[]} */ ([]) }
        }
        const body = await response.json()
        if (account.person?.sub !== sub) {
          return { ok: false, drafts: hun.drafts, added, replaced, unchanged, conflicts, conflicting: /** @type {import('./hun.js').Reading[]} */ ([]) }
        }
        latestDrafts = Array.isArray(body?.drafts) ? body.drafts.map(draftOf) : latestDrafts
        syncedAny = true
        added += Number(body?.added ?? 0)
        replaced += Number(body?.replaced ?? 0)
        unchanged += Number(body?.unchanged ?? 0)
        conflicts += Number(body?.conflicts ?? 0)
      }
      applyCommitted()
      return {
        ok: true,
        drafts: hun.drafts,
        added,
        replaced,
        unchanged,
        conflicts,
        conflicting: /** @type {import('./hun.js').Reading[]} */ ([]),
      }
    } catch {
      applyCommitted()
      if (account.person?.sub === sub) hun.storageError = true
      return { ok: false, drafts: hun.drafts, added, replaced, unchanged, conflicts, conflicting: /** @type {import('./hun.js').Reading[]} */ ([]) }
    }
  }
  try {
    const current = readLocalDrafts()
    const merged = mergeDrafts(current, incoming, overwrite)
    if (merged.added || merged.replaced) {
      localStorage.setItem(KEY, JSON.stringify(merged.drafts))
    }
    setDrafts(merged.drafts)
    return { ok: true, ...merged }
  } catch {
    hun.storageError = true
    return { ok: false, drafts: hun.drafts, added: 0, replaced: 0, unchanged: 0, conflicts: 0, conflicting: /** @type {import('./hun.js').Reading[]} */ ([]) }
  }
}

/** @param {string} char @param {import('./hun.js').DisplayRow} [row] */
export function editHun(char, row) {
  const revision = row && pageRoom().current('hun-' + row.id)?.rev
  hun.shared = false
  hun.editor = readingForEdit(char, row, revision ?? 0)
}
