// @ts-check
// Geographic toponymic reading atlas data, projection helpers, and filtering for /atlas.
import atlasData from '../data/place-atlas.json' with { type: 'json' }
import mapData from '../data/place-atlas-maps.json' with { type: 'json' }

/** @typedef {'korea' | 'japan'} AtlasTab */
/** @typedef {{ key: string, tone: string }} AtlasLegendItem */
/** @typedef {{ id: string, lon: number, lat: number, inset?: boolean, tone: string, label: string, reading: string, note: string, chars: string[] }} AtlasPin */
/** @typedef {{ id: string, geo: 'korea' | 'japan', chars: string[], legend: AtlasLegendItem[], regions: Record<string, string>, pins: AtlasPin[] }} AtlasMapSpec */
/** @typedef {{ id: string, category: string, hanzi: string, chars: string[], ancient: string, goryeo: string, middle: string, modern1911: string, contemporary: string, evolution: string }} KrKunRow */
/** @typedef {{ id: string, chars: string[], east: string, west: string, boundary: string, examples: string, source: string }} JpAtlasRow */

export const ATLAS_TABS = /** @type {readonly AtlasTab[]} */ (atlasData.tabs)
export const KOREA_MAPS = /** @type {readonly AtlasMapSpec[]} */ (atlasData.korea.maps)
export const KOREA_KUN_ROWS = /** @type {readonly KrKunRow[]} */ (atlasData.korea.kunRows)
export const JAPAN_MAPS = /** @type {readonly AtlasMapSpec[]} */ (atlasData.japan.maps)
export const JAPAN_ROWS = /** @type {readonly JpAtlasRow[]} */ (atlasData.japan.rows)
export const PLACE_ATLAS_MAPS = mapData

export const KR_KUN_CATEGORIES = /** @type {const} */ (['terrain', 'quality', 'nature', 'flora', 'body', 'title'])

/**
 * Normalize a URL query parameter (`?q=`) to a valid AtlasTab, defaulting to `'korea'`.
 * @param {string} raw
 * @returns {AtlasTab}
 */
export function resolveAtlasTab(raw) {
  const clean = (raw ?? '').trim().toLowerCase()
  if (clean === 'japan' || clean === 'jp') return 'japan'
  return 'korea'
}

/**
 * Project a lon/lat point onto the SVG coordinate space of a geo map (`korea` or `japan`),
 * supporting the Okinawa inset box for `japan`.
 * @param {'korea' | 'japan'} geo
 * @param {number} lon
 * @param {number} lat
 * @param {boolean} [inset]
 * @returns {[number, number]}
 */
export function projectAtlasPoint(geo, lon, lat, inset = false) {
  const spec = PLACE_ATLAS_MAPS[geo]
  if (geo === 'japan' && inset && 'insetBox' in spec) {
    const box = spec.insetBox
    const minLon = 123.5, maxLon = 128.5, minLat = 24.0, maxLat = 27.1, pad = 8
    const cosLat = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180))
    const spanX = (maxLon - minLon) * cosLat
    const spanY = maxLat - minLat
    const scale = Math.min((box.width - pad * 2) / spanX, (box.height - pad * 2) / spanY)
    const ox = box.x + (box.width - spanX * scale) / 2
    const oy = box.y + (box.height - spanY * scale) / 2
    return [ox + (lon - minLon) * cosLat * scale, oy + (maxLat - lat) * scale]
  }
  const { minLon, maxLon, minLat, maxLat, pad } = spec.bounds
  const cosLat = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180))
  const spanX = (maxLon - minLon) * cosLat
  const spanY = maxLat - minLat
  const scale = Math.min((spec.width - pad * 2) / spanX, (spec.height - pad * 2) / spanY)
  const ox = (spec.width - spanX * scale) / 2
  const oy = (spec.height - spanY * scale) / 2
  return [ox + (lon - minLon) * cosLat * scale, oy + (maxLat - lat) * scale]
}

/**
 * Filter Korean place-name kun-reading rows by category and search text.
 * @param {readonly KrKunRow[]} rows
 * @param {{ category?: string, query?: string }} [opts]
 * @returns {KrKunRow[]}
 */
export function filterKrKunRows(rows, { category = 'all', query = '' } = {}) {
  const q = query.trim().toLowerCase()
  return rows.filter(row => {
    if (category !== 'all' && row.category !== category) return false
    if (!q) return true
    const hay = `${row.hanzi} ${row.ancient} ${row.goryeo} ${row.middle} ${row.modern1911} ${row.contemporary} ${row.evolution}`.toLowerCase()
    return hay.includes(q)
  })
}
