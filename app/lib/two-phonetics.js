// Characters in which a named source gives two parts as phonetic (兩聲字, 皆聲).
// Each stands in both series. Readings are kMandarin of Unihan 18.0.0, for characters the built rows lack.
// docs/materials.md has the wording and pages of the sources.
export const TWO_PHONETICS = 'two-phonetics'

/** @typedef {{ char:string, reading:string, ids:string, phonetics:[string,string], semantic:string[], source:string, uncertain?:true }} TwoPhonetics */

const SHUOWEN = '《說文解字》'
const DUAN = '段玉裁《說文解字注》'
const QIU = '裘錫圭《文字學概要》（萬卷樓，1995），131頁'

/** @type {readonly TwoPhonetics[]} */
export const twoPhonetics = [
  { char:'竊', reading:'qiè', ids:'⿱穴⿰釆⿳⺊𠔿禸', phonetics:['禼','廿'], semantic:['穴','米'], source:SHUOWEN },
  { char:'𥩓', reading:'', ids:'⿱穴⿱龷⿰米⿳⺊𠔿冋', phonetics:['禼','廿'], semantic:['穴','米'], source:SHUOWEN },
  { char:'䪢', reading:'', ids:'⿰𠂔⿱次韭', phonetics:['次','𠂔'], semantic:['韭'], source:SHUOWEN },
  { char:'與', reading:'yǔ', ids:'⿶𲻋与', phonetics:['舁','与'], semantic:[], source:DUAN },
  { char:'啎', reading:'wǔ', ids:'⿰午吾', phonetics:['午','吾'], semantic:[], source:QIU },
  { char:'㠱', reading:'jì', ids:'⿱己其', phonetics:['己','其'], semantic:[], source:QIU, uncertain:true },
  { char:'耻', reading:'chǐ', ids:'⿰耳止', phonetics:['耳','止'], semantic:[], source:QIU },
  { char:'幹', reading:'gàn', ids:'⿸倝干', phonetics:['倝','干'], semantic:[], source:QIU },
]

const byChar = new Map(twoPhonetics.map(row => [row.char, row]))

/** @param {string} char @returns {import('./roles.js').Composition | undefined} */
export function twoPhoneticComposition(char) {
  const row = byChar.get(char)
  if (!row) return
  const inferred = !!row.uncertain
  /** @param {string} part @param {'phonetic'|'semantic'} role */
  const component = (part, role) => ({ part, role, label:role, note:'', inferred })
  return {
    ids:row.ids, formation:'', evidence:TWO_PHONETICS, match:row.source,
    parts:[...row.phonetics.map(part => component(part, 'phonetic')), ...row.semantic.map(part => component(part, 'semantic'))],
  }
}

/** Add an empty role row for each listed character that the built rows lack.
 * @param {string[][]} rows */
export function withTwoPhonetics(rows) {
  const present = new Set(rows.map(row => row[0]).filter(char => byChar.has(char)))
  return [...rows, ...twoPhonetics.filter(row => !present.has(row.char)).map(row => [row.char, '', '', '', '', row.reading && 'cmn', row.reading])]
}
