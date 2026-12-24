import { seriesDescendants } from '../app/lib/series-links.js'

/** Levels of the phonetics a fixture names, without those only 《集韻聲系》 links.
 * @param {import('../app/lib/roles.js').Entry[]} rows
 * @param {import('../app/lib/series.js').Filters} filters */
export function ownLevels(rows, filters) {
  const named = new Set([filters.phonetic, ...rows.flatMap(row => [row.mappedChar, ...row.composition?.parts.map(part => part.part) ?? []])])
  return new Map([...seriesDescendants(rows, filters)].filter(([part]) => named.has(part)))
}
