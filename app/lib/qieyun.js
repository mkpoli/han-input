// Qieyun (tshet-uinh) phonological readings for phonetic series (/series) and the phonetic index (/phonetics).
// Uses only the non-reconstructive Guangyun position, fanqie, and Qieyun transcription tables
// built into /data/s/ from tshet-uinh-data and tshet-uinh-examples over TshetUinh.js.
import { loadSeriesTable } from './data.js'

/**
 * @typedef {'place' | 'fanqie' | 'tupa' | 'baxter'} ActiveQieyunSchemeId
 * @typedef {ActiveQieyunSchemeId | 'off'} QieyunSchemeId
 * @typedef {{ id: ActiveQieyunSchemeId, sourceId: string, kind: 'han' | 'latin', labelKey: string }} QieyunScheme
 * @typedef {ReadonlyMap<string, readonly string[]>} QieyunMap
 * @typedef {{ text: string, full: string, truncated: boolean }} FormattedQieyun
 */

/** @type {readonly QieyunScheme[]} */
export const QIEYUN_SCHEMES = [
  { id: 'place', sourceId: 'guangyun-place', kind: 'han', labelKey: 'qieyun.place' },
  { id: 'fanqie', sourceId: 'guangyun-fanqie', kind: 'han', labelKey: 'qieyun.fanqie' },
  { id: 'tupa', sourceId: 'tupa', kind: 'latin', labelKey: 'qieyun.tupa' },
  { id: 'baxter', sourceId: 'baxter', kind: 'latin', labelKey: 'qieyun.baxter' },
]

/** @type {ActiveQieyunSchemeId} */
export const DEFAULT_QIEYUN_SCHEME = 'place'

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
