import { wikiRequest } from './wiki.js'
import { callback, claimLegacy, session, signIn, signOut } from './auth.js'
import { editsRequest } from './edits.js'
import { recordsRequest } from './records.js'
import { hunDraftsRequest } from './hun-drafts.js'
import { continuePage, isCrawlerVisit } from './direct.js'
export { Wiki } from './wiki.js'

// Serves the built app, answers known app paths with index.html, and lets everything else keep
// its 404 so a mistyped address does not look like the home page. A page's own head and hreflang
// alternates are written before it is sent, so a crawler that runs no script reads each language.
import { pageOf } from '../app/lib/paths.js'
import { alternatesOf, canonicalPath } from '../app/lib/seo.js'
import { seoOf } from '../app/lib/seo-text.js'

/** @param {URL} url @param {Request} request @returns {Request} */
const indexAt = (url, request) => {
  const headers = new Headers(request.headers)
  headers.delete('if-none-match')
  headers.delete('if-modified-since')
  return new Request(new URL('/', url), { method: request.method, headers })
}

/** @param {string} text */
const escaped = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char] ?? char)

/**
 * The app's page with the head of the page and language its address names.
 * @param {string} html the served index.html
 * @param {string} page
 * @param {string} path
 * @param {string | null} [lang]
 */
export function withSeo(html, page, path, lang = null) {
  const { title, description, url, locale } = seoOf(page, path, lang)
  const robots = page === 'notfound' ? 'noindex, nofollow' : 'index, follow'
  const canonicalTag = `<link rel="canonical" href="${escaped(url)}">`
  const alternateTags = page === 'notfound'
    ? ''
    : '\n' + alternatesOf(path).map(({ lang: code, href }) => `  <link rel="alternate" hreflang="${escaped(code)}" href="${escaped(href)}">`).join('\n')
  const cleaned = html.replace(/\n?[ \t]*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '')
  /** @type {[RegExp, string][]} */
  const head = [
    [/<html\b[^>]*>/, `<html lang="${escaped(locale)}">`],
    [/<title>[\s\S]*?<\/title>/, `<title>${escaped(title)}</title>`],
    [/<meta name="description"[^>]*>/, `<meta name="description" content="${escaped(description)}">`],
    [/<meta name="robots"[^>]*>/, `<meta name="robots" content="${robots}">`],
    [/<link rel="canonical"[^>]*>/, `${canonicalTag}${alternateTags}`],
    [/<meta property="og:locale"[^>]*>/, `<meta property="og:locale" content="${escaped(locale)}">`],
    [/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${escaped(title)}">`],
    [/<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${escaped(description)}">`],
    [/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${escaped(url)}">`],
    [/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${escaped(title)}">`],
    [/<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${escaped(description)}">`],
  ]
  return head.reduce((out, [pattern, tag]) => out.replace(pattern, () => tag), cleaned)
}

/**
 * An index page whose head names the page and language the address names.
 * @param {Request} request
 * @param {Response} index
 * @param {string} page
 * @param {string} path
 * @param {string | null} lang
 * @param {number} status
 */
async function responseFor(request, index, page, path, lang, status) {
  const html = await index.text()
  const headers = new Headers(index.headers)
  // The rewritten head is a different body, so its original length and tag no longer apply.
  headers.delete('content-length')
  headers.delete('content-encoding')
  headers.delete('etag')
  return new Response(request.method === 'HEAD' ? null : withSeo(html, page, path, lang), { status, headers })
}

/** @param {string} key */
function contentTypeOf(key) {
  if (key.endsWith('.json')) return 'application/json; charset=utf-8'
  if (key.endsWith('.gz')) return 'application/gzip'
  if (key.endsWith('.webp')) return 'image/webp'
  if (key.endsWith('.tsv')) return 'text/tab-separated-values; charset=utf-8'
  return 'application/octet-stream'
}

/**
 * Match HTTP If-None-Match against a response ETag (supports `*`, weak prefixes, and quoted lists).
 * @param {string | null} header @param {string | null | undefined} etag
 */
function matchesIfNoneMatch(header, etag) {
  if (!header || !etag) return false
  const trimmed = header.trim()
  if (trimmed === '*') return true
  const norm = (/** @type {string} */ tag) => tag.trim().replace(/^W\//, '')
  const target = norm(etag)
  const tags = trimmed.match(/(?:W\/)?"(?:\\.|[^"\\])*"/g) ?? []
  return tags.some(tag => norm(tag) === target)
}

/** @typedef {{ get: (key: string) => Promise<any>, head: (key: string) => Promise<any> }} Bucket */

/** The file lists read so far. @type {Map<string, Promise<Map<string, string> | null>>} */
const lists = new Map()

/**
 * The files of one version of the data: the digest of each by its path, or null for a version the bucket does not hold.
 * @param {Bucket} bucket @param {string} version
 */
function filesOf(bucket, version) {
  let list = lists.get(version)
  if (!list) {
    list = bucket.get(`v/${version}.json`).then(async object => object ? new Map(Object.entries(JSON.parse(await object.text()))) : null)
    lists.set(version, list)
    // A list that is missing now may be there later, and only a few lists are worth their memory.
    list.then(files => { if (!files) lists.delete(version) }, () => lists.delete(version))
    for (const old of lists.keys()) { if (lists.size <= 4) break; lists.delete(old) }
  }
  return list
}

const noData = () => new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain', 'cache-control': 'no-store' } })

/**
 * Serve `/data/*` from R2 (`env.DATA`) with Cloudflare edge caching. The bucket holds each file once, as `o/<digest>`, and
 * for each version of the data a list of its files, `v/<version>.json` (`scripts/deploy.mjs` writes both).
 * `/data/<file>?v=<version>` never changes, so it is kept for good. An address without a version, or with one the bucket no
 * longer holds, gets the present data and is not kept.
 * `/data/build.json` stays in `env.ASSETS` so it always reflects the deployed commit.
 * The list of Glyph Atlas images lies at the root of the bucket and is never cached: a deploy withdraws it first.
 * @param {Request} request @param {Bucket} bucket @param {string} present the version this worker was deployed with
 * @param {{ waitUntil?: (promise: Promise<unknown>) => void } | undefined} ctx
 * @param {URL} url
 */
async function serveR2Data(request, bucket, present, ctx, url) {
  let path = ''
  try { path = decodeURIComponent(url.pathname.slice('/data/'.length)) } catch { return noData() }
  if (path.startsWith('atlas-images-')) {
    const list = request.method === 'HEAD' ? await bucket.head(path) : await bucket.get(path)
    if (!list) return noData()
    return new Response(request.method === 'HEAD' ? null : list.body, { headers: { 'content-type': contentTypeOf(path), 'cache-control': 'no-store' } })
  }
  const asked = url.searchParams.get('v') ?? ''
  const cache = typeof caches !== 'undefined' && 'default' in caches ? /** @type {Cache} */ (caches.default) : null
  const keyOf = (/** @type {string} */ version) => new Request(`${url.origin}${url.pathname}?v=${version}`, { method: 'GET' })
  const named = /^[0-9a-f]{12}$/.test(asked)
  const answer = (/** @type {Response} */ response, /** @type {string} */ version) => {
    const headers = new Headers(response.headers)
    if (version !== asked) headers.set('cache-control', 'no-cache')
    if (matchesIfNoneMatch(request.headers.get('if-none-match'), headers.get('etag'))) return new Response(null, { status: 304, headers })
    return new Response(request.method === 'HEAD' ? null : response.body, { status: 200, headers })
  }
  const own = named ? await cache?.match(keyOf(asked)) : undefined
  if (own) return answer(own, asked)
  const askedFiles = named ? await filesOf(bucket, asked) : null
  const version = askedFiles ? asked : present
  const cached = version === asked ? undefined : await cache?.match(keyOf(version))
  if (cached) return answer(cached, version)
  const digest = (askedFiles ?? await filesOf(bucket, present))?.get(path)
  if (!digest) return noData()
  const object = request.method === 'HEAD' ? await bucket.head(`o/${digest}`) : await bucket.get(`o/${digest}`)
  if (!object) {
    // The bucket has dropped this version since its list was read.
    if (version === present) return noData()
    lists.delete(version)
    return serveR2Data(request, bucket, present, ctx, new URL(url.pathname, url))
  }
  const headers = new Headers({ 'content-type': contentTypeOf(path), 'cache-control': 'public, max-age=31536000, immutable', etag: `"${digest}"` })
  if (typeof object.size === 'number') headers.set('content-length', String(object.size))
  const response = new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers })
  if (cache && request.method === 'GET') {
    const put = cache.put(keyOf(version), response.clone())
    if (ctx?.waitUntil) ctx.waitUntil(put)
    else await put
  }
  return answer(response, version)
}

export default {
  /**
   * @param {Request} request
   * @param {import("./wiki.js").Bindings & import("./auth.js").AuthBindings & { ASSETS: { fetch: (request: Request) => Promise<Response> }, ACCOUNT_READS: import('@cloudflare/workers-types').RateLimit, DATA?: { get: (key: string) => Promise<any>, head: (key: string) => Promise<any> }, DATA_VERSION?: string }} env
   * @param {{ waitUntil?: (promise: Promise<unknown>) => void }} [ctx]
   * @returns {Promise<Response>}
   */
  async fetch(request, env, ctx) {
    const reads = request.method === 'GET' || request.method === 'HEAD'
    const url = new URL(request.url)
    if (reads && isCrawlerVisit(request, url)) return continuePage(request)
    if (url.pathname === '/api/wiki') return wikiRequest(request, env)
    if (reads && (url.pathname === '/api/session' || url.pathname === '/auth/sign-in' || url.pathname === '/auth/callback')
      && !(await env.ACCOUNT_READS.limit({ key: request.headers.get('cf-connecting-ip') ?? 'local' })).success) return new Response(null, { status: 429 })
    if (url.pathname === '/api/session' && reads) return session(request, env)
    if (url.pathname === '/api/abbreviations/records') return recordsRequest(request, ctx)
    if (url.pathname === '/api/abbreviations/edits') return editsRequest(request, env)
    if (url.pathname === '/api/hun/drafts') return hunDraftsRequest(request, env)
    if (url.pathname === '/auth/sign-in' && reads) return signIn(request, env)
    if (url.pathname === '/auth/callback' && reads) return callback(request, env)
    if (url.pathname === '/auth/sign-out') return signOut(request, env)
    if (url.pathname === '/auth/claim') return claimLegacy(request, env)
    const lang = url.searchParams.get('lang')
    if (reads && url.pathname === '/') {
      const index = await env.ASSETS.fetch(indexAt(url, request))
      if (!index.ok) return index
      return responseFor(request, index, '', '/', lang, index.status)
    }
    if (reads && env.DATA && env.DATA_VERSION && url.pathname.startsWith('/data/') && url.pathname !== '/data/build.json') {
      return serveR2Data(request, env.DATA, env.DATA_VERSION, ctx, url)
    }
    const response = await env.ASSETS.fetch(request)
    if (response.status !== 404 || !reads) return response
    const page = pageOf(url.pathname)
    const path = canonicalPath(url.pathname)
    if (page !== 'notfound') {
      const index = await env.ASSETS.fetch(indexAt(url, request))
      if (!index.ok) return index
      return responseFor(request, index, page, path, lang, index.status)
    }
    if (!(request.headers.get('accept') ?? '').includes('text/html')) {
      // `_headers` also marks a missing file under /assets/ as kept for a year, and a visit during a deploy can ask for one.
      const headers = new Headers(response.headers)
      headers.set('cache-control', 'no-store')
      return new Response(response.body, { status: response.status, headers })
    }
    const index = await env.ASSETS.fetch(indexAt(url, request))
    if (!index.ok) return index
    return responseFor(request, index, 'notfound', path, lang, 404)
  },
}
