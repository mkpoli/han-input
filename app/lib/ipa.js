// Verified IPA phonological readings for phonetic series (/series) and the phonetic index (/phonetics).
// Every table is already built into /data/ from tshet-uinh-examples (Middle Chinese reconstructions
// over TshetUinh.js) or 漢字音典 MCPDict (Old Chinese reconstructions). No readings are invented.
import { loadSeriesTable, loadVarieties, loadVariety } from './data.js'

/**
 * @typedef {'panwuyun' | 'unt' | 'wangli' | 'karlgren-mc' | 'msoeg' | 'zhengzhang' | 'pboc'} ActiveIpaSchemeId
 * @typedef {ActiveIpaSchemeId | 'off'} IpaSchemeId
 * @typedef {{ id: ActiveIpaSchemeId, era: 'mc' | 'oc', kind: 'method', sourceId: string, labelKey: string }
 *   | { id: ActiveIpaSchemeId, era: 'mc' | 'oc', kind: 'variety', varietyShort: string, labelKey: string }} IpaScheme
 * @typedef {ReadonlyMap<string, readonly string[]>} IpaMap
 * @typedef {{ text: string, full: string, truncated: boolean }} FormattedIpa
 */

/** @type {readonly IpaScheme[]} */
export const IPA_SCHEMES = [
  { id: 'panwuyun', era: 'mc', kind: 'method', sourceId: 'panwuyun', labelKey: 'ipa.panwuyun' },
  { id: 'unt', era: 'mc', kind: 'method', sourceId: 'unt', labelKey: 'ipa.unt' },
  { id: 'wangli', era: 'mc', kind: 'method', sourceId: 'wangli', labelKey: 'ipa.wangli' },
  { id: 'karlgren-mc', era: 'mc', kind: 'method', sourceId: 'karlgren-mc', labelKey: 'ipa.karlgren' },
  { id: 'msoeg', era: 'mc', kind: 'method', sourceId: 'msoeg', labelKey: 'ipa.msoeg' },
  { id: 'zhengzhang', era: 'oc', kind: 'variety', varietyShort: '鄭張上古', labelKey: 'ipa.zhengzhang' },
  { id: 'pboc', era: 'oc', kind: 'variety', varietyShort: '文獻上古', labelKey: 'ipa.pboc' },
]

/** @type {ActiveIpaSchemeId} */
export const DEFAULT_IPA_SCHEME = 'panwuyun'

/** @type {ReadonlyMap<string, IpaScheme>} */
const BY_ID = new Map(IPA_SCHEMES.map(scheme => [scheme.id, scheme]))

/** @param {string} id @returns {id is IpaSchemeId} */
export function isIpaScheme(id) {
  return id === 'off' || BY_ID.has(id)
}

/** @param {string} id @returns {IpaScheme | null} */
export function ipaSchemeOf(id) {
  return BY_ID.get(id) ?? null
}

/**
 * Index `[code, chars]` rows into `char -> deduplicated readings` in table order.
 * @param {readonly { code: string, chars: readonly string[] }[]} rows
 * @returns {Map<string, string[]>}
 */
export function indexIpaRows(rows) {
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

/** @type {Map<ActiveIpaSchemeId, Promise<IpaMap>>} */
const cache = new Map()

/**
 * Load verified IPA readings for the chosen phonological system.
 * Uses an in-memory cache for default loaders; retries cleanly after a failed fetch.
 * @param {IpaSchemeId} schemeId
 * @param {{ loadMethod?: typeof loadSeriesTable, loadVarieties?: typeof loadVarieties, loadVariety?: typeof loadVariety }} [loaders]
 * @returns {Promise<IpaMap>}
 */
export async function loadIpaReadings(schemeId, loaders) {
  if (schemeId === 'off') return new Map()
  const scheme = BY_ID.get(schemeId)
  if (!scheme) return new Map()

  const load = async () => {
    if (scheme.kind === 'method') {
      const rows = await (loaders?.loadMethod ?? loadSeriesTable)(scheme.sourceId)
      return indexIpaRows(rows)
    }
    const list = await (loaders?.loadVarieties ?? loadVarieties)('low')
    const match = list.find(v => v.short === scheme.varietyShort)
    if (!match) throw new Error(`IPA variety unavailable: ${scheme.varietyShort}`)
    const rows = await (loaders?.loadVariety ?? loadVariety)(match.n)
    return indexIpaRows(rows)
  }

  if (loaders) return load()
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
 * Format a character's IPA readings for compact display and full tooltip text.
 * Old Chinese reconstructions receive a leading `*` when not already marked.
 * @param {readonly string[] | undefined} readings
 * @param {{ max?: number, era?: 'mc' | 'oc' }} [options]
 * @returns {FormattedIpa | null}
 */
export function formatIpa(readings, { max = 2, era = 'mc' } = {}) {
  if (!readings?.length) return null
  const items = readings.map(item => (era === 'oc' && !item.startsWith('*') ? `*${item}` : item))
  const truncated = items.length > max
  const shown = truncated ? items.slice(0, max) : items
  const body = shown.join(' · ')
  return {
    text: truncated ? `/${body}…/` : `/${body}/`,
    full: `/${items.join(' · ')}/`,
    truncated,
  }
}
