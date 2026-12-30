import { describe, expect, test } from 'bun:test'
import { d1 } from './d1.js'
import { callback, clearMetadataCache, metadata, nextPage, parseFlow, personOf, session, signIn, signOut, verifyIdToken } from '../worker/auth.js'

const ORIGIN = 'https://han.mkpo.li'
const ISSUER = 'https://glyphatlas.org/api/auth'

const b64 = (/** @type {object} */ value) => Buffer.from(JSON.stringify(value)).toString('base64url')
const keys = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify'])
const jwk = { ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'k1' }
/** @param {object} claims @param {object} [header] */
async function token(claims, header = { alg: 'RS256', kid: 'k1' }) {
  const body = `${b64(header)}.${b64(claims)}`
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', keys.privateKey, new TextEncoder().encode(body))
  return `${body}.${Buffer.from(signature).toString('base64url')}`
}
const now = Math.floor(Date.now() / 1000)
const claims = (/** @type {object} */ extra = {}) => ({ iss: ISSUER, aud: 'han', sub: 'u1', name: '渚', nonce: 'n'.repeat(43), iat: now, exp: now + 300, ...extra })

/** A provider that answers discovery, keys and the token exchange. @param {() => Promise<string>} idToken */
function provider(idToken, seen = /** @type {Request[]} */ ([])) {
  return /** @type {typeof fetch} */ (async (input, init) => {
    const url = String(input)
    seen.push(new Request(url, init))
    if (url.endsWith('/.well-known/openid-configuration')) return Response.json({ issuer: ISSUER, authorization_endpoint: `${ISSUER}/oauth2/authorize`, token_endpoint: `${ISSUER}/oauth2/token`, jwks_uri: `${ISSUER}/jwks` })
    if (url.endsWith('/jwks')) return Response.json({ keys: [jwk] })
    if (url.endsWith('/oauth2/token')) return Response.json({ id_token: await idToken() })
    return new Response(null, { status: 404 })
  })
}
const limiter = { limit: async () => ({ success: true }) }
const env = (/** @type {any} */ DB) => ({ DB, ATLAS_ISSUER: ISSUER, ATLAS_CLIENT_ID: 'han', ATLAS_CLIENT_SECRET: 's', WRITES: limiter, READS: limiter })
const setCookies = (/** @type {Response} */ response) => response.headers.getSetCookie()
const cookieOf = (/** @type {Response} */ response, /** @type {string} */ name) => {
  const line = setCookies(response).find(item => item.startsWith(`${name}=`)) ?? ''
  return line.slice(name.length + 1, line.indexOf(';'))
}

describe('ID tokens', () => {
  const expect_ = { issuer: ISSUER, clientId: 'han', nonce: 'n'.repeat(43) }
  test('take a signed token for this client', async () => {
    expect(await verifyIdToken(await token(claims()), { keys: [jwk] }, expect_)).toEqual({ sub: 'u1', name: '渚' })
  })
  test('refuse another audience, issuer, nonce, an expired token, alg none and a forged signature', async () => {
    for (const bad of [claims({ aud: 'rare' }), claims({ iss: 'https://evil.example' }), claims({ nonce: 'x'.repeat(43) }), claims({ exp: now - 3600 })]) {
      await expect(verifyIdToken(await token(bad), { keys: [jwk] }, expect_)).rejects.toThrow()
    }
    await expect(verifyIdToken(await token(claims(), { alg: 'none' }), { keys: [jwk] }, expect_)).rejects.toThrow()
    const good = await token(claims())
    const forged = good.split('.').slice(0, 1).concat(b64(claims({ sub: 'admin' })), good.split('.')[2]).join('.')
    await expect(verifyIdToken(forged, { keys: [jwk] }, expect_)).rejects.toThrow('Invalid signature')
  })
})

describe('sign-in', () => {
  test('returns only to pages of this site', () => {
    expect(nextPage('/abbreviations?q=リ')).toBe('/')
    expect(nextPage('/abbreviations?q=%E3%83%AA')).toBe('/abbreviations?q=%E3%83%AA')
    for (const bad of ['//evil.example', '/\\evil.example/x', 'https://evil.example', '/auth/callback', '', null]) expect(nextPage(bad)).toBe('/')
  })

  test('without configuration offers none', async () => {
    const response = await signIn(new Request(`${ORIGIN}/auth/sign-in`), {})
    expect(response.status).toBe(503)
    expect(await (await session(new Request(`${ORIGIN}/api/session`), {})).json()).toEqual({ person: null, session: null, signIn: false })
  })

  test('reads a malformed session cookie as signed out', async () => {
    const response = await session(new Request(`${ORIGIN}/api/session`, { headers: { cookie: '__Host-han.session=%' } }), {})
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ person: null, session: null, signIn: false })
  })

  test('opens a session that the edit API knows, and signing out ends it', async () => {
    const { db, binding } = d1()
    const bindings = env(binding)
    let nonce = ''
    const fetcher = provider(async () => token(claims({ nonce })))
    const start = await signIn(new Request(`${ORIGIN}/auth/sign-in?next=%2Fabbreviations`), bindings, fetcher)
    expect(start.status).toBe(303)
    const target = new URL(start.headers.get('location') ?? '')
    expect(target.origin + target.pathname).toBe(`${ISSUER}/oauth2/authorize`)
    expect(target.searchParams.get('redirect_uri')).toBe(`${ORIGIN}/auth/callback`)
    expect(target.searchParams.get('code_challenge_method')).toBe('S256')
    const flow = decodeURIComponent(cookieOf(start, '__Host-han.auth'))
    nonce = parseFlow(flow)?.nonce ?? ''
    const state = target.searchParams.get('state')

    const wrong = await callback(new Request(`${ORIGIN}/auth/callback?code=c&state=other`, { headers: { cookie: `__Host-han.auth=${encodeURIComponent(flow)}` } }), bindings, fetcher)
    expect(wrong.status).toBe(400)

    const done = await callback(new Request(`${ORIGIN}/auth/callback?code=c&state=${state}`, { headers: { cookie: `__Host-han.auth=${encodeURIComponent(flow)}` } }), bindings, fetcher)
    expect(done.status).toBe(303)
    expect(done.headers.get('location')).toBe('/abbreviations')
    const sessionCookie = `__Host-han.session=${cookieOf(done, '__Host-han.session')}`
    expect(setCookies(done).find(line => line.startsWith('__Host-han.session='))).toContain('HttpOnly')
    // The table keeps a hash, never the cookie.
    const stored = /** @type {{ token_hash: string }} */ (db.query('SELECT token_hash FROM sessions').get())
    expect(sessionCookie).not.toContain(stored.token_hash)

    const signedIn = new Request(`${ORIGIN}/api/session`, { headers: { cookie: sessionCookie } })
    expect(await personOf(signedIn, bindings)).toEqual({ sub: 'u1', name: '渚' })
    const { session: sessionId } = await (await session(signedIn, bindings)).json()
    expect(typeof sessionId).toBe('string')

    const foreign = await signOut(new Request(`${ORIGIN}/auth/sign-out`, { method: 'POST', headers: { cookie: sessionCookie, origin: 'https://evil.example' } }), bindings)
    expect(foreign.status).toBe(403)
    const stale = await signOut(new Request(`${ORIGIN}/auth/sign-out`, {
      method: 'POST', headers: { cookie: sessionCookie, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ session: 'another-session' }),
    }), bindings)
    expect(stale.status).toBe(409)
    expect(await personOf(signedIn, bindings)).toEqual({ sub: 'u1', name: '渚' })
    const out = await signOut(new Request(`${ORIGIN}/auth/sign-out`, {
      method: 'POST', headers: { cookie: sessionCookie, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ session: sessionId }),
    }), bindings)
    expect(out.status).toBe(204)
    expect(await personOf(signedIn, bindings)).toBeNull()
  })

  test('caches OIDC discovery metadata until TTL expires', async () => {
    clearMetadataCache()
    let calls = 0
    const fetcher = /** @type {typeof fetch} */ (async () => {
      calls++
      return Response.json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/oauth2/authorize`,
        token_endpoint: `${ISSUER}/oauth2/token`,
        jwks_uri: `${ISSUER}/jwks`,
      })
    })
    const t0 = 1_700_000_000_000
    const first = await metadata(ISSUER, fetcher, { now: t0, useCache: true })
    const second = await metadata(ISSUER, fetcher, { now: t0 + 5 * 60_000, useCache: true })
    expect(second).toEqual(first)
    expect(calls).toBe(1)
    await metadata(ISSUER, fetcher, { now: t0 + 11 * 60_000, useCache: true })
    expect(calls).toBe(2)
    clearMetadataCache()
  })
})
