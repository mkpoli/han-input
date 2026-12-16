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
  const published = new Map(catalogue.map(row => [row.id, row]))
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
  const published = catalogue.find(item => item.id === row.id)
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
  const original = catalogue.find(item => item.id === row.id)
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
  const original = catalogue.find(item => item.id === row.id)
  const dictionary = row.id.startsWith('moe-') && data.rows.find(item => 'moe-' + item.id === row.id)
  if (!original && !dictionary && !row.id.startsWith('local-')) return null
  return draftOf({ ...row, reference: original?.reference ?? (dictionary ? dictionary.id : undefined) })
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
