import { links, selectedLink } from './tradition-examples.js'

// Script-level relationships need their own sources. Character readings and
// shared catalogue tags describe the examples, not the direction of descent.
const handel = {
  citation: 'Zev Handel (2019) · Sinography',
  url: 'https://asian.washington.edu/research/publications/sinography-borrowing-and-adaptation-chinese-script',
}
const adaptations = new Map([
  ['han-kanji', handel],
  ['han-hanja', handel],
  ['han-nom', handel],
  ['han-sawndip', handel],
  ['han-yue', {
    citation: 'Don Snow (2004) · Cantonese as Written Language',
    url: 'https://hkupress.hku.hk/Subject/language?order=DESC&product_id=1221&sort=p.price',
  }],
  ['han-nushu', {
    citation: 'Unicode Consortium (2024) · Unicode 16.0 §18.8',
    url: 'https://www.unicode.org/versions/Unicode16.0.0/core-spec/chapter-18/',
  }],
])

// For kana, the cited source-character tables already give the direction.
const direct = [...adaptations].map(([key, reference]) => {
  const row = selectedLink(key)
  if (!row) throw new Error('Missing tradition comparison ' + key)
  return { ...row, reference }
})
export const lineage = [
  ...direct,
  ...links.filter(row => row.kind === 'sourceForm').map(row => ({ ...row, reference: undefined })),
]

/** @param {string} focus */
export function supportsLineage(focus) {
  return lineage.some(row => row.key === focus || row.a === focus || row.b === focus)
}

/** @param {string} focus */
export function lineageFor(focus) {
  return focus ? lineage.filter(row => row.key === focus || row.a === focus || row.b === focus) : lineage
}
