import { describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { d1 } from './d1.js'
import { Wiki, schema, wikiRequest } from '../worker/wiki.js'
import { accountActor, actorOf, claimActor } from '../worker/actors.js'

const ORIGIN = 'https://han.mkpo.li'
const TOPIC = 'page:/dialects'
const URL = `${ORIGIN}/api/wiki?topic=${TOPIC}`
const limiter = { limit: async () => ({ success: true }) }
const sample = { kind: 'post', field: 'Test', text: 'First', source: '' }

function setup() {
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
  const room = new Wiki({
    id: { name: TOPIC },
    storage: { sql, transactionSync: fn => roomDb.transaction(fn)() },
    getWebSockets: () => [{ send: (/** @type {string} */ message) => messages.push(JSON.parse(message)) }],
  }, { DB: binding })
  const env = {
    DB: binding,
    WIKI: { getByName: () => ({ fetch: (/** @type {string} */ url, /** @type {RequestInit} */ init) => room.fetch(new Request(url, init)) }) },
    WRITES: limiter, READS: limiter, PDF_READS: limiter, PDF_WRITES: limiter,
  }
  const write = async (/** @type {string} */ cookie, /** @type {string} */ id, /** @type {string} */ text = 'First') => {
    const body = JSON.stringify({ id, base: 0, action: 'publish', data: { ...sample, text } })
    /** @type {Record<string,string>} */
    const headers = { origin: ORIGIN, 'content-type': 'application/json', 'content-length': String(body.length) }
    if (cookie) headers.cookie = cookie
    return wikiRequest(new Request(URL, { method: 'POST', headers, body }), env)
  }
  const read = (/** @type {string} */ cookie = '') => wikiRequest(new Request(URL, { headers: cookie ? { cookie } : {} }), env)
  return { db, binding, env, write, read, messages }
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
  test('claims a browser pseudonym for the signed-in account and keeps names current', async () => {
    const { db, write, read, messages } = setup()
    const session = await sessionFor(db, 'u1', '渚')
    const legacyToken = '00000000-0000-4000-8000-000000000001'
    const legacyCookie = `__Host-han=${legacyToken}`
    const legacyActor = await actorOf(legacyToken)
    const first = await write(legacyCookie, 'post-' + crypto.randomUUID())
    expect(first.status).toBe(200)
    const firstRevision = await first.json()
    expect(firstRevision.actor).toBe(legacyActor)
    expect(firstRevision).not.toHaveProperty('author')
    const unclaimed = await read(legacyCookie)
    expect(unclaimed.headers.getSetCookie()).toEqual([])
    expect(await unclaimed.json()).toMatchObject([{ actor: legacyActor }])

    const claimed = await read(`${session}; ${legacyCookie}`)
    expect(claimed.status).toBe(200)
    const claimedRows = await claimed.json()
    expect(claimedRows).toMatchObject([{ actor: legacyActor, author: '渚' }])
    expect(JSON.stringify(claimedRows)).not.toContain('"sub"')
    expect(claimed.headers.getSetCookie().some(line => line.startsWith('__Host-han=;'))).toBe(true)
    expect(/** @type {{ sub: string }} */ (db.query('SELECT sub FROM actor_accounts WHERE actor = ?').get(legacyActor))).toEqual({ sub: 'u1' })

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
    expect(await claimActor(env, 'legacy', 'u1')).toBe('claimed')
    expect(await claimActor(env, 'legacy', 'u1')).toBe('same')
    expect(await claimActor(env, 'legacy', 'u2')).toBe('other')
    expect(await accountActor('u1')).not.toBe(await accountActor('u2'))
    expect(await claimActor({}, 'legacy', 'u1')).toBe('error')
  })

  test('expires a stale cookie owned by another account and attributes the new edit to the signed-in account', async () => {
    const { db, write, read } = setup()
    const firstSession = await sessionFor(db, 'u1', '渚', 'a'.repeat(43))
    const secondSession = await sessionFor(db, 'u2', 'mkpoli', 'c'.repeat(43))
    const legacyToken = '00000000-0000-4000-8000-000000000002'
    const legacyCookie = `__Host-han=${legacyToken}`
    await write(legacyCookie, 'post-' + crypto.randomUUID())
    await read(`${firstSession}; ${legacyCookie}`)
    const result = await write(`${secondSession}; ${legacyCookie}`, 'post-' + crypto.randomUUID())
    expect(result.status).toBe(200)
    expect(await result.json()).toMatchObject({ actor: await accountActor('u2'), author: 'mkpoli' })
    expect(result.headers.getSetCookie().some(line => line.startsWith('__Host-han=;'))).toBe(true)
    const current = await (await read(secondSession)).json()
    expect(current.map((/** @type {any} */ row) => row.author)).toEqual(['渚', 'mkpoli'])
  })

  test('does not silently store an unattributed signed-in edit when the actor cannot be claimed', async () => {
    const { db, write } = setup()
    const session = await sessionFor(db, 'u1', '渚')
    db.exec('DROP TABLE actor_accounts')
    const response = await write(session, 'post-' + crypto.randomUUID())
    expect(response.status).toBe(503)
  })
})
