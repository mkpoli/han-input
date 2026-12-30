/**
 * Pure helpers for the 《經典釋文》反切家籍貫 interactive map and author readings view.
 */

/** @typedef {'north' | 'wu' | 'qiao' | 'unknown'} AuthorCategory */
/** @typedef {'all' | 'fq' | 'zy'} ReadingKindFilter */

/**
 * @typedef {{
 *   c: string,
 *   v: string,
 *   h: string,
 *   r: string,
 *   k: 'fq' | 'zy',
 *   n: string,
 * }} ShiwenReading
 */

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   cat: AuthorCategory,
 *   era: string,
 *   origin: string,
 *   qiao?: string,
 *   source: string,
 *   totalReadings: number,
 *   fqCount: number,
 *   zyCount: number,
 *   readings: ShiwenReading[],
 *   mx?: number,
 *   my?: number,
 *   dx?: number,
 *   dy?: number,
 *   anc?: 'start' | 'middle' | 'end',
 *   ix?: number,
 *   iy?: number,
 *   qmx?: number,
 *   qmy?: number,
 *   qix?: number,
 *   qiy?: number,
 *   groupWith?: string,
 * }} ShiwenAuthor
 */

/**
 * @typedef {{
 *   edition: {
 *     title: string,
 *     sourceUrl: string,
 *     volumes: string[],
 *     volumeCount: number,
 *     totalExtracted: number,
 *   },
 *   map: {
 *     main: { w: number, h: number, insetBox: [number, number, number, number], land: string[], lakes: string[], rivers: string[] },
 *     inset: { w: number, h: number, land: string[], lakes: string[], rivers: string[] },
 *   },
 *   authors: ShiwenAuthor[],
 * }} ShiwenDataset
 */

export const CATEGORIES = /** @type {const} */ (['north', 'wu', 'qiao', 'unknown'])

/**
 * Filter authors by category (`all` or one of `CATEGORIES`).
 * @param {ShiwenAuthor[]} authors
 * @param {'all' | AuthorCategory} category
 * @returns {ShiwenAuthor[]}
 */
export function filterAuthors(authors, category) {
  if (category === 'all') return authors
  return authors.filter(a => a.cat === category)
}

/**
 * Filter a single author's readings by kind (`all` | `fq` | `zy`), classic (`all` or classic name), and text query.
 * @param {ShiwenReading[]} readings
 * @param {ReadingKindFilter} kind
 * @param {string} classic
 * @param {string} query
 * @returns {ShiwenReading[]}
 */
export function filterReadings(readings, kind, classic, query) {
  const q = query.trim()
  return readings.filter(item => {
    if (kind !== 'all' && item.k !== kind) return false
    if (classic !== 'all' && item.c !== classic) return false
    if (q && !item.h.includes(q) && !item.r.includes(q) && !item.n.includes(q)) return false
    return true
  })
}

/**
 * Distinct classics present in an author's readings, in document order.
 * @param {ShiwenReading[]} readings
 * @returns {string[]}
 */
export function classicsOf(readings) {
  return [...new Set(readings.map(r => r.c))]
}

/**
 * Curved quadratic Bezier SVG path from (x1, y1) to (x2, y2) for 僑人 migration arcs.
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @param {number} sign
 * @returns {string}
 */
export function migrationArc(x1, y1, x2, y2, sign = 1) {
  const mx = (x1 + x2) / 2
  const my = (y1 + y2) / 2
  const vx = x2 - x1
  const vy = y2 - y1
  const dist = Math.hypot(vx, vy) || 1
  const bend = 0.14 * dist * sign
  const cx = mx - (vy / dist) * bend
  const cy = my + (vx / dist) * bend
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`
}
