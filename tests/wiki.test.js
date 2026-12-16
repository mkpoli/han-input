import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { Wiki, content, currentQuery, historyQuery, schema, validTopic, wikiRequest } from '../worker/wiki.js'
import { currentHeads, mergeHistory, dialectKey } from '../src/wiki.js'
import { identifyRows } from '../scripts/sources/charsets-dialect.mjs'
import { groupDialects, withUsages } from '../app/lib/dialects.js'
import { indexHun, parseDrafts, readingForEdit, sameDraft } from '../app/lib/hun.js'
import { NAV } from '../app/lib/paths.js'
import rows from '../app/public/charsets/dialect_rows.json' with { type: 'json' }
import hun from '../app/public/hun/readings.json' with { type: 'json' }

const id = 'post-' + crypto.randomUUID()
const data = { kind: 'post', field: 'Test', text: 'First', source: '' }
const topic = 'page:/dialects'
const url = 'https://example.org/api/wiki?topic=' + topic

function setup(env = {}) {
  const db = new Database(':memory:')
  const messages = []
  const sql = {
    exec(query, ...params) {
      if (query === schema) return db.exec(query)
      const result = db.query(query).all(...params)
      return { toArray: () => result, one: () => result[0] }
    },
  }
  const room = new Wiki({
    id: { name:topic },
    storage: { sql, transactionSync: fn => db.transaction(fn)() },
    getWebSockets: () => [{ send: msg => messages.push(JSON.parse(msg)) }],
  }, env)
  const read = (cursor = '') => room.fetch(new Request(url + cursor)).then(r => r.json())
  const write = (action, base, options = {}) => room.fetch(new Request(url, {
    method: 'POST', body: JSON.stringify({ id, base, action, ...options }), headers: { 'x-actor': 'visitor' },
  }))
  return { db, room, messages, read, write }
}

test('every page has an isolated wiki topic, including method details, sets and cards', () => {
  for (const {path} of NAV) expect(validTopic('page:/' + path)).toBe(true)
  for (const key of ['page:/m/cangjie5','page:/v/16','char:𰻞','char:⿱十八','proposal:ws2024/1','set:dialect_min']) expect(validTopic(key)).toBe(true)
  for (const key of ['set:missing','page:/missing','page:/../../','char:','set:\0','x','char:' + '字'.repeat(200)]) expect(validTopic(key)).toBe(false)
})

test('published revisions survive concurrent edits, review, removal and restoration', async () => {
  const { read, write, messages } = setup()
  expect((await write('publish',0,{data})).status).toBe(200)
  const next = {...data,text:'Second'}
  expect((await write('suggest',1,{data:next})).status).toBe(200)
  expect((await read()).map(row => row.action)).toEqual(['publish','suggest'])
  expect((await write('accept',1,{target:2,id:'wrong'})).status).toBe(400)
  expect((await write('remove',2,{id:'?2'})).status).toBe(400)
  expect((await write('accept',1,{target:2})).status).toBe(200)
  const conflict = await write('publish',1,{data})
  expect(conflict.status).toBe(409)
  expect(await conflict.json()).toMatchObject({rev:3,data:next})
  expect((await write('dismiss',1,{target:2})).status).toBe(409)
  expect(await read()).toMatchObject([{rev:3, actor:'visitor', data:next, suggestion:2}])
  await write('remove',3)
  expect(await read()).toMatchObject([{action:'remove'}])
  expect((await write('restore',4,{target:2})).status).toBe(400)
  await write('restore',4,{target:1})
  expect(await read()).toMatchObject([{rev:5, data}])
  expect(await read('&before=6')).toEqual([...messages].reverse())
  expect(messages.map(row => row.action)).toEqual(['publish','suggest','accept','remove','restore'])
})

test('stale suggestions cannot replace a newer publication and can still be dismissed', async () => {
  const { write, read, room } = setup()
  await write('suggest',0,{data})
  await write('publish',0,{data})
  expect((await write('accept',0,{target:1})).status).toBe(409)
  await write('dismiss',0,{target:1})
  expect(await read()).toHaveLength(1)
  expect((await read())[0].rev).toBe(2)
  expect((await room.fetch(new Request(url + '&after=0'))).headers.get('x-wiki-revision')).toBe('3')
})

test('history and current snapshots use bounded indexed cursors', async () => {
  const { db, read, write } = setup()
  for (let i = 0; i < 70; i++) await write('publish',0,{data,id:'post-' + crypto.randomUUID()})
  expect(await read()).toHaveLength(64)
  expect(await read('&after=64')).toHaveLength(6)
  expect(await read('&before=71')).toHaveLength(32)
  expect((await read('&before=39'))[0].rev).toBe(38)
  for (const query of [currentQuery,historyQuery]) {
    const plan = db.query('EXPLAIN QUERY PLAN ' + query).all(1).map(row => row.detail).join(' ')
    expect(plan).not.toMatch(/TEMP B-TREE|SCAN /)
  }
})

test('write checks enforce same origin, size, rate limits and server attribution', async () => {
  const {room} = setup()
  const env = { WIKI:{getByName:()=>({fetch:(url,init)=>room.fetch(new Request(url,init))})}, WRITES:{ limit:async()=>({success:true}) } }
  const body = JSON.stringify({action:'publish',id,base:0,data,actor:'spoof'})
  const send = (headers = {}) => wikiRequest(new Request(url,{method:'POST',body, headers:{
    origin:'https://example.org', 'content-length':String(body.length),'content-type':'application/json','x-actor':'spoof',...headers,
  }}),env)
  expect((await send({origin:'https://elsewhere.org'})).status).toBe(403)
  expect((await send({'content-type':'text/plain'})).status).toBe(400)
  expect((await send({'content-length':'99999'})).status).toBe(413)
  const published = await send()
  expect(published.headers.get('set-cookie')).toContain('HttpOnly')
  expect((await published.json()).actor).toMatch(/^[a-f0-9]{12}$/)
  env.WIKI_LOCKED = JSON.stringify([topic + '/other'])
  expect((await send()).status).toBe(409)
  env.WIKI_LOCKED = [topic]
  expect((await send()).status).toBe(403)
  env.WRITES.limit = async()=>({success:false})
  expect((await send()).status).toBe(429)
})

test('dialect edits preserve the source and regroup characters, readings and IDS', () => {
  expect(identifyRows(rows)).toEqual(rows)
  expect(identifyRows(rows.toReversed())).toEqual(rows.toReversed())
  const row = identifyRows(rows)[0]
  const id = row.id
  const base = groupDialects([], [row])
  const pair = identifyRows([row, {...row, def:'revised'}])
  expect(pair[0].id).not.toBe(pair[1].id)
  expect(identifyRows([pair[1]])[0].id).toBe(pair[1].id)
  const usage = {kind:'dialect', key:'⿱十八', sets:['dialect_wu'], readings:[['金華','tɛ˥']], def:'', note:'', source:'fixture'}
  expect(content(topic,id,usage)).toEqual(usage)
  for (const key of ['⿰口','⿱十八木','abc','字字']) expect(dialectKey(key)).toBe(false)
  for (const patch of [{sets:['constructor']},{sets:[]},{readings:[],key:'invalid'},{readings:[['a']]},{source:''}]) {
    expect(content(topic,id,{...usage,...patch})).toBeNull()
  }
  expect(content('page:/hun',id,usage)).toBeNull()
  const changed = withUsages(base,[{id,data:usage,action:'publish'}])
  expect(changed.entries).toMatchObject([{key:usage.key,char:'',doculects:1,rows:[{community:true,original:row}]}])
  expect(withUsages(base,[{id,data:usage,action:'suggest'}])).toBe(base)
  expect(withUsages(base,[{id,data:usage,action:'remove'}])).toBe(base)
})

test('shared Hun readings cannot inject links or overwrite a local draft', () => {
  const original = indexHun(hun,[]).readings[0]
  const row = content('page:/hun','hun-' + original.id,{...original,kind:'hun',source:'fixture',url:'javascript:alert(1)'})
  expect(content('page:/hun','hun-local-1',{...row, reference:'46'})).toBeNull()
  expect(row.url).toBeUndefined()
  const shared = indexHun(hun,[],[row]).readings.find(r=>r.id===original.id)
  expect(shared).toMatchObject({community:true,draft:false,source:'fixture',dictionary:original.dictionary})
  expect(indexHun(hun,[original],[row]).drafts[0]).toMatchObject({draft:true,source:original.source})
})

test('snapshot replay discards superseded revisions and resolved suggestions across pages', () => {
  const post = {id,rev:1,action:'publish',data}
  const proposal = {...post,rev:2,action:'suggest'}
  const accepted = {...post,rev:3,action:'accept',suggestion:2}
  const removed = {...post,rev:4,action:'remove'}
  expect(currentHeads([post,proposal,accepted,removed,post,accepted,proposal])).toEqual([removed])
  expect(currentHeads([post,proposal,{...accepted,action:'dismiss'}])).toEqual([post])
})

test('reopening a private Hun draft keeps the revision it was based on', () => {
  const row = {...indexHun(hun,[]).readings[0],base:7}
  expect(parseDrafts(JSON.stringify([row])).drafts[0].base).toBe(7)
})

test('hidden posts cannot be read through revisions or restored', async () => {
  const {room,write,read} = setup()
  await write('publish',0,{data})
  room.hidden.add(id)
  for (const query of ['', '&before=100']) expect(await read(query)).toEqual([{rev:1,action:'hidden'}])
  expect((await write('restore',1,{target:1})).status).toBe(403)
})

test('a delayed live revision cannot duplicate a paged history row', () => {
  const rows = Array.from({length:64}, (_,i) => ({ rev:64-i, id, data }))
  const first = mergeHistory(rows.slice(0,32), [rows[32]])
  expect(mergeHistory(first, rows.slice(32))).toEqual(rows)
})

test('editing a saved reading without a revision preserves its draft identity', () => {
  const stored = indexHun(hun,[]).readings[0]
  const editor = readingForEdit(stored.char, {...stored, draft:true}, 9)
  expect(editor.base).toBe(0)
  expect(sameDraft(stored, {...editor, gloss:''})).toBe(true)
})

test('draft cleanup requires the same saved fields and revision across tabs', () => {
  const draft = {...indexHun(hun,[]).readings[0], base:1}
  expect(sameDraft(draft, {...draft, community:true})).toBe(true)
  expect(sameDraft(draft, {...draft, base:2})).toBe(false)
  expect(sameDraft(draft, {...draft, gloss:'changed'})).toBe(false)
  expect(sameDraft(draft, undefined)).toBe(false)
})

test('an edited gloss retains the catalogue proposal without accepting arbitrary citations', () => {
  const original = indexHun(hun,[]).readings.find(row => row.proposal)
  const edit = {...original, gloss:'changed', proposal:{url:'invalid'}}
  const shared = row => indexHun(hun,[],[row]).readings.find(item => item.id === row.id)
  expect(indexHun(hun,[edit]).drafts[0]).toMatchObject({draft:true, proposed:true, proposal:original.proposal})
  expect(shared(edit)).toMatchObject({community:true, proposed:true, proposal:original.proposal})
  expect(shared({...edit, reading:'different'}).proposal).toBeUndefined()
})

test('JSON and text moderation bindings hide the same entries', async () => {
  const hidden = { [topic]:[id] }
  for (const value of [hidden, JSON.stringify(hidden)]) {
    const { write } = setup({WIKI_HIDDEN:value})
    expect((await write('publish',0,{data})).status).toBe(403)
  }
  expect(() => setup({WIKI_HIDDEN:'invalid'})).toThrow()
})
