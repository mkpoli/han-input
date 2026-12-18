// Analyses that the reading tables cannot supply, in the roles.tsv.gz row
// layout: character, semantic part, phonetic part, evidence, IDS, reading
// language, readings. Each row is an editorial claim; docs/materials.md cites it.
// Kept out of src/ so that adding a row does not invalidate the built data.
export const CURATED = 'curated'
export const CURATED_DOCS = 'https://github.com/mkpoli/han-input/blob/main/docs/materials.md#curated-analyses'

export const curatedRoles = [
  ['𲵗','移','𡗶',CURATED,'⿰移𡗶','vi','dời'],
]

const byChar = new Map(curatedRoles.map(row => [row[0], row]))

/** Built role rows, with a curated row replacing any built analysis of the same character.
 * @param {string[][]} rows */
export const withCuratedRoles = rows => [...rows.filter(row => !byChar.has(row[0])), ...curatedRoles]

/** A curated analysis in the character-shard `:roles` layout.
 * @param {string} char @returns {string[] | undefined} */
export const curatedCardRoles = char => byChar.get(char)?.slice(1, 5)

/** Add curated readings in one language to a series reading index.
 * @param {Map<string,Set<string>>} index @param {string} language */
export function addCuratedReadings(index, language) {
  for (const [char,,,,,lang,values] of curatedRoles) {
    if (lang !== language) continue
    let readings = index.get(char)
    if (!readings) index.set(char, readings = new Set())
    for (const value of values.split(' ')) readings.add(value)
  }
  return index
}
