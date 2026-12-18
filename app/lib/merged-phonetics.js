// Phonetic components filed under another component's series. Each pair is an
// editorial grouping; docs/materials.md cites the source.
// Kept out of src/ so that adding a pair does not invalidate the built data.
export const mergedPhonetics = new Map([
  ['𪟽','𠤕'],['𱢒','曩'],['𱤽','歷'],['𭁈','與'],['𪜀','羅'],['𱺵','羅'],
  ['𱽐','葻'],['𱑏','舉'],['𲋄','風'],['𠬠','𠬛'],['𬢱','議'],
  ['𦥷','興'],['𡆫','圍'],
])

/** The component a phonetic series is filed under.
 * @param {string} part */
export const seriesHead = part => mergedPhonetics.get(part) ?? part
