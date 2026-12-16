import { selectedLink } from './tradition-examples.js'

// Each comparison keeps its network key for navigation. Only source forms
// describe the direction of change between individual characters.
const handel = {
  citation: 'Zev Handel (2019) · Sinography',
  url: 'https://asian.washington.edu/research/publications/sinography-borrowing-and-adaptation-chinese-script',
}
const unicode = 'https://www.unicode.org/versions/Unicode18.0.0/core-spec/chapter-18/'
const han = { citation: 'Unicode Consortium (2026) · Unicode 18.0 §18.1', url: unicode }
const kana = {
  citation: '吉田敬（令和4年度）『現代日本語表記の機能に関する考察』第1章',
  url: 'https://nihon-u.repo.nii.ac.jp/record/2002081/files/Yoshida-Takashi-3.pdf#page=10',
}

/** @param {string} key @param {string} relation @param {typeof handel} reference */
function comparison(key, relation, reference) {
  const row = selectedLink(key)
  if (!row) throw new Error('Missing tradition comparison ' + key)
  return { ...row, a: row.kind === 'sourceForm' ? 'manyogana' : row.a, relation, reference }
}

/** @param {string} key @param {string} language */
function reading(key, language) {
  const row = comparison(key, 'hanReadings', han)
  const sample = row.examples.find(example => example.form === '山')
  if (!sample?.reading) throw new Error('Missing reading of 山 for ' + key)
  return { ...row, language, sample, examples: [sample, ...row.examples.filter(item => item !== sample)] }
}

export const readings = [
  reading('han-hanja', 'koreanReading'),
  reading('han-kanji', 'japaneseReading'),
  reading('han-yue', 'cantoneseReading'),
]

export const hiragana = comparison('kanji-hiragana', 'manyogana', kana)
export const variants = comparison('kanji-hentaigana', 'variantKana', {
  citation: 'Unicode Consortium (2026) · Unicode 18.0 §18.4.5',
  url: unicode,
})
export const katakana = comparison('kanji-katakana', 'manyogana', kana)
/** @type {ReturnType<typeof comparison>[]} */
export const extensions = [
  {
    ...comparison('han-nom', 'extended', handel),
    kind: 'extended',
    citation: 'Nguyễn Quang Hồng (2014) · Tự Điển Chữ Nôm Dẫn Giải · 𡗶 E1',
    url: 'https://www.nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Dan_Giai/Tu-Dien-Chu-Nom-Dan_Giai?nom=%F0%A1%97%B6&radicalNum=37&strokeCt=4&uiLang=en',
    examples: [{ form: '𡗶', reading: 'trời' }],
  },
  comparison('han-sawndip', 'extended', handel),
]
export const nushu = comparison('han-nushu', 'hanInfluence', {
  citation: 'Unicode Consortium (2026) · Unicode 18.0 §18.8',
  url: unicode,
})
export const lineage = [...readings, hiragana, variants, katakana, ...extensions, nushu]

/** @param {string} focus */
export function supportsLineage(focus) {
  return lineage.some(row => row.key === focus || row.a === focus || row.b === focus)
}

/** @param {string} focus */
export function lineageFor(focus) {
  return focus ? lineage.filter(row => row.key === focus || row.a === focus || row.b === focus) : lineage
}

/** @param {string} key */
export function treeLabel(key) {
  if (key === 'han') return 'hanScript'
  return readings.find(row => row.b === key)?.language ?? key
}
