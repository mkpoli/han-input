import { pdfLimit } from '../src/wiki.js'

export const jsonLimit = 16384
export const uploadLimit = pdfLimit + jsonLimit + 2048
const storageLimit = 128 * 1024 * 1024
const dailyLimit = 16 * 1024 * 1024
const invalid = (status = 400) => new Response(null, { status })

/** Parse only after the edge has bounded the entire body.
 * @param {Request} request */
export async function readUpload(request) {
  try {
    const form = await request.formData()
    const file = form.get('pdf')
    const json = form.get('change')
    if (!file || typeof file === 'string' ||
      typeof json !== 'string' || new TextEncoder().encode(json).length > jsonLimit ||
      form.get('public') !== 'yes' || [...form].length !== 3) return invalid()
    if (file.type !== 'application/pdf') return invalid(422)
    if (file.size > pdfLimit) return new Response(null, { status:413 })
    const change = JSON.parse(json)
    if (change?.data?.kind !== 'hun' || !['publish','suggest'].includes(change.action) || change.removePdf) return invalid()
    const pdf = await file.arrayBuffer()
    const decoder = new TextDecoder()
    if (!/^%PDF-(?:1\.[0-7]|2\.0)\b/.test(decoder.decode(pdf.slice(0, 10))) ||
        !/%%EOF[\s\0]*$/.test(decoder.decode(pdf.slice(-1024)))) return invalid(422)
    return { change, pdf }
  } catch { return invalid() }
}

/** @typedef {import('@cloudflare/workers-types').SqlStorage} Sql */

// The cumulative byte count and the file commit in the same transaction as the revision.
// Existing rooms acquire the table on their first attachment.
export const usageQuery = 'SELECT total, day, daily FROM evidence WHERE id=(SELECT MAX(id) FROM evidence)'
export const downloadQuery = 'SELECT body FROM evidence WHERE id=?'

/** @param {Sql} sql @param {string} owner @param {ArrayBuffer} pdf */
export function storePdf(sql, owner, pdf) {
  sql.exec('CREATE TABLE IF NOT EXISTS evidence (id INTEGER PRIMARY KEY, owner TEXT NOT NULL, total INTEGER NOT NULL, day INTEGER NOT NULL, daily INTEGER NOT NULL, body BLOB)')
  const latest = sql.exec(usageQuery).toArray()[0]
  const total = Number(latest?.total ?? 0) + pdf.byteLength
  if (total > storageLimit) return new Response(null, { status:507 })
  // Bound consumption across visitors and edge locations without storing IP addresses.
  const day = Math.floor(Date.now() / 86400000)
  const daily = (latest?.day === day ? Number(latest.daily) : 0) + pdf.byteLength
  if (daily > dailyLimit) return new Response(null, { status:507 })
  return Number(sql.exec('INSERT INTO evidence(owner,total,day,daily,body) VALUES (?,?,?,?,?) RETURNING id',
    owner, total, day, daily, pdf).one().id)
}

/** Explicit operator purge. Keep the ID reserved so old revisions can never point at another file.
 * @param {Sql} sql @param {unknown} config */
export function purgePdfs(sql, config) {
  const ids = typeof config === 'string' ? JSON.parse(config) : config
  if (!ids || typeof ids !== 'object' || Array.isArray(ids) || Object.keys(ids).length > 32) {
    throw new Error('Invalid WIKI_PURGE_PDFS')
  }
  if (!hasEvidence(sql)) return
  for (const [key, owner] of Object.entries(ids)) {
    const id = Number(key)
    if (!Number.isSafeInteger(id) || id < 1 || String(id) !== key || typeof owner !== 'string') {
      throw new Error('Invalid PDF purge target')
    }
    const row = sql.exec('SELECT length(body) AS bytes FROM evidence WHERE id=? AND owner=?', id, owner).toArray()[0]
    if (!row?.bytes) continue
    sql.exec('UPDATE evidence SET body=NULL WHERE id=?', id)
    sql.exec('UPDATE evidence SET total=total-? WHERE id=(SELECT MAX(id) FROM evidence)', row.bytes)
  }
}

/** Drop unavailable links from a single response page (at most 64 revisions).
 * @param {Sql} sql @param {{data?:import('../src/wiki.js').Content}[]} rows */
export function filterPdfs(sql, rows) {
  const entries = rows.map(row => row.data).filter(data => data?.kind === 'hun')
  const ids = entries.flatMap(data => data.pdf ? [data.pdf] : [])
  if (!ids.length) return
  const found = sql.exec('SELECT id FROM evidence WHERE body IS NOT NULL AND id IN (' + ids.map(() => '?').join(',') + ')', ...ids)
  const available = new Set(found.toArray().map(row => row.id))
  for (const data of entries) if (data.pdf && !available.has(data.pdf)) delete data.pdf
}

/** @param {Sql} sql */
function hasEvidence(sql) {
  return sql.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='evidence'").toArray().length
}

/** @param {Sql} sql @param {Set<string>} hidden @param {number} id */
export function downloadPdf(sql, hidden, id) {
  const missing = () => new Response(null, { status:404, headers:{'cache-control':'no-store'} })
  if (!Number.isSafeInteger(id) || id < 1 || !hasEvidence(sql)) return missing()
  const row = sql.exec('SELECT owner FROM evidence WHERE id=? AND body IS NOT NULL', id).toArray()[0]
  if (!row || hidden.has(String(row.owner))) return missing()
  const body = /** @type {ArrayBuffer} */ (sql.exec(downloadQuery, id).one().body)
  return new Response(body, { headers:{
    'content-type':'application/octet-stream',
    'content-disposition':`attachment; filename="evidence-${id}.pdf"`,
    'cache-control':'no-store',
    'content-security-policy':"default-src 'none'; sandbox",
    'x-content-type-options':'nosniff',
    'x-robots-tag':'noindex',
  } })
}
