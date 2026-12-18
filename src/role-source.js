import { isHan } from './fold.js'

export const revision = 'bddc96d41bef78427ed0e034e9f7e31d71fd1b92'
export const ROLE_SOURCE = {
  id: 'makemeahanzi', name: 'Make Me a Hanzi · dictionary.txt',
  url: 'https://github.com/skishore/makemeahanzi/tree/' + revision,
  licence: 'LGPL-3.0-or-later', attribution: 'skishore and contributors · Unihan, CJKlib',
  version: '2026-03-08',
}

// Literal readings only. Telex input codes and general Sino-Vietnamese
// readings cannot identify a Nôm reading.
export const tables = {
  zhuang: ['sawndip', 'sawndip-wiktionary'],
  nom: ['nom-standard', 'nom-wiktionary'],
  bouyei: ['bouyei'],
}
export const languages = { zhuang:'za', nom:'vi', bouyei:'pcc' }

// This order also determines which table is cited when several match.
export const traditions = /** @type {const} */ (['zhuang','nom','bouyei'])
export const readingLanguages = new Map(traditions.flatMap(key =>
  tables[key].map(id => /** @type {const} */ ([id, languages[key]]))
))

// Phonetic components filed under another component's series. Each pair is an
// editorial grouping; docs/materials.md cites the source.
export const mergedPhonetics = new Map([
  ['𪟽','𠤕'],['𱢒','曩'],['𱤽','歷'],['𭁈','與'],['𪜀','羅'],['𱺵','羅'],
  ['𱽐','葻'],['𱑏','舉'],['𲋄','風'],['𠬠','𠬛'],['𬢱','議'],
  ['𦥷','興'],['𡆫','圍'],
])

/** The component a phonetic series is filed under.
 * @param {string} part */
export const seriesHead = part => mergedPhonetics.get(part) ?? part

/** Two distinct Han components in a simple, non-overlapping description.
 * @param {string} ids */
export function binaryParts(ids) {
  const [op,a,b,...extra] = [...ids]
  if (extra.length || !'⿰⿱⿴⿵⿶⿷⿸⿹⿺⿼⿽'.includes(op) || !a || !b || a === b || !isHan(a) || !isHan(b)) return []
  return [a,b]
}
