import { catalogue } from '../app/lib/hun-catalogue.js'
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
const catalogueById = new Map(catalogue.map(row => [row.id, row]))

const headers = { 'cache-control': 'no-store' }
/** @param {number} status @param {unknown} [body] */
const answer = (status, body) => body === undefined ? new Response(null, { status, headers }) : Response.json(body, { status, headers })

export const SQL = {
  list: 'SELECT id, payload, updated_at FROM hun_drafts WHERE sub = ?1 ORDER BY updated_at DESC, id ASC LIMIT ?2',
  get: 'SELECT payload, updated_at FROM hun_drafts WHERE sub = ?1 AND id = ?2',
  countCapped: 'SELECT COUNT(*) AS n FROM (SELECT 1 FROM hun_drafts WHERE sub = ?1 LIMIT ?2)',
  upsert: 'INSERT INTO hun_drafts (sub, id, payload, updated_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(sub, id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at',
  remove: 'DELETE FROM hun_drafts WHERE sub = ?1 AND id = ?2',
}

/** Validate and strip a client-supplied draft down to canonical persisted fields.
 * @param {unknown} value @returns {Reading | null} */
export function sanitizeDraft(value) {
  if (!validDraft(value) || !ID_PATTERN.test(value.id)) return null
  if (fields.some(key => (value[key]?.length ?? 0) > 300 || CONTROL_CHARS.test(value[key] ?? ''))) return null
  const original = catalogueById.get(value.id)
  let reference = original?.reference
  if (!original && !value.id.startsWith('local-')) {
    if (!MOE_ID_PATTERN.test(value.id)) return null
    reference = value.id.slice(4)
  }
  const clean = draftOf({ ...value, reference })
  /** @type {Reading} */
  const stored = { id: clean.id, char: clean.char, dialect: clean.dialect, reading: clean.reading, source: clean.source }
  if (clean.base !== undefined) stored.base = clean.base
  if (clean.reference !== undefined) stored.reference = clean.reference
  for (const key of fields) {
    if (clean[key] !== undefined) stored[key] = clean[key]
  }
  return stored
}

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
          expected = draftOf(clean)
        }
      }
    }
    if (expected !== undefined) {
      const existingRow = await db.prepare(SQL.get).bind(person.sub, id).first()
      const current = existingRow ? parseStored(existingRow.payload) : null
      if (!sameDraft(current ?? undefined, expected ?? undefined)) {
        return answer(409, { draft: current })
      }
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
        expected = draftOf(cleanExpected)
      }
    }
    const existingRow = await db.prepare(SQL.get).bind(person.sub, draft.id).first()
    const current = existingRow ? parseStored(existingRow.payload) : null
    if (expected !== undefined && !sameDraft(current ?? undefined, expected ?? undefined)) {
      return answer(409, { draft: current })
    }
    if (!existingRow) {
      const countRow = await db.prepare(SQL.countCapped).bind(person.sub, DRAFTS_MAX).first()
      if (Number(countRow?.n ?? 0) >= DRAFTS_MAX) return answer(409, { problem: 'limit' })
    }
    const now = Date.now()
    await db.prepare(SQL.upsert).bind(person.sub, draft.id, JSON.stringify(draft), now).run()
    return answer(200, { draft: draftOf(draft) })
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
  const existing = results.flatMap(row => {
    const item = parseStored(row.payload)
    return item ? [item] : []
  })
  const incoming = [...incomingById.values()]
  const merged = mergeDrafts(existing, incoming, overwrite)
  if (merged.drafts.length > DRAFTS_MAX) return answer(409, { problem: 'limit' })

  const existingById = new Map(existing.map(row => [row.id, row]))
  /** @type {Reading[]} */
  const toWrite = []
  for (const row of merged.drafts) {
    const prior = existingById.get(row.id)
    if (!prior || !sameDraft(prior, row)) {
      const clean = sanitizeDraft(row)
      if (clean) toWrite.push(clean)
    }
  }
  if (toWrite.length) {
    const baseTime = Date.now()
    for (let i = 0; i < toWrite.length; i += BATCH_CHUNK) {
      const slice = toWrite.slice(i, i + BATCH_CHUNK)
      // Preserve order within the batch by giving earlier items slightly higher timestamps.
      await db.batch(slice.map((draft, offset) =>
        db.prepare(SQL.upsert).bind(person.sub, draft.id, JSON.stringify(draft), baseTime - (i + offset))
      ))
    }
  }
  // Return in the same newest-first order as GET.
  const writtenIds = new Set(toWrite.map(row => row.id))
  const ordered = [
    ...merged.drafts.filter(row => writtenIds.has(row.id)),
    ...merged.drafts.filter(row => !writtenIds.has(row.id)),
  ]
  return answer(200, {
    drafts: ordered,
    added: merged.added,
    replaced: merged.replaced,
    unchanged: merged.unchanged,
    conflicts: merged.conflicts,
  })
}
