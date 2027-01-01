import { describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { d1 } from './d1.js'
import { Wiki, schema, wikiRequest } from '../worker/wiki.js'
import { claimLegacy, session as sessionRoute } from '../worker/auth.js'
import { ACCOUNT_TOPICS } from '../src/wiki.js'
import { accountActor, actorClaimed, actorOf, claimActor } from '../worker/actors.js'

const ORIGIN = 'https://han.mkpo.li'
const TOPIC = 'page:/dialects'
const URL = `${ORIGIN}/api/wiki?topic=${TOPIC}`
const limiter = { limit: async () => ({ success: true }) }
const sample = { kind: 'post', field: 'Test', text: 'First', source: '' }

function setup(extra = {}) {
  const { db, binding } = d1()
  const roomDb = new Database(':memory:')
  const messages = []
  const sql = {
    exec(query, ...params) {
      if (query === schema) return roomDb.exec(query)
      const result = roomDb.query(query).all(...params.map(param => param instanceof ArrayBuffer ? new Uint8Array(param) : param))
      return { toArray: () => result, one: () => result[0] }
    },
  }
  const dbBinding = extra.DB ?? binding
  const room = new Wiki({
    id: { name: TOPIC },
    storage: { sql, transactionSync: fn => roomDb.transaction(fn)() },
    getWebSockets: () => [{ send: (/** @type {string} */ message) => messages.push(JSON.parse(message)) }],
  }, { DB: dbBinding })
  const env = {
    DB: dbBinding,
    WIKI: { getByName: () => ({ fetch: (/** @type {string} */ url, /** @type {RequestInit} */ init) => room.fetch(new Request(url, init)) }) },
    WRITES: limiter, READS: limiter, PDF_READS: limiter, PDF_WRITES: limiter,
    ...extra,
  }
  const write = async (/** @type {string} */ cookie, /** @type {string} */ id, /** @type {string} */ text = 'First') => {
    const body = JSON.stringify({ id, base: 0, action: 'publish', data: { ...sample, text } })
    /** @type {Record<string,string>} */
    const headers = { origin: ORIGIN, 'content-type': 'application/json', 'content-length': String(body.length) }
    if (cookie) headers.cookie = cookie
    return wikiRequest(new Request(URL, { method: 'POST', headers, body }), env)
  }
  const read = (/** @type {string} */ cookie = '', suffix = '') =>
    wikiRequest(new Request(URL + suffix, { headers: cookie ? { cookie } : {} }), env)
  const claim = (/** @type {string} */ cookie = '', origin = ORIGIN) =>
    claimLegacy(new Request(`${ORIGIN}/auth/claim`, {
      method: 'POST',
      headers: { ...(origin ? { origin } : {}), ...(cookie ? { cookie } : {}) },
    }), env)
  return { db, binding, env, write, read, claim, messages }
}

async function sessionFor(/** @type {any} */ db, /** @type {string} */ sub, /** @type {string} */ name, /** @type {string} */ raw = 'a'.repeat(43)) {
  const at = Date.now()
  db.query('INSERT INTO people VALUES (?, ?, ?, ?)').run(sub, name, at, at)
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('')
  db.query('INSERT INTO sessions (token_hash, session_id, sub, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(hash, 's-' + sub, sub, at, at + 60_000)
  return `__Host-han.session=${raw}`
}

describe('wiki account attribution', () => {
  test('claims a browser pseudonym on same-origin POST /auth/claim, keeps GET read-only, and keeps names current', async () => {
    const { db, env, write, read, claim, messages } = setup()
    const session = await sessionFor(db, 'u1', '渚')
    const legacyToken = '00000000-0000-4000-8000-000000000001'
    const legacyCookie = `__Host-han=${legacyToken}`
    const legacyActor = await actorOf(legacyToken)
    const first = await write(legacyCookie, 'post-' + crypto.randomUUID())
    expect(first.status).toBe(200)
    const firstRevision = await first.json()
    expect(firstRevision.actor).toBe(legacyActor)
    expect(firstRevision).not.toHaveProperty('author')

    // Public GET must stay read-only even when both cookies are present.
    const getBeforeClaim = await read(`${session}; ${legacyCookie}`)
    expect(getBeforeClaim.status).toBe(200)
    expect(getBeforeClaim.headers.getSetCookie()).toEqual([])
    expect(await getBeforeClaim.json()).toMatchObject([{ actor: legacyActor }])
    expect(db.query('SELECT sub FROM actor_accounts WHERE actor = ?').get(legacyActor)).toBeNull()

    // Session endpoint signals that a legacy cookie can be claimed.
    const sessRes = await sessionRoute(new Request(`${ORIGIN}/api/session`, { headers: { cookie: `${session}; ${legacyCookie}` } }), env)
    expect(await sessRes.json()).toMatchObject({ person: { sub: 'u1', name: '渚' }, claim: true })

    // Cross-origin POST /auth/claim is rejected.
    expect((await claim(`${session}; ${legacyCookie}`, 'https://evil.example')).status).toBe(403)

    // Same-origin POST /auth/claim binds the legacy actor and expires the old cookie.
    const claimed = await claim(`${session}; ${legacyCookie}`)
    expect(claimed.status).toBe(204)
    expect(claimed.headers.getSetCookie().some(line => line.startsWith('__Host-han=;'))).toBe(true)
    expect(/** @type {{ sub: string }} */ (db.query('SELECT sub FROM actor_accounts WHERE actor = ?').get(legacyActor))).toEqual({ sub: 'u1' })

    const claimedRows = await (await read(session)).json()
    expect(claimedRows).toMatchObject([{ actor: legacyActor, author: '渚' }])
    expect(JSON.stringify(claimedRows)).not.toContain('"sub"')

    const second = await write(session, 'post-' + crypto.randomUUID())
    expect(second.status).toBe(200)
    expect(await second.json()).toMatchObject({ actor: await accountActor('u1'), author: '渚' })
    expect(messages.at(-1)).toMatchObject({ author: '渚' })
    expect(second.headers.getSetCookie()).toEqual([])

    db.query('UPDATE people SET name = ? WHERE sub = ?').run('新名', 'u1')
    const current = await (await read(session)).json()
    expect(current.map((/** @type {any} */ row) => row.author)).toEqual(['新名', '新名'])
  })

  test('leaves anonymous edits pseudonymous and does not reassign an actor', async () => {
    const { db, binding, write, read } = setup()
    const anonymous = await write('', 'post-' + crypto.randomUUID())
    expect(anonymous.status).toBe(200)
    const revision = await anonymous.json()
    expect(revision.actor).toMatch(/^[a-f0-9]{12}$/)
    expect(revision).not.toHaveProperty('author')
    expect(anonymous.headers.getSetCookie().some(line => line.startsWith('__Host-han='))).toBe(true)
    expect(await (await read()).json()).toMatchObject([{ actor: revision.actor }])

    const at = Date.now()
    db.query('INSERT INTO people VALUES (?, ?, ?, ?)').run('u1', '渚', at, at)
    db.query('INSERT INTO people VALUES (?, ?, ?, ?)').run('u2', 'mkpoli', at, at)
    const env = { DB: binding }
    expect(await actorClaimed(env, 'legacy')).toBe('unclaimed')
    expect(await claimActor(env, 'legacy', 'u1')).toBe('claimed')
    expect(await actorClaimed(env, 'legacy')).toBe('claimed')
    expect(await claimActor(env, 'legacy', 'u1')).toBe('same')
    expect(await claimActor(env, 'legacy', 'u2')).toBe('other')
    expect(await accountActor('u1')).not.toBe(await accountActor('u2'))
    expect(await claimActor({}, 'legacy', 'u1')).toBe('error')
    expect(await actorClaimed({}, 'legacy')).toBe('unclaimed')
  })

  test('expires a stale cookie owned by another account and attributes the new edit to the signed-in account', async () => {
    const { db, write, read, claim } = setup()
    const firstSession = await sessionFor(db, 'u1', '渚', 'a'.repeat(43))
    const secondSession = await sessionFor(db, 'u2', 'mkpoli', 'c'.repeat(43))
    const legacyToken = '00000000-0000-4000-8000-000000000002'
    const legacyCookie = `__Host-han=${legacyToken}`
    await write(legacyCookie, 'post-' + crypto.randomUUID())
    await claim(`${firstSession}; ${legacyCookie}`)
    const result = await write(`${secondSession}; ${legacyCookie}`, 'post-' + crypto.randomUUID())
    expect(result.status).toBe(200)
    expect(await result.json()).toMatchObject({ actor: await accountActor('u2'), author: 'mkpoli' })
    expect(result.headers.getSetCookie().some(line => line.startsWith('__Host-han=;'))).toBe(true)
    const current = await (await read(secondSession)).json()
    expect(current.map((/** @type {any} */ row) => row.author)).toEqual(['渚', 'mkpoli'])
  })

  test('never reuses a claimed legacy cookie for signed-out writes and expires cookie on locked 403', async () => {
    const { db, env, write, read } = setup()
    const session = await sessionFor(db, 'u1', '渚')
    const legacyToken = '00000000-0000-4000-8000-000000000003'
    const legacyCookie = `__Host-han=${legacyToken}`
    const legacyActor = await actorOf(legacyToken)

    // Locked-topic POST claims the legacy actor and still expires the cookie on 403.
    const lockedBody = JSON.stringify({ id: 'post-' + crypto.randomUUID(), base: 0, action: 'publish', data: sample })
    const lockedRes = await wikiRequest(new Request(URL, {
      method: 'POST',
      headers: { origin: ORIGIN, 'content-type': 'application/json', 'content-length': String(lockedBody.length), cookie: `${session}; ${legacyCookie}` },
      body: lockedBody,
    }), { ...env, WIKI_LOCKED: [TOPIC] })
    expect(lockedRes.status).toBe(403)
    expect(lockedRes.headers.getSetCookie().some(line => line.startsWith('__Host-han=;'))).toBe(true)

    // Even if a signed-out browser still replays the claimed legacy cookie, the write gets a fresh anonymous actor.
    const signedOut = await write(legacyCookie, 'post-' + crypto.randomUUID(), 'Signed out')
    expect(signedOut.status).toBe(200)
    const rev = await signedOut.json()
    expect(rev.actor).not.toBe(legacyActor)
    expect(rev).not.toHaveProperty('author')
    expect(signedOut.headers.getSetCookie().some(line => line.startsWith('__Host-han=') && !line.startsWith('__Host-han=;'))).toBe(true)
    expect(await (await read()).json()).toMatchObject([{ actor: rev.actor }])
  })

  test('takes changes on the music page from signed-in people and the bot only', async () => {
    const token = 't'.repeat(43)
    const { db, env } = setup({ WIKI_BOT_TOKEN: token })
    const session = await sessionFor(db, 'u1', '渚')
    const address = `${ORIGIN}/api/wiki?topic=page:/music`
    const send = (/** @type {Record<string,string>} */ extra, /** @type {string} */ action = 'publish') => {
      const body = JSON.stringify({ id: 'post-' + crypto.randomUUID(), base: 0, action, data: sample })
      return wikiRequest(new Request(address, { method: 'POST', headers: { origin: ORIGIN, 'content-type': 'application/json', 'content-length': String(body.length), ...extra }, body }), env)
    }
    expect([...ACCOUNT_TOPICS]).toEqual(['page:/music'])
    expect((await send({})).status).toBe(401)
    for (const action of ['suggest', 'accept', 'dismiss', 'remove', 'restore']) expect((await send({}, action)).status, action).toBe(401)
    expect((await send({ cookie: '__Host-han=00000000-0000-4000-8000-000000000004' })).status).toBe(401)
    expect((await send({ cookie: `__Host-han.session=${'b'.repeat(43)}` })).status).toBe(401)
    expect(await (await wikiRequest(new Request(address), env)).json()).toEqual([])
    const saved = await send({ cookie: session })
    expect(saved.status).toBe(200)
    expect(await saved.json()).toMatchObject({ author: '渚' })
    expect((await send({ authorization: `Bearer ${token}` })).status).toBe(200)
    env.WIKI_LOCKED = ['page:/music']
    expect((await send({})).status).toBe(403)
    expect((await send({ cookie: session })).status).toBe(403)
  })

  test('does not silently store an unattributed signed-in edit when the actor cannot be claimed', async () => {
    const { db, write } = setup()
    const session = await sessionFor(db, 'u1', '渚')
    db.exec('DROP TABLE actor_accounts')
    const response = await write(session, 'post-' + crypto.randomUUID())
    expect(response.status).toBe(503)
  })

  test('keeps public GET working during a D1 outage even with session and legacy cookies', async () => {
    const { write, env } = setup()
    const legacyToken = '00000000-0000-4000-8000-000000000004'
    const legacyCookie = `__Host-han=${legacyToken}`
    await write(legacyCookie, 'post-' + crypto.randomUUID())

    const brokenDb = { prepare() { throw new Error('D1 unavailable') } }
    const res = await wikiRequest(new Request(URL, {
      headers: { cookie: `__Host-han.session=${'a'.repeat(43)}; ${legacyCookie}` },
    }), { ...env, DB: /** @type {any} */ (brokenDb) })
    expect(res.status).toBe(200)
    expect((await res.json()).length).toBe(1)
  })

  test('captures snapshot watermark before awaiting author resolution', async () => {
    const { binding } = d1()
    let releaseAuthors = () => {}
    let pauseNext = false
    const pausingDb = {
      prepare(/** @type {string} */ sql) {
        const stmt = binding.prepare(sql)
        return {
          bind(...params) {
            const bound = stmt.bind(...params)
            return {
              ...bound,
              all: async () => {
                if (pauseNext && sql.includes('FROM actor_accounts')) {
                  pauseNext = false
                  await new Promise(resolve => { releaseAuthors = resolve })
                }
                return bound.all()
              },
            }
          },
        }
      },
    }
    const { write, read } = setup({ DB: pausingDb })
    await write('', 'post-' + crypto.randomUUID(), 'Rev 1')

    pauseNext = true
    const snapshotPromise = read('', '&after=0')
    // Commit rev 2 while rev 1's GET is awaiting D1 author resolution.
    await write('', 'post-' + crypto.randomUUID(), 'Rev 2')
    releaseAuthors()

    const snapshot = await snapshotPromise
    expect(snapshot.status).toBe(200)
    expect(snapshot.headers.get('x-wiki-revision')).toBe('1')
    const rows = await snapshot.json()
    expect(rows.map((/** @type {any} */ row) => row.rev)).toEqual([1])
  })

  test('resolves author on 409 conflict responses without broadcasting', async () => {
    const { db, write, messages } = setup()
    const session = await sessionFor(db, 'u1', '渚')
    const id = 'post-' + crypto.randomUUID()
    const first = await write(session, id, 'Initial')
    expect(first.status).toBe(200)
    const sentBefore = messages.length

    const conflict = await write(session, id, 'Stale base')
    expect(conflict.status).toBe(409)
    expect(await conflict.json()).toMatchObject({ id, author: '渚' })
    expect(messages.length).toBe(sentBefore)
  })
})
