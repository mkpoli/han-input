import { catalogueForms, korean, northern, notation, vernaculars } from './tradition-branches.js'
import { selectedLink } from './tradition-examples.js'

// Keep the network key for navigation. A different source in the tree
// identifies the writing practice or shared script behind the examples.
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

/** @param {string} key @param {string} relation @param {typeof handel} reference @param {string} [source] */
function comparison(key, relation, reference, source) {
  const row = selectedLink(key)
  if (!row) throw new Error('Missing tradition comparison ' + key)
  return { ...row, a: source ?? row.a, relation, reference }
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
  { ...reading('han-nom', 'vietnameseReading'), key:'han-vietnamese', b:'vietnamese', kind:'hanReadings', network:'han-nom' },
]

// These are individual character formations within Han. They have no
// separate script nodes or edges in the network.
const features = { a:'han', kind:'formation', relation:'formation', proposed:false, sketch:false, directed:false }
/** @type {Array<ReturnType<typeof comparison> & {network:string}>} */
export const coinages = [
  {
    ...features, key:'kokuji', b:'kokuji', network:'kanji', note:'kokujiNote',
    examples:[{form:'峠', components:['山','上','下'], reading:'とうげ', gloss:'pass'}],
    citation:'日本漢字能力検定協会 · 漢字ペディア「峠」· 2026-12-16',
    url:'https://www.kanjipedia.jp/kanji/0005290100',
    reference:han,
  },
  {
    ...features, key:'gukja', b:'gukja', network:'hanja', note:'gukjaNote',
    examples:[{form:'畓', components:['水','田'], reading:'답', gloss:'paddy'}],
    citation:'이경원 (2010) · 비교문화연구 21 · 222, 주 14',
    url:'https://journal.kci.go.kr/ccs/archive/articlePdf?artiId=ART001514236#page=10',
    reference:{ citation:'이용주 (1995, 2024) · 한국민족문화대백과사전 · 한자어', url:'https://encykorea.aks.ac.kr/Article/E0061930' },
  },
]

/** @param {string} key */
export function networkFocus(key) {
  if (key === 'manyogana') return 'kanji'
  const row = [...readings, ...coinages, ...branches].find(row => row.key === key || row.b === key)
  return row && 'network' in row ? row.network : key
}

export const hiragana = comparison('kanji-hiragana', 'manyogana', kana, 'manyogana')
export const variants = comparison('kanji-hentaigana', 'variantKana', {
  citation: 'Unicode Consortium (2026) · Unicode 18.0 §18.4.5',
  url: unicode,
}, 'manyogana')
export const katakana = comparison('kanji-katakana', 'manyogana', kana, 'manyogana')
export const gugyeol = comparison('hanja-gugyeol', 'glossing', {
  citation: '남풍현 (1995, 2024) · 한국민족문화대백과사전 · 구결',
  url: 'https://encykorea.aks.ac.kr/Article/E0005629',
}, 'han')
/** @type {ReturnType<typeof comparison>[]} */
export const extensions = [
  {
    ...comparison('han-nom', 'extended', handel),
    kind: 'formation', note: 'nomNote',
    citation: 'Nguyễn Quang Hồng (2014) · Tự Điển Chữ Nôm Dẫn Giải · 𡗶 E1',
    url: 'https://www.nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Dan_Giai/Tu-Dien-Chu-Nom-Dan_Giai?nom=%F0%A1%97%B6&radicalNum=37&strokeCt=4&uiLang=en',
    examples: [{ form: '𡗶', components:['天','上'], reading: 'trời', gloss:'sky' }],
  },
  comparison('han-sawndip', 'extended', handel),
]
export const nushu = comparison('han-nushu', 'hanInfluence', {
  citation: 'Unicode Consortium (2026) · Unicode 18.0 §18.8',
  url: unicode,
})
export const branches = [...korean, ...vernaculars, ...catalogueForms, ...northern, ...notation]
export const lineage = [...readings, ...coinages, hiragana, variants, katakana, gugyeol, ...extensions, ...branches, nushu]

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
  if (key === 'hanja') return 'koreanTitle'
  if (key === 'kanji') return 'japaneseTitle'
  if (key === 'yue') return 'cantoneseTitle'
  if (key === 'vietnamese') return 'vietnameseTitle'
  return key
}

/** @type {Array<Array<{title:string, rows:Array<typeof hiragana>, paired?:boolean}>>} */
export const columns = [
  [
    { title:'manyogana', rows:[hiragana, katakana] },
    { title:'koreanWriting', rows:[...korean, gugyeol] },
    { title:'notation', rows:notation.filter(row => row.a === 'han') },
    { title:'hanInfluence', rows:[nushu] },
  ],
  [
    { title:'southern', rows:[...extensions, ...vernaculars], paired:true },
    { title:'squareForms', rows:catalogueForms, paired:true },
    { title:'northern', rows:northern },
  ],
]
export const child = new Map([[hiragana.b, variants]])
for (const row of notation) if (row.a !== 'han') child.set(row.a, row)

// The same branches drive the diagram and its category links, including nested forms.
export const categories = [
  { title:'regional', rows:readings },
  { title:'formation', rows:coinages },
  ...columns.flat().map(({title, rows}) => ({
    title, rows:rows.flatMap(row => {
      const nested = child.get(row.b)
      return nested ? [row, nested] : [row]
    }),
  })),
]
