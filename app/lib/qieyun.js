// Qieyun (tshet-uinh) phonological readings for phonetic series (/series) and the phonetic index (/phonetics).
// Uses only the non-reconstructive Guangyun position, fanqie, and Qieyun transcription tables
// built into /data/s/ from tshet-uinh-data and tshet-uinh-examples over TshetUinh.js.
import { loadSeriesTable } from './data.js'

/**
 * @typedef {'tupa' | 'place' | 'fanqie' | 'baxter'} ActiveQieyunSchemeId
 * @typedef {ActiveQieyunSchemeId | 'off'} QieyunSchemeId
 * @typedef {{ id: ActiveQieyunSchemeId, sourceId: string, kind: 'han' | 'latin', labelKey: string }} QieyunScheme
 * @typedef {ReadonlyMap<string, readonly string[]>} QieyunMap
 * @typedef {Partial<Record<ActiveQieyunSchemeId, QieyunMap>>} QieyunTables
 * @typedef {{ text: string, full: string, truncated: boolean }} FormattedQieyun
 * @typedef {{ labelKey: string, ipa: string }} VarietyIpa
 * @typedef {{ reading: string, ipa?: string | null, varieties?: VarietyIpa[] }} ReadingIpa
 */

/** @type {readonly QieyunScheme[]} */
export const QIEYUN_SCHEMES = [
  { id: 'tupa', sourceId: 'tupa', kind: 'latin', labelKey: 'qieyun.tupa' },
  { id: 'place', sourceId: 'guangyun-place', kind: 'han', labelKey: 'qieyun.place' },
  { id: 'fanqie', sourceId: 'guangyun-fanqie', kind: 'han', labelKey: 'qieyun.fanqie' },
  { id: 'baxter', sourceId: 'baxter', kind: 'latin', labelKey: 'qieyun.baxter' },
]

/** @type {ActiveQieyunSchemeId} */
export const DEFAULT_QIEYUN_SCHEME = 'tupa'

/** @type {ReadonlyMap<string, QieyunScheme>} */
const BY_ID = new Map(QIEYUN_SCHEMES.map(scheme => [scheme.id, scheme]))

/** @param {string} id @returns {id is QieyunSchemeId} */
export function isQieyunScheme(id) {
  return id === 'off' || BY_ID.has(id)
}

/** @param {string} id @returns {QieyunScheme | null} */
export function qieyunSchemeOf(id) {
  return BY_ID.get(id) ?? null
}

/**
 * Index `[code, chars]` rows into `char -> deduplicated readings` in table order.
 * @param {readonly { code: string, chars: readonly string[] }[]} rows
 * @returns {Map<string, string[]>}
 */
export function indexQieyunRows(rows) {
  /** @type {Map<string, Set<string>>} */
  const sets = new Map()
  for (const { code, chars } of rows) {
    if (!code) continue
    for (const char of chars) {
      let list = sets.get(char)
      if (!list) sets.set(char, list = new Set())
      list.add(code)
    }
  }
  /** @type {Map<string, string[]>} */
  const out = new Map()
  for (const [char, list] of sets) out.set(char, [...list])
  return out
}

/** @type {Map<ActiveQieyunSchemeId, Promise<QieyunMap>>} */
const cache = new Map()

/**
 * Load tshet-uinh phonological data for the chosen Qieyun display mode.
 * Uses an in-memory cache for the default loader; retries cleanly after a failed fetch.
 * @param {QieyunSchemeId} schemeId
 * @param {typeof loadSeriesTable} [loadMethod]
 * @returns {Promise<QieyunMap>}
 */
export async function loadQieyunReadings(schemeId, loadMethod) {
  if (schemeId === 'off') return new Map()
  const scheme = BY_ID.get(schemeId)
  if (!scheme) return new Map()

  const load = async () => indexQieyunRows(await (loadMethod ?? loadSeriesTable)(scheme.sourceId))
  if (loadMethod) return load()

  let pending = cache.get(scheme.id)
  if (!pending) {
    pending = load().catch(error => {
      cache.delete(scheme.id)
      throw error
    })
    cache.set(scheme.id, pending)
  }
  return pending
}

/**
 * Load all tshet-uinh tables in parallel for rich hover/focus details.
 * Partial failures still return the tables that succeeded.
 * @param {typeof loadSeriesTable} [loadMethod]
 * @returns {Promise<QieyunTables>}
 */
export async function loadAllQieyunReadings(loadMethod) {
  const settled = await Promise.allSettled(
    QIEYUN_SCHEMES.map(async scheme => /** @type {const} */ ([scheme.id, await loadQieyunReadings(scheme.id, loadMethod)])),
  )
  /** @type {QieyunTables} */
  const out = {}
  for (const result of settled) {
    if (result.status === 'fulfilled') out[result.value[0]] = result.value[1]
  }
  return out
}

/**
 * Format a character's Qieyun readings for compact display and full tooltip text.
 * @param {readonly string[] | undefined} readings
 * @param {{ max?: number, kind?: 'han' | 'latin' }} [options]
 * @returns {FormattedQieyun | null}
 */
export function formatQieyun(readings, { max = 2, kind = 'han' } = {}) {
  if (!readings?.length) return null
  const sep = kind === 'han' ? '、' : ' · '
  const truncated = readings.length > max
  const shown = truncated ? readings.slice(0, max) : readings
  const body = shown.join(sep)
  return {
    text: truncated ? `${body}…` : body,
    full: readings.join(sep),
    truncated,
  }
}

/**
 * Collect all available tshet-uinh entries for a character across loaded tables, in scheme order.
 * @param {string} char
 * @param {QieyunTables} tables
 * @returns {{ scheme: QieyunScheme, value: string }[]}
 */
export function qieyunDetails(char, tables) {
  if (!char) return []
  /** @type {{ scheme: QieyunScheme, value: string }[]} */
  const rows = []
  for (const scheme of QIEYUN_SCHEMES) {
    const formatted = formatQieyun(tables[scheme.id]?.get(char), { max: 12, kind: scheme.kind })
    if (formatted) rows.push({ scheme, value: formatted.full })
  }
  return rows
}
