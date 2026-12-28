// Coast, borders and rivers for the map of /sawndip, cut from Natural Earth (public domain).
//
//   bun scripts/import_sawndip_map.mjs    write data/sawndip-map.json
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fetchOnce } from './lib.mjs'
import { MAP, project } from './sources/sawndip-map.mjs'

const BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/'
const MARGIN = 20
const TOLERANCE = 0.6
/** @typedef {[number, number]} Point */

/** @param {string} name @param {string} [country] only the shapes of this country @returns {Promise<{ type: string, coordinates: any }[]>} */
async function shapes(name, country) {
  const file = JSON.parse(readFileSync(await fetchOnce(`${BASE}${name}.geojson`, `${name}.geojson`), 'utf8'))
  return file.features.filter((/** @type {any} */ item) => !country || item.properties.ADM0_A3 === country).map((/** @type {any} */ item) => item.geometry).filter(Boolean)
}
/** Leaves out points that lie nearer to the line than the tolerance (Douglas and Peucker). @param {Point[]} points @returns {Point[]} */
function simplify(points) {
  if (points.length < 3) return points
  const [a, b] = [points[0], points[points.length - 1]]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  let far = 0, at = 0
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i]
    const off = length ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length : Math.hypot(x - a[0], y - a[1])
    if (off > far) [far, at] = [off, i]
  }
  return far <= TOLERANCE ? [a, b] : [...simplify(points.slice(0, at + 1)).slice(0, -1), ...simplify(points.slice(at))]
}
/** @param {Point[]} points */
const path = points => `M${simplify(points).map(point => point.map(value => Math.round(value * 10) / 10).join(' ')).join('L')}`
/** @param {Point} point */
const inside = ([x, y]) => x > -MARGIN && x < MAP.width + MARGIN && y > -MARGIN && y < MAP.height + MARGIN

/** The parts of the lines within the frame. @param {string} name @param {string} [country] */
async function lines(name, country) {
  const out = []
  for (const { type, coordinates } of await shapes(name, country)) {
    for (const line of type === 'LineString' ? [coordinates] : coordinates) {
      /** @type {Point[]} */
      let run = []
      for (const [lon, lat] of line) {
        const point = project(lon, lat)
        if (inside(point)) { run.push(point); continue }
        if (run.length > 1) out.push(path(run))
        run = []
      }
      if (run.length > 1) out.push(path(run))
    }
  }
  return out.join('')
}
/** Cuts a ring at one side of the frame (Sutherland and Hodgman). @param {Point[]} ring @param {0 | 1} axis @param {number} limit @param {1 | -1} sign @returns {Point[]} */
function cut(ring, axis, limit, sign) {
  return ring.flatMap((point, i) => {
    const before = ring[(i + ring.length - 1) % ring.length]
    const [now, was] = [(point[axis] - limit) * sign <= 0, (before[axis] - limit) * sign <= 0]
    const share = (limit - before[axis]) / (point[axis] - before[axis])
    /** @type {Point} */
    const edge = [before[0] + (point[0] - before[0]) * share, before[1] + (point[1] - before[1]) * share]
    return now ? (was ? [point] : [edge, point]) : was ? [edge] : []
  })
}
async function land() {
  const out = []
  for (const { type, coordinates } of await shapes('ne_10m_land')) {
    for (const polygon of type === 'Polygon' ? [coordinates] : coordinates) {
      for (const ring of polygon) {
        /** @type {Point[]} */
        let points = ring.slice(0, -1).map((/** @type {Point} */ [lon, lat]) => project(lon, lat))
        points = cut(points, 0, MAP.width + MARGIN, 1)
        points = cut(points, 0, -MARGIN, -1)
        points = cut(points, 1, MAP.height + MARGIN, 1)
        points = cut(points, 1, -MARGIN, -1)
        if (points.length > 2) out.push(`${path([...points, points[0]])}Z`)
      }
    }
  }
  return out.join('')
}

const map = {
  land: await land(),
  rivers: await lines('ne_10m_rivers_lake_centerlines'),
  provinces: await lines('ne_10m_admin_1_states_provinces_lines', 'CHN'),
  borders: await lines('ne_10m_admin_0_boundary_lines_land'),
}
const text = `${JSON.stringify(map, null, 1)}\n`
writeFileSync(join(import.meta.dirname, '..', 'data', 'sawndip-map.json'), text)
console.log(`${text.length} characters`)
