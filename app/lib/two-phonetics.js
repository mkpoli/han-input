// Characters in which a named source gives two parts as phonetic (兩聲字, 皆聲).
// Each stands in both series. Readings are kMandarin of Unihan 18.0.0, for characters the built rows lack.
// docs/materials.md has the wording and pages of the sources.
export const TWO_PHONETICS = 'two-phonetics'

/** @typedef {{ char:string, reading:string, ids:string, phonetics:[string,string], semantic:string[], source:string, uncertain?:true }} TwoPhonetics */

const SHUOWEN = '《說文解字》'
const DUAN = '段玉裁《說文解字注》'
const QIU = '裘錫圭《文字學概要》（萬卷樓，1995），131頁'
const ZHENG = '鄭樵《六書略》子母同聲（《通志》，元刻本）'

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
  { char:'嚳', reading:'kù', ids:'⿱𦥯告', phonetics:['𦥯','告'], semantic:[], source:ZHENG },
  { char:'𢌝', reading:'', ids:'⿺廴㐱', phonetics:['廴','㐱'], semantic:[], source:ZHENG },
  { char:'卙', reading:'jí', ids:'⿰甚十', phonetics:['甚','十'], semantic:['十'], source:ZHENG },
  { char:'𠦫', reading:'jí', ids:'⿰咠十', phonetics:['咠','十'], semantic:[], source:ZHENG },
  { char:'䪩', reading:'yín', ids:'⿰音今', phonetics:['音','今'], semantic:['音'], source:ZHENG },
  { char:'韽', reading:'ān', ids:'⿰酓音', phonetics:['酓','音'], semantic:[], source:ZHENG },
  { char:'攲', reading:'qī', ids:'⿰奇支', phonetics:['奇','支'], semantic:['支'], source:ZHENG },
  { char:'𢻪', reading:'qī', ids:'⿰器支', phonetics:['器','支'], semantic:['支'], source:ZHENG },
  { char:'㩾', reading:'zhuì', ids:'⿰垂支', phonetics:['垂','支'], semantic:['支'], source:ZHENG },
  { char:'㩺', reading:'', ids:'⿰比支', phonetics:['比','支'], semantic:['支'], source:ZHENG },
  { char:'隸', reading:'lì', ids:'⿰柰隶', phonetics:['柰','隶'], semantic:['柰'], source:ZHENG },
  { char:'𨽿', reading:'dài', ids:'⿰枲隶', phonetics:['枲','隶'], semantic:[], source:ZHENG },
  { char:'𧯠', reading:'dōu', ids:'⿰豆句', phonetics:['豆','句'], semantic:['豆'], source:ZHENG },
  { char:'𣖤', reading:'lái', ids:'⿰來台', phonetics:['來','台'], semantic:[], source:ZHENG },
  { char:'斄', reading:'lí', ids:'⿸𠩺來', phonetics:['𠩺','來'], semantic:[], source:ZHENG },
  { char:'棽', reading:'shēn', ids:'⿱林今', phonetics:['林','今'], semantic:[], source:ZHENG },
  { char:'煢', reading:'qióng', ids:'⿱𤇾卂', phonetics:['𤇾','卂'], semantic:[], source:ZHENG },
  { char:'䨽', reading:'fěi', ids:'⿱非己', phonetics:['非','己'], semantic:[], source:ZHENG },
  { char:'𨻼', reading:'bī', ids:'⿰阝𡌦', phonetics:['非','陛'], semantic:['非'], source:ZHENG },
  { char:'𣞣', reading:'', ids:'⿵橆亡', phonetics:['橆','亡'], semantic:[], source:ZHENG },
  { char:'釐', reading:'xī', ids:'⿸𠩺里', phonetics:['𠩺','里'], semantic:[], source:ZHENG },
  { char:'𢒥', reading:'', ids:'⿰翏丩', phonetics:['翏','丩'], semantic:[], source:ZHENG },
  { char:'𠁫', reading:'', ids:'⿰丩休', phonetics:['丩','休'], semantic:[], source:ZHENG },
  { char:'㐜', reading:'chóu', ids:'⿰求九', phonetics:['求','九'], semantic:[], source:ZHENG },
  { char:'𠄖', reading:'líng', ids:'⿰令丁', phonetics:['令','丁'], semantic:[], source:ZHENG },
  { char:'𠄚', reading:'tīng', ids:'⿰⿱釆丂丁', phonetics:['平','丁'], semantic:[], source:ZHENG },
  { char:'𡥎', reading:'cí', ids:'⿱此子', phonetics:['此','子'], semantic:['子'], source:ZHENG },
  { char:'孳', reading:'zī', ids:'⿱兹子', phonetics:['兹','子'], semantic:['子'], source:ZHENG },
  { char:'孷', reading:'lí', ids:'⿸𠩺子', phonetics:['𠩺','子'], semantic:['子'], source:ZHENG },
  { char:'𧰙', reading:'qí', ids:'⿰豈幾', phonetics:['豈','幾'], semantic:[], source:ZHENG },
  { char:'㸨', reading:'jiū', ids:'⿰牛丩', phonetics:['牛','丩'], semantic:['牛'], source:ZHENG },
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
