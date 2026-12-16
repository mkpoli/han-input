import { links } from './tradition-examples.js'
import { categories, lineage, treeLabel } from './tradition-lineage.js'
import { formatRccCode } from './rcc.js'

// The tree covers shared comparisons in more detail. In particular, the
// network's 山 (sơn) appears in the readings section of the tree.
const covered = new Set(lineage.map(row => row.key))
const groups = new Map(categories.flatMap(({title, rows}) => rows.map(row => [row.key, title])))
export const categoryKeys = [...categories.map(group => group.title), 'proposals']
export const catalogue = [
  ...lineage.map(row => ({ row, category:groups.get(row.key), view:'genealogy', title:[treeLabel(row.b)] })),
  ...links.filter(row => !covered.has(row.key)).map(row => ({ row, category:'proposals', view:'proposals', title:[row.a, row.b] })),
]

/** @param {{b:string,kind:string}} item */
export function exampleKind(item) {
  if (item.kind !== 'sourceForm') return item.kind
  return item.b === 'hiragana' ? 'cursive' : item.b === 'katakana' ? 'partial' : 'variantKana'
}

/** @param {string} text */
const fold = text => text.normalize('NFKD').replace(/[\u0300-\u036f]/gu, '').toLowerCase().replaceAll('đ', 'd')

/** @param {(key:string) => string[]} labels */
export function indexTraditions(labels) {
  const index = catalogue.map(item => {
    const { row, title } = item
    const terms = [...title, row.a, row.b, exampleKind(row)].flatMap(labels)
    for (const example of row.examples) {
      terms.push(example.form, example.reading ?? '', example.paired ?? '', example.cantonese ?? '', ...(example.components ?? []))
      if (example.record) terms.push(formatRccCode(example.record))
      if (example.gloss) terms.push(...labels(example.gloss))
    }
    return { item, text:fold(terms.join(' ')) }
  })
  return (/** @type {string} */ query, category = '') => {
    const words = fold(query).trim().split(/\s+/u)
    return index.filter(entry => (!category || entry.item.category === category) && words.every(word => entry.text.includes(word))).map(entry => entry.item)
  }
}

/** @param {string} key @param {string} filter */
export function listQuery(key, filter, category = '') {
  const base = category ? 'category:' + category : 'list'
  return filter ? base + ':' + key + ':' + filter : key ? base + ':' + key : base
}

// Source sets include their IDS records. Reading tables are indexed by code
// and can list one character under several readings.
/** @type {Map<string, {sets?:string[], method?:string}>} */
export const inventories = new Map([
  ['kanji', { method:'japanese' }],
  ['hanja', { method:'hangul' }],
  ['yue', { method:'cantonese' }],
  ['vietnamese', { method:'vietnamese' }],
  ['kokuji', { sets:['dialect_kokuji', 'jk'] }],
  ['gukja', { sets:['dialect_gukja'] }],
  ['hiragana', { sets:['block_hiragana'] }],
  ['katakana', { sets:['block_katakana', 'block_katakana_phonetic_extensions'] }],
  ['hentaigana', { method:'hentaigana-by-kana' }],
  ['nushu', { sets:['block_nushu'] }],
  ['nom', { method:'nom-hannom' }],
  ['sawndip', { sets:['gz'], method:'sawndip' }],
  ['tay', { method:'tay-nom' }],
  ['bouyei', { sets:['bouyei'], method:'bouyei' }],
])
