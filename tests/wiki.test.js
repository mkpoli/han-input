import { downloadQuery, usageQuery, uploadLimit } from '../worker/evidence.js'
import { pdfLimit } from '../src/wiki.js'
import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { Wiki, content, currentQuery, historyQuery, schema, validTopic, wikiRequest } from '../worker/wiki.js'
import { currentHeads, mergeHistory, dialectKey, hierarchyId, mergeId } from '../src/wiki.js'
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

function setup(env = {}, roomTopic = topic) {
  const db = new Database(':memory:')
  const messages = []
  const sql = {
    exec(query, ...params) {
      if (query === schema) return db.exec(query)
      const result = db.query(query).all(...params.map(p => p instanceof ArrayBuffer ? new Uint8Array(p) : p))
      return { toArray: () => result, one: () => result[0] }
    },
  }
  const room = new Wiki({
    id: { name:roomTopic },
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

const pdfTopic = 'page:/hun'
const pdfUrl = 'https://example.org/api/wiki?topic=' + pdfTopic
const sample = '%PDF-1.7\n%fixture\n%%EOF\n'
const hunChange = {action:'publish', base:0, id:'hun-local-test', data:{
  kind:'hun', char:'石', dialect:'日語', reading:'こく', original:'斛', source:'test',
}}

function attachments(config = {}) {
  const {db,room,messages} = setup(config,pdfTopic)
  const limit = {limit:async()=>({success:true})}
  const env = { WIKI:{getByName:()=>({fetch:(url,init)=>room.fetch(new Request(url,init))})},
    READS:limit, WRITES:limit, PDF_WRITES:limit, PDF_READS:limit, ...config }
  const send = (change = hunChange, bytes = sample, options = {}) => {
    const form = new FormData()
    form.set('change', JSON.stringify(change))
    form.set('pdf', new Blob([bytes],{type:options.type ?? 'application/pdf'}), options.filename ?? 'private.pdf')
    if (!options.noConsent) form.set('public','yes')
    return wikiRequest(new Request(options.url ?? pdfUrl, {method:'POST',body:form,
      headers:{origin:'https://example.org',...options.headers}}),env)
  }
  const edit = patch => wikiRequest(new Request(pdfUrl,{method:'POST',body:JSON.stringify({...hunChange,...patch}),
    headers:{origin:'https://example.org','content-type':'application/json'}}),env)
  const get = id => wikiRequest(new Request(pdfUrl + '&pdf=' + id),env)
  return {db,room,messages,send,edit,get,env}
}

test('a Hun PDF is attached atomically, never broadcast, and hidden with its contribution', async () => {
  const {room,db,messages,send,get,edit} = attachments()
  expect((await get(1)).status).toBe(404)
  const result = await send()
  expect(result.status).toBe(200)
  const revision = await result.json()
  expect(revision.data.pdf).toBe(1)
  expect(indexHun(hun,[],[revision.data]).readings.find(row=>row.id==='local-test').pdf).toBe(1)
  expect(messages).toEqual([revision])
  expect(JSON.stringify(messages)).not.toMatch(/private\.pdf|%PDF/)
  const file = await get(1)
  expect(file.headers.get('content-disposition')).toBe('attachment; filename="evidence-1.pdf"')
  expect(file.headers.get('content-type')).toBe('application/octet-stream')
  expect(file.headers.get('cache-control')).toBe('no-store')
  expect(file.headers.get('x-content-type-options')).toBe('nosniff')
  expect(await file.text()).toBe(sample)
  expect((await send()).status).toBe(409)
  expect((await get(2)).status).toBe(404)
  const other = await edit({id:'hun-local-other',data:{...hunChange.data,pdf:1}})
  expect((await other.json()).data.pdf).toBeUndefined()
  room.hidden.add(hunChange.id)
  expect((await get(1)).status).toBe(404)
  expect((await send({...hunChange,base:1})).status).toBe(403)
  expect(db.query('SELECT count(*) AS n FROM evidence').get().n).toBe(1)
  expect(db.query('EXPLAIN QUERY PLAN '+downloadQuery).all(1)[0].detail).toContain('INTEGER PRIMARY KEY')
  const plan = db.query('EXPLAIN QUERY PLAN '+usageQuery).all().map(row=>row.detail).join(' ')
  expect(plan).not.toMatch(/TEMP B-TREE|SCAN /)
})

test('text edits preserve evidence and review and restore select the exact file', async () => {
  const {send,get,edit} = attachments()
  await send()
  expect((await (await edit({base:1})).json()).data.pdf).toBe(1)
  const second = sample.replace('fixture','second')
  const suggestion = await send({...hunChange,base:2,action:'suggest'},second)
  expect((await suggestion.json()).data.pdf).toBe(2)
  expect((await (await edit({action:'accept',target:3,base:2})).json()).data.pdf).toBe(2)
  expect((await (await edit({base:4,removePdf:true})).json()).data.pdf).toBeUndefined()
  expect((await (await edit({action:'restore',base:5,target:1})).json()).data.pdf).toBe(1)
  expect(await (await get(2)).text()).toBe(second)
  expect((await (await get(1)).text())).toBe(sample)
})

test('a failed revision rolls back its PDF and exhausted storage leaves the head intact', async () => {
  const {send,get,db,messages} = attachments()
  await send()
  db.exec("CREATE TRIGGER fail_insert BEFORE INSERT ON revisions BEGIN SELECT RAISE(ABORT,'rollback'); END")
  await expect(send({...hunChange,base:1})).rejects.toThrow('rollback')
  expect((await get(2)).status).toBe(404)
  db.exec('DROP TRIGGER fail_insert; UPDATE evidence SET total=134217728')
  expect((await send({...hunChange,base:1})).status).toBe(507)
  expect(messages).toHaveLength(1)
})

test('uploads enforce consent, origin, limits, valid Hun changes and PDF framing', async () => {
  const {send,get,env} = attachments()
  for (const bytes of ['hello','%PDF-1.7\n','test\n%%EOF','%PDF-1.7\n%%EOF extra']) {
    expect((await send(hunChange,bytes)).status).toBe(422)
  }
  expect((await send(hunChange,sample,{type:'text/html',filename:'private.html'})).status).toBe(422)
  for (const options of [{noConsent:true},{url},{url:pdfUrl+'&pdf=1'}]) {
    expect((await send(hunChange,sample,options)).status).toBe(400)
  }
  for (const change of [{...hunChange,action:'remove'}, {...hunChange,data}, {...hunChange,data:{...hunChange.data,source:''}}]) {
    expect((await send(change)).status).toBe(400)
  }
  expect((await send(hunChange,new Uint8Array(pdfLimit+1))).status).toBe(413)
  expect((await send(hunChange,sample,{headers:{'content-length':String(uploadLimit+1)}})).status).toBe(413)
  expect((await send(hunChange,sample,{headers:{origin:'https://elsewhere.org'}})).status).toBe(403)
  env.PDF_WRITES = {limit:async()=>({success:false})}
  expect((await send()).status).toBe(429)
  expect((await get(1)).status).toBe(404)
})

test('file moderation reclaims space and removes only the matching links, even on restore', async () => {
  const {room,db,send,get,edit} = attachments()
  await send()
  await send({...hunChange,base:1,action:'suggest'})
  const restart = targets => new Wiki(room.ctx, {WIKI_PURGE_PDFS:targets})
  restart({1:'hun-wrong'})
  expect((await get(1)).status).toBe(200)
  restart({2:hunChange.id})
  restart(JSON.stringify({2:hunChange.id}))
  expect((await get(2)).status).toBe(404)
  expect(db.query(usageQuery).get().total).toBe(sample.length)
  expect((await get(1)).status).toBe(200)
  const history = await (await room.fetch(new Request(pdfUrl+'&before=3'))).json()
  expect(history[0].data.pdf).toBeUndefined()
  expect(history[1].data.pdf).toBe(1)
  expect((await (await edit({action:'accept',target:2,base:1})).json()).data.pdf).toBeUndefined()
  restart({1:hunChange.id})
  expect((await (await edit({action:'restore',target:1,base:3})).json()).data.pdf).toBeUndefined()
  expect((await (await send({...hunChange,base:4})).json()).data.pdf).toBe(3)
  expect(db.query(usageQuery).get().total).toBe(sample.length)
})

test('daily storage and download limits leave text edits available', async () => {
  const {send,get,env,db,edit} = attachments()
  expect((await send(hunChange,sample+'\0')).status).toBe(200)
  db.exec('UPDATE evidence SET daily=16777216')
  expect((await send({...hunChange,base:1})).status).toBe(507)
  expect((await edit({base:1})).status).toBe(200)
  db.exec('UPDATE evidence SET day=day-1')
  expect((await send({...hunChange,base:2})).status).toBe(200)
  env.PDF_READS = {limit:async()=>({success:false})}
  expect((await get(1)).status).toBe(429)
})

test('phonetic merge decisions are stored only as single-character pairs on the index page', () => {
  const rule = {kind:'merge', part:'𪜀', head:'羅', merge:true, source:'NGWU YOH, Glyph Atlas chat, 2026-12-18'}
  const id = mergeId('𪜀','羅')
  expect(content('page:/phonetics',id,rule)).toEqual({...rule, note:undefined})
  expect(content('page:/phonetics',id,{...rule, note:'  same series  '})?.note).toBe('same series')
  expect(content('page:/series',id,rule)).toBeNull()
  expect(content('page:/phonetics',mergeId('羅','𪜀'),rule)).toBeNull()
  // A decision may rest on the editor's own judgement.
  expect(content('page:/phonetics',id,{...rule, source:'  '})?.source).toBe('')
  for (const patch of [{head:'𪜀'},{part:'羅羅'},{head:'a'},{merge:'yes'},{source:7},{note:7}]) {
    expect(content('page:/phonetics',id,{...rule,...patch})).toBeNull()
  }
  expect(validTopic('page:/phonetics')).toBe(true)
})

test('the index page publishes a merge decision under its pair id', async () => {
  const { room } = setup({}, 'page:/phonetics')
  const rule = {kind:'merge', part:'龙', head:'龍', merge:true, source:'Test'}
  const post = body => room.fetch(new Request('https://example.org/api/wiki?topic=page:/phonetics', {
    method:'POST', body:JSON.stringify(body), headers:{'x-actor':'visitor'},
  }))
  expect((await post({id:mergeId('龙','龍'), base:0, action:'publish', data:rule})).status).toBe(200)
  expect((await post({id:mergeId('龙','龍'), base:1, action:'publish', data:{...rule, merge:false}})).status).toBe(200)
  expect((await post({id:'merge-x', base:0, action:'publish', data:rule})).status).toBe(400)
})

test('phonetic hierarchy decisions are stored only as single-character pairs on the index page', () => {
  const rule = {kind:'hierarchy', part:'亭', parent:'丁', link:true, source:'NGWU YOH, Matrix #zh, 2026-12-22'}
  const id = hierarchyId('亭','丁')
  expect(content('page:/phonetics',id,rule)).toEqual({...rule, note:undefined})
  expect(content('page:/phonetics',id,{...rule, note:'  2nd-level phonetic  '})?.note).toBe('2nd-level phonetic')
  expect(content('page:/series',id,rule)).toBeNull()
  expect(content('page:/phonetics',hierarchyId('丁','亭'),rule)).toBeNull()
  expect(content('page:/phonetics',id,{...rule, source:'  '})?.source).toBe('')
  for (const patch of [{parent:'亭'},{part:'亭亭'},{parent:'a'},{link:'yes'},{source:7},{note:7}]) {
    expect(content('page:/phonetics',id,{...rule,...patch})).toBeNull()
  }
})

test('the index page publishes a hierarchy decision under its pair id', async () => {
  const { room } = setup({}, 'page:/phonetics')
  const rule = {kind:'hierarchy', part:'亭', parent:'丁', link:true, source:'Test'}
  const post = body => room.fetch(new Request('https://example.org/api/wiki?topic=page:/phonetics', {
    method:'POST', body:JSON.stringify(body), headers:{'x-actor':'visitor'},
  }))
  expect((await post({id:hierarchyId('亭','丁'), base:0, action:'publish', data:rule})).status).toBe(200)
  expect((await post({id:hierarchyId('亭','丁'), base:1, action:'publish', data:{...rule, link:false}})).status).toBe(200)
  expect((await post({id:'hierarchy-x', base:0, action:'publish', data:rule})).status).toBe(400)
})
