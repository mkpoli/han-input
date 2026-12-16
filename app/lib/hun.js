import { fold, isHan } from '../../src/fold.js'
import { catalogue } from './hun-catalogue.js'

/** @typedef {{ char: string, reading: string, benzi: string[], gloss: string, id: string, url: string }} HunRow */
/** @typedef {{ name: string, site: string, url: string, version: string, sha256: string, licence: string, licenceUrl: string, retrieved: string, note: string }} HunSource */
/** @typedef {{ source: HunSource, rows: HunRow[] }} Hun */

/** @type {Promise<Hun> | null} */
let pending = null
/** @returns {Promise<Hun>} */
export function loadHun() {
  return pending ??= fetch('/hun/readings.json').then(response => {
    if (!response.ok) throw new Error('Hun readings unavailable')
    return response.json()
  }).then(doc => {
    if (!doc?.source || !Array.isArray(doc.rows)) throw new Error('Invalid hun readings')
    return doc
  }).catch(error => { pending = null; throw error })
}

/**
 * @typedef {{ id: string, char: string, dialect: string, reading: string, source: string,
 *   base?: number, reference?: string, url?: string, original?: string, loan?: string, position?: string,
 *   example?: string, exampleUrl?: string, gloss?: string, proposed?: boolean, proposal?: { name: string, url: string } }} Reading
 * @typedef {Reading & { draft?: boolean, pdf?:number, community?:boolean, dictionary?: HunRow, dictionaryName?: string, unclassified?: boolean }} DisplayRow
 * @typedef {{ char: string, rows: DisplayRow[] }} Headword
 */

export const fields = /** @type {const} */ (['char', 'reading', 'dialect', 'loan', 'original', 'position', 'gloss', 'example', 'source'])

const catalogueById = new Map(catalogue.map(row => [row.id, row]))
/** @type {WeakMap<Hun, Set<string>>} */
const dictionaryIds = new WeakMap()

/** Only explicit, single-character 本字 candidates can supply a historical position.
 * @param {Pick<Reading, 'original' | 'position'>} row */
export function positionCharacters(row) {
  if (row.position?.trim() || !row.original) return []
  const candidates = row.original
    .replace(/（[^（）]*）|\([^()]*\)/gu, '')
    .split(/[、,，/／;；|｜·・\s]+/u)
    .map(part => part.replace(/[?？]+$/u, ''))
    .filter(isHan)
  // Bound shard requests from the free-text field on each public reading.
  return [...new Set(candidates)].slice(0, 8)
}

/** @param {unknown} value @returns {value is Reading} */
export function validDraft(value) {
  if (!value || typeof value !== 'object') return false
  const row = /** @type {Reading} */ (value)
  return [row.id, row.char, row.dialect, row.reading, row.source].every(s => typeof s === 'string' && s.trim())
    && isHan(row.char) && fields.every(k => row[k] === undefined || typeof row[k] === 'string')
    && (row.base === undefined || (Number.isSafeInteger(row.base) && row.base >= 0))
    && (row.reference === undefined || typeof row.reference === 'string')
}

/** Maintain a separate index for the remaining dictionary material.
 * @param {Hun} data @param {Reading[]} drafts @param {DisplayRow[]} [shared]
 */
export function indexHun(data, drafts, shared = []) {
  const references = new Map(data.rows.map(row => [row.id, row]))
  const assigned = new Set()
  const published = new Map(catalogueById)
  const community = new Map(shared.map(row => [row.id, row]))
  for (const row of shared) published.set(row.id, attributedReading(row))
  /** @param {Reading} row @param {boolean} draft @returns {DisplayRow} */
  function display(row, draft) {
    const dictionary = row.reference ? references.get(row.reference) : undefined
    if (dictionary && !draft) assigned.add(dictionary.id)
    const publicRow = draft ? undefined : community.get(row.id)
    return { ...row, draft, community: !!publicRow, pdf: publicRow?.pdf, dictionary, dictionaryName: dictionary && data.source.name }
  }
  const readings = [...published.values()].map(row => display(row, false))
  const local = drafts.map(row => display(attributedReading(row), true))
  /** @type {DisplayRow[]} */
  const other = data.rows.filter(row => !assigned.has(row.id)).map(dictionary => ({
    id: 'moe-' + dictionary.id, char: dictionary.char, reading: dictionary.reading,
    dialect: '臺灣台語', source: data.source.name, reference: dictionary.id, dictionary, unclassified: true,
  }))
  return { readings, other, drafts: local }
}

/** A card can stay open when switching views or discarding a draft.
 * @param {ReturnType<typeof indexHun>} index @param {boolean} draftsOnly @param {string} [char] */
export function visibleHun(index, draftsOnly, char) {
  if (draftsOnly && (!char || index.drafts.some(row => row.char === char))) {
    return { readings: index.drafts, other: [] }
  }
  return { readings: index.readings, other: index.other }
}

/** @param {string} char @param {DisplayRow | undefined} row @param {number} revision
 * @returns {DisplayRow} */
export function readingForEdit(char, row, revision) {
  const editor = row ? draftOf(row) : { id: '', char, dialect: '', reading: '', source: '' }
  if (row?.unclassified) editor.source = ''
  return { ...editor, draft: row?.draft, base: row?.draft ? row.base ?? 0 : revision }
}

/** @param {DisplayRow[]} rows @param {string} query @param {string} dialect @param {boolean} [withOtherForms] @returns {Headword[]} */
export function searchHun(rows, query, dialect, withOtherForms = false) {
  const needle = query.trim().normalize().toLowerCase()
  const plain = /^[a-z]+$/.test(needle)
  const otherForms = withOtherForms ? new Set(rows
    .filter(row => row.dictionary?.benzi.length || row.original?.trim() || row.loan?.trim())
    .map(row => row.char)) : null
  /** @type {Map<string, Headword>} */
  const entries = new Map()
  for (const row of rows) {
    if (otherForms && !otherForms.has(row.char)) continue
    if (dialect && dialect !== row.dialect) continue
    const dict = row.dictionary
    // A plain Latin query can omit tones. Accented queries stay exact.
    const readingMatch = plain && fold(row.reading).includes(needle)
    if (needle && !readingMatch && ![...fields.map(key => row[key]), dict?.char, dict?.gloss, dict?.reading, ...(dict?.benzi ?? []), row.dictionaryName, row.proposal?.name]
      .some(s => s?.normalize().toLowerCase().includes(needle))) continue
    let entry = entries.get(row.char)
    if (!entry) entries.set(row.char, entry = { char: row.char, rows: [] })
    entry.rows.push(row)
  }
  const exact = entries.get(query.trim())
  if (!exact) return [...entries.values()]
  entries.delete(exact.char)
  return [exact, ...entries.values()]
}

/** Copy only editable fields and stable identifiers. A draft cannot inherit the
 * published classification or attach a source link to a changed quotation.
 * @param {DisplayRow} row @returns {Reading}
 */
export function draftOf(row) {
  /** @type {Reading} */
  const draft = { id: row.id, char: '', reading: '', dialect: '', source: '', reference: row.reference }
  if (row.base !== undefined) draft.base = row.base
  for (const key of fields) {
    const value = row[key]?.trim()
    if (value) draft[key] = value
  }
  // Derive links from published text, never from browser storage.
  const published = catalogueById.get(row.id)
  return {
    ...draft,
    url: published?.source === draft.source ? published.url : undefined,
    exampleUrl: published && published.example === draft.example ? published.exampleUrl : undefined,
  }
}

/** Retain a proposal only while the proposed reading and character analysis
 * still match. All external links come from the catalogue.
 * @param {Reading} row @returns {Reading} */
export function attributedReading(row) {
  const original = catalogueById.get(row.id)
  const next = draftOf(row)
  if (original?.proposed && original.char === next.char && original.dialect === next.dialect
    && original.reading === next.reading && original.original === next.original && original.loan === next.loan) {
    next.proposed = true
    next.proposal = original.proposal
  }
  return next
}

/** Compare the persisted fields, ignoring computed labels and links.
 * @param {Reading | undefined} a @param {Reading | undefined} b */
export function sameDraft(a, b) {
  if (!a || !b) return a === b
  return a.id === b.id && a.reference === b.reference && (a.base ?? 0) === (b.base ?? 0)
    && fields.every(field => (a[field] ?? '') === (b[field] ?? ''))
}

/** A draft travels in the fragment, which the browser omits from HTTP
 * requests. Only the editable fields and revision identity travel with it.
 * @param {Reading} row @param {string} origin @param {Hun} data */
export function draftLink(row, origin, data) {
  const draft = portableDraft(row, data)
  if (!draft) return null
  const url = new URL('/hun', origin)
  const { id, base } = draft
  const payload = { id, base, ...Object.fromEntries(fields.map(key => [key, draft[key]])) }
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  url.hash = 'draft=' + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  return url.href
}

/** @param {string} hash @param {Hun} data @returns {Reading | null} */
export function sharedDraft(hash, data) {
  if (hash.length > 24576 || !/^#draft=[\w-]+$/.test(hash)) return null
  try {
    const encoded = hash.slice(7).replaceAll('-', '+').replaceAll('_', '/')
    const bytes = Uint8Array.from(atob(encoded), ch => ch.charCodeAt(0))
    const row = JSON.parse(new TextDecoder('utf-8', {fatal:true}).decode(bytes))
    return portableDraft(row, data)
  } catch { return null }
}

/** @param {unknown} row @param {Hun} data */
function portableDraft(row, data) {
  if (!validDraft(row) || !/^[\w-]{1,100}$/.test(row.id)
    || fields.some(key => (row[key]?.length ?? 0) > 300 || /[\u0000-\u0008\u000a-\u001f\u007f]/.test(row[key] ?? ''))) return null
  const original = catalogueById.get(row.id)
  let reference = original?.reference
  if (!original && !row.id.startsWith('local-')) {
    if (!row.id.startsWith('moe-')) return null
    let ids = dictionaryIds.get(data)
    if (!ids) {
      ids = new Set(data.rows.map(item => item.id))
      dictionaryIds.set(data, ids)
    }
    reference = row.id.slice(4)
    if (!ids.has(reference)) return null
  }
  return draftOf({ ...row, reference })
}

export const DRAFT_EXPORT_FORMAT = 'han-input:hun-drafts:v1'
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024
export const MAX_IMPORT_DRAFTS = 2000

const utf8 = new TextEncoder()

/** @param {Record<string, unknown>[]} entries @param {string} exportedAt @param {number} maxBytes */
function serializeDraftBatch(entries, exportedAt, maxBytes) {
  const payload = { format: DRAFT_EXPORT_FORMAT, exportedAt, drafts: entries }
  let json = JSON.stringify(payload, null, 2) + '\n'
  if (utf8.encode(json).length <= maxBytes) return json
  json = JSON.stringify(payload)
  return utf8.encode(json).length <= maxBytes ? json : null
}

/** Serialize portable local drafts into one or more importable JSON backups.
 * @param {Reading[]} drafts @param {Hun} data @param {string} [exportedAt]
 * @param {{ maxDrafts?: number, maxBytes?: number }} [limits]
 */
export function exportDrafts(drafts, data, exportedAt = new Date().toISOString(), limits = {}) {
  const maxDrafts = limits.maxDrafts ?? MAX_IMPORT_DRAFTS
  const maxBytes = limits.maxBytes ?? MAX_IMPORT_BYTES
  if (maxDrafts < 1 || maxBytes < 1) return null
  /** @type {Map<string, Reading>} */
  const byId = new Map()
  for (const row of drafts) {
    const draft = portableDraft(row, data)
    if (draft && !byId.has(draft.id)) byId.set(draft.id, draft)
  }
  if (!byId.size) return null
  const list = [...byId.values()].map(draft => {
    /** @type {Record<string, unknown>} */
    const entry = { id: draft.id }
    if (draft.base !== undefined) entry.base = draft.base
    for (const key of fields) {
      if (draft[key] !== undefined) entry[key] = draft[key]
    }
    return entry
  })
  const envelopeBytes = utf8.encode(JSON.stringify({ format: DRAFT_EXPORT_FORMAT, exportedAt, drafts: [] })).length
  /** @type {{ count: number, json: string }[]} */
  const files = []
  for (let start = 0; start < list.length; start += maxDrafts) {
    const chunk = list.slice(start, start + maxDrafts)
    const direct = serializeDraftBatch(chunk, exportedAt, maxBytes)
    if (direct !== null) {
      files.push({ count: chunk.length, json: direct })
      continue
    }
    /** @type {Record<string, unknown>[]} */
    let batch = []
    let bytes = envelopeBytes
    for (const entry of chunk) {
      const entryBytes = utf8.encode(JSON.stringify(entry)).length
      if (envelopeBytes + entryBytes > maxBytes) return null
      const added = batch.length ? entryBytes + 1 : entryBytes
      if (batch.length && bytes + added > maxBytes) {
        const json = serializeDraftBatch(batch, exportedAt, maxBytes)
        if (json === null) return null
        files.push({ count: batch.length, json })
        batch = []
        bytes = envelopeBytes
      }
      batch.push(entry)
      bytes += batch.length === 1 ? entryBytes : entryBytes + 1
    }
    if (batch.length) {
      const json = serializeDraftBatch(batch, exportedAt, maxBytes)
      if (json === null) return null
      files.push({ count: batch.length, json })
    }
  }
  return { count: list.length, skipped: drafts.length - list.length, files }
}

/** Parse and sanitize drafts from an exported JSON file or raw localStorage array.
 * @param {string} raw @param {Hun} data
 */
export function parseImportedDrafts(raw, data) {
  if (typeof raw !== 'string' || utf8.encode(raw).length > MAX_IMPORT_BYTES) {
    return { ok: false, drafts: /** @type {Reading[]} */ ([]), skipped: 0 }
  }
  /** @type {unknown} */
  let parsed
  try { parsed = JSON.parse(raw) } catch { return { ok: false, drafts: /** @type {Reading[]} */ ([]), skipped: 0 } }
  /** @type {unknown[] | null} */
  let rows = null
  if (Array.isArray(parsed)) {
    rows = parsed
  } else if (parsed && typeof parsed === 'object'
    && /** @type {{ format?: unknown, drafts?: unknown }} */ (parsed).format === DRAFT_EXPORT_FORMAT
    && Array.isArray(/** @type {{ drafts?: unknown }} */ (parsed).drafts)) {
    rows = /** @type {{ drafts: unknown[] }} */ (parsed).drafts
  }
  if (!rows || rows.length > MAX_IMPORT_DRAFTS) {
    return { ok: false, drafts: /** @type {Reading[]} */ ([]), skipped: 0 }
  }
  /** @type {Map<string, Reading>} */
  const byId = new Map()
  for (const row of rows) {
    const draft = portableDraft(row, data)
    if (draft && !byId.has(draft.id)) byId.set(draft.id, draft)
  }
  return { ok: true, drafts: [...byId.values()], skipped: rows.length - byId.size }
}

/** Merge imported drafts into existing local drafts.
 * When `overwrite` is a Map of id -> confirmed local draft, only conflicts
 * whose current local value still matches the confirmed snapshot are replaced.
 * @param {Reading[]} existing @param {Reading[]} incoming
 * @param {boolean | ReadonlyMap<string, Reading>} [overwrite]
 */
export function mergeDrafts(existing, incoming, overwrite = false) {
  const existingById = new Map(existing.map(row => [row.id, row]))
  /** @type {Reading[]} */
  const addedRows = []
  /** @type {Reading[]} */
  const conflicting = []
  /** @type {Map<string, Reading>} */
  const replacements = new Map()
  let added = 0
  let replaced = 0
  let unchanged = 0
  let conflicts = 0
  for (const row of incoming) {
    const current = existingById.get(row.id)
    if (!current) {
      addedRows.push(draftOf(row))
      added++
    } else if (sameDraft(current, row)) {
      unchanged++
    } else {
      conflicts++
      conflicting.push(current)
      const allowed = overwrite === true || (overwrite instanceof Map && sameDraft(current, overwrite.get(row.id)))
      if (allowed) {
        replacements.set(row.id, draftOf(row))
        replaced++
      }
    }
  }
  const drafts = [
    ...addedRows,
    ...existing.map(row => replacements.get(row.id) ?? row),
  ]
  return { drafts, added, replaced, unchanged, conflicts, conflicting }
}

/** @param {Reading} row */
export function proposalUrl(row) {
  const url = new URL('https://github.com/mkpoli/han-input/issues/new')
  url.searchParams.set('title', '訓讀 · ' + row.char + ' · ' + row.dialect)
  url.searchParams.set('body', JSON.stringify(draftOf(row), null, 2).split('\n').map(line => '    ' + line).join('\n'))
  return url.href
}

/** @param {string} raw */
export function parseDrafts(raw) {
  /** @type {unknown} */
  let rows
  try { rows = JSON.parse(raw) } catch { rows = null }
  /** @type {Map<string, Reading>} */
  const byId = new Map()
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (validDraft(row) && !byId.has(row.id)) byId.set(row.id, draftOf(row))
    }
  }
  return { drafts: [...byId.values()], damaged: !Array.isArray(rows) || byId.size !== rows.length }
}
