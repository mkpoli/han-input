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
