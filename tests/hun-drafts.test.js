import { describe, expect, test } from 'bun:test'
import { d1 } from './d1.js'
import worker from '../worker/index.js'
import { DRAFTS_MAX, hunDraftsRequest, sanitizeDraft, SQL } from '../worker/hun-drafts.js'
import { chunkDraftBatch } from '../app/lib/hun.js'

const ORIGIN = 'https://han.mkpo.li'
const URL_BASE = `${ORIGIN}/api/hun/drafts`
const limiter = { limit: async () => ({ success: true }) }
const env = (/** @type {any} */ DB, overrides = {}) => ({ DB, WRITES: limiter, READS: limiter, ...overrides })

/** @param {any} db @param {string} sub @param {string} name @param {string} rawToken */
async function createUser(db, sub, name, rawToken) {
  const at = Date.now()
  db.query('INSERT INTO people VALUES (?, ?, ?, ?)').run(sub, name, at, at)
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawToken)))]
    .map(byte => byte.toString(16).padStart(2, '0')).join('')
  db.query('INSERT INTO sessions (token_hash, session_id, sub, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
    .run(hash, `s-${sub}`, sub, at, at + 60_000)
  return `__Host-han.session=${rawToken}`
}

const sampleLocal = {
  id: 'local-100',
  char: '人',
  reading: 'lâng',
  dialect: '臺灣台語',
  source: '筆記',
  gloss: '人類',
}

const sampleCatalogue = {
  id: 'tw-46',
  char: '人',
  reading: 'lâng',
  dialect: '臺灣台語',
  original: '農、儂',
  source: '教育部〈漢字用字原則〉',
  base: 2,
}

const sampleMoe = {
  id: 'moe-1234',
  char: '一',
  reading: 'tsi̍t',
  dialect: '臺灣台語',
  source: '田野筆記',
}

describe('hun drafts validation', () => {
  test('sanitizes valid drafts, derives references, and strips untrusted fields', () => {
    const clean = sanitizeDraft({
      ...sampleCatalogue,
      url: 'https://evil.invalid',
      exampleUrl: 'https://evil.invalid',
      pdf: 99,
      reference: 'wrong',
    })
    expect(clean).toEqual({
      id: 'tw-46',
      char: '人',
      reading: 'lâng',
      dialect: '臺灣台語',
      original: '農、儂',
      source: '教育部〈漢字用字原則〉',
      base: 2,
      reference: '46',
    })
    expect(sanitizeDraft({ ...sampleMoe, reference: '9999' })?.reference).toBe('1234')
    expect(sanitizeDraft({ ...sampleLocal, reference: '46' })?.reference).toBeUndefined()
  })

  test('rejects invalid ids, non-Han headwords, control characters, and oversized fields', () => {
    for (const bad of [
      null,
      { ...sampleLocal, id: 'unknown-id' },
      { ...sampleLocal, id: 'moe-abc' },
      { ...sampleLocal, char: 'ab' },
      { ...sampleLocal, char: '一二' },
      { ...sampleLocal, reading: '' },
      { ...sampleLocal, dialect: '  ' },
      { ...sampleLocal, source: '' },
      { ...sampleLocal, gloss: 'a\u0007b' },
      { ...sampleLocal, gloss: 'x'.repeat(301) },
      { ...sampleLocal, base: -1 },
    ]) {
      expect(sanitizeDraft(bad)).toBeNull()
    }
  })
})

describe('hun drafts API', () => {
  test('requires sign-in, enforces origin and rate limits, and isolates drafts per account', async () => {
    const { db, binding } = d1()
    const bindings = env(binding)
    const first = await createUser(db, 'u1', '渚', 'a'.repeat(43))
    const second = await createUser(db, 'u2', 'mkpoli', 'b'.repeat(43))

    // Unauthenticated reads and writes are rejected.
    expect((await hunDraftsRequest(new Request(URL_BASE), bindings)).status).toBe(401)
    expect((await hunDraftsRequest(new Request(URL_BASE, {
      method: 'PUT',
      headers: { origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ draft: sampleLocal }),
    }), bindings)).status).toBe(401)

    // Cross-origin writes are rejected.
    expect((await hunDraftsRequest(new Request(URL_BASE, {
      method: 'PUT',
      headers: { cookie: first, origin: 'https://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify({ draft: sampleLocal }),
    }), bindings)).status).toBe(403)

    // Rate limits return 429.
    const deny = { limit: async () => ({ success: false }) }
    expect((await hunDraftsRequest(new Request(URL_BASE, { headers: { cookie: first } }), env(binding, { READS: deny }))).status).toBe(429)
    expect((await hunDraftsRequest(new Request(URL_BASE, {
      method: 'PUT',
      headers: { cookie: first, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ draft: sampleLocal }),
    }), env(binding, { WRITES: deny }))).status).toBe(429)

    // Save two drafts for u1; u2 cannot see or delete them.
    const put1 = await hunDraftsRequest(new Request(URL_BASE, {
      method: 'PUT',
      headers: { cookie: first, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ draft: sampleLocal, expected: null }),
    }), bindings)
    expect(put1.status).toBe(200)
    expect((await put1.json()).draft).toMatchObject(sampleLocal)

    const put2 = await hunDraftsRequest(new Request(URL_BASE, {
      method: 'PUT',
      headers: { cookie: first, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ draft: sampleCatalogue, expected: null }),
    }), bindings)
    expect(put2.status).toBe(200)
    const storedCat = (await put2.json()).draft
    // Catalogue URL is derived on read, never stored from client input.
    expect(storedCat.url).toBe('https://sutian.moe.edu.tw/zh-hant/piantsip/hanji-iongji-guantsik/')

    const listFirst = await (await hunDraftsRequest(new Request(URL_BASE, { headers: { cookie: first } }), bindings)).json()
    expect(listFirst.drafts.map((/** @type {any} */ d) => d.id)).toContain('local-100')
    expect(listFirst.drafts.map((/** @type {any} */ d) => d.id)).toContain('tw-46')

    const listSecond = await (await hunDraftsRequest(new Request(URL_BASE, { headers: { cookie: second } }), bindings)).json()
    expect(listSecond.drafts).toEqual([])

    const delBySecond = await hunDraftsRequest(new Request(`${URL_BASE}?id=local-100`, {
      method: 'DELETE',
      headers: { cookie: second, origin: ORIGIN },
    }), bindings)
    expect(delBySecond.status).toBe(404)

    // Routed through worker/index.js as well.
    const routed = await worker.fetch(new Request(URL_BASE, { headers: { cookie: first } }), /** @type {any} */ (bindings))
    expect(routed.status).toBe(200)
    expect((await routed.json()).drafts).toHaveLength(2)
  })

  test('detects concurrent edits on PUT and DELETE via expected snapshot', async () => {
    const { db, binding } = d1()
    const bindings = env(binding)
    const cookie = await createUser(db, 'u1', '渚', 'c'.repeat(43))

    const put = (/** @type {object} */ body) => hunDraftsRequest(new Request(URL_BASE, {
      method: 'PUT',
      headers: { cookie, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }), bindings)

    expect((await put({ draft: sampleLocal, expected: null })).status).toBe(200)

    // Device B tries to create the same id expecting null -> 409 with current server draft.
    const conflictCreate = await put({ draft: { ...sampleLocal, gloss: 'other' }, expected: null })
    expect(conflictCreate.status).toBe(409)
    expect((await conflictCreate.json()).draft).toMatchObject(sampleLocal)

    // Updating with matching expected succeeds.
    const v2 = { ...sampleLocal, gloss: 'v2' }
    expect((await put({ draft: v2, expected: sampleLocal })).status).toBe(200)

    // Deleting with stale expected fails with 409 and returns v2.
    const staleDel = await hunDraftsRequest(new Request(`${URL_BASE}?id=${sampleLocal.id}`, {
      method: 'DELETE',
      headers: { cookie, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ expected: sampleLocal }),
    }), bindings)
    expect(staleDel.status).toBe(409)
    expect((await staleDel.json()).draft).toMatchObject(v2)

    // Deleting with current expected succeeds.
    const okDel = await hunDraftsRequest(new Request(`${URL_BASE}?id=${sampleLocal.id}`, {
      method: 'DELETE',
      headers: { cookie, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ expected: v2 }),
    }), bindings)
    expect(okDel.status).toBe(204)

    // Overlapping creates for the same id: only one succeeds, the other gets 409.
    const [r1, r2] = await Promise.all([
      put({ draft: { ...sampleLocal, gloss: 'race-a' }, expected: null }),
      put({ draft: { ...sampleLocal, gloss: 'race-b' }, expected: null }),
    ])
    expect([r1.status, r2.status].sort()).toEqual([200, 409])
  })

  test('batch POST merges local drafts without clobbering conflicts unless explicitly confirmed', async () => {
    const { db, binding } = d1()
    const bindings = env(binding)
    const cookie = await createUser(db, 'u1', '渚', 'd'.repeat(43))

    const post = (/** @type {object} */ body) => hunDraftsRequest(new Request(URL_BASE, {
      method: 'POST',
      headers: { cookie, origin: ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }), bindings)

    // Seed one draft on server.
    const first = await post({ drafts: [sampleLocal], overwrite: false })
    expect(first.status).toBe(200)
    expect(await first.json()).toMatchObject({ added: 1, replaced: 0, unchanged: 0, conflicts: 0 })

    // Migrate two local drafts: one conflicts with sampleLocal, one is new (sampleMoe).
    const localModified = { ...sampleLocal, gloss: 'local-edit' }
    const migrate = await post({ drafts: [localModified, sampleMoe], overwrite: false })
    expect(migrate.status).toBe(200)
    const migratedBody = await migrate.json()
    expect(migratedBody).toMatchObject({ added: 1, replaced: 0, unchanged: 0, conflicts: 1 })
    expect(migratedBody.drafts.find((/** @type {any} */ d) => d.id === sampleLocal.id).gloss).toBe('人類')
    expect(migratedBody.drafts.find((/** @type {any} */ d) => d.id === sampleMoe.id).reference).toBe('1234')

    // Confirmed snapshot map replaces the conflicting draft.
    const overwriteConfirmed = await post({
      drafts: [localModified],
      overwrite: { [sampleLocal.id]: sampleLocal },
    })
    expect(overwriteConfirmed.status).toBe(200)
    const replacedBody = await overwriteConfirmed.json()
    expect(replacedBody).toMatchObject({ added: 0, replaced: 1, unchanged: 0, conflicts: 1 })
    expect(replacedBody.drafts.find((/** @type {any} */ d) => d.id === sampleLocal.id).gloss).toBe('local-edit')
  })

  test('D1 query plans use indexes with no temp B-tree or full table scan, and dropping the index fails the guard', () => {
    const { db } = d1()
    const planOf = (/** @type {string} */ sql, /** @type {unknown[]} */ params) =>
      db.query('EXPLAIN QUERY PLAN ' + sql).all(.../** @type {any[]} */ (params)).map((/** @type {any} */ row) => row.detail).join(' | ')

    const listPlan = planOf(SQL.list, ['u1', DRAFTS_MAX])
    expect(listPlan).toContain('USING INDEX hun_drafts_sub_updated')
    expect(listPlan).not.toContain('USE TEMP B-TREE FOR ORDER BY')
    expect(listPlan).not.toMatch(/\bSCAN hun_drafts\b(?! USING )/)

    const getPlan = planOf(SQL.get, ['u1', 'local-100'])
    expect(getPlan).toContain('SEARCH hun_drafts USING')
    expect(getPlan).not.toMatch(/\bSCAN hun_drafts\b/)

    const insertPlan = planOf(SQL.insertCapped, ['u1', 'local-100', '{}', Date.now(), DRAFTS_MAX])
    expect(insertPlan).toContain('USING COVERING INDEX')
    expect(insertPlan).not.toMatch(/\bSCAN hun_drafts\b(?! USING )/)

    const updatePlan = planOf(SQL.updateIfMatch, ['u1', 'local-100', '{}', Date.now(), '{}'])
    expect(updatePlan).toContain('SEARCH hun_drafts USING')
    expect(updatePlan).not.toMatch(/\bSCAN hun_drafts\b/)

    const deletePlan = planOf(SQL.removeIfMatch, ['u1', 'local-100', '{}'])
    expect(deletePlan).toContain('SEARCH hun_drafts USING')
    expect(deletePlan).not.toMatch(/\bSCAN hun_drafts\b/)

    // Prove the index guard: dropping hun_drafts_sub_updated forces a temp B-tree for ORDER BY.
    const { db: unindexed } = d1()
    unindexed.exec('DROP INDEX hun_drafts_sub_updated')
    const degradedPlan = unindexed.query('EXPLAIN QUERY PLAN ' + SQL.list).all('u1', DRAFTS_MAX).map((/** @type {any} */ row) => row.detail).join(' | ')
    expect(degradedPlan).toContain('USE TEMP B-TREE FOR ORDER BY')
  })

  test('chunkDraftBatch splits large batches and partitions overwrite snapshots within byte budget', () => {
    const items = Array.from({ length: 6 }, (_, i) => ({
      ...sampleLocal,
      id: `local-chunk-${i}`,
      gloss: '釋義'.repeat(30),
    }))
    const overwrite = new Map([[items[0].id, items[0]], [items[4].id, items[4]]])
    const chunks = chunkDraftBatch(items, overwrite, 900)
    expect(chunks.length).toBeGreaterThan(2)
    for (const chunk of chunks) {
      expect(new TextEncoder().encode(JSON.stringify(chunk)).length).toBeLessThanOrEqual(900)
      const ids = new Set(chunk.drafts.map(d => d.id))
      for (const key of Object.keys(/** @type {Record<string, unknown>} */ (chunk.overwrite))) {
        expect(ids.has(key)).toBe(true)
      }
    }
    expect(chunks.flatMap(c => c.drafts.map(d => d.id))).toEqual(items.map(d => d.id))
  })
})
