// Analyses that the reading tables cannot supply, in the roles.tsv.gz row
// layout: character, semantic part, phonetic part, evidence, IDS, reading
// language, readings. Each row is an editorial claim; docs/materials.md cites it.
// Kept out of src/ so that adding a row does not invalidate the built data.
export const CURATED = 'curated'
export const CURATED_DOCS = 'https://github.com/mkpoli/han-input/blob/main/docs/materials.md#curated-analyses'

export const curatedRoles = [
  ['𲵗','移','𡗶',CURATED,'⿰移𡗶','vi','dời'],
  ['辻','十','邁',CURATED,'⿺辶十','vi','mười mươi'],
  ['𡗉','多','堯',CURATED,'⿺堯多','vi','nhiều'],
  // Simplified 寧-series characters whose graphic phonetic 宁 (U+5B81) collides with the classical 宁 (zhù) series.
  ['柠','木','寧',CURATED,'⿰木宁','cmn','níng'],
  ['狞','犭','寧',CURATED,'⿰犭宁','cmn','níng'],
  ['咛','口','寧',CURATED,'⿰口宁','cmn','níng'],
  ['拧','扌','寧',CURATED,'⿰扌宁','cmn','níng'],
  ['聍','耳','寧',CURATED,'⿰耳宁','cmn','níng'],
  ['𪥰','女','寧',CURATED,'⿰女宁','cmn','níng'],
  ['𮫂','髟','寧',CURATED,'⿱髟宁','cmn','níng'],
  ['𬲲','饣','寧',CURATED,'⿰饣宁','cmn','níng'],
  ['𰚔','毛','寧',CURATED,'⿰宁毛','cmn','níng'],
  ['𫛢','鸟','寧',CURATED,'⿰宁鸟','cmn','níng'],
  ['𬬾','钅','寧',CURATED,'⿰钅宁','cmn','níng'],
  ['𰣩','疒','寧',CURATED,'⿸疒宁','cmn','níng'],
  // Written forms of 蘆 and 驢 in which 户 abbreviates 盧, outside the 戶 (hù) series.
  ['芦','艹','盧',CURATED,'⿱艹户','cmn','lú'],
  ['驴','马','盧',CURATED,'⿰马户','cmn','lǘ'],
  ['馿','馬','盧',CURATED,'⿰馬户','cmn','lǘ'],
  ['𢄂','市','助',CURATED,'⿱助市','vi','chợ'],
  ['𦝄','月','夌',CURATED,'⿰月夌','vi','giăng lưng trăng'],
  ['𨦥','釒','池',CURATED,'⿰釒池','vi','chì'],
  ['𪇪','鳥','摘',CURATED,'⿰摘鳥','vi','chích'],
  ['𣖛','末','卒',CURATED,'⿰卒末','vi','chót'],
  ['𫇳','艹','𠆳',CURATED,'⿱艹𠆳','vi','chùm'],
  ['𢹅','扌','濁',CURATED,'⿰扌濁','vi','chọc'],
  ['𤞫','犭','戒',CURATED,'⿰犭戒','vi','rái'],
  ['𧎠','虫','胤',CURATED,'⿰虫胤','vi','rận'],
  ['𠟹','刀','預',CURATED,'⿱刀預','vi','rựa'],
  ['𨮌','釒','預',CURATED,'⿰釒預','vi','rựa'],
  ['𥰈','𥫗','侱',CURATED,'⿱𥫗侱','vi','siểng'],
  ['𨦁','釒','仕',CURATED,'⿰釒仕','vi','sả xẻ'],
  ['𩽤','魚','醜',CURATED,'⿰魚醜','vi','sấu'],
  ['𧕚','虫','齋',CURATED,'⿰虫齋','vi','trai'],
  ['𣌆','日','諸',CURATED,'⿱日諸','vi','trưa'],
  ['𫧬','午','諸',CURATED,'⿰午諸','vi','trưa'],
  ['𬁑','日','猪',CURATED,'⿱日猪','vi','trưa'],
  // 𣏮 (U+233EE) phonetic series separated from 束; 賴 derives through 剌 (NGWU YOH, 2026-12-23).
  ['剌','刂','𣏮',CURATED,'⿰束刂','cmn','là'],
  ['辣','辛','𣏮',CURATED,'⿰辛束','cmn','là'],
  ['利','禾','𣏮',CURATED,'⿰禾刂','cmn','lì'],
  ['賴','負','剌',CURATED,'⿰束負','cmn','lài'],
  // The regular-script shape differs from the phonetic that 《說文解字》 names.
  ['追','辶','𠂤',CURATED,'⿺辶𠂤','cmn','zhuī'],
  ['歸','止','𠂤',CURATED,'⿰⿱𠂤止帚','cmn','guī'],
  ['蚤','虫','㕚',CURATED,'⿱叉虫','cmn','zǎo'],
  ['卻','卩','𧮫',CURATED,'⿰谷卩','cmn','què'],
  ['綌','糹','𧮫',CURATED,'⿰糹谷','cmn','xì'],
  ['𢂲','巾','𧮫',CURATED,'⿰巾谷','cmn','xì'],
  ['寬','宀','萈',CURATED,'⿱宀萈','cmn','kuān'],
  ['寛','宀','萈',CURATED,'⿱宀莧','cmn','kuān'],
  ['宽','宀','萈',CURATED,'⿱宀苋','cmn','kuān'],
  ['肖','⺼','小',CURATED,'⿱⺌⺼','cmn','xiào'],
  ['融','鬲','蟲',CURATED,'⿰鬲虫','cmn','róng'],
  ['赨','赤','蟲',CURATED,'⿰赤虫','cmn','tóng'],
  ['痋','疒','蟲',CURATED,'⿸疒虫','cmn','téng chóng'],
  ['活','氵','𠯑',CURATED,'⿰氵舌','cmn','huó'],
  ['刮','刂','𠯑',CURATED,'⿰舌刂','cmn','guā'],
  ['括','扌','𠯑',CURATED,'⿰扌舌','cmn','kuò'],
  ['适','辶','𠯑',CURATED,'⿺辶舌','cmn','shì kuò'],
  ['髺','髟','𠯑',CURATED,'⿱髟舌','cmn','kuò'],
  ['佸','亻','𠯑',CURATED,'⿰亻舌','cmn','huó'],
  ['姡','女','𠯑',CURATED,'⿰女舌','cmn','huá'],
  ['鴰','鳥','𠯑',CURATED,'⿰舌鳥','cmn','guā'],
  ['鸹','鸟','𠯑',CURATED,'⿰舌鸟','cmn','guā'],
  ['爾','㸚','尒',CURATED,'⿻丅⿱八⿵冂㸚','cmn','ěr'],
  ['軋','車','乙',CURATED,'⿰車乚','cmn','yà'],
  ['轧','车','乙',CURATED,'⿰车乚','cmn','yà'],
  // Simplified forms of 邇, 禰, 璽 and 獮, filed with them.
  ['迩','辶','爾',CURATED,'⿺辶尔','cmn','ěr'],
  ['祢','礻','爾',CURATED,'⿰礻尔','cmn','mí'],
  ['玺','玉','爾',CURATED,'⿱尔玉','cmn','xǐ'],
  ['狝','犭','爾',CURATED,'⿰犭尔','cmn','xiǎn'],
  // Forms in which 尔 stands for 㐱 and 龹 for 朕 or 養, outside the 尒 and 𢍏 series.
  ['珎','𤣩','㐱',CURATED,'⿰𤣩尔','cmn','zhēn'],
  ['䟢','𧾷','㐱',CURATED,'⿰𧾷尔','cmn','chén'],
  ['𥅘','目','㐱',CURATED,'⿰目尔','cmn','zhěn'],
  ['誊','言','朕',CURATED,'⿱龹言','cmn','téng'],
  ['鲞','鱼','養',CURATED,'⿱龹鱼','cmn','xiǎng'],
]

const byChar = new Map(curatedRoles.map(row => [row[0], row]))

/** Built role rows, with a curated row replacing any built analysis of the same character.
 * @param {string[][]} rows */
export const withCuratedRoles = rows => [...rows.filter(row => !byChar.has(row[0])), ...curatedRoles]

/** A curated analysis in the character-shard `:roles` layout.
 * @param {string} char @returns {string[] | undefined} */
export const curatedCardRoles = char => byChar.get(char)?.slice(1, 5)

/** Add curated readings in one language to a series reading index.
 * @param {Map<string,Set<string>>} index @param {string} language */
export function addCuratedReadings(index, language) {
  for (const [char,,,,,lang,values] of curatedRoles) {
    if (lang !== language) continue
    let readings = index.get(char)
    if (!readings) index.set(char, readings = new Set())
    for (const value of values.split(' ')) readings.add(value)
  }
  return index
}
