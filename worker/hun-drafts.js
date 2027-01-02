import { catalogue } from '../app/lib/hun-catalogue.js'
import { krHunCatalogue } from '../app/lib/kr-hun-catalogue.js'
import { draftOf, fields, MAX_IMPORT_DRAFTS, mergeDrafts, sameDraft, validDraft } from '../app/lib/hun.js'
import { personOf } from './auth.js'

/** @typedef {import('./auth.js').AuthBindings & { WRITES: import('@cloudflare/workers-types').RateLimit, READS: import('@cloudflare/workers-types').RateLimit }} DraftBindings */
/** @typedef {import('../app/lib/hun.js').Reading} Reading */

export const DRAFTS_MAX = MAX_IMPORT_DRAFTS
const BODY_MAX = 16 * 1024
const BATCH_BODY_MAX = 2 * 1024 * 1024
const BATCH_CHUNK = 100
const ID_PATTERN = /^[\w-]{1,100}$/
const MOE_ID_PATTERN = /^moe-\d{1,20}$/
const CONTROL_CHARS = /[\u0000-\u0008\u000a-\u001f\u007f]/
const catalogueById = new Map([...catalogue, ...krHunCatalogue].map(row => [row.id, row]))

const headers = { 'cache-control': 'no-store' }
/** @param {number} status @param {unknown} [body] */
const answer = (status, body) => body === undefined ? new Response(null, { status, headers }) : Response.json(body, { status, headers })

export const SQL = {
  list: 'SELECT id, payload, updated_at FROM hun_drafts WHERE sub = ?1 ORDER BY updated_at DESC, id ASC LIMIT ?2',
  get: 'SELECT payload, updated_at FROM hun_drafts WHERE sub = ?1 AND id = ?2',
  insertCapped: 'INSERT INTO hun_drafts (sub, id, payload, updated_at) SELECT ?1, ?2, ?3, ?4 WHERE NOT EXISTS (SELECT 1 FROM hun_drafts WHERE sub = ?1 AND id = ?2) AND (SELECT COUNT(*) FROM (SELECT 1 FROM hun_drafts WHERE sub = ?1 LIMIT ?5)) < ?5',
  update: 'UPDATE hun_drafts SET payload = ?3, updated_at = ?4 WHERE sub = ?1 AND id = ?2',
  updateIfMatch: 'UPDATE hun_drafts SET payload = ?3, updated_at = ?4 WHERE sub = ?1 AND id = ?2 AND payload = ?5',
  remove: 'DELETE FROM hun_drafts WHERE sub = ?1 AND id = ?2',
  removeIfMatch: 'DELETE FROM hun_drafts WHERE sub = ?1 AND id = ?2 AND payload = ?3',
}

/** Validate and strip a client-supplied draft down to canonical persisted fields.
 * @param {unknown} value @returns {Reading | null} */
export function sanitizeDraft(value) {
  if (!validDraft(value) || !ID_PATTERN.test(value.id)) return null
  if (fields.some(key => (value[key]?.length ?? 0) > 300 || CONTROL_CHARS.test(value[key] ?? ''))) return null
  const original = catalogueById.get(value.id)
  let reference = original?.reference
  if (!original && !value.id.startsWith('local-') && !value.id.startsWith('cited-')) {
    if (!MOE_ID_PATTERN.test(value.id)) return null
    reference = value.id.slice(4)
  }
  const clean = draftOf({ ...value, reference })
  /** @type {Reading} */
  const stored = { id: clean.id, char: clean.char, dialect: clean.dialect, reading: clean.reading, source: clean.source }
  // Normalize base to undefined when 0 so canonical JSON matches sameDraft's (base ?? 0) semantics.
  if (clean.base) stored.base = clean.base
  if (clean.reference !== undefined) stored.reference = clean.reference
  for (const key of fields) {
    if (clean[key] !== undefined) stored[key] = clean[key]
  }
  return stored
}

/** @param {Reading} draft */
const serializeDraft = draft => JSON.stringify(draft)

/** @param {unknown} raw @returns {Reading | null} */
function parseStored(raw) {
  if (typeof raw !== 'string') return null
  try {
    const parsed = JSON.parse(raw)
    return validDraft(parsed) ? draftOf(parsed) : null
  } catch { return null }
}

/** @param {Request} request @param {number} maxBytes */
async function readJson(request, maxBytes) {
  if ((request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase() !== 'application/json') {
    return { error: 415, body: null }
  }
  const raw = await request.text()
  if (new TextEncoder().encode(raw).length > maxBytes) return { error: 413, body: null }
  try { return { error: 0, body: JSON.parse(raw) } } catch { return { error: 400, body: null } }
}

/** Private per-account /hun drafts synced across devices for signed-in users.
 * @param {Request} request @param {DraftBindings} env */
export async function hunDraftsRequest(request, env) {
  const db = env.DB
  if (!db) return answer(503)
  const url = new URL(request.url)
  const ip = request.headers.get('cf-connecting-ip') ?? 'local'
  if (request.method === 'GET') {
    if (!(await env.READS.limit({ key: ip })).success) return answer(429)
    const person = await personOf(request, env)
    if (!person) return answer(401)
    const { results } = await db.prepare(SQL.list).bind(person.sub, DRAFTS_MAX).all()
    const drafts = results.flatMap(row => {
      const parsed = parseStored(row.payload)
      return parsed ? [parsed] : []
    })
    return answer(200, { drafts })
  }
  if (!['PUT', 'POST', 'DELETE'].includes(request.method)) return answer(405)
  if (request.headers.get('origin') !== url.origin) return answer(403)
  if (!(await env.WRITES.limit({ key: ip })).success) return answer(429)
  const person = await personOf(request, env)
  if (!person) return answer(401)

  if (request.method === 'DELETE') {
    const id = url.searchParams.get('id') ?? ''
    if (!ID_PATTERN.test(id)) return answer(400)
    const hasBody = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase() === 'application/json'
    /** @type {Reading | null | undefined} */
    let expected
    if (hasBody) {
      const parsed = await readJson(request, BODY_MAX)
      if (parsed.error) return answer(parsed.error)
      if (parsed.body && typeof parsed.body === 'object' && 'expected' in parsed.body) {
        if (parsed.body.expected === null) expected = null
        else {
          const clean = sanitizeDraft(parsed.body.expected)
          if (!clean) return answer(400)
          expected = clean
        }
      }
    }
    if (expected === null) {
      const existingRow = await db.prepare(SQL.get).bind(person.sub, id).first()
      const current = existingRow ? parseStored(existingRow.payload) : null
      if (current) return answer(409, { draft: current })
      return answer(404)
    }
    if (expected !== undefined) {
      const done = await db.prepare(SQL.removeIfMatch).bind(person.sub, id, serializeDraft(expected)).run()
      if (done.meta.changes) return answer(204)
      const existingRow = await db.prepare(SQL.get).bind(person.sub, id).first()
      const current = existingRow ? parseStored(existingRow.payload) : null
      return answer(409, { draft: current })
    }
    const done = await db.prepare(SQL.remove).bind(person.sub, id).run()
    return answer(done.meta.changes ? 204 : 404)
  }

  if (request.method === 'PUT') {
    const parsed = await readJson(request, BODY_MAX)
    if (parsed.error) return answer(parsed.error)
    const body = parsed.body
    if (!body || typeof body !== 'object') return answer(400)
    const draft = sanitizeDraft(body.draft)
    if (!draft) return answer(400)
    /** @type {Reading | null | undefined} */
    let expected
    if ('expected' in body) {
      if (body.expected === null) expected = null
      else {
        const cleanExpected = sanitizeDraft(body.expected)
        if (!cleanExpected) return answer(400)
        expected = cleanExpected
      }
    }
    const now = Date.now()
    const payload = serializeDraft(draft)
    if (expected === null) {
      const done = await db.prepare(SQL.insertCapped).bind(person.sub, draft.id, payload, now, DRAFTS_MAX).run()
      if (done.meta.changes) return answer(200, { draft: draftOf(draft) })
      const existingRow = await db.prepare(SQL.get).bind(person.sub, draft.id).first()
      if (existingRow) return answer(409, { draft: parseStored(existingRow.payload) })
      return answer(409, { problem: 'limit' })
    }
    if (expected !== undefined) {
      const done = await db.prepare(SQL.updateIfMatch).bind(person.sub, draft.id, payload, now, serializeDraft(expected)).run()
      if (done.meta.changes) return answer(200, { draft: draftOf(draft) })
      const existingRow = await db.prepare(SQL.get).bind(person.sub, draft.id).first()
      return answer(409, { draft: existingRow ? parseStored(existingRow.payload) : null })
    }
    const updated = await db.prepare(SQL.update).bind(person.sub, draft.id, payload, now).run()
    if (updated.meta.changes) return answer(200, { draft: draftOf(draft) })
    const inserted = await db.prepare(SQL.insertCapped).bind(person.sub, draft.id, payload, now, DRAFTS_MAX).run()
    if (inserted.meta.changes) return answer(200, { draft: draftOf(draft) })
    const existingRow = await db.prepare(SQL.get).bind(person.sub, draft.id).first()
    if (existingRow) {
      const retried = await db.prepare(SQL.update).bind(person.sub, draft.id, payload, now).run()
      if (retried.meta.changes) return answer(200, { draft: draftOf(draft) })
      const reinserted = await db.prepare(SQL.insertCapped).bind(person.sub, draft.id, payload, now, DRAFTS_MAX).run()
      if (reinserted.meta.changes) return answer(200, { draft: draftOf(draft) })
      return answer(409, { problem: 'conflict' })
    }
    return answer(409, { problem: 'limit' })
  }

  // POST: batch merge (used for backup import and signing in with existing local drafts).
  const parsed = await readJson(request, BATCH_BODY_MAX)
  if (parsed.error) return answer(parsed.error)
  const body = parsed.body
  if (!body || typeof body !== 'object' || !Array.isArray(body.drafts) || body.drafts.length > DRAFTS_MAX) {
    return answer(400)
  }
  /** @type {Map<string, Reading>} */
  const incomingById = new Map()
  for (const item of body.drafts) {
    const clean = sanitizeDraft(item)
    if (!clean) return answer(400)
    const other = incomingById.get(clean.id)
    if (other && !sameDraft(other, clean)) return answer(400)
    incomingById.set(clean.id, clean)
  }
  /** @type {boolean | Map<string, Reading>} */
  let overwrite = false
  if (typeof body.overwrite === 'boolean') {
    overwrite = body.overwrite
  } else if (body.overwrite && typeof body.overwrite === 'object' && !Array.isArray(body.overwrite)) {
    const entries = Object.entries(body.overwrite)
    if (entries.length > DRAFTS_MAX) return answer(400)
    const map = new Map()
    for (const [id, item] of entries) {
      const clean = sanitizeDraft(item)
      if (!clean || clean.id !== id) return answer(400)
      map.set(id, draftOf(clean))
    }
    overwrite = map
  } else if (body.overwrite !== undefined) {
    return answer(400)
  }

  const { results } = await db.prepare(SQL.list).bind(person.sub, DRAFTS_MAX).all()
  /** @type {Map<string, string>} */
  const existingPayloadById = new Map()
  /** @type {Reading[]} */
  const existing = []
  for (const row of results) {
    const item = parseStored(row.payload)
    if (item && typeof row.payload === 'string') {
      existing.push(item)
      existingPayloadById.set(item.id, row.payload)
    }
  }
  const incoming = [...incomingById.values()]
  const merged = mergeDrafts(existing, incoming, overwrite)
  if (merged.drafts.length > DRAFTS_MAX) return answer(409, { problem: 'limit' })

  const existingById = new Map(existing.map(row => [row.id, row]))
  /** @type {Array<{ kind: 'insert' | 'update', draft: Reading, priorPayload?: string }>} */
  const ops = []
  for (const row of merged.drafts) {
    const prior = existingById.get(row.id)
    const clean = sanitizeDraft(row)
    if (!clean) continue
    if (!prior) {
      ops.push({ kind: 'insert', draft: clean })
    } else if (!sameDraft(prior, row)) {
      ops.push({ kind: 'update', draft: clean, priorPayload: existingPayloadById.get(row.id) })
    }
  }

  let added = 0
  let replaced = 0
  let failedInserts = 0
  if (ops.length) {
    const baseTime = Date.now()
    for (let i = 0; i < ops.length; i += BATCH_CHUNK) {
      const slice = ops.slice(i, i + BATCH_CHUNK)
      const batchResults = await db.batch(slice.map((op, offset) => {
        const at = baseTime - (i + offset)
        const payload = serializeDraft(op.draft)
        if (op.kind === 'insert') {
          return db.prepare(SQL.insertCapped).bind(person.sub, op.draft.id, payload, at, DRAFTS_MAX)
        }
        return op.priorPayload !== undefined
          ? db.prepare(SQL.updateIfMatch).bind(person.sub, op.draft.id, payload, at, op.priorPayload)
          : db.prepare(SQL.update).bind(person.sub, op.draft.id, payload, at)
      }))
      for (let j = 0; j < slice.length; j++) {
        if (batchResults[j]?.meta?.changes) {
          if (slice[j].kind === 'insert') added++
          else replaced++
        } else if (slice[j].kind === 'insert') {
          failedInserts++
        }
      }
    }
  }
  const { results: latestRows } = await db.prepare(SQL.list).bind(person.sub, DRAFTS_MAX).all()
  const drafts = latestRows.flatMap(row => {
    const item = parseStored(row.payload)
    return item ? [item] : []
  })
  return answer(200, {
    drafts,
    added,
    replaced,
    unchanged: merged.unchanged,
    conflicts: merged.conflicts + failedInserts,
  })
}
