import { links } from './tradition-examples.js'
import { lineage, treeLabel } from './tradition-lineage.js'
import { formatRccCode } from './rcc.js'

// The tree covers shared comparisons in more detail. In particular, the
// network's 山 (sơn) appears in the readings section of the tree.
const covered = new Set(lineage.map(row => row.key))
export const catalogue = [
  ...lineage.map(row => ({ row, view:'genealogy', title:[treeLabel(row.b)] })),
  ...links.filter(row => !covered.has(row.key)).map(row => ({ row, view:'proposals', title:[row.a, row.b] })),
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
  return (/** @type {string} */ query) => {
    const words = fold(query).trim().split(/\s+/u)
    return index.filter(entry => words.every(word => entry.text.includes(word))).map(entry => entry.item)
  }
}

/** @param {string} key @param {string} filter */
export function listQuery(key, filter) {
  return filter ? 'list:' + key + ':' + filter : key ? 'list:' + key : 'list'
}
