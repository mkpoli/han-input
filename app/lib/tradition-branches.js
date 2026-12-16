import { formatRccCode } from './rcc.js'

// Each branch illustrates one documented practice. Only explicit source forms
// get an arrow. A shared reading, component or layout cannot establish descent.
/** @typedef {{citation:string, url:string}} Source */
/** @typedef {import('./tradition-examples.js').Example} Example */

/** @param {string} citation @param {string} url */
const source = (citation, url) => ({ citation, url })

/**
 * @param {string} b
 * @param {string} kind
 * @param {Example[]} examples
 * @param {Source} evidence
 * @param {Source} [reference]
 * @param {string} [a]
 * @param {string} [network]
 * @returns {import('./tradition-examples.js').Comparison & {key:string, directed:boolean, proposed:boolean, sketch:boolean, relation:string, reference:Source, network:string}}
 */
function branch(b, kind, examples, evidence, reference = evidence, a = 'han', network = 'han') {
  return {
    key: a + '-' + b, a, b, kind, examples, relation: kind, note: b + 'Note',
    proposed: false, sketch: false, directed: kind === 'phoneticSigns' && a === 'han',
    ...evidence, reference, network,
  }
}

const unicode = 'https://www.unicode.org/versions/Unicode18.0.0/core-spec/chapter-18/'
const ucd = 'https://www.unicode.org/Public/18.0.0/ucd/'
const aks = 'https://encykorea.aks.ac.kr/Article/'

export const korean = [
  branch('idu', 'particles', [{form:'乙', reading:'을'}],
    source('남풍현 (1995, 2022) · 한국민족문화대백과사전 · 이두', aks + 'E0044081')),
  branch('hyangchal', 'meaningUse', [{form:'春', reading:'봄', gloss:'spring'}],
    source('남풍현 (1995, 2026) · 한국민족문화대백과사전 · 향찰', aks + 'E0062985')),
]

const holm = source('David Holm (2021) · 985–986 · Table 2', 'https://doi.org/10.1515/9783110753301-047')
export const vernaculars = [
  branch('tay', 'soundUse', [
    {form:'刀', reading:'đao', gloss:'star'}, {form:'根', reading:'căn', gloss:'together'}, {form:'按', reading:'án', gloss:'countVerb'},
  ], source('Nguyễn Minh Tuân (2004) · Tạp chí Hán Nôm 3 · II.1', 'https://hannom.vass.gov.vn/web/tchn/DATA1/0403v.htm')),
  branch('bai', 'spellings', [...'朽小史使始'].map(form => ({form, gloss:'smallWord'})),
    source('富田美智江（2018）『流経法学』18（1）27頁', 'https://rku.repo.nii.ac.jp/record/7015/files/hougaku_1801_21_45.pdf#page=7')),
  branch('nung', 'attestation', [{form:'年', gloss:'yearWord'}, {form:'打', gloss:'hitVerb'}], holm),
  branch('ngan', 'attestation', [{form:'百', reading:'pác', gloss:'mouth'}], holm),
  branch('kimmun', 'variantsByUse', [
    {form:'山', reading:'kim', gloss:'vernacular'}, {form:'山', reading:'θin', gloss:'literary'}, {form:'山', reading:'θan', gloss:'ritualReading'},
  ], source('Jacob Cawthorne (2024) · Kim Mun Letters · 161, Table 1, n. 39',
    'https://www.degruyterbrill.com/document/doi/10.1515/9783111382746-007/pdf#page=13')),
]

// Catalogue tags attest a spelling. The components describe its visible layout.
/** @param {string} id @param {Example[]} examples */
function recordBranch(id, examples) {
  const first = examples[0].record
  if (!first) throw new Error('Missing catalogue record for ' + id)
  const entry = source('Glyph Atlas · 2026-12-16 · CC BY-SA 4.0', 'https://rare.glyphatlas.org/en/' + formatRccCode(first))
  return branch(id, 'catalogueForms', examples, entry, entry, 'han', id)
}
export const catalogueForms = [
  recordBranch('maonan', [{record:0x000f, form:'⿰乂也', components:['乂','也'], reading:'ta⁴¹', gloss:'wifesFather'}]),
  recordBranch('bouyei', [{record:0x031d, form:'⿰勾鸟', components:['勾','鸟']}]),
  recordBranch('miao', [{record:0x02ba, form:'⿰日列', components:['日','列']}]),
  recordBranch('yao', [
    {record:0x027b, form:'⿱父上', components:['父','上']}, {record:0x02a0, form:'⿱父下', components:['父','下']},
  ]),
]

export const northern = [
  branch('khitanLarge', 'borrowedSign', [{form:'囯', gloss:'country'}],
    source('Andrew West & Viacheslav Zaytsev (2014) · N4559 §2 · #0888', 'https://www.unicode.org/L2/L2014/14233-n4559.pdf#page=1')),
  branch('jurchen', 'borrowedSign', [{paired:'一', form:'𙁉', reading:'əmu'}],
    source('Unicode Consortium (2026) · JurchenSources · U+19049', ucd + 'JurchenSources.txt'),
    source('Andrew West (2023) · N5207 §1 · 2', 'https://www.unicode.org/wg2/docs/n5207-Jurchen.pdf#page=2')),
  branch('khitanSmall', 'lookalike', [{paired:'火', form:'𘱪'}],
    source('A. West · Khitan Linear · U+18C6A · 2026-12-16', 'https://babelstone.co.uk/Fonts/KhitanLinear.html'),
    source('West, Zaytsev & Everson (2016) · N4725 §4 · 14', 'https://www.unicode.org/L2/L2016/16113-n4725-khitan-small-script.pdf#page=14')),
  branch('tangut', 'graphicModel', [{paired:'一', form:'𘈩'}],
    source('Unicode Consortium (2026) · TangutSources · U+18229', ucd + 'TangutSources.txt'),
    source('Richard Cook (2007) · N3307 · 3', 'https://www.unicode.org/L2/L2007/07289-tangut-bkgnd.pdf#page=3')),
]

export const notation = [
  branch('bopomofo', 'phoneticSigns', [{paired:'勹', form:'ㄅ'}, {paired:'攴', form:'ㄆ'}, {paired:'匚', form:'ㄈ'}],
    source('孫劍秋（2014）《識字教學策略與方法》44頁', 'https://www.anjcs.org/sunfolder/wordrecong8.pdf#page=44'),
    source('Unicode Consortium (2026) · Unicode 18.0 §18.3', unicode)),
  branch('bopomofoExt', 'phoneticSigns', [...'ㆠㆡㆢㆣ'].map(form => ({form})),
    source('Unicode Consortium · Bopomofo Extended · U+31A0–31A3', 'https://www.unicode.org/charts/PDF/U31A0.pdf#page=2'),
    source('Unicode Consortium (2026) · Unicode 18.0 §18.3', unicode), 'bopomofo'),
  branch('kanbun', 'readingOrder', [{paired:'一', form:'㆒'}, {paired:'二', form:'㆓'}, {paired:'三', form:'㆔'}],
    source('Unicode Consortium · Kanbun · U+3192–3194', 'https://www.unicode.org/charts/PDF/U3190.pdf#page=2'),
    source('Unicode Consortium (2026) · Unicode 18.0 §18.1.12', unicode)),
  branch('gongche', 'pitch', [{form:'上', reading:'Do'}, {form:'尺', reading:'Re'}, {form:'工', reading:'Mi'}],
    source('教育部《臺灣台語常用詞辭典》「上尺工」· 2026-12-16', 'https://sutian.moe.edu.tw/zh-hant/siannuntiau/un/iang/_/siang7/%E4%B8%8A/')),
]
