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

/**
 * Serve static `/data/*` shards from R2 (`env.DATA`) with Cloudflare edge caching.
 * `/data/build.json` stays in `env.ASSETS` so it always reflects the deployed commit.
 * An address with `?v=` asks for the data of one build. The edge keeps the files of the build this worker belongs to; for any
 * other version, which a page opened before a deploy or during it can name, the bucket answers and nothing is kept.
 * @param {Request} request
 * @param {{ DATA?: { get: (key: string) => Promise<any>, head: (key: string) => Promise<any> }, DATA_VERSION?: string }} env
 * @param {{ waitUntil?: (promise: Promise<unknown>) => void } | undefined} ctx
 * @param {URL} url
 */
async function serveR2Data(request, env, ctx, url) {
  const key = decodeURIComponent(url.pathname.slice('/data/'.length))
  if (!key || key.includes('..') || key.startsWith('/')) {
    return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } })
  }
  const cache = typeof caches !== 'undefined' && 'default' in caches ? /** @type {Cache} */ (caches.default) : null
  const version = url.searchParams.get('v')
  const kept = version === null || version === env.DATA_VERSION
  const cacheKey = kept && request.method === 'GET' ? new Request(url.origin + url.pathname + (version ? `?v=${version}` : ''), { method: 'GET' }) : null
  if (cache && cacheKey) {
    const cached = await cache.match(cacheKey)
    if (cached) {
      const etag = cached.headers.get('etag')
      if (matchesIfNoneMatch(request.headers.get('if-none-match'), etag)) return new Response(null, { status: 304, headers: { etag: etag ?? '' } })
      return cached
    }
  }
  const bucket = /** @type {{ get: (key: string) => Promise<any>, head: (key: string) => Promise<any> }} */ (env.DATA)
  const object = request.method === 'HEAD' ? await bucket.head(key) : await bucket.get(key)
  if (!object) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain' } })
  const headers = new Headers({
    'content-type': object.httpMetadata?.contentType ?? contentTypeOf(key),
    'cache-control': kept ? 'public, max-age=3600, stale-while-revalidate=86400' : 'no-cache',
  })
  if (object.httpEtag) headers.set('etag', object.httpEtag)
  if (typeof object.size === 'number') headers.set('content-length', String(object.size))
  if (matchesIfNoneMatch(request.headers.get('if-none-match'), object.httpEtag)) return new Response(null, { status: 304, headers })
  const response = new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers })
  if (cache && cacheKey) {
    const put = cache.put(cacheKey, response.clone())
    if (ctx?.waitUntil) ctx.waitUntil(put)
    else await put
  }
  return response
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
    if (reads && env.DATA && url.pathname.startsWith('/data/') && url.pathname !== '/data/build.json') {
      return serveR2Data(request, env, ctx, url)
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
