import { isHan } from './fold.js'

export const revision = 'bddc96d41bef78427ed0e034e9f7e31d71fd1b92'
export const ROLE_SOURCE = {
  id: 'makemeahanzi', name: 'Make Me a Hanzi · dictionary.txt',
  url: 'https://github.com/skishore/makemeahanzi/tree/' + revision,
  licence: 'LGPL-3.0-or-later', attribution: 'skishore and contributors · Unihan, CJKlib',
  version: '2026-03-08',
}

// The {{Han compound}} analyses of English Wiktionary's Chữ Nôm and Sawndip entries.
export const WIKTIONARY_ROLES = {
  id: 'wiktionary', name: 'English Wiktionary · Han compound',
  url: 'https://kaikki.org/dictionary/rawdata.html',
  licence: 'CC BY-SA 4.0 and GFDL', attribution: 'Wiktionary contributors, through wiktextract',
  version: '2026-11-04',
}

// Sources that name the parts themselves. Every other analysis is inferred.
export const explicitRoles = new Set([ROLE_SOURCE.id, WIKTIONARY_ROLES.id])

// Literal readings only. Telex input codes and general Sino-Vietnamese
// readings cannot identify a Nôm reading.
export const tables = {
  zhuang: ['sawndip', 'sawndip-wiktionary'],
  nom: ['nom-standard', 'nom-wiktionary', 'nom-unihan'],
  bouyei: ['bouyei'],
  yue: ['cantonese', 'jyutping'],
}
export const languages = { zhuang:'za', nom:'vi', bouyei:'pcc', yue:'yue' }

// This order also determines which table is cited when several match.
export const traditions = /** @type {const} */ (['zhuang','nom','bouyei','yue'])
export const readingLanguages = new Map(traditions.flatMap(key =>
  tables[key].map(id => /** @type {const} */ ([id, languages[key]]))
))

/** Two distinct Han components in a simple, non-overlapping description.
 * @param {string} ids */
export function binaryParts(ids) {
  const [op,a,b,...extra] = [...ids]
  if (extra.length || !'⿰⿱⿴⿵⿶⿷⿸⿹⿺⿼⿽'.includes(op) || !a || !b || a === b || !isHan(a) || !isHan(b)) return []
  return [a,b]
}
