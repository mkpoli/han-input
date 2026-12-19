import { draftOf, editProblem } from '../app/lib/abbreviation-edits.js'
import { personOf } from './auth.js'

/** @typedef {import('./auth.js').AuthBindings & { WRITES: import('@cloudflare/workers-types').RateLimit, READS: import('@cloudflare/workers-types').RateLimit }} EditBindings */
/** @typedef {import('../app/lib/abbreviation-edits.js').Edit} Edit */

const BODY_MAX = 4096
const STANDING_MAX = 5000
const headers = { 'cache-control': 'no-store' }
/** @param {number} status @param {unknown} [body] */
const answer = (status, body) => body === undefined ? new Response(null, { status, headers }) : Response.json(body, { status, headers })

/** An edit as the page sees it: whether the reader made it, never the author's account id.
 * @param {Record<string, unknown>} row @param {string | undefined} reader @returns {Edit} */
const editOf = (row, reader) => ({
  id: Number(row.id), action: /** @type {Edit['action']} */ (row.action), abbr: String(row.abbr), full: String(row.full),
  record: String(row.record), source: String(row.source), note: String(row.note), mine: !!reader && row.sub === reader, name: String(row.name ?? ''), at: Number(row.created_at),
})

const SELECT = 'SELECT e.id, e.action, e.abbr, e.full, e.record, e.source, e.note, e.sub, e.created_at, p.name FROM abbreviation_edits e JOIN people p ON p.sub = e.sub'

/** Read the standing edits; a signed-in person adds, or withdraws one of their own.
 * @param {Request} request @param {EditBindings} env */
export async function editsRequest(request, env) {
  if (!env.DB) return answer(503)
  const url = new URL(request.url)
  const ip = request.headers.get('cf-connecting-ip') ?? 'local'
  if (request.method === 'GET') {
    if (!(await env.READS.limit({ key: ip })).success) return answer(429)
    const [{ results }, reader] = await Promise.all([
      env.DB.prepare(`${SELECT} WHERE e.withdrawn_at IS NULL ORDER BY e.id LIMIT ?1`).bind(STANDING_MAX).all(),
      personOf(request, env),
    ])
    return answer(200, { edits: results.map(row => editOf(row, reader?.sub)) })
  }
  if (request.method !== 'POST' && request.method !== 'DELETE') return answer(405)
  if (request.headers.get('origin') !== url.origin) return answer(403)
  if (!(await env.WRITES.limit({ key: ip })).success) return answer(429)
  const person = await personOf(request, env)
  if (!person) return answer(401)
  if (request.method === 'DELETE') {
    const id = Number(url.searchParams.get('id'))
    if (!Number.isSafeInteger(id) || id <= 0) return answer(400)
    const done = await env.DB.prepare('UPDATE abbreviation_edits SET withdrawn_at = ?1 WHERE id = ?2 AND sub = ?3 AND withdrawn_at IS NULL').bind(Date.now(), id, person.sub).run()
    return answer(done.meta.changes ? 204 : 404)
  }
  if ((request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase() !== 'application/json') return answer(415)
  const raw = await request.text()
  if (raw.length > BODY_MAX) return answer(413)
  let body
  try { body = JSON.parse(raw) } catch { return answer(400) }
  const draft = draftOf(body)
  const problem = editProblem(draft)
  if (problem) return answer(400, { problem })
  const row = await env.DB.prepare(`INSERT INTO abbreviation_edits (action, abbr, full, record, source, note, sub, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
    ON CONFLICT DO NOTHING RETURNING id`).bind(draft.action, draft.abbr, draft.full, draft.record, draft.source, draft.note, person.sub, Date.now()).first()
  if (!row) return answer(409)
  const stored = await env.DB.prepare(`${SELECT} WHERE e.id = ?1`).bind(row.id).first()
  return answer(201, stored ? editOf(stored, person.sub) : null)
}
