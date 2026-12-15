// Examples illustrate the question on each dashed line. A source can document
// one side of a comparison without establishing a historical connection.
/** @typedef {{form: string, reading?:string, cantonese?:string, gloss?:string, record?:number, image?:string}} Example */
/** @typedef {{a:string, b:string, kind:string, citation:string, url:string, note?:string, examples:Example[]}} Comparison */

// Seven rows in 字統網 G方块壮字 contain U+30020. The wood form occurs twice.
// These are IDS catalogue entries. The spelling alone cannot identify a Latin donor.
export const componentForms = ['⿰𰀠老', '⿰老𰀠', '⿰木𰀠', '⿰纟𰀠', '⿺𨑚𰀠', '⿰吉𰀠']
const records = 'Glyph Atlas · 2026-12-15 · CC BY-SA 4.0'
/** @type {Comparison[]} */
const comparisons = [
  {
    a: 'han', b: 'nom', kind: 'sameForm',
    citation: 'Nguyễn Quang Hồng (2014) · Tự Điển Chữ Nôm Dẫn Giải · 山 A1',
    url: 'https://nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Dan_Giai/Tu-Dien-Chu-Nom-Dan_Giai?nom=%E5%B1%B1&radicalNum=46&strokeCt=0&uiLang=vn',
    examples: [{ form: '山', reading: 'sơn', gloss: 'mountain' }],
  },
  {
    a: 'han', b: 'sawndip', kind: 'sameForm',
    citation: records, url: 'https://rare.glyphatlas.org/en/R+1040',
    examples: [{ form: '𣸤', reading: 'raengz', gloss: 'pool', record: 0x1040 }],
  },
  {
    a: 'nom', b: 'sawndip', kind: 'sameForm',
    citation: records, url: 'https://rare.glyphatlas.org/en/R+028F',
    examples: [{ form: '⿰月答', record: 0x028f }, { form: '⿰纟巠', record: 0x1991 }],
  },
  {
    a: 'yue', b: 'sawndip', kind: 'sameForm',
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
    examples: [{ form: '⿰乂也', reading: 'ta⁴¹', gloss: 'fatherInLaw', record: 0x000f }],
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

export const links = comparisons.map(row => ({ ...row, key: row.a + '-' + row.b }))

/** @param {string} focus */
export function linksFor(focus) {
  if (!focus) return links
  return links.filter(row => row.key === focus || row.a === focus || row.b === focus)
}
