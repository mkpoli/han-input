import { describe, expect, test } from 'bun:test'
import { d1 } from './d1.js'
import { editsRequest } from '../worker/edits.js'
import { draftOf, editProblem, generalPairs, rowEdits } from '../app/lib/abbreviation-edits.js'

const ORIGIN = 'https://han.mkpo.li'
const limiter = { limit: async () => ({ success: true }) }
const env = (/** @type {any} */ DB) => ({ DB, WRITES: limiter, READS: limiter })

describe('abbreviation edits', () => {
  test('need two parts and a source, and a record to strike or exclude', () => {
    expect(editProblem(draftOf({ action: 'add', abbr: 'リ', full: '𠂤', source: 'X' }))).toBeNull()
    expect(editProblem(draftOf({ action: 'add', abbr: 'リ', full: '𠂤', source: '' }))).toBe('source')
    expect(editProblem(draftOf({ action: 'add', abbr: 'リ', full: 'リ', source: 'X' }))).toBe('parts')
    expect(editProblem(draftOf({ action: 'remove', abbr: 'リ', full: '𠂤', source: 'X' }))).toBe('record')
    expect(editProblem(draftOf({ action: 'exclude', record: 'r+1234', source: 'X' }))).toBeNull()
    expect(editProblem(draftOf({ action: 'exclude', record: 'R+12', source: 'X' }))).toBe('record')
    expect(editProblem(draftOf({ action: 'delete', source: 'X' }))).toBe('action')
    expect(editProblem(draftOf({ action: 'add', abbr: 'リ\u200B', full: '𠂤', source: 'X' }))).toBe('parts')
    expect(editProblem(draftOf({ action: 'add', abbr: 'リ', full: '𠂤', source: 'X\u202E' }))).toBe('source')
    // A compatibility ideograph keeps its shape: U+FA5E is not U+8279.
    expect(draftOf({ action: 'add', abbr: '\uFA5E', full: '艸', source: 'X' }).abbr).toBe('\uFA5E')
  })

  test('lay over a row: added pairs, struck pairs and an exclusion', () => {
    const row = /** @type {any} */ ({ entry: { code: 'R+0001' }, regions: [], targets: [{ char: '辨', kind: 'simplified', evidence: '', alignment: { kind: 'component', pairs: [{ abbr: 'リ', full: '⿰辛辛' }], abbrIds: '', fullIds: '' } }] })
    const base = { full: '', abbr: '', note: '', mine: true, name: '', at: 0, source: 'X' }
    const edits = /** @type {any[]} */ ([
      { ...base, id: 1, action: 'remove', record: 'R+0001', abbr: 'リ', full: '⿰辛辛' },
      { ...base, id: 2, action: 'add', record: 'R+0001', abbr: '丶', full: '辛' },
      { ...base, id: 3, action: 'add', record: 'R+0001', abbr: 'リ', full: '⿰辛辛' },
      { ...base, id: 4, action: 'exclude', record: 'R+0001' },
      { ...base, id: 5, action: 'add', record: '', abbr: 'リ', full: '𠂤' },
      { ...base, id: 6, action: 'add', record: 'R+0002', abbr: 'リ', full: '弓' },
    ])
    const same = (/** @type {string} */ a, /** @type {string} */ b) => a === b
    const said = rowEdits(row, edits, same)
    expect(said.added.map(edit => edit.id)).toEqual([2])
    expect(said.removal({ abbr: 'リ', full: '⿰辛辛' })?.id).toBe(1)
    expect(said.excluded?.id).toBe(4)
    expect(generalPairs(edits, same, 'リ').map(edit => edit.id)).toEqual([5])
    expect(generalPairs(edits, same, '𠂤')).toEqual([])
  })

  test('are read by anyone, written by a signed-in person from this site, and withdrawn by their author', async () => {
    const { db, binding } = d1()
    const bindings = env(binding)
    const at = Date.now()
    db.query('INSERT INTO people VALUES (?, ?, ?, ?)').run('u1', '渚', at, at)
    db.query('INSERT INTO people VALUES (?, ?, ?, ?)').run('u2', 'mkpoli', at, at)
    const tokenFor = async (/** @type {string} */ sub, /** @type {string} */ raw) => {
      const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw)))].map(byte => byte.toString(16).padStart(2, '0')).join('')
      db.query('INSERT INTO sessions (token_hash, session_id, sub, created_at, expires_at) VALUES (?, ?, ?, ?, ?)').run(hash, `s-${sub}`, sub, at, at + 60_000)
      return `__Host-han.session=${raw}`
    }
    const first = await tokenFor('u1', 'a'.repeat(43))
    const second = await tokenFor('u2', 'b'.repeat(43))
    const url = `${ORIGIN}/api/abbreviations/edits`
    const post = (/** @type {string} */ cookie, /** @type {object} */ body, origin = ORIGIN) => editsRequest(new Request(url, { method: 'POST', headers: { cookie, origin, 'content-type': 'application/json' }, body: JSON.stringify(body) }), bindings)
    const edit = { action: 'add', abbr: 'リ', full: '𠂤', source: '渚, 2026-12-19' }

    expect((await post('', edit)).status).toBe(401)
    expect((await post(first, edit, 'https://evil.example')).status).toBe(403)
    expect((await post(first, { ...edit, source: '' })).status).toBe(400)
    const created = await post(first, edit)
    expect(created.status).toBe(201)
    const stored = await created.json()
    expect(stored).toMatchObject({ action: 'add', abbr: 'リ', full: '𠂤', record: '', mine: true, name: '渚' })
    expect(stored).not.toHaveProperty('sub')
    expect((await post(second, edit)).status).toBe(409)

    const listed = await (await editsRequest(new Request(url), bindings)).json()
    expect(listed.edits.map((/** @type {any} */ item) => [item.id, item.mine])).toEqual([[stored.id, false]])
    const own = await (await editsRequest(new Request(url, { headers: { cookie: first } }), bindings)).json()
    expect(own.edits[0].mine).toBe(true)

    const remove = (/** @type {string} */ cookie) => editsRequest(new Request(`${url}?id=${stored.id}`, { method: 'DELETE', headers: { cookie, origin: ORIGIN } }), bindings)
    expect((await remove(second)).status).toBe(404)
    expect((await remove(first)).status).toBe(204)
    expect((await (await editsRequest(new Request(url), bindings)).json()).edits).toEqual([])
    // Withdrawn, the statement can be made again.
    expect((await post(second, edit)).status).toBe(201)
  })
})
