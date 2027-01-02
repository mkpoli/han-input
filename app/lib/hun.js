import { fold, isHan } from '../../src/fold.js'
import { catalogue } from './hun-catalogue.js'
import { isKrHunId, krHunCatalogue } from './kr-hun-catalogue.js'

/** @typedef {{ char: string, reading: string, benzi: string[], gloss: string, id: string, url: string }} HunRow */
/** @typedef {{ name: string, site: string, url: string, version: string, sha256: string, licence: string, licenceUrl: string, retrieved: string, note: string }} HunSource */
/** @typedef {{ source: HunSource, rows: HunRow[], cited?: Reading[] }} Hun */

/** @type {Promise<Hun> | null} */
let pending = null
/** @param {string} path */
async function fetchJson(path) {
  const response = await fetch(path)
  if (!response.ok) throw new Error('Hun readings unavailable')
  return response.json()
}
/** The dictionary list together with the readings cited from printed studies.
 * @returns {Promise<Hun>} */
export function loadHun() {
  return pending ??= Promise.all([fetchJson('/hun/readings.json'), fetchJson('/hun/cited.json')]).then(([doc, cited]) => {
    if (!doc?.source || !Array.isArray(doc.rows) || !Array.isArray(cited)) throw new Error('Invalid hun readings')
    return { ...doc, cited }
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

/** Overlay published Korean community edits onto the Korean kun-reading catalogue.
 * @param {Reading[]} [shared]
 * @returns {Reading[]} */
export function mergeKrHun(shared = []) {
  const byId = new Map(krHunCatalogue.map(row => [row.id, row]))
  for (const row of shared) {
    if (isKrHunId(row.id)) byId.set(row.id, attributedReading(row))
  }
  return [...byId.values()]
}

const catalogueById = new Map(catalogue.map(row => [row.id, row]))
const allCatalogueById = new Map([...catalogue, ...krHunCatalogue].map(row => [row.id, row]))
/** @type {WeakMap<Hun, Set<string>>} */
const dictionaryIds = new WeakMap()
/** @type {WeakMap<Hun, Set<string>>} */
const citedIds = new WeakMap()

/** @param {Hun} data @param {string} id */
function isCited(data, id) {
  let ids = citedIds.get(data)
  if (!ids) {
    ids = new Set((data.cited ?? []).map(row => row.id))
    citedIds.set(data, ids)
  }
  return ids.has(id)
}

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
  for (const row of data.cited ?? []) published.set(row.id, row)
  const visibleShared = shared.filter(row => !isKrHunId(row.id))
  const community = new Map(visibleShared.map(row => [row.id, row]))
  for (const row of visibleShared) published.set(row.id, attributedReading(row))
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
    // One character asks for the character itself: titles and notes are full of common ones.
    const texts = isHan(needle) ? [row.char, row.original, row.loan, row.example, dict?.char, ...(dict?.benzi ?? [])]
      : [...fields.map(key => row[key]), dict?.char, dict?.gloss, dict?.reading, ...(dict?.benzi ?? []), row.dictionaryName, row.proposal?.name]
    if (needle && !readingMatch && !texts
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
  const published = allCatalogueById.get(row.id)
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
  const original = allCatalogueById.get(row.id)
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
  const original = allCatalogueById.get(row.id)
  let reference = original?.reference
  if (!original && !row.id.startsWith('local-') && !isCited(data, row.id)) {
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
const maxParts = 32
const maxTotalBytes = 16 * 1024 * 1024

const utf8 = new TextEncoder()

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
  // Reserve enough digits for the part numbers even with one row per file.
  const header = { format: DRAFT_EXPORT_FORMAT, exportedAt }
  const overhead = utf8.encode(JSON.stringify({ ...header, part: list.length, parts: list.length, drafts: [] })).length
  /** @type {Record<string, unknown>[][]} */
  const batches = []
  /** @type {Record<string, unknown>[]} */
  let batch = []
  let bytes = overhead
  for (const entry of list) {
    const size = utf8.encode(JSON.stringify(entry)).length
    if (overhead + size > maxBytes) return null
    if (batch.length >= maxDrafts || (batch.length && bytes + 1 + size > maxBytes)) {
      batches.push(batch)
      batch = []
      bytes = overhead
    }
    bytes += size + (batch.length ? 1 : 0)
    batch.push(entry)
  }
  batches.push(batch)
  const files = batches.map((drafts, index) => ({
    count: drafts.length,
    json: JSON.stringify({ ...header, part: index + 1, parts: batches.length, drafts }),
  }))
  return { count: list.length, skipped: drafts.length - list.length, files }
}

/** @param {string} raw @param {Hun} data */
export function parseImportedDrafts(raw, data) {
  if (typeof raw !== 'string' || utf8.encode(raw).length > MAX_IMPORT_BYTES) return null
  let parsed
  try { parsed = JSON.parse(raw) } catch { return null }
  const backup = parsed?.format === DRAFT_EXPORT_FORMAT
  const rows = backup ? parsed.drafts : parsed
  if (!Array.isArray(rows) || rows.length > MAX_IMPORT_DRAFTS) return null
  /** @type {number} */
  const part = backup ? parsed.part ?? 1 : 1
  /** @type {number} */
  const parts = backup ? parsed.parts ?? 1 : 1
  /** @type {string} */
  const exportedAt = backup ? parsed.exportedAt ?? '' : ''
  if (!Number.isSafeInteger(part) || part < 1 || !Number.isSafeInteger(parts) || parts < part || parts > 100000 ||
      typeof exportedAt !== 'string' || exportedAt.length > 64 || (parts > 1 && !exportedAt)) return null
  /** @type {Map<string, Reading>} */
  const byId = new Map()
  for (const row of rows) {
    const draft = portableDraft(row, data)
    if (!draft) continue
    const other = byId.get(draft.id)
    if (other && !sameDraft(other, draft)) return null
    byId.set(draft.id, draft)
  }
  return { part, parts, exportedAt, drafts: [...byId.values()], skipped: rows.length - byId.size }
}

/** Validate every selected file before asking to replace any local draft.
 * File pickers may return the parts in a different order from the export.
 * @param {File[]} files @param {Hun} data */
export async function readDraftFiles(files, data) {
  if (files.length > maxParts || files.reduce((sum, file) => sum + file.size, 0) > maxTotalBytes) return 'limit'
  if (!files.length || files.some(file => file.size > MAX_IMPORT_BYTES)) return null
  const parts = []
  for (const file of files) {
    const part = parseImportedDrafts(await file.text(), data)
    if (!part || (!part.drafts.length && !part.skipped)) return null
    parts.push(part)
  }
  // Keep each export together even when several backups are selected.
  parts.sort((a, b) => a.exportedAt.localeCompare(b.exportedAt) || a.part - b.part)
  /** @type {Map<string, Reading>} */
  const drafts = new Map()
  let skipped = 0
  let total = 0
  let count = 0
  /** @type {typeof parts[number] | undefined} */
  let previous
  for (const part of parts) {
    const prior = previous
    const sameExport = prior && part.parts > 1 && part.exportedAt === prior.exportedAt
    if (sameExport && prior.parts !== part.parts) return null
    if (sameExport && prior.part === part.part) {
      if (prior.drafts.length !== part.drafts.length ||
          part.drafts.some((draft, i) => !sameDraft(draft, prior.drafts[i]))) return 'conflict'
    } else {
      if (!sameExport) total += part.parts
      count++
    }
    previous = part
    skipped += part.skipped
    for (const draft of part.drafts) {
      const other = drafts.get(draft.id)
      if (!other) drafts.set(draft.id, draft)
      else if (sameDraft(other, draft)) skipped++
      else return 'conflict'
    }
  }
  return { drafts: [...drafts.values()], skipped, count, total }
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
    ...existing.map(row => replacements.get(row.id) ?? row),
    ...addedRows,
  ]
  return { drafts, added, replaced, unchanged, conflicts, conflicting }
}

/** Split a draft batch (and any matching per-id overwrite map) into serialized JSON
 * payloads that stay within `maxBytes` (default 1.5 MiB, well below the 2 MiB API cap).
 * @param {Reading[]} drafts
 * @param {boolean | ReadonlyMap<string, Reading>} [overwrite]
 * @param {number} [maxBytes]
 * @returns {Array<{ drafts: Reading[], overwrite: boolean | Record<string, Reading> }>}
 */
export function chunkDraftBatch(drafts, overwrite = false, maxBytes = 1536 * 1024) {
  const clean = drafts.map(draftOf)
  if (!clean.length) return []
  const isMap = overwrite instanceof Map
  const overwriteFlag = typeof overwrite === 'boolean' ? overwrite : false
  /** @type {Array<{ drafts: Reading[], overwrite: boolean | Record<string, Reading> }>} */
  const chunks = []
  /** @type {Reading[]} */
  let batch = []
  /** @type {Record<string, Reading>} */
  let mapSlice = {}
  /** @param {Reading[]} list @param {Record<string, Reading>} slice */
  const sizeOf = (list, slice) => utf8.encode(JSON.stringify({
    drafts: list,
    overwrite: isMap ? slice : overwriteFlag,
  })).length

  for (const row of clean) {
    const nextBatch = [...batch, row]
    const nextSlice = isMap ? { ...mapSlice } : mapSlice
    if (isMap) {
      const expected = overwrite.get(row.id)
      if (expected) nextSlice[row.id] = draftOf(expected)
    }
    if (batch.length && sizeOf(nextBatch, nextSlice) > maxBytes) {
      chunks.push({ drafts: batch, overwrite: isMap ? mapSlice : overwriteFlag })
      batch = [row]
      mapSlice = {}
      if (isMap) {
        const expected = overwrite.get(row.id)
        if (expected) mapSlice[row.id] = draftOf(expected)
      }
    } else {
      batch = nextBatch
      mapSlice = nextSlice
    }
  }
  if (batch.length) chunks.push({ drafts: batch, overwrite: isMap ? mapSlice : overwriteFlag })
  return chunks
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
