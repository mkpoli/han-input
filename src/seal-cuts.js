import { dataUrl } from './data-url.js'

// Pure helpers for Small Seal (U+3D000–U+3FC3F) edition cuts and full-table filtering.

/**
 * @typedef {{
 *   id: 'thx' | 'ccz' | 'qjz' | 'dyc' | 'te00039' | 'shinsen' | 'renju' | 'tang' | 'hanjian' | 'guwen',
 *   col: number,
 *   bit: number,
 *   code: string,
 *   labelKey: string,
 *   subKey: string,
 *   group: 'unicode18' | 'codh' | 'waseda' | 'waseda-guwen',
 * }} SealEdition
 *
 * @typedef {{
 *   num: number,
 *   cp: string,
 *   han: string,
 * }} SealRadical
 *
 * @typedef {{
 *   cp: string,
 *   char: string,
 *   han: string,
 *   hanCp: string,
 *   unencoded: boolean,
 *   radicalIdx: number,
 *   bits: number,
 *   shinsenVol: string,
 *   sheetIdx: number,
 *   rowInSheet: number,
 * }} SealCutRecord
 *
 * @typedef {{
 *   edition: SealEdition,
 *   sheetUrl: string,
 *   col: number,
 *   row: number,
 *   volume: string,
 * }} SealCutItem
 *
 * @typedef {{
 *   cell: number,
 *   rowsPerSheet: number,
 *   cols: number,
 *   total: number,
 *   sheets: number,
 *   radicals: SealRadical[],
 *   variants: Record<string, string>,
 *   rows: SealCutRecord[],
 *   byCp: Map<string, SealCutRecord>,
 * }} SealCutIndex
 */

export const SMALL_SEAL_START = 0x3d000
export const SMALL_SEAL_END = 0x3fc3f

/** Ordered 10 historical/reference print columns in each WebP sheet. @type {readonly SealEdition[]} */
export const SEAL_CUT_EDITIONS = Object.freeze([
  { id: 'thx', col: 0, bit: 0, code: 'THX', labelKey: 'seal.ed.thx', subKey: 'seal.ed.thxSub', group: 'unicode18' },
  { id: 'ccz', col: 1, bit: 1, code: 'CCZ', labelKey: 'seal.ed.ccz', subKey: 'seal.ed.cczSub', group: 'unicode18' },
  { id: 'qjz', col: 2, bit: 2, code: 'QJZ', labelKey: 'seal.ed.qjz', subKey: 'seal.ed.qjzSub', group: 'unicode18' },
  { id: 'dyc', col: 3, bit: 3, code: 'DYC', labelKey: 'seal.ed.dyc', subKey: 'seal.ed.dycSub', group: 'unicode18' },
  { id: 'te00039', col: 4, bit: 4, code: 'TE00039', labelKey: 'seal.ed.te00039', subKey: 'seal.ed.te00039Sub', group: 'codh' },
  { id: 'shinsen', col: 5, bit: 5, code: 'TE00026–24', labelKey: 'seal.ed.shinsen', subKey: 'seal.ed.shinsenSub', group: 'codh' },
  { id: 'renju', col: 6, bit: 6, code: 'TE00003', labelKey: 'seal.ed.renju', subKey: 'seal.ed.renjuSub', group: 'codh' },
  { id: 'tang', col: 7, bit: 7, code: '唐木部', labelKey: 'seal.ed.tang', subKey: 'seal.ed.tangSub', group: 'waseda' },
  { id: 'hanjian', col: 8, bit: 8, code: 'TE00005', labelKey: 'seal.ed.hanjian', subKey: 'seal.ed.hanjianSub', group: 'codh' },
  { id: 'guwen', col: 9, bit: 9, code: '古文四聲韻', labelKey: 'seal.ed.guwen', subKey: 'seal.ed.guwenSub', group: 'waseda-guwen' },
])

/** Whether a string is a single Unicode 18.0 Small Seal character (U+3D000–U+3FC3F). @param {string} char */
export function isSmallSeal(char) {
  if (!char) return false
  const chars = [...char]
  if (chars.length !== 1) return false
  const cp = chars[0].codePointAt(0)
  return cp !== undefined && cp >= SMALL_SEAL_START && cp <= SMALL_SEAL_END
}

/** Uppercase hex code point (without U+) for a Small Seal character, or '' if out of range. @param {string} char */
export function smallSealHex(char) {
  if (!isSmallSeal(char)) return ''
  const cp = char.codePointAt(0)
  return cp === undefined ? '' : cp.toString(16).toUpperCase()
}

/** Relative URL for a Small Seal WebP sprite sheet. @param {number} sheetIdx */
export function sealSheetUrl(sheetIdx) {
  return dataUrl(`seal-sheets/sheet-${String(sheetIdx).padStart(3, '0')}.webp`)
}

/**
 * Parse compact JSON from `/data/seal-cuts.json.gz` into a fast indexed structure.
 * @param {{
 *   cell: number,
 *   rowsPerSheet: number,
 *   cols: number,
 *   total: number,
 *   sheets: number,
 *   radicals: [number, string, string][],
 *   variants?: Record<string, string>,
 *   rows: [string, string, number, number, string, number, number][],
 * }} raw
 * @returns {SealCutIndex}
 */
export function parseSealCutIndex(raw) {
  /** @type {SealRadical[]} */
  const radicals = (raw.radicals ?? []).map(([num, cp, han]) => ({ num, cp, han }))
  /** @type {Record<string, string>} */
  const variants = raw.variants && typeof raw.variants === 'object' ? raw.variants : {}
  /** @type {SealCutRecord[]} */
  const rows = []
  /** @type {Map<string, SealCutRecord>} */
  const byCp = new Map()
  for (const [cp, han, radicalIdx, bits, shinsenVol, sheetIdx, rowInSheet] of raw.rows ?? []) {
    const unencoded = !cp
    const code = cp ? Number.parseInt(cp, 16) : Number.NaN
    const hanCode = han ? han.codePointAt(0) : undefined
    const rec = {
      cp,
      char: Number.isFinite(code) ? String.fromCodePoint(code) : '',
      han,
      hanCp: hanCode !== undefined ? hanCode.toString(16).toUpperCase().padStart(4, '0') : '',
      unencoded,
      radicalIdx,
      bits,
      shinsenVol,
      sheetIdx,
      rowInSheet,
    }
    rows.push(rec)
    if (cp) byCp.set(cp, rec)
  }
  return {
    cell: raw.cell ?? 160,
    rowsPerSheet: raw.rowsPerSheet ?? 20,
    cols: raw.cols ?? SEAL_CUT_EDITIONS.length,
    total: raw.total ?? rows.length,
    sheets: raw.sheets ?? Math.ceil(rows.length / (raw.rowsPerSheet ?? 20)),
    radicals,
    variants,
    rows,
    byCp,
  }
}

/**
 * Return the attested edition cuts for one Small Seal record.
 * @param {SealCutRecord | null | undefined} record
 * @returns {SealCutItem[]}
 */
export function cutsForRecord(record) {
  if (!record) return []
  const sheetUrl = sealSheetUrl(record.sheetIdx)
  /** @type {SealCutItem[]} */
  const out = []
  for (const edition of SEAL_CUT_EDITIONS) {
    if ((record.bits & (1 << edition.bit)) === 0) continue
    out.push({
      edition,
      sheetUrl,
      col: edition.col,
      row: record.rowInSheet,
      volume: edition.id === 'shinsen' ? record.shinsenVol : '',
    })
  }
  return out
}

/**
 * Expand all characters in a query to their variant/simplified/Shuowen-liding peers present in the index.
 * @param {SealCutIndex} index
 * @param {string} query
 * @returns {Set<string>}
 */
export function variantPeersOf(index, query) {
  /** @type {Set<string>} */
  const peers = new Set()
  const qRaw = query.trim()
  if (!qRaw || !index.variants) return peers
  for (const ch of qRaw) {
    const mapped = index.variants[ch]
    if (!mapped) continue
    for (const peer of mapped) peers.add(peer)
  }
  return peers
}

/**
 * Filter Small Seal records by search query (with 異體字/繁簡/隸定 expansion),
 * Shuowen radical index, and edition coverage preset. Exact matches come before variant matches.
 * @param {SealCutIndex} index
 * @param {{ query?: string, radicalIdx?: number, coverage?: string }} [opts]
 * @returns {SealCutRecord[]}
 */
export function filterSealRows(index, { query = '', radicalIdx = -1, coverage = 'all' } = {}) {
  const qRaw = query.trim()
  const qHex = qRaw.toUpperCase().replace(/^U\+/, '')
  const qSealHex = isSmallSeal(qRaw) ? smallSealHex(qRaw) : ''
  const peers = qRaw ? variantPeersOf(index, qRaw) : new Set()
  /** @type {SealCutRecord[]} */
  const exact = []
  /** @type {SealCutRecord[]} */
  const viaVariant = []
  for (const rec of index.rows) {
    if (radicalIdx >= 0 && rec.radicalIdx !== radicalIdx) continue
    if (coverage === 'all4' && (rec.bits & 0b0001111) !== 0b0001111) continue
    if (coverage === 'miss4' && (rec.bits & 0b0001111) === 0b0001111) continue
    if (coverage === 'te00039' && (rec.bits & (1 << 4)) === 0) continue
    if (coverage === 'shinsen' && (rec.bits & (1 << 5)) === 0) continue
    if (coverage === 'renju' && (rec.bits & (1 << 6)) === 0) continue
    if (coverage === 'tang' && (rec.bits & (1 << 7)) === 0) continue
    if (coverage === 'hanjian' && (rec.bits & (1 << 8)) === 0) continue
    if (coverage === 'guwen' && (rec.bits & (1 << 9)) === 0) continue
    if (coverage === 'unencoded' && !rec.unencoded) continue
    if (coverage === 'all7' && (rec.bits & 0b1111111) !== 0b1111111) continue
    if (!qRaw) {
      exact.push(rec)
      continue
    }
    if (qSealHex && rec.cp === qSealHex) {
      exact.push(rec)
      continue
    }
    const radHan = rec.radicalIdx >= 0 ? (index.radicals[rec.radicalIdx]?.han ?? '') : ''
    if (
      (rec.cp && rec.cp.includes(qHex)) ||
      (rec.unencoded && rec.hanCp && rec.hanCp.includes(qHex)) ||
      rec.han.includes(qRaw) ||
      radHan.includes(qRaw)
    ) {
      exact.push(rec)
      continue
    }
    if (peers.size && (peers.has(rec.han) || (radHan && peers.has(radHan)))) {
      viaVariant.push(rec)
    }
  }
  return viaVariant.length ? [...exact, ...viaVariant] : exact
}
