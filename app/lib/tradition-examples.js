import { formatRccCode } from './rcc.js'

// Examples illustrate the question on each dashed line. A source can document
// one side of a comparison without establishing a historical connection.
/** @typedef {{form: string, paired?:string, components?:string[], reading?:string, cantonese?:string, gloss?:string, record?:number, image?:string}} Example */
/** @typedef {{a:string, b:string, kind:string, citation:string, url:string, shared?:string, supplement?:string, note?:string, examples:Example[]}} Comparison */

// Seven rows in 字統網 G方块壮字 contain U+30020. The wood form occurs twice.
// These are IDS catalogue entries. The spelling alone cannot identify a Latin donor.
export const componentForms = ['⿰𰀠老', '⿰老𰀠', '⿰木𰀠', '⿰纟𰀠', '⿺𨑚𰀠', '⿰吉𰀠']
const records = 'Glyph Atlas · 2026-12-16 · CC BY-SA 4.0'
export const unihan = 'https://www.unicode.org/cgi-bin/GetUnihanData.pl?codepoint='
// The source tables identify each pair. These entries explain the first form.
export const formSources = new Map([
  ['kanji-hiragana', { form:'あ', citation:'漢字ペディア「安」· 2026-12-16', url:'https://www.kanjipedia.jp/kanji/0000097800' }],
  ['kanji-katakana', { form:'ア', citation:'漢字ペディア「阿」· 2026-12-16', url:'https://www.kanjipedia.jp/kanji/0000002900' }],
  ['han-kanji', { form:'山', citation:'漢字ペディア「山」· 2026-12-16', url:'https://www.kanjipedia.jp/kanji/0002633600' }],
])
const kana = {
  citation: '川幡太一 (2017) · hentaigana.el 1.170817',
  url: 'https://github.com/kawabata/hentaigana/blob/29c07a4e479239cdc389409630f57d8a103f7270/hentaigana.el',
}

// The shared-record filter uses explicit Zhuang tags. A combined Bouyei
// grouping would hide some of the distinctions shown in these examples.
/** @param {string} a @param {string} b @param {string} shared @param {[number, string][]} forms @returns {Comparison} */
function catalogue(a, b, shared, forms) {
  const examples = forms.map(([record, form]) => ({ record, form }))
  return {
    a, b, shared, examples, kind: 'sameForm', note: 'tagsNote', citation: records,
    url: 'https://rare.glyphatlas.org/en/' + formatRccCode(examples[0].record),
  }
}

/** @type {Comparison[]} */
const comparisons = [
  {
    a: 'kanji', b: 'hiragana', kind: 'sourceForm', note: 'hiraganaNote', ...kana,
    examples: [{ paired: '安', form: 'あ' }, { paired: '以', form: 'い' }, { paired: '宇', form: 'う' }, { paired: '加', form: 'か' }],
  },
  {
    a: 'kanji', b: 'katakana', kind: 'sourceForm', note: 'katakanaNote',
    citation: '村橋究理基 · かな→ルーツ漢字変換 · 2026-12-16',
    url: 'https://www.ep.sci.hokudai.ac.jp/~mkuriki/app/kana2kanji.html',
    examples: [{ paired: '阿', form: 'ア' }, { paired: '伊', form: 'イ' }, { paired: '宇', form: 'ウ' }, { paired: '加', form: 'カ' }],
  },
  {
    a: 'kanji', b: 'hentaigana', kind: 'sourceForm', note: 'hentaiganaNote', ...kana,
    examples: [{ paired: '安', form: '𛀂' }, { paired: '以', form: '𛀆' }, { paired: '宇', form: '𛀊' }, { paired: '加', form: '𛀘' }],
  },
  {
    a: 'hanja', b: 'gugyeol', kind: 'abbreviation', note: 'gugyeolNote',
    citation: '김민수 (1995, 2025) · 한국민족문화대백과사전 · 약자',
    url: 'https://encykorea.aks.ac.kr/Article/E0035353',
    examples: [{ paired: '厓', form: '厂' }, { paired: '爲', form: '丷' }, { paired: '羅', form: '亽' }],
  },
  {
    a: 'hiragana', b: 'hentaigana', kind: 'correspondence', note: 'kanaPairNote', ...kana,
    examples: [{ paired: 'あ', form: '𛀃' }, { paired: 'い', form: '𛀇' }, { paired: 'う', form: '𛀋' }],
  },
  {
    a: 'han', b: 'nushu', kind: 'correspondence', note: 'nushuNote',
    supplement: 'https://www.unicode.org/Public/18.0.0/ucd/NushuSources.txt',
    citation: 'osfans et al. · MCPDict cc3e293 · Unicode 18.0 · kNSHU_Reading',
    url: 'https://github.com/osfans/MCPDict/blob/cc3e2932666fc0aff0d0b5d52751e75e5a2204bc/tools/tables/data/unicode_nushu_data.csv',
    examples: [{ paired: '人', form: '𛅳', reading: 'ie21' }, { paired: '一', form: '𛅰', reading: 'i5' }, { paired: '八', form: '𛅴', reading: 'poe5' }],
  },
  {
    a: 'han', b: 'kanji', kind: 'hanReadings', note: 'japaneseNote',
    citation: 'Unicode 18.0 · Unihan · kJapanese', url: unihan + '6728',
    examples: [{ form: '木', reading: 'ボク モク き こ' }, { form: '山', reading: 'サン セン やま' }, { form: '人', reading: 'ジン ニン ひと' }],
  },
  {
    a: 'han', b: 'hanja', kind: 'hanReadings', note: 'readingNote',
    citation: 'Unicode 18.0 · Unihan · kHangul', url: unihan + '6C34',
    examples: [{ form: '水', reading: '수' }, { form: '山', reading: '산' }, { form: '木', reading: '목' }],
  },
  {
    a: 'han', b: 'yue', kind: 'hanReadings', note: 'readingNote',
    citation: 'Unicode 18.0 · Unihan · kCantonese', url: unihan + '706B',
    examples: [{ form: '火', reading: 'fo2' }, { form: '山', reading: 'saan1' }, { form: '水', reading: 'seoi2' }],
  },
  {
    a: 'han', b: 'nom', kind: 'sameForm', note:'borrowedNom',
    citation: 'Nguyễn Quang Hồng (2014) · Tự Điển Chữ Nôm Dẫn Giải · 山 A1',
    url: 'https://nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Dan_Giai/Tu-Dien-Chu-Nom-Dan_Giai?nom=%E5%B1%B1&radicalNum=46&strokeCt=0&uiLang=vn',
    examples: [{ form: '山', reading: 'sơn', gloss: 'mountain' }],
  },
  {
    a: 'han', b: 'sawndip', kind: 'attestation', note: 'sawndipNote',
    citation: records, url: 'https://rare.glyphatlas.org/en/R+1040',
    examples: [{ form: '𣸤', reading: 'raengz', gloss: 'pool', record: 0x1040 }],
  },
  catalogue('nom', 'sawndip', 'zhuang-nom', [[0x028f, '⿰月答'], [0x1991, '⿰纟巠']]),
  catalogue('nom', 'miao', 'nom-miao', [[0x05cf, '⿰扌十']]),
  catalogue('nom', 'bouyei', 'nom-bouyei', [[0x05cf, '⿰扌十']]),
  catalogue('sawndip', 'miao', 'zhuang-miao', [[0x02ba, '⿰日列']]),
  catalogue('sawndip', 'yao', 'zhuang-yao', [[0x027b, '⿱父上'], [0x02a0, '⿱父下']]),
  catalogue('bouyei', 'maonan', 'bouyei-maonan', [[0x031d, '⿰勾鸟']]),
  catalogue('bouyei', 'miao', 'bouyei-miao', [[0x05d0, '⿰扌谷'], [0x05cf, '⿰扌十']]),
  catalogue('maonan', 'miao', 'maonan-miao', [[0x03b7, '⿺乙一']]),
  {
    a: 'yue', b: 'sawndip', kind: 'sameForm', note: 'sharedNote',
    citation: 'Zev Handel (2019) · Sinography · Bauer (2000), 244–248',
    url: 'https://asian.washington.edu/research/publications/sinography-borrowing-and-adaptation-chinese-script',
    examples: [{ form: '蛤', cantonese: 'gap³', reading: 'goep', gloss: 'frog' }, { form: '乜', cantonese: 'mat¹', reading: 'moed', gloss: 'ant' }],
  },
  {
    a: 'signs', b: 'sawndip', kind: 'resemblance', note: 'signNote',
    citation: 'Wang Yifan (2019) · L2/19-346 · 8, Table 5',
    url: 'https://www.unicode.org/L2/L2019/19346-gongche-policy.pdf#page=8',
    // Original glyphs from Table 5, PDF image objects 189 (stencil) and 184.
    examples: [{ form: '', reading: 'naengh', gloss: 'sit', image: 'naengh' },
      { form: '', reading: 'vuenh', gloss: 'exchange', image: 'vuenh' }],
  },
  {
    a: 'sawndip', b: 'maonan', kind: 'comparison', note: 'maonanOnly',
    citation: records, url: 'https://rare.glyphatlas.org/en/R+000F',
    examples: [{ form: '⿰乂也', reading: 'ta⁴¹', gloss: 'wifesFather', record: 0x000f }],
  },
  {
    a: 'latin', b: 'sawndip', kind: 'resemblance', note: 'caution',
    citation: '字統網 · G方块壮字 · 𰀠 U+30020',
    url: 'https://zi.tools/?secondary=character_set&set=G%E6%96%B9%E5%9D%97%E5%A3%AE%E5%AD%97',
    examples: componentForms.map(form => ({ form })),
  },
  {
    a: 'digits', b: 'sawndip', kind: 'comparison', note: 'valueNote',
    citation: 'Unicode 18.0 · Unihan · kZhuangNumeric · U+4E59',
    url: 'https://www.unicode.org/cgi-bin/GetUnihanData.pl?codepoint=4E59',
    examples: [{ form: '乙', reading: '1', gloss: 'number' }],
  },
]

// Connections discussed by NGWU YOH and 渚 on 13 December.
const sketch = new Set(['han-nom', 'han-sawndip', 'nom-sawndip', 'yue-sawndip',
  'signs-sawndip', 'sawndip-maonan', 'latin-sawndip', 'digits-sawndip'])
export const links = comparisons.map(row => {
  const key = row.a + '-' + row.b
  const proposed = row.kind === 'comparison' || row.kind === 'resemblance'
  const directed = row.kind === 'sourceForm' || row.kind === 'abbreviation'
  return { ...row, key, proposed, directed, sketch: sketch.has(key) }
})

/** @param {string} focus */
export function linksFor(focus) {
  if (!focus) return links
  return links.filter(row => row.key === focus || row.a === focus || row.b === focus)
}

/** @param {string} focus */
export function selectedLink(focus) {
  return links.find(row => row.key === focus)
}
