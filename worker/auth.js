// Accounts: han.mkpo.li signs people in through Glyph Atlas, the community's OpenID Connect provider,
// as rare.glyphatlas.org does. The site keeps a person's id and name and a session in its own D1
// database; Glyph Atlas keeps the account. ATLAS_ISSUER, ATLAS_CLIENT_ID and ATLAS_CLIENT_SECRET are
// secrets: the issuer and this site's row in Glyph Atlas's `oauthClient` table. Until all three
// and the DB binding exist, the site offers no sign-in.

import { claimActor, expiredLegacyCookie, legacyActorOf, legacyCookieName } from './actors.js'

/** @typedef {import('@cloudflare/workers-types').D1Database} D1Database */
/** @typedef {{ DB?: D1Database, ATLAS_ISSUER?: string, ATLAS_CLIENT_ID?: string, ATLAS_CLIENT_SECRET?: string }} AuthBindings */
/** @typedef {{ issuer: string, authorization_endpoint: string, token_endpoint: string, jwks_uri: string }} Metadata */
/** @typedef {{ state: string, verifier: string, nonce: string, at: number, next: string }} Flow */
/** @typedef {{ sub: string, name: string }} Person */
/** @typedef {{ person: Person, session: string }} SignedIn */

const encoder = new TextEncoder()
const FLOW_AGE = 600
export const SESSION_AGE = 30 * 24 * 3600
const NAME_MAX = 120

/** @param {Uint8Array} bytes */
const base64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
export const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
/** @param {string} value */
export const challenge = async value => base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))))
/** @param {string} value */
export const digest = async value => [...new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))].map(byte => byte.toString(16).padStart(2, '0')).join('')

/** A secure origin carries `__Host-` cookies; a local one cannot. @param {URL} url */
const secure = url => url.protocol === 'https:'
/** @param {URL} url */
export const sessionName = url => secure(url) ? '__Host-han.session' : 'han.session'
/** @param {URL} url */
const flowName = url => secure(url) ? '__Host-han.auth' : 'han.auth'

/** @param {Request} request @param {string} name */
export function cookie(request, name) {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const at = part.indexOf('=')
    if (at > 0 && part.slice(0, at).trim() === name) {
      try { return decodeURIComponent(part.slice(at + 1).trim()) } catch { return '' }
    }
  }
  return ''
}

/** @param {URL} url @param {string} name @param {string} value @param {number} age */
const setCookie = (url, name, value, age) =>
  `${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${secure(url) ? '; Secure' : ''}`

/** The configuration sign-in needs, or null while any part is missing or the issuer is not a plain origin path.
 * @param {AuthBindings} env */
export function config(env) {
  if (!env.DB || !env.ATLAS_ISSUER || !env.ATLAS_CLIENT_ID || !env.ATLAS_CLIENT_SECRET) return null
  let issuer
  try { issuer = new URL(env.ATLAS_ISSUER) } catch { return null }
  const local = issuer.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(issuer.hostname)
  if ((issuer.protocol !== 'https:' && !local) || issuer.search || issuer.hash || issuer.username || issuer.password || issuer.href.endsWith('/')) return null
  return { issuer: issuer.href, clientId: env.ATLAS_CLIENT_ID, secret: env.ATLAS_CLIENT_SECRET, db: env.DB }
}

const METADATA_TTL_SECONDS = 600
const METADATA_TTL_MS = METADATA_TTL_SECONDS * 1000
/** Cached validated OIDC discovery documents per issuer (default `fetch` only). @type {Map<string, { data: Metadata, expiresAt: number }>} */
const metadataCache = new Map()

/** Validate an OIDC discovery document so every endpoint stays on the issuer's own origin. @param {string} issuer @param {unknown} raw @returns {Metadata} */
function parseMetadata(issuer, raw) {
  const data = /** @type {Metadata} */ (raw)
  if (!data || data.issuer !== issuer) throw new Error('Issuer mismatch')
  for (const endpoint of [data.authorization_endpoint, data.token_endpoint, data.jwks_uri]) {
    const url = new URL(endpoint)
    if (url.origin !== new URL(issuer).origin || url.username || url.password || url.hash) throw new Error('Invalid endpoint')
  }
  return { issuer: data.issuer, authorization_endpoint: data.authorization_endpoint, token_endpoint: data.token_endpoint, jwks_uri: data.jwks_uri }
}

/** Drop cached OIDC discovery documents (for tests). */
export function clearMetadataCache() {
  metadataCache.clear()
}

/** The provider's endpoints, each on the issuer's own origin. Cached per issuer in memory and Cloudflare's edge cache when using default `fetch`.
 * @param {string} issuer @param {typeof fetch} [fetcher] @param {{ now?: number, useCache?: boolean }} [options] @returns {Promise<Metadata>} */
export async function metadata(issuer, fetcher = fetch, options = {}) {
  const useCache = options.useCache ?? (fetcher === fetch)
  const now = options.now ?? Date.now()
  if (useCache) {
    const cached = metadataCache.get(issuer)
    if (cached && cached.expiresAt > now) return cached.data
  }
  const discoveryUrl = `${issuer}/.well-known/openid-configuration`
  const edgeCache = useCache && typeof caches !== 'undefined' && 'default' in caches ? /** @type {Cache} */ (caches.default) : null
  const cacheKey = edgeCache ? new Request(discoveryUrl, { method: 'GET' }) : null
  if (edgeCache && cacheKey) {
    try {
      const hit = await edgeCache.match(cacheKey)
      if (hit?.ok) {
        const expiresAt = Number(hit.headers.get('x-expires-at'))
        if (Number.isFinite(expiresAt) && expiresAt > now) {
          const data = parseMetadata(issuer, await hit.json())
          if (metadataCache.size >= 8 && !metadataCache.has(issuer)) metadataCache.clear()
          metadataCache.set(issuer, { data, expiresAt })
          return data
        }
      }
    } catch { /* ignore edge cache read failures and fall through to origin */ }
  }
  const response = await fetcher(discoveryUrl, { redirect: 'manual' })
  if (!response.ok) throw new Error('Discovery failed')
  const data = parseMetadata(issuer, await response.json())
  if (useCache) {
    const expiresAt = now + METADATA_TTL_MS
    if (metadataCache.size >= 8 && !metadataCache.has(issuer)) metadataCache.clear()
    metadataCache.set(issuer, { data, expiresAt })
    if (edgeCache && cacheKey) {
      try {
        await edgeCache.put(cacheKey, Response.json(data, {
          headers: { 'cache-control': `public, max-age=${METADATA_TTL_SECONDS}`, 'x-expires-at': String(expiresAt) },
        }))
      } catch { /* ignore edge cache write failures */ }
    }
  }
  return data
}

/** Where sign-in returns: a page of this site, nothing else. A browser reads a backslash as a slash,
 * so `/\host` would leave the site. @param {unknown} value */
export function nextPage(value) {
  if (typeof value !== 'string' || value.length > 1500 || !/^\/(?![/\\])[\x21-\x7e]*$/.test(value) || value.includes('\\') || value.startsWith('/auth/')) return '/'
  const base = 'https://site.invalid'
  return new URL(value, base).origin === base ? value : '/'
}

/** @param {string | undefined} value @param {number} [now] @returns {Flow | null} */
export function parseFlow(value, now = Date.now()) {
  try {
    const flow = /** @type {Flow} */ (JSON.parse(value ?? ''))
    if (!flow || ![flow.state, flow.verifier, flow.nonce].every(part => typeof part === 'string' && /^[A-Za-z0-9_-]{43,64}$/.test(part))) return null
    if (!Number.isFinite(flow.at) || flow.at > now || flow.at <= now - FLOW_AGE * 1000 || nextPage(flow.next) !== flow.next) return null
    return flow
  } catch { return null }
}

/** @param {string} part */
const decodePart = part => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0))))

/**
 * The person an RS256 ID token names, after checking its signature against the provider's keys and its claims.
 * @param {string} token @param {{ keys: JsonWebKey[] }} jwks @param {{ issuer: string, clientId: string, nonce: string, now?: number }} expect
 * @returns {Promise<Person>}
 */
export async function verifyIdToken(token, jwks, { issuer, clientId, nonce, now = Date.now() }) {
  const parts = token.split('.')
  if (parts.length !== 3) throw new Error('Invalid token')
  const header = decodePart(parts[0])
  if (header.alg !== 'RS256') throw new Error('Invalid algorithm')
  const candidates = jwks.keys.filter(key => key.kty === 'RSA' && (!header.kid || /** @type {any} */ (key).kid === header.kid))
  const signature = Uint8Array.from(atob(parts[2].replace(/-/g, '+').replace(/_/g, '/')), char => char.charCodeAt(0))
  let valid = false
  for (const jwk of candidates) {
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify'])
    if (await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, encoder.encode(`${parts[0]}.${parts[1]}`))) { valid = true; break }
  }
  if (!valid) throw new Error('Invalid signature')
  const claims = decodePart(parts[1])
  const seconds = Math.floor(now / 1000)
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
  if (claims.iss !== issuer || !audience.includes(clientId) || (audience.length > 1 && claims.azp !== clientId) || (claims.azp !== undefined && claims.azp !== clientId)) throw new Error('Invalid audience')
  if (claims.nonce !== nonce || typeof claims.exp !== 'number' || claims.exp <= seconds - 60 || typeof claims.iat !== 'number' || claims.iat > seconds + 60) throw new Error('Invalid claims')
  if (typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 255) throw new Error('Invalid subject')
  const name = typeof claims.name === 'string' ? claims.name.trim().slice(0, NAME_MAX) : ''
  return { sub: claims.sub, name }
}

/** Start sign-in: remember the flow in a short cookie and send the browser to the provider.
 * @param {Request} request @param {AuthBindings} env @param {typeof fetch} [fetcher] */
export async function signIn(request, env, fetcher = fetch) {
  const url = new URL(request.url)
  const settings = config(env)
  if (!settings) return new Response(null, { status: 503 })
  let provider
  try { provider = await metadata(settings.issuer, fetcher) } catch { return new Response(null, { status: 502 }) }
  const flow = { state: random(), verifier: random(), nonce: random(), at: Date.now(), next: nextPage(url.searchParams.get('next')) }
  const target = new URL(provider.authorization_endpoint)
  target.search = new URLSearchParams({
    response_type: 'code', client_id: settings.clientId, redirect_uri: `${url.origin}/auth/callback`, scope: 'openid profile',
    state: flow.state, nonce: flow.nonce, code_challenge: await challenge(flow.verifier), code_challenge_method: 'S256',
  }).toString()
  return new Response(null, { status: 303, headers: { location: target.href, 'set-cookie': setCookie(url, flowName(url), JSON.stringify(flow), FLOW_AGE), 'cache-control': 'no-store' } })
}

/** Finish sign-in: trade the code for an ID token, keep the person and open a session.
 * @param {Request} request @param {AuthBindings} env @param {typeof fetch} [fetcher] */
export async function callback(request, env, fetcher = fetch) {
  const url = new URL(request.url)
  const settings = config(env)
  if (!settings) return new Response(null, { status: 503 })
  const flow = parseFlow(cookie(request, flowName(url)))
  const clear = setCookie(url, flowName(url), '', 0)
  const code = url.searchParams.get('code')
  if (!flow || !code || url.searchParams.get('state') !== flow.state) return new Response(null, { status: 400, headers: { 'set-cookie': clear } })
  let person
  try {
    const provider = await metadata(settings.issuer, fetcher)
    const response = await fetcher(provider.token_endpoint, {
      method: 'POST', redirect: 'manual',
      headers: { 'content-type': 'application/x-www-form-urlencoded', authorization: `Basic ${btoa(`${encodeURIComponent(settings.clientId)}:${encodeURIComponent(settings.secret)}`)}` },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: `${url.origin}/auth/callback`, code_verifier: flow.verifier }),
    })
    if (!response.ok) throw new Error('Token refused')
    const tokens = /** @type {{ id_token?: string }} */ (await response.json())
    const keys = await fetcher(provider.jwks_uri, { redirect: 'manual' })
    if (!keys.ok || !tokens.id_token) throw new Error('Keys unavailable')
    person = await verifyIdToken(tokens.id_token, /** @type {{ keys: JsonWebKey[] }} */ (await keys.json()), { issuer: settings.issuer, clientId: settings.clientId, nonce: flow.nonce })
  } catch { return new Response(null, { status: 502, headers: { 'set-cookie': clear } }) }
  const token = random()
  const sessionId = random()
  const now = Date.now()
  await settings.db.batch([
    settings.db.prepare('INSERT INTO people (sub, name, created_at, updated_at) VALUES (?1, ?2, ?3, ?3) ON CONFLICT(sub) DO UPDATE SET name = excluded.name, updated_at = excluded.updated_at').bind(person.sub, person.name, now),
    settings.db.prepare('INSERT INTO sessions (token_hash, session_id, sub, created_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)').bind(await digest(token), sessionId, person.sub, now, now + SESSION_AGE * 1000),
    settings.db.prepare('DELETE FROM sessions WHERE expires_at <= ?1').bind(now),
  ])
  const legacy = await legacyActorOf(cookie(request, legacyCookieName(url)))
  const claimed = legacy ? await claimActor(env, legacy, person.sub, now) : null
  const headers = new Headers({ location: flow.next, 'cache-control': 'no-store' })
  headers.append('set-cookie', clear)
  headers.append('set-cookie', setCookie(url, sessionName(url), token, SESSION_AGE))
  if (claimed && claimed !== 'error') headers.append('set-cookie', expiredLegacyCookie(url))
  return new Response(null, { status: 303, headers })
}

/** The session's person and public id, or null. @param {Request} request @param {AuthBindings} env @returns {Promise<SignedIn | null>} */
async function signedIn(request, env) {
  if (!env.DB) return null
  const token = cookie(request, sessionName(new URL(request.url)))
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null
  const row = await env.DB.prepare('SELECT sessions.session_id AS session, people.sub AS sub, people.name AS name FROM sessions JOIN people ON people.sub = sessions.sub WHERE sessions.token_hash = ?1 AND sessions.expires_at > ?2')
    .bind(await digest(token), Date.now()).first()
  return row ? { person: { sub: String(row.sub), name: String(row.name ?? '') }, session: String(row.session) } : null
}

/** The signed-in person, or null. @param {Request} request @param {AuthBindings} env @returns {Promise<Person | null>} */
export async function personOf(request, env) {
  return (await signedIn(request, env))?.person ?? null
}

/** End the session the page showed, from this site's own pages only. @param {Request} request @param {AuthBindings} env */
export async function signOut(request, env) {
  const url = new URL(request.url)
  if (request.method !== 'POST' || request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 })
  const body = await request.json().catch(() => null)
  const expected = body && typeof body.session === 'string' ? body.session : ''
  const token = cookie(request, sessionName(url))
  if (env.DB && token) {
    const current = await signedIn(request, env)
    if (current && current.session !== expected) return new Response(null, { status: 409, headers: { 'cache-control': 'no-store' } })
    if (current) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?1').bind(await digest(token)).run()
  }
  return new Response(null, { status: 204, headers: { 'set-cookie': setCookie(url, sessionName(url), '', 0), 'cache-control': 'no-store' } })
}

/** Claim a browser's legacy anonymous wiki cookie for the signed-in account, from this site's own pages only.
 * @param {Request} request @param {AuthBindings} env */
export async function claimLegacy(request, env) {
  const url = new URL(request.url)
  if (request.method !== 'POST' || request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 })
  const person = await personOf(request, env)
  if (!person) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
  const legacy = await legacyActorOf(cookie(request, legacyCookieName(url)))
  if (!legacy) return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } })
  const claimed = await claimActor(env, legacy, person.sub)
  if (claimed === 'error') return new Response(null, { status: 503, headers: { 'cache-control': 'no-store' } })
  return new Response(null, { status: 204, headers: { 'set-cookie': expiredLegacyCookie(url), 'cache-control': 'no-store' } })
}

/** Who is signed in, and whether sign-in is offered. @param {Request} request @param {AuthBindings} env */
export async function session(request, env) {
  const url = new URL(request.url)
  const current = await signedIn(request, env)
  const claim = Boolean(current && await legacyActorOf(cookie(request, legacyCookieName(url))))
  return Response.json({ person: current?.person ?? null, session: current?.session ?? null, signIn: Boolean(config(env)), ...(claim ? { claim: true } : {}) }, { headers: { 'cache-control': 'no-store' } })
}
