import { downloadPdf, filterPdfs, jsonLimit, purgePdfs, readUpload, storePdf, uploadLimit } from './evidence.js'
import { cookie, personOf } from './auth.js'
import { botOf } from './bot.js'
import { accountActor, actorClaimed, actorOf, claimActor, expiredLegacyCookie, legacyActorOf, legacyCookieName } from './actors.js'
import imported from '../app/public/charsets/dialect_rows.json' with { type: 'json' }
import { catalogue } from '../app/lib/hun-catalogue.js'
import { krHunCatalogue } from '../app/lib/kr-hun-catalogue.js'
import dictionary from '../app/public/hun/readings.json' with { type: 'json' }
import { isAppPath } from '../app/lib/paths.js'
import sets from '../app/public/charsets/index.json' with { type: 'json' }
import { ACCOUNT_TOPICS, dialectKey, hierarchyId, mergeId, radicalId } from '../src/wiki.js'
import { TABOO_CATEGORIES, TABOO_DYNASTIES, TABOO_EVIDENCE_TIERS, TABOO_KINDS, TABOO_SCRIPTS, cleanTabooChange, isTabooGlyph } from '../src/taboo.js'
import { MUSIC_SUBSYSTEMS } from '../src/music.js'
import { isHan } from '../src/fold.js'

const tabooCategorySet = new Set(/** @type {readonly string[]} */ (TABOO_CATEGORIES))
const tabooDynastySet = new Set(/** @type {readonly string[]} */ (TABOO_DYNASTIES))
const tabooRuleSet = new Set(/** @type {readonly string[]} */ (TABOO_KINDS))
const tabooEvidenceSet = new Set(/** @type {readonly string[]} */ (TABOO_EVIDENCE_TIERS))
const tabooScriptSet = new Set(/** @type {readonly string[]} */ (TABOO_SCRIPTS))

/** @typedef {import('../src/wiki.js').Revision} Revision */
/** @typedef {import('../src/wiki.js').Content} Content */
/** @typedef {import('@cloudflare/workers-types').DurableObjectState} State */
/** @typedef {{WIKI: { getByName: (topic:string) => { fetch: typeof fetch } }, WRITES: import('@cloudflare/workers-types').RateLimit, WIKI_PURGE_PDFS?:Record<string,string> | string, PDF_READS: import('@cloudflare/workers-types').RateLimit, PDF_WRITES: import('@cloudflare/workers-types').RateLimit, READS: import('@cloudflare/workers-types').RateLimit, WIKI_LOCKED?:string[] | string, WIKI_HIDDEN?:Record<string,string[]> | string, WIKI_BOT_TOKEN?:string, DB?: import('@cloudflare/workers-types').D1Database}} Bindings */

const setIds = new Set([...sets.map(set => set.id), 'rcc'])
const originals = new Map(imported.map(row => [row.id, row.char || row.ids]))
const varieties = new Set(imported.flatMap(row => row.sets))
const references = new Map([...catalogue.map(row => [row.id, row.reference]),
  ...krHunCatalogue.map(row => [row.id, row.reference]),
  ...dictionary.rows.map(row => ['moe-' + row.id, row.id])].map(([id, ref]) => [id, ref]))
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const headers = { 'cache-control': 'no-store' }
const invalid = () => new Response(null, { status: 400 })
const conflict = () => new Response(null, { status: 409 })
/** @param {Response} response @param {string[]} lines */
function withSetCookies(response, lines) {
  if (!lines.length) return response
  const result = new Response(response.body, { status: response.status, statusText: response.statusText, headers: response.headers })
  for (const line of lines) result.headers.append('set-cookie', line)
  return result
}

/** @param {string} topic */
export function validTopic(topic) {
  if (topic.length > 180) return false
  if (topic.startsWith('page:')) return /^page:\/(?:[\w-]+(?:\/[\w-]+)?)?$/.test(topic) && isAppPath(topic.slice(5))
  if (topic.startsWith('char:')) {
    const key = topic.slice(5)
    return /^[^\p{Cc}\p{Cs}\s]{1,8}$/u.test(key) || dialectKey(key)
  }
  return (topic.startsWith('set:') && setIds.has(topic.slice(4))) || /^proposal:[\w-]+[:/][^\p{Cc}\p{Cs}]{1,150}$/u.test(topic)
}

/** Accept JSON bindings and JSON supplied as text. Invalid moderation
 * configuration must stop the request before restricted content is read.
 * @param {unknown} input @returns {string[]} */
function list(input) {
  if (input === undefined) return []
  if (!Array.isArray(input) || input.some(item => typeof item !== 'string')) throw new Error('Invalid wiki moderation list')
  return input
}

/** @param {Bindings['WIKI_HIDDEN']} input @param {string} topic */
function hiddenIds(input, topic) {
  if (input === undefined) return []
  const hidden = typeof input === 'string' ? JSON.parse(input) : input
  if (!hidden || typeof hidden !== 'object' || Array.isArray(hidden)) throw new Error('Invalid WIKI_HIDDEN')
  return list(hidden[topic])
}

/** @param {Request} request @param {Bindings} env */
export async function wikiRequest(request, env) {
  const url = new URL(request.url)
  const topic = url.searchParams.get('topic') ?? ''
  if (!validTopic(topic)) return invalid()
  const write = request.method === 'POST'
  const socket = request.headers.get('upgrade')?.toLowerCase() === 'websocket'
  if (request.method !== 'GET' && !write || (write && socket)) return invalid()
  const bot = write ? await botOf(request, env) : null
  if (bot === 'refused') return new Response(null, { status: 401 })
  if (bot === 'error') return new Response(null, { status: 503, headers })
  if ((write || socket) && !bot && request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 })
  const { success } = await (write ? env.WRITES : env.READS).limit({ key: request.headers.get('cf-connecting-ip') ?? 'local' })
  if (!success) return new Response(null, { status: 429 })
  if (url.searchParams.has('pdf') && (topic !== 'page:/hun' || write || socket)) return invalid()
  if (url.searchParams.has('pdf') && !(await env.PDF_READS.limit({key:request.headers.get('cf-connecting-ip') ?? 'local'})).success) {
    return new Response(null, { status:429 })
  }
  const room = env.WIKI.getByName(topic)
  if (!write) return room.fetch(request)
  const legacy = await legacyActorOf(cookie(request, legacyCookieName(url)))
  const person = bot ?? await personOf(request, env)
  let clearLegacy = false
  if (person && legacy) {
    const claimed = await claimActor(env, legacy, person.sub)
    if (claimed !== 'error') clearLegacy = true
  }
  /** @param {Response} response */
  const finish = response => clearLegacy ? withSetCookies(response, [expiredLegacyCookie(url)]) : response
  const locked = env.WIKI_LOCKED
  if (list(typeof locked === 'string' ? JSON.parse(locked) : locked).includes(topic)) return finish(new Response(null, { status: 403 }))
  if (!person && ACCOUNT_TOPICS.has(topic)) return new Response(null, { status: 401, headers })
  const type = request.headers.get('content-type') ?? ''
  const mime = type.split(';')[0].trim().toLowerCase()
  const upload = topic === 'page:/hun' && mime === 'multipart/form-data'
  if ((!upload && mime !== 'application/json') || !request.body) return finish(invalid())
  if (upload && !(await env.PDF_WRITES.limit({key:request.headers.get('cf-connecting-ip') ?? 'local'})).success) {
    return finish(new Response(null, { status:429 }))
  }
  const size = Number(request.headers.get('content-length'))
  const limit = upload ? uploadLimit : jsonLimit
  if (size > limit || request.headers.has('content-encoding')) return finish(new Response(null, { status: 413 }))
  const reader = request.body.getReader()
  const bytes = new Uint8Array(limit)
  let offset = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (offset + value.length > limit) {
      await reader.cancel()
      return finish(new Response(null, { status: 413 }))
    }
    bytes.set(value, offset)
    offset += value.length
  }
  const secure = url.protocol === 'https:'
  let newToken = ''
  let actor
  if (person) {
    actor = await accountActor(person.sub)
    const claimed = await claimActor(env, actor, person.sub)
    if (claimed !== 'claimed' && claimed !== 'same') return finish(new Response(null, { status: 503, headers }))
  } else if (legacy) {
    const owned = await actorClaimed(env, legacy)
    if (owned === 'error') return new Response(null, { status: 503, headers })
    if (owned === 'claimed') {
      newToken = crypto.randomUUID()
      actor = await actorOf(newToken)
    } else {
      actor = legacy
    }
  } else {
    newToken = crypto.randomUUID()
    actor = await actorOf(newToken)
  }
  const response = await room.fetch(url.href, { method: 'POST', headers: { 'x-actor': actor, 'content-type': type }, body: bytes.subarray(0, offset) })
  if (!response.ok) return finish(response)
  const cookies = []
  if (clearLegacy) cookies.push(expiredLegacyCookie(url))
  if (newToken) cookies.push(legacyCookieName(url) + '=' + newToken + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000' + (secure ? '; Secure' : ''))
  return withSetCookies(response, cookies)
}

/** @param {unknown} value @param {number} max @param {boolean} [optional] @returns {value is string} */
const text = (value, max, optional = false) => typeof value === 'string' && value.length <= max && !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(value) && (optional || !!value.trim())

/** Only store public editable fields. @param {string} topic @param {string} id @param {Content} data @returns {Content | null} */
export function content(topic, id, data) {
  if (!data || !text(data.source, 500, data.kind === 'post' || data.kind === 'merge' || data.kind === 'hierarchy')) return null
  const source = data.source.trim()
  if (data.kind === 'dialect' && topic === 'page:/dialects' && (originals.has(id) || (id.startsWith('new-') && uuid.test(id.slice(4))))) {
    const { key, sets, readings, def, note } = data
    const original = originals.get(id)
    if (!text(key, 120) || (key !== original && !dialectKey(key)) || !Array.isArray(sets) || !sets.length || sets.length > varieties.size
      || sets.some(s => typeof s !== 'string' || !varieties.has(s)) || new Set(sets).size !== sets.length
      || !text(def, 1000, true) || !text(note, 500, true) || !Array.isArray(readings) || readings.length > 30
      || (!original && !def.trim() && !readings.length && !note.trim()) || readings.some(r => !Array.isArray(r) || r.length !== 2 || !text(r[0], 80, true) || !text(r[1], 120))) return null
    return { kind: 'dialect', key, sets, readings:readings.map(([place,form]) => [place.trim(),form.trim()]), def:def.trim(), note:note.trim(), source }
  }
  if (data.kind === 'hun' && topic === 'page:/hun' && /^hun-[\w-]{1,100}$/.test(id)) {
    const { char, reading, dialect, position, original, loan, gloss, example } = data
    const reference = references.get(id.slice(4))
    if (source.length > 300 || !text(char, 2) || !isHan(char) || !text(reading, 300) || !text(dialect, 300)
      || [position, original, loan, gloss, example].some(v => v !== undefined && !text(v, 300, true))
      || (data.reference !== undefined && data.reference !== reference)) return null
    return { kind: 'hun', id: id.slice(4), char, reading:reading.trim(), dialect:dialect.trim(), position:position?.trim(),
      original:original?.trim(), loan:loan?.trim(), gloss:gloss?.trim(), example:example?.trim(), reference, source }
  }
  if (data.kind === 'merge' && topic === 'page:/phonetics') {
    const { part, head, merge, note } = data
    if (source.length > 300 || typeof part !== 'string' || typeof head !== 'string' || [...part].length !== 1 || [...head].length !== 1
      || !isHan(part) || !isHan(head) || part === head || id !== mergeId(part, head) || typeof merge !== 'boolean'
      || (note !== undefined && !text(note, 300, true))) return null
    return { kind: 'merge', part, head, merge, source, note: note?.trim() || undefined }
  }
  if (data.kind === 'hierarchy' && topic === 'page:/phonetics') {
    const { part, parent, link, note } = data
    if (source.length > 300 || typeof part !== 'string' || typeof parent !== 'string' || [...part].length !== 1 || [...parent].length !== 1
      || !isHan(part) || !isHan(parent) || part === parent || id !== hierarchyId(part, parent) || typeof link !== 'boolean'
      || (note !== undefined && !text(note, 300, true))) return null
    return { kind: 'hierarchy', part, parent, link, source, note: note?.trim() || undefined }
  }
  if (data.kind === 'radical' && topic === 'page:/radicals') {
    const { parent, glyph, split, note } = data
    if (source.length > 300 || !Number.isInteger(parent) || parent < 1 || parent > 214 || typeof glyph !== 'string'
      || [...glyph].length !== 1 || !isHan(glyph) || id !== radicalId(parent, glyph) || typeof split !== 'boolean'
      || (note !== undefined && !text(note, 300, true))) return null
    return { kind: 'radical', parent, glyph, split, source, note: note?.trim() || undefined }
  }
  if (data.kind === 'taboo' && topic === 'page:/taboo' && /^taboo-[\w-]{1,100}$/.test(id)) {
    const { char, tabooForm, altForms, ids, formIds, category, evidence, script, wording, dynasty, ruler, rulerEn, rule, change, avoids, omissionZh, omissionEn } = data
    const cleanChar = typeof char === 'string' ? char.trim() : ''
    const cleanForm = typeof tabooForm === 'string' ? tabooForm.trim() : ''
    const cleanIds = typeof ids === 'string' ? ids.trim() : ''
    /** @type {Record<string, string>} */
    const cleanFormIds = {}
    if (formIds !== undefined) {
      if (!formIds || typeof formIds !== 'object' || Array.isArray(formIds)) return null
      for (const [k, v] of Object.entries(formIds)) {
        if (!isTabooGlyph(k) || !text(v, 64)) return null
        cleanFormIds[k] = v.trim()
      }
      if (Object.keys(cleanFormIds).length > 9) return null
    }
    const cleanChange = change === undefined ? undefined : cleanTabooChange(change)
    const cleanAvoids = typeof avoids === 'string' ? avoids.trim() : ''
    const cleanAlts = Array.isArray(altForms) ? altForms.map(s => (typeof s === 'string' ? s.trim() : '')).filter(Boolean) : []
    if ([...cleanChar].length !== 1 || (cleanForm && !isTabooGlyph(cleanForm))
      || (cleanIds && !text(cleanIds, 64))
      || cleanAlts.length > 8 || cleanAlts.some(ch => !isTabooGlyph(ch))
      || (category !== undefined && !tabooCategorySet.has(category))
      || (evidence !== undefined && !tabooEvidenceSet.has(evidence))
      || (script !== undefined && !tabooScriptSet.has(script))
      || (wording !== undefined && !text(wording, 64))
      || !tabooDynastySet.has(dynasty) || !tabooRuleSet.has(rule)
      || !text(ruler, 160) || !text(rulerEn ?? '', 160, true)
      || cleanChange === null || (avoids !== undefined && typeof avoids !== 'string') || [...cleanAvoids].length > 1
      || !text(omissionZh ?? '', 500, true) || !text(omissionEn ?? '', 500, true)) return null
    return {
      kind: 'taboo',
      id: id.slice(6),
      char: cleanChar,
      tabooForm: cleanForm,
      ...(cleanAlts.length ? { altForms: [...new Set(cleanAlts)] } : {}),
      ...(typeof ids === 'string' ? { ids: cleanIds } : {}),
      ...(Object.keys(cleanFormIds).length ? { formIds: cleanFormIds } : {}),
      ...(category ? { category } : {}),
      ...(evidence ? { evidence } : {}),
      ...(script ? { script } : {}),
      ...(rule === 'decomposition' && wording ? { wording: wording.trim() } : {}),
      dynasty,
      ruler: ruler.trim(),
      rulerEn: (rulerEn ?? '').trim(),
      rule,
      ...(cleanChange ? { change: cleanChange } : {}),
      ...(avoids === undefined ? {} : { avoids: cleanAvoids }),
      omissionZh: (omissionZh ?? '').trim(),
      omissionEn: (omissionEn ?? '').trim(),
      source,
    }
  }
  if (data.kind === 'music' && topic === 'page:/music' && /^music-[\w-]{1,100}$/.test(id)) {
    const { system, subsystem, char, ids, variants, components, reading, pitch, roleZh, roleEn, sourceId, refs } = data
    /** @param {unknown} value @param {number} most @param {number} length */
    const texts = (value, most, length) => value === undefined
      || (Array.isArray(value) && value.length <= most && value.every(item => text(item, length) && !/\s/.test(item)))
    if (typeof system !== 'string' || !Object.hasOwn(MUSIC_SUBSYSTEMS, system) || !MUSIC_SUBSYSTEMS[system].includes(subsystem)
      || (!char && !ids) || (char !== undefined && (!text(char, 2) || [...char].length !== 1))
      || (ids !== undefined && (!text(ids, 64) || !/^[⿰-⿿㇯]\S+$/u.test(ids)))
      || !texts(variants, 24, 8) || !texts(components, 24, 8) || !texts(refs, 12, 60) || refs?.some((/** @type {string} */ ref) => !/^[\w-]+$/.test(ref))
      || (sourceId !== undefined && (!text(sourceId, 60) || !/^[\w-]+$/.test(sourceId)))
      || !text(reading, 80, true) || !text(pitch, 80)
      || !text(roleZh, 500, true) || !text(roleEn, 500, true)
      // Half a surrogate pair cannot be written into the links of the page.
      || /\p{Surrogate}/u.test([char, ids, reading, pitch, roleZh, roleEn, source, ...(variants ?? []), ...(components ?? [])].join(' '))) return null
    const otherRefs = [...new Set(refs)].filter(ref => ref !== sourceId)
    return {
      kind: 'music', system, subsystem,
      ...(char ? { char } : {}), ...(ids ? { ids } : {}),
      ...(variants?.length ? { variants: [...new Set(variants)] } : {}), ...(components?.length ? { components: [...new Set(components)] } : {}),
      reading: reading.trim(), pitch: pitch.trim(), roleZh: roleZh.trim(), roleEn: roleEn.trim(),
      ...(sourceId ? { sourceId } : {}), ...(otherRefs.length ? { refs: otherRefs } : {}),
      source,
    }
  }
  if (data.kind === 'post' && id.startsWith('post-') && uuid.test(id.slice(5)) && text(data.field, 160) && text(data.text, 3000)) {
    if (data.original !== undefined && !text(data.original, 3000, true)) return null
    return { kind: 'post', field: data.field.trim(), text: data.text.trim(), source, original:data.original }
  }
  return null
}

export const schema = `
  CREATE TABLE IF NOT EXISTS revisions (
    rev INTEGER PRIMARY KEY, id TEXT NOT NULL, base INTEGER NOT NULL, action TEXT NOT NULL,
    actor TEXT NOT NULL, time INTEGER NOT NULL, data TEXT NOT NULL, suggestion INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS heads (slot TEXT PRIMARY KEY, rev INTEGER UNIQUE NOT NULL);
`

/** @param {Record<string,any>} row @returns {Revision} */
function decode(row) {
  return /** @type {Revision} */ ({ ...row, data: JSON.parse(row.data) })
}

export const currentQuery = 'SELECT r.* FROM heads h CROSS JOIN revisions r ON r.rev=h.rev WHERE h.rev > ? ORDER BY h.rev LIMIT 64'
export const historyQuery = 'SELECT * FROM revisions WHERE rev < ? ORDER BY rev DESC LIMIT 32'

/** Each page, set or card owns its history and subscribers. */
export class Wiki {
  /** @param {State} ctx @param {Pick<Bindings,'WIKI_HIDDEN'|'WIKI_PURGE_PDFS'|'DB'>} [env] */
  constructor(ctx, env = {}) {
    this.ctx = ctx
    this.sql = ctx.storage.sql
    this.db = env.DB
    this.hidden = new Set(hiddenIds(env.WIKI_HIDDEN, ctx.id?.name ?? ''))
    if (ctx.id?.name === 'page:/hun' && env.WIKI_PURGE_PDFS !== undefined) {
      ctx.storage.transactionSync(() => purgePdfs(this.sql, env.WIKI_PURGE_PDFS))
    }
    this.ready = !!this.sql.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='heads'").toArray().length
  }

  /** @param {string} slot */
  head(slot) {
    const row = this.sql.exec('SELECT * FROM revisions WHERE rev = (SELECT rev FROM heads WHERE slot = ?)', slot).toArray()[0]
    if (!row) return
    const revision = decode(row)
    filterPdfs(this.sql, [revision])
    return revision
  }

  /** Resolve opaque revision actors to the current account names, without exposing account ids.
   * @param {any[]} rows */
  async authors(rows) {
    if (!this.db) return rows
    const actors = [...new Set(rows.map(row => row.actor).filter(actor => typeof actor === 'string' && actor))]
    if (!actors.length) return rows
    try {
      const marks = actors.map(() => '?').join(', ')
      const { results } = await this.db.prepare(
        `SELECT a.actor, p.name FROM actor_accounts a JOIN people p ON p.sub = a.sub WHERE a.actor IN (${marks})`,
      ).bind(...actors).all()
      /** @type {Map<string, string>} */
      const names = new Map(results.map(row => [String(row.actor), String(row.name ?? '')]))
      return rows.map(row => names.has(row.actor) ? { ...row, author: names.get(row.actor) } : row)
    } catch {
      return rows
    }
  }

  /** @param {string} topic @param {string} actor @param {import('../src/wiki.js').Change} change @param {ArrayBuffer} [pdf] */
  change(topic, actor, change, pdf) {
    const { id, base, action, target, data } = change
    if (!text(id, 110) || !/^(post|new|row|hun|merge|hierarchy|taboo|radical|music)-[\w-]+$/.test(id) || !Number.isSafeInteger(base) || base < 0) return invalid()
    if (this.hidden.has(id)) return new Response(null, { status: 403 })
    const prior = this.head(id)
    const review = action === 'accept' || action === 'dismiss'
    const pending = review && Number.isSafeInteger(target) ? this.head('?' + target) : null
    if (review && (!pending || pending.id !== id || pending.base !== base)) return conflict()
    if (action !== 'dismiss' && (prior?.rev ?? 0) !== base) {
      return prior ? Response.json(prior, { status: 409, headers }) : conflict()
    }
    let value
    if (action === 'publish' || action === 'suggest') value = data && content(topic, id, data)
    else if (action === 'remove' && prior && prior.action !== 'remove') value = prior.data
    else if (pending) value = pending.data
    else if (action === 'restore' && Number.isSafeInteger(target)) {
      const old = this.sql.exec('SELECT * FROM revisions WHERE rev=?', target).toArray()[0]
      if (old && old.id === id && ['publish','accept','restore'].includes(String(old.action))) value = decode(old).data
    }
    if (!value) return invalid()
    if (action === 'publish' || action === 'suggest') {
      if (value.kind === 'hun') {
        if (pdf) {
          const file = storePdf(this.sql, id, pdf)
          if (file instanceof Response) return file
          value.pdf = file
        } else if (change.removePdf !== true && prior?.action !== 'remove' && prior?.data.kind === 'hun' && prior.data.pdf) {
          value.pdf = prior.data.pdf
        }
      } else if (pdf) return invalid()
    }
    const row = this.sql.exec('INSERT INTO revisions (id,base,action,actor,time,data,suggestion) VALUES (?,?,?,?,?,?,?) RETURNING *',
      id, base, action, actor, Date.now(), JSON.stringify(value), pending?.rev ?? 0).one()
    if (pending) this.sql.exec('DELETE FROM heads WHERE slot=?', '?' + pending.rev)
    if (action !== 'dismiss') this.sql.exec('INSERT OR REPLACE INTO heads VALUES (?,?)', action === 'suggest' ? '?' + row.rev : id, row.rev)
    const revision = decode(row)
    filterPdfs(this.sql, [revision])
    return Response.json(revision, { headers })
  }

  /** @param {Request} request */
  async fetch(request) {
    const params = new URL(request.url).searchParams
    if (request.headers.get('upgrade')?.toLowerCase() === 'websocket') {
      const Pair = /** @type {typeof globalThis & {WebSocketPair: typeof import('@cloudflare/workers-types').WebSocketPair}} */ (globalThis).WebSocketPair
      const [client, server] = Object.values(new Pair())
      this.ctx.acceptWebSocket(server)
      return new Response(null, /** @type {ResponseInit} */ ({ status: 101, webSocket: client }))
    }
    if (request.method === 'GET') {
      if (params.has('pdf')) return downloadPdf(this.sql, this.hidden, Number(params.get('pdf')))
      const history = params.has('before')
      const cursor = Number(params.get(history ? 'before' : 'after') ?? 0)
      if (!Number.isSafeInteger(cursor) || cursor < 0) return invalid()
      if (!this.ready) return Response.json([], { headers })
      const rows = this.sql.exec(history ? historyQuery : currentQuery, cursor).toArray().map(row => {
        if (this.hidden.has(String(row.id))) return { rev: row.rev, action: 'hidden' }
        return decode(row)
      })
      filterPdfs(this.sql, rows.filter(row => 'data' in row))
      const watermark = !history && cursor === 0
        ? this.sql.exec('SELECT COALESCE(MAX(rev), 0) AS rev FROM revisions').one().rev
        : null
      const authored = await this.authors(rows)
      if (watermark !== null) {
        return Response.json(authored, { headers: { ...headers, 'x-wiki-revision': String(watermark) } })
      }
      return Response.json(authored, { headers })
    }
    const upload = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'multipart/form-data'
      ? await readUpload(request) : null
    if (upload instanceof Response) return upload
    const body = upload ? upload.change : await request.json().catch(() => null)
    if (!body || typeof body !== 'object') return invalid()
    if (!this.ready) {
      this.sql.exec(schema)
      this.ready = true
    }
    const result = this.ctx.storage.transactionSync(() => this.change(params.get('topic') ?? '', request.headers.get('x-actor') ?? '', body, upload?.pdf))
    if (!result.ok) {
      if (result.status === 409 && result.headers.get('content-type')?.includes('application/json')) {
        const [authored] = await this.authors([await result.json()])
        return Response.json(authored, { status: 409, headers })
      }
      return result
    }
    const revision = await result.json()
    const [authored] = await this.authors([revision])
    const outgoing = Response.json(authored, { status: result.status, headers })
    const message = JSON.stringify(authored)
    for (const socket of this.ctx.getWebSockets()) {
      try { socket.send(message) } catch { /* A disconnected reader will reload on reconnect. */ }
    }
    return outgoing
  }

  /** @param {import('@cloudflare/workers-types').WebSocket} socket */
  webSocketMessage(socket) { socket.close(1008, 'Read only') }

  /** @param {import('@cloudflare/workers-types').WebSocket} socket */
  webSocketClose(socket) { socket.close() }
}
