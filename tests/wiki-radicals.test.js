import { describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { d1 } from './d1.js'
import { Wiki, content, schema, wikiRequest } from '../worker/wiki.js'
import { BOT } from '../worker/bot.js'
import { radicalId } from '../src/wiki.js'
import { SPLIT_RADICALS, formatRadicalQuery, hasSplitRadicals, parseRadicalQuery, splitsForRadical, withRadicalRevisions } from '../src/radicals.js'

const topic = 'page:/radicals'
const url = `https://han.mkpo.li/api/wiki?topic=${topic}`
const token = 'test-token'
const id = radicalId(44, '尾')
const data = { kind: 'radical', parent: 44, glyph: '尾', split: true, source: 'Misura, 2026-12-24' }
const limiter = { limit: async () => ({ success: true }) }

function setup() {
  const { db, binding } = d1()
  const roomDb = new Database(':memory:')
  const sql = {
    exec(query, ...params) {
      if (query === schema) return roomDb.exec(query)
      const result = roomDb.query(query).all(...params)
      return { toArray: () => result, one: () => result[0] }
    },
  }
  const room = new Wiki({
    id: { name: topic },
    storage: { sql, transactionSync: fn => roomDb.transaction(fn)() },
    getWebSockets: () => [],
  }, { DB: binding })
  const env = {
    DB: binding, WIKI_BOT_TOKEN: token,
    WIKI: { getByName: () => ({ fetch: (address, init) => room.fetch(new Request(address, init)) }) },
    WRITES: limiter, READS: limiter, PDF_READS: limiter, PDF_WRITES: limiter,
  }
  const write = (headers, change, extra = {}) => wikiRequest(new Request(url, {
    method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(change),
  }), { ...env, ...extra })
  return { db, env, write }
}

describe('live split radicals', () => {
  test('accepts a decision only under its own id, topic and Kangxi radical', () => {
    expect(content(topic, id, data)).toEqual({ ...data, note: undefined })
    expect(content('page:/taboo', id, data)).toBeNull()
    expect(content(topic, radicalId(43, '尾'), data)).toBeNull()
    for (const bad of [{ parent: 0 }, { parent: 215 }, { parent: 1.5 }, { glyph: '尾尾' }, { glyph: 'a' }, { split: 'yes' }, { source: '' }]) {
      const next = { ...data, ...bad }
      expect(content(topic, radicalId(next.parent, next.glyph), next)).toBeNull()
    }
  })

  test('adds a published split, returns a listed one to its radical, and ignores suggestions and removals', () => {
    const head = (action, change = {}) => ({ id, rev: 1, base: 0, action, actor: '', time: 0, suggestion: 0, data: { ...data, ...change } })
    const strokes = () => 7
    const bare = { ...data, parent: 1, glyph: '丂' }
    const added = withRadicalRevisions([head('publish', bare)], strokes)
    expect(added.at(-1)).toEqual({ id: '1.丂', parent: 1, glyph: '丂', parts: ['丂'], strokes: 7, kind: 'compound' })
    expect(hasSplitRadicals(1, added)).toBe(true)
    expect(parseRadicalQuery('1.丂:all', added)).toMatchObject({ allRadicals: true, split: { id: '1.丂' } })
    expect(parseRadicalQuery('1.-', added).remainder).toBe(true)
    expect(formatRadicalQuery({ radical: 1, remainder: true }, added)).toBe('1.-')
    for (const action of ['suggest', 'remove']) expect(withRadicalRevisions([head(action, bare)], strokes)).toEqual([...SPLIT_RADICALS])
    const nan = { parent: 102, glyph: '男' }
    expect(withRadicalRevisions([head('publish', nan)], strokes)).toEqual([...SPLIT_RADICALS])
    expect(splitsForRadical(102, withRadicalRevisions([head('publish', { ...nan, split: false })], strokes)).map(s => s.glyph)).not.toContain('男')
  })
})

describe('bot sign-in', () => {
  test('writes under its own name with the token and without an origin', async () => {
    const { write } = setup()
    const change = { id, base: 0, action: 'publish', data }
    const first = await write({ authorization: `Bearer ${token}` }, change)
    expect(first.status).toBe(200)
    expect(first.headers.getSetCookie()).toEqual([])
    expect(await first.json()).toMatchObject({ rev: 1, author: BOT.name, data })
    const second = await write({ authorization: `Bearer ${token}` }, { ...change, base: 1, data: { ...data, split: false } })
    expect(await second.json()).toMatchObject({ rev: 2, author: BOT.name })
  })

  test('refuses a wrong token, an unset secret and a browser write from elsewhere', async () => {
    const { db, write } = setup()
    const change = { id, base: 0, action: 'publish', data }
    expect((await write({ authorization: 'Bearer wrong' }, change)).status).toBe(401)
    expect((await write({ authorization: 'Bearer x' }, change, { WIKI_BOT_TOKEN: '' })).status).toBe(401)
    expect((await write({ authorization: `Bearer ${token}` }, change, { WIKI_BOT_TOKEN: undefined })).status).toBe(401)
    expect((await write({ origin: 'https://evil.example' }, change)).status).toBe(403)
    expect(db.query('SELECT COUNT(*) AS n FROM people').get()).toEqual({ n: 0 })
  })
})
