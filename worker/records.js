import { ABBREVIATION_TAGS } from '../app/lib/abbreviations.js'

// The records of the Rare Character Compendium filed under 略字・簡化字, in the form of its own index. The whole index is
// more than half a megabyte to download, and /abbreviations needs one record in fifty of it.

const EXPORT_URL = 'https://rare.glyphatlas.org/api/export?format=index'
const FRESH = 300
const TAGS = new Set(/** @type {readonly string[]} */ (ABBREVIATION_TAGS))
/** @type {Record<string, true>} */
const KINDS = { ids: true, tag: true, relation: true, encoding: true }

/** @typedef {{ kind?: string, value?: unknown }} Claim */

/** The export with only these records, and only the claims the page reads. @param {any} doc */
export function abbreviationExport(doc) {
  if (!Array.isArray(doc?.entries)) throw new Error('Invalid RCC export payload')
  const entries = doc.entries.flatMap((/** @type {any} */ entry) => {
    /** @type {Claim[]} */
    const claims = Array.isArray(entry?.claims) ? entry.claims : []
    if (!claims.some(claim => claim.kind === 'tag' && typeof claim.value === 'string' && TAGS.has(claim.value.trim()))) return []
    const { id, code, ids, description, hidden_at, merged_into } = entry
    return [{ id, code, ids, description, hidden_at, merged_into, claims: claims.filter(claim => KINDS[claim.kind ?? '']) }]
  })
  return { dataset: doc.dataset, entries }
}

/**
 * @param {Request} request
 * @param {{ waitUntil?: (promise: Promise<unknown>) => void }} [ctx]
 * @returns {Promise<Response>}
 */
export async function recordsRequest(request, ctx) {
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: { allow: 'GET' } })
  const url = new URL(request.url)
  const cache = typeof caches !== 'undefined' && 'default' in caches ? /** @type {Cache} */ (caches.default) : null
  const key = new Request(url.origin + url.pathname)
  const cached = await cache?.match(key)
  if (cached) return cached
  try {
    const source = await fetch(EXPORT_URL, { signal: AbortSignal.timeout(20_000) })
    if (!source.ok) throw new Error(`export answered ${source.status}`)
    const response = Response.json(abbreviationExport(await source.json()), { headers: { 'cache-control': `public, max-age=${FRESH}` } })
    if (cache) {
      const put = cache.put(key, response.clone())
      if (ctx?.waitUntil) ctx.waitUntil(put)
      else await put
    }
    return response
  } catch {
    return new Response(null, { status: 502, headers: { 'cache-control': 'no-store' } })
  }
}
