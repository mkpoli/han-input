// Build simplified Natural Earth 10m admin-1 SVG paths for the Korea and Japan geographic atlas maps on /atlas.
//
//   bun scripts/import_place_atlas_maps.mjs    write data/place-atlas-maps.json
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fetchOnce } from './lib.mjs'

const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
const TOLERANCE = 0.75

/** @typedef {[number, number]} Point */

/** @param {Point[]} points @param {number} tol @returns {Point[]} */
function simplify(points, tol = TOLERANCE) {
  if (points.length < 3) return points
  const [a, b] = [points[0], points[points.length - 1]]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  let far = 0, at = 0
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]
    const off = length ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length : Math.hypot(x - a[0], y - a[1])
    if (off > far) [far, at] = [off, i]
  }
  return far <= tol ? [a, b] : [...simplify(points.slice(0, at + 1), tol).slice(0, -1), ...simplify(points.slice(at), tol)]
}

/** @param {Point[]} ring */
function ringArea(ring) {
  let a = 0
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i]
    const [x2, y2] = ring[(i + 1) % ring.length]
    a += x1 * y2 - x2 * y1
  }
  return Math.abs(a) / 2
}

/**
 * Create a simple equirectangular projection with cosine latitude correction.
 * @param {{ minLon: number, maxLon: number, minLat: number, maxLat: number, width: number, height: number, pad?: number }} cfg
 */
function makeProjector({ minLon, maxLon, minLat, maxLat, width, height, pad = 16 }) {
  const midLat = ((minLat + maxLat) / 2) * (Math.PI / 180)
  const cosLat = Math.cos(midLat)
  const spanX = (maxLon - minLon) * cosLat
  const spanY = maxLat - minLat
  const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY)
  const usedW = spanX * scale
  const usedH = spanY * scale
  const ox = (width - usedW) / 2
  const oy = (height - usedH) / 2
  /** @param {number} lon @param {number} lat @returns {Point} */
  return (lon, lat) => [
    ox + (lon - minLon) * cosLat * scale,
    oy + (maxLat - lat) * scale,
  ]
}

/**
 * Convert a GeoJSON Polygon/MultiPolygon into a compact SVG path, skipping tiny sub-pixel islets.
 * @param {{ type: string, coordinates: any }} geom
 * @param {(lon: number, lat: number) => Point} proj
 * @param {{ minArea?: number, filterRing?: (coords: Point[]) => boolean, tol?: number }} [opts]
 */
function geomToPath(geom, proj, opts = {}) {
  const minArea = opts.minArea ?? 4
  const tol = opts.tol ?? TOLERANCE
  const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates
  const parts = []
  for (const poly of polys) {
    const outer = poly[0]
    if (opts.filterRing && !opts.filterRing(outer)) continue
    const projected = outer.slice(0, -1).map((/** @type {Point} */ [lon, lat]) => proj(lon, lat))
    if (projected.length < 3 || ringArea(projected) < minArea) continue
    const simp = simplify([...projected, projected[0]], tol)
    if (simp.length < 4) continue
    const d = `M${simp.slice(0, -1).map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join('L')}Z`
    parts.push(d)
  }
  return parts.join('')
}

const file = JSON.parse(
  readFileSync(await fetchOnce(`${BASE}ne_10m_admin_1_states_provinces.geojson`, 'ne_10m_admin_1_states_provinces.geojson'), 'utf8'),
)

// 1. Korean Peninsula (KOR + PRK)
const krCfg = { minLon: 124.1, maxLon: 131.0, minLat: 33.0, maxLat: 43.1, width: 420, height: 540, pad: 18 }
const krProj = makeProjector(krCfg)
const koreaRegions = file.features
  .filter((/** @type {any} */ f) => f.properties.adm0_a3 === 'KOR' || f.properties.adm0_a3 === 'PRK')
  .map((/** @type {any} */ f) => ({
    id: /** @type {string} */ (f.properties.iso_3166_2),
    name: /** @type {string} */ (f.properties.name),
    d: geomToPath(f.geometry, krProj, { minArea: 3.5, tol: 0.7 }),
  }))
  .filter((/** @type {{ d: string }} */ r) => r.d.length > 0)

// 2. Japanese Archipelago (47 prefectures; Okinawa inset at top-left)
const jpCfg = { minLon: 129.0, maxLon: 146.2, minLat: 30.2, maxLat: 45.7, width: 460, height: 520, pad: 18 }
const jpProj = makeProjector(jpCfg)
// Okinawa inset placed in top-left corner (x: 16..136, y: 16..118)
const okiProj = makeProjector({ minLon: 123.5, maxLon: 128.5, minLat: 24.0, maxLat: 27.1, width: 126, height: 100, pad: 8 })
/** @param {number} lon @param {number} lat @returns {Point} */
const okiOffset = (lon, lat) => {
  const [x, y] = okiProj(lon, lat)
  return [x + 14, y + 14]
}

const japanRegions = file.features
  .filter((/** @type {any} */ f) => f.properties.adm0_a3 === 'JPN')
  .map((/** @type {any} */ f) => {
    const id = /** @type {string} */ (f.properties.iso_3166_2)
    if (id === 'JP-47') {
      const filterOki = (/** @type {Point[]} */ coords) => {
        const [lon, lat] = coords[0]
        return lon >= 123.5 && lon <= 128.5 && lat >= 24.0 && lat <= 27.1
      }
      return {
        id,
        name: /** @type {string} */ (f.properties.name),
        d: geomToPath(f.geometry, okiOffset, { minArea: 1.5, tol: 0.5, filterRing: filterOki }),
      }
    }
    // Keep main islands for Tokyo/Kagoshima (exclude distant Ogasawara/Amami outside frame)
    const filterRing = (/** @type {Point[]} */ coords) => {
      const [lon, lat] = coords[0]
      return lon >= 128.5 && lon <= 146.5 && lat >= 29.8 && lat <= 46.0
    }
    return {
      id,
      name: /** @type {string} */ (f.properties.name),
      d: geomToPath(f.geometry, jpProj, { minArea: 2.5, tol: 0.75, filterRing }),
    }
  })
  .filter((/** @type {{ d: string }} */ r) => r.d.length > 0)

const out = {
  korea: {
    width: krCfg.width,
    height: krCfg.height,
    bounds: { minLon: krCfg.minLon, maxLon: krCfg.maxLon, minLat: krCfg.minLat, maxLat: krCfg.maxLat, pad: krCfg.pad },
    regions: koreaRegions,
  },
  japan: {
    width: jpCfg.width,
    height: jpCfg.height,
    bounds: { minLon: jpCfg.minLon, maxLon: jpCfg.maxLon, minLat: jpCfg.minLat, maxLat: jpCfg.maxLat, pad: jpCfg.pad },
    insetBox: { x: 14, y: 14, width: 126, height: 100 },
    regions: japanRegions,
  },
}

const text = `${JSON.stringify(out)}\n`
writeFileSync(join(import.meta.dirname, '..', 'data', 'place-atlas-maps.json'), text)
console.log(`korea: ${koreaRegions.length} regions, japan: ${japanRegions.length} regions, total: ${(text.length / 1024).toFixed(1)} KB`)
