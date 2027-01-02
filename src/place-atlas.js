// @ts-check
// Geographic toponymic reading atlas data, projection helpers, and filtering for /atlas.
import atlasData from '../data/place-atlas.json' with { type: 'json' }
import mapData from '../data/place-atlas-maps.json' with { type: 'json' }
import vnAtlasData from '../data/place-atlas-vn.json' with { type: 'json' }

/** @typedef {'korea' | 'japan' | 'vietnam'} AtlasTab */
/** @typedef {'circle' | 'diamond' | 'triangle' | 'square'} AtlasMarkerShape */
/** @typedef {{ key: string, tone: string, shape: AtlasMarkerShape }} AtlasLegendItem */
/** @typedef {{ id: string, lon: number, lat: number, inset?: boolean, aggregate?: boolean, types: string[], label: string, reading: string, note: string, chars: string[] }} AtlasPin */
/** @typedef {{ id: string, geo: 'korea' | 'japan', chars: string[], legend: AtlasLegendItem[], pins: AtlasPin[] }} AtlasMapSpec */
/** @typedef {{ id: string, category: string, hanzi: string, index?: number, chars: string[], ancient: string, goryeo: string, middle: string, modern1911: string, contemporary: string, evolution: string }} KrKunRow */
/** @typedef {{ id: string, name: string, chars: string[], onReading: string, kunReading: string, period: string, source: string }} KrKunToOnRow */
/** @typedef {{ id: string, chars: string[], east: string, west: string, boundary: string, examples: string, source: string }} JpAtlasRow */
/** @typedef {{ han: string, vi: string, cite: string }} VnAtlasExample */
/** @typedef {{ reading: string, side: string, sideSource: string, districtCount: number, communeCount: number, totalCount: number, examples: VnAtlasExample[] }} VnAtlasReading */
/** @typedef {[number, number, number, number, string, string]} VnAtlasPoint */
/** @typedef {{ char: string, readings: VnAtlasReading[], points: VnAtlasPoint[] }} VnAtlasChar */
/** @typedef {{ width: number, height: number, land: { code: string, vn: boolean, d: string }[], characters: VnAtlasChar[] }} VnAtlasData */

export const ATLAS_TABS = /** @type {readonly AtlasTab[]} */ (atlasData.tabs)
export const KOREA_MAPS = /** @type {readonly AtlasMapSpec[]} */ (atlasData.korea.maps)
export const KOREA_KUN_ROWS = /** @type {readonly KrKunRow[]} */ (atlasData.korea.kunRows)
export const KOREA_KUN_TO_ON_ROWS = /** @type {readonly KrKunToOnRow[]} */ (atlasData.korea.kunToOnRows)
export const JAPAN_MAPS = /** @type {readonly AtlasMapSpec[]} */ (atlasData.japan.maps)
export const JAPAN_ROWS = /** @type {readonly JpAtlasRow[]} */ (atlasData.japan.rows)
export const VIETNAM_ATLAS = /** @type {VnAtlasData} */ (/** @type {unknown} */ (vnAtlasData))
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
  if (clean === 'vietnam' || clean === 'vn' || clean === 'vi') return 'vietnam'
  return 'korea'
}

/**
 * Compute horizontal offsets (in SVG units) for co-existing reading dots at one locality
 * so paired or triple markers sit cleanly side-by-side without overlapping.
 * @param {number} count
 * @param {number} [step]
 * @returns {number[]}
 */
export function markerOffsets(count, step = 14) {
  if (count <= 1) return [0]
  return Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * step)
}

/**
 * Project pins and resolve inter-pin marker collisions deterministically so no two markers
 * overlap across adjacent localities.
 * @param {'korea' | 'japan'} geo
 * @param {readonly AtlasPin[]} pins
 * @param {{ step?: number, minDist?: number }} [opts]
 * @returns {(AtlasPin & { x: number, y: number, markers: { key: string, dx: number }[] })[]}
 */
export function layoutAtlasPins(geo, pins, { step = 14, minDist = 14.5 } = {}) {
  const spec = PLACE_ATLAS_MAPS[geo]
  const items = pins.map(pin => {
    const [x, y] = projectAtlasPoint(geo, pin.lon, pin.lat, pin.inset)
    const offsets = markerOffsets(pin.types.length, step)
    return {
      ...pin,
      x,
      y,
      markers: pin.types.map((key, idx) => ({ key, dx: offsets[idx] ?? 0 })),
    }
  })

  // Iterative pairwise repulsion between markers belonging to different pins (same inset group)
  for (let iter = 0; iter < 40; iter++) {
    let moved = false
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i], b = items[j]
        if (Boolean(a.inset) !== Boolean(b.inset)) continue
        for (const ma of a.markers) {
          for (const mb of b.markers) {
            const dx = (b.x + mb.dx) - (a.x + ma.dx)
            const dy = b.y - a.y
            const dist = Math.hypot(dx, dy)
            if (dist < minDist) {
              const push = (minDist - dist) / 2 + 0.4
              const nx = dist > 0.01 ? dx / dist : 0.7
              const ny = dist > 0.01 ? dy / dist : 0.7
              a.x = Math.max(8, Math.min(spec.width - 8, a.x - nx * push))
              a.y = Math.max(8, Math.min(spec.height - 8, a.y - ny * push))
              b.x = Math.max(8, Math.min(spec.width - 8, b.x + nx * push))
              b.y = Math.max(8, Math.min(spec.height - 8, b.y + ny * push))
              moved = true
            }
          }
        }
      }
    }
    if (!moved) break
  }
  return items
}

/**
 * Count how many attested individual localities carry each reading key in a map spec
 * (excluding multi-prefecture regional summary records marked `aggregate: true`).
 * @param {AtlasMapSpec} spec
 * @returns {Record<string, number>}
 */
export function countPinsByType(spec) {
  /** @type {Record<string, number>} */
  const counts = Object.fromEntries(spec.legend.map(item => [item.key, 0]))
  for (const pin of spec.pins) {
    if (pin.aggregate) continue
    for (const key of pin.types) {
      if (key in counts) counts[key]++
    }
  }
  return counts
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

/**
 * Filter Korean place-name kun-to-on shift rows by search text.
 * @param {readonly KrKunToOnRow[]} rows
 * @param {string} [query]
 * @returns {KrKunToOnRow[]}
 */
export function filterKrKunToOnRows(rows, query = '') {
  const q = query.trim().toLowerCase()
  if (!q) return [...rows]
  return rows.filter(row =>
    `${row.name} ${row.onReading} ${row.kunReading} ${row.period} ${row.source}`.toLowerCase().includes(q),
  )
}
