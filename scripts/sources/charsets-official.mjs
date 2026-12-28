// Official character tables, one set per table with its levels as parts of the set. The lists come
// from marmooo/kanji-tables at a pinned commit; each entry names the body that issued the table.
// A level is a rule on the code a set gives its members, so the browsed grid, the level filter and
// the character page all read the same `<id>.codes.tsv`.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { codeText } from '../charset-codes.mjs'
import { membersText } from '../charset-members.mjs'

/** @typedef {{ en: string, zh: string, ja: string, ko: string }} Names */
/** @typedef {{ names: Names, file: string, code: string }} Part a file of the collection, and the prefix of its codes */
/** @typedef {{ id: string, group: string, label: string, names: Names, issuer: string, year: string, url: string, noteKey?: string, parts: Part[], forms?: 'listed' | 'both' | 'main' | 'regions', levels?: Level[] }} OfficialSet */
/** @typedef {{ names: Names, match: string }} Level */

export const REPOSITORY = 'https://github.com/marmooo/kanji-tables'

/** Who brought a table into the form used here. @param {string} commit */
const compiler = commit => ({ name: 'marmooo/kanji-tables', url: `${REPOSITORY}/tree/${commit}`, version: commit.slice(0, 8) })

/** @param {string} zh @param {string} en @param {string} [ja] @param {string} [ko] @returns {Names} */
const name = (zh, en, ja = zh, ko = zh) => ({ en, zh, ja, ko })
/** @param {string} file @param {Names} [names] @param {string} [code] @returns {Part} */
const part = (file, names = name('', ''), code = '') => ({ file, names, code })
const number = ['一', '二', '三', '四', '五', '六']
const moe = '中華人民共和國教育部'
const languageCommission = '國家語言文字工作委員會'

/** @type {OfficialSet[]} */
export const OFFICIAL_SETS = [
  { id: 'j_gk', group: 'J', label: 'J学年', year: '2017', issuer: '文部科学省', url: 'https://www.mext.go.jp/a_menu/shotou/new-cs/1385768.htm',
    names: name('學年別漢字配當表', 'Kanji by school year', '学年別漢字配当表', '학년별 한자 배당표'),
    parts: number.map((_, i) => part(`jp/学年別漢字配当表_小学${i + 1}年生`, name(`小學${i + 1}年`, `Year ${i + 1}`, `小学${i + 1}年`, `초등 ${i + 1}학년`), `${i + 1}.`)) },
  { id: 'j_ty', group: 'J', label: 'J当用', year: '1946', issuer: '内閣告示第32号', url: 'https://www.aozora.gr.jp/kanji_table/touyoukanji_hyou/', forms: 'both',
    names: name('當用漢字表', 'Tōyō kanji', '当用漢字表', '당용한자표'), noteKey: 'charset.note.j_ty',
    parts: [part('jp/当用漢字表')] },
  { id: 'j_tj', group: 'J', label: 'J当用字体', year: '1949', issuer: '内閣告示第1号', url: 'https://www.aozora.gr.jp/kanji_table/touyoukanji_jitaihyou/', forms: 'main',
    names: name('當用漢字字體表', 'Tōyō kanji forms', '当用漢字字体表', '당용한자 자체표'), parts: [part('jp/当用漢字字体表')] },
  { id: 'g_ty', group: 'G', label: 'G通用', year: '1988', issuer: `${languageCommission}、新聞出版署`, url: REPOSITORY,
    names: name('現代漢語通用字表(1988)', 'Characters in general use in modern Chinese', '現代漢語通用字表(1988)', '현대한어통용자표(1988)'), parts: [part('cn/现代汉语通用字表')] },
  { id: 'g_dt', group: 'G', label: 'G独体', year: '2009', issuer: `${moe}、${languageCommission}`, url: REPOSITORY,
    names: name('現代常用獨體字表(GF 0013-2009)', 'Common single-component characters (GF 0013-2009)'), parts: [part('cn/现代常用独体字表')] },
  { id: 'g_bs', group: 'G', label: 'G部首', year: '2009', issuer: `${moe}、${languageCommission}`, url: REPOSITORY,
    names: name('漢字部首表·主部首(GF 0011-2009)', 'Table of Han radicals, main forms (GF 0011-2009)'), noteKey: 'charset.note.g_bs',
    parts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 17].map(n => part(`cn/汉字部首表_${n}画`, undefined, `${n}.`)) },
  { id: 'g_yy', group: 'G', label: 'G应用', year: '2016', issuer: `${moe}、${languageCommission}`, url: REPOSITORY,
    names: name('漢字應用水平字表(GF 2002-2016)', 'Han Character Proficiency table (GF 2002-2016)'),
    parts: [['甲', 'A'], ['乙', 'B'], ['丙', 'C']].map(([zh, en]) => part(`cn/汉字应用水平字表_${zh}表`, name(`${zh}表`, `List ${en}`), `${zh}.`)) },
  { id: 'g_gj', group: 'G', label: 'G国际中文', year: '2021', issuer: `${moe}、${languageCommission}`, url: REPOSITORY,
    names: name('國際中文教育中文水平等級標準漢字表(GF 0025-2021)', 'Chinese Proficiency Grading Standards, characters (GF 0025-2021)'),
    parts: [...number.map((zh, i) => part(`cn/国际中文教育中文水平等级标准汉字表_${zh}级`, name(`${zh}級`, `Level ${i + 1}`), `${i + 1}.`)),
      part('cn/国际中文教育中文水平等级标准汉字表_高等', name('七至九級', 'Levels 7–9', '七～九級', '7~9급'), '7-9.')] },
  { id: 'g_sx', group: 'G', label: 'G手写', year: '2021', issuer: `${moe}、${languageCommission}`, url: REPOSITORY,
    names: name('國際中文教育中文水平等級標準手寫漢字表(GF 0025-2021)', 'Chinese Proficiency Grading Standards, handwriting (GF 0025-2021)'),
    parts: [['初', '初', 'Elementary'], ['中', '中', 'Intermediate'], ['高', '高', 'Advanced']].map(([file, zh, en]) => part(`cn/国际中文教育中文水平等级标准手写汉字表_${file}级`, name(`${zh}級`, en), `${zh}.`)) },
  { id: 'g_yj', group: 'G', label: 'G义教', year: '2022', issuer: moe, url: REPOSITORY,
    names: name('義務教育語文課程常用字表(2022)', 'Common characters for compulsory education (2022)'),
    parts: ['一', '二'].map((zh, i) => part(`cn/义务教育语文课程常用字表_字表${zh}`, name(`字表${zh}`, `List ${i + 1}`), `${zh}.`)) },
  { id: 'g_jb', group: 'G', label: 'G基本字', year: '2022', issuer: moe, url: REPOSITORY,
    names: name('識字、寫字教學基本字表(2022)', 'Basic characters for teaching reading and writing (2022)'), parts: [part('cn/识字写字教学基本字表')] },
  { id: 'g_yt', group: 'G', label: 'G异体', year: '1955', issuer: '中華人民共和國文化部、中國文字改革委員會', url: REPOSITORY, forms: 'both',
    names: name('第一批異體字整理表(1955)', 'First list of processed variant characters (1955)'),
    noteKey: 'charset.note.g_yt',
    parts: [part('cn/第一批异体字整理表')],
    levels: [{ names: name('選用字', 'Kept'), match: '^\\d+$' }, { names: name('停用字', 'Retired', '停用字', '폐지자'), match: 'X$' }] },
  { id: 't_xz', group: 'T', label: 'T新增', year: '2000', issuer: '中華民國教育部', url: 'https://dict.variants.moe.edu.tw/appendix.jsp?ID=1',
    names: name('新增正字(異體字字典 N 字號)', 'Added standard characters (MOE Dictionary of Variants, N codes)'),
    noteKey: 'charset.note.t_xz', parts: [part('tw/新增正字')] },
  { id: 'k_im', group: 'K', label: 'K人名全表', year: '2026', issuer: '대법원 大法院', url: 'https://efamily.scourt.go.kr/',
    names: name('人名用漢字(現行全表)', 'Hanja for personal names, full current list', '人名用漢字(現行全表)', '인명용 한자(현행 전체)'),
    noteKey: 'charset.note.k_im', parts: [part('kr/人名用漢字')] },
  { id: 's_hl', group: 'SG', label: 'SG小学', year: '2015', issuer: 'Ministry of Education, Singapore', url: REPOSITORY,
    names: name('歡樂伙伴小學華文生字表(2015)', 'Primary school Chinese characters, Huanle Huoban (2015)'),
    parts: number.flatMap((zh, i) => ['上', '下'].map((half, j) => part(`sg/欢乐伙伴小学华文生字表_${zh}${half}`, name(`${zh}${half}`, `P${i + 1}${'AB'[j]}`, undefined, `${i + 1}학년 ${half === '上' ? '상' : '하'}`), `${zh}${half}.`))) },
  { id: 'cjk_808', group: 'CJK', label: '中日韓共用', year: '2014', issuer: '中日韓三國合作秘書處', url: 'https://cn.tcs-asia.org/data/etcData/PUB_1570754349.pdf', forms: 'regions',
    names: name('中日韓共用常見八百漢字表', 'The 808 common Chinese characters of China, Japan and Korea', '日中韓共同常用八百漢字表', '한중일 공용 한자 808자'),
    noteKey: 'charset.note.cjk_808', parts: [part('cjk/中日韩共用常见八百汉字表')] },
  { id: 'cjk_common', group: 'CJK', label: '五地域共通', year: '2026', issuer: 'marmooo', url: REPOSITORY,
    names: name('日中韓臺港共通字表', 'Characters shared by the common tables of five regions', '日中韓台香共通字表', '한중일·대만·홍콩 공통자표'),
    noteKey: 'charset.note.cjk_common',
    parts: [5, 4, 3, 2, 1].map(n => part(`cjk/日中韓台香共通字表_${n === 1 ? '1地域のみ' : `${n}地域共通`}`, name(`${n}個地區`, n === 1 ? '1 region' : `${n} regions`, `${n}地域`, `${n}개 지역`), `${n}.`)) },
]

/** Levels of the sets that were here before, read off the codes they already carry. @type {Record<string, Level[]>} */
export const KNOWN_LEVELS = {
  g_tg: [
    { names: name('一級', 'Level 1'), match: '^(?:[0-2]\\d{3}|3[0-4]\\d\\d|3500)$' },
    { names: name('二級', 'Level 2'), match: '^(?:3(?!500)[5-9]\\d\\d|[45]\\d{3}|6[0-4]\\d\\d|6500)$' },
    { names: name('三級', 'Level 3'), match: '^(?:6(?!500)[5-9]\\d\\d|[78]\\d{3})$' },
    { names: name('對照的繁體字、異體字', 'Traditional and variant forms listed beside'), match: '[A-Z]\\d*$' }],
  g_cy: [{ names: name('常用字', 'Common'), match: '^常' }, { names: name('次常用字', 'Less common'), match: '^次' }],
  g_1j: [['一', '第一表', 'Table 1'], ['二', '第二表', 'Table 2'], ['三', '第三表', 'Table 3'], ['附', '附錄', 'Appendix']].map(([code, zh, en]) => ({ names: name(zh, en), match: `^${code}` })),
  g0: [{ names: name('一級漢字', 'Level 1'), match: '^(?:1[6-9]|[2-4]\\d|5[0-5])' }, { names: name('二級漢字', 'Level 2'), match: '^(?:5[6-9]|[67]\\d|8[0-7])' }],
  j0: [{ names: name('第1水準', 'Level 1'), match: '^(?:1[6-9]|[23]\\d|4[0-7])' }, { names: name('第2水準', 'Level 2'), match: '^(?:4[89]|[5-7]\\d|8[0-4])' }],
  j_jm: [{ names: name('一之表', 'Table 1', '一の表'), match: '^一' }, { names: name('二之表', 'Table 2', '二の表'), match: '^二' }],
  k_gy: [{ names: name('初中用', 'Middle school', '中学校用', '중학교용'), match: '^0(?:[0-8]\\d\\d|900)$' }, { names: name('高中用', 'High school', '高等学校用', '고등학교용'), match: '^(?:09(?!00)\\d\\d|1\\d{3})$' }],
}

/** The sets the character page lists: tables a public body drew up, without the code charts. */
export const PAGE_SETS = ['j_gk', 'j_jy', 'j_jm', 'j_hg', 'j_ty', 'j_tj', 'g_tg', 'g_cy', 'g_ty', 'g_1j', 'g_yt', 'g_dt', 'g_bs', 'g_yy', 'g_gj', 'g_sx', 'g_yj', 'g_jb', 'g_guji',
  'h_cy', 't_a', 't_b', 't_c', 't_xz', 't_bt', 'k_gy', 'k_jm', 'k_im', 's_hl', 'cjk_808', 'cjk_common']

/** The rows of one file: the listed form, then the forms in brackets.
 * @param {string} text @returns {{ char: string, forms: string[] }[]} */
export function tableRows(text) {
  return text.split('\n').filter(line => line.trim() && !line.startsWith('#')).map(line => {
    const cell = line.split('\t')[0].trim()
    const [char] = cell
    const rest = cell.slice(char.length)
    if (rest && !/^(?:[〔（﹝][^〕）﹞]*[〕）﹞])+$/.test(rest)) throw new Error(`Unread table row ${cell}`)
    return { char, forms: [...rest.matchAll(/[〔（﹝]([^〕）﹞]*)[〕）﹞]/g)].map(match => match[1]) }
  })
}

const IDC = /[⿰-⿿]/u

/** The members of a table with their codes, in the table's own order. A character keeps its first code.
 * @param {OfficialSet} set @param {(file: string) => string} read */
export function officialCodes(set, read) {
  /** @type {Map<string, string>} */
  const codes = new Map()
  // Every printed form counts, the bracketed ones too.
  let rows = 0
  const add = (/** @type {string} */ char, /** @type {string} */ code) => { if (!codes.has(char)) codes.set(char, code) }
  const listed = set.parts.map(piece => ({ piece, rows: tableRows(read(piece.file)) }))
  for (const { piece, rows: list } of listed) {
    const width = String(Math.max(...listed.map(entry => entry.rows.length))).length
    list.forEach(({ char }, i) => add(char, piece.code + String(i + 1).padStart(width, '0')))
    rows += list.length
    if (set.forms === 'both') {
      list.forEach(({ forms }, i) => {
        // A form without a code point is written as an IDS; it cannot be a member.
        for (const form of forms) if (!IDC.test(form)) for (const char of form) { rows++; add(char, `${piece.code}${String(i + 1).padStart(width, '0')}X`) }
      })
    }
    if (set.forms === 'regions') {
      list.forEach(({ forms }, i) => {
        /** @type {Map<string, string>} */
        const marks = new Map()
        forms.forEach((form, at) => { for (const char of form) marks.set(char, (marks.get(char) ?? '') + 'TJK'[at]) })
        for (const [char, mark] of marks) {
          if (char !== list[i].char) rows++
          add(char, `${piece.code}${String(i + 1).padStart(width, '0')}${mark}`)
        }
      })
    }
  }
  return { codes, rows }
}

/** 人名用漢字 as 別表第三 prints it. The collection folds each old form that has a compatibility code
 * point into the ordinary character (海 for U+FA45); Unihan's kJinmeiyoKanji names the right one.
 * @param {string} first 一の表 @param {string} second 二の表 @param {Set<string>} jinmeiyo */
export function jinmeiCodes(first, second, jinmeiyo) {
  const compat = new Map([...jinmeiyo].filter(char => char.normalize('NFKC') !== char).map(char => [char.normalize('NFKC'), char]))
  /** @type {Map<string, string>} */
  const codes = new Map()
  const add = (/** @type {string} */ char, /** @type {string} */ code) => {
    const form = jinmeiyo.has(char) && !codes.has(char) ? char : compat.get(char)
    if (!form || codes.has(form)) throw new Error(`人名用漢字 ${char} ${code} has no code point of its own`)
    codes.set(form, code)
  }
  tableRows(first).forEach(({ char, forms }, i) => {
    const code = `一..${String(i + 1).padStart(4, '0')}`
    add(char, code)
    for (const form of forms) add(form, `${code}Y`)
  })
  tableRows(second).forEach(({ char }, i) => add(char, `二..${String(i + 1).padStart(4, '0')}`))
  if (codes.size !== jinmeiyo.size) throw new Error(`人名用漢字 has ${codes.size} forms, Unihan ${jinmeiyo.size}`)
  return codes
}

/** A level of JIS X 0213 by Unihan's kJIS0213. 字統 folds its compatibility characters into ordinary ones.
 * @param {string} plane @param {Map<string, string>} positions plane, row and cell to character */
export function jisCodes(plane, positions) {
  return new Map([...positions].filter(([at]) => at.startsWith(`${plane}:`)).sort(([a], [b]) => a < b ? -1 : 1).map(([at, char]) => [char, at.slice(plane.length + 1)]))
}

/** 通用规范汉字表 with each listed character under its own number, also where an earlier row
 * names the same character as a traditional or variant form.
 * @param {Map<string, string>} codes @param {(file: string) => string} read */
export function guifanCodes(codes, read) {
  const main = new Map(['一', '二', '三'].flatMap(level => tableRows(read(`cn/通用规范汉字表_${level}级字`)))
    .map(({ char }, i) => [char, String(i + 1).padStart(4, '0')]))
  const strays = [...codes].filter(([char, code]) => /^\d+$/.test(code) && main.get(char) !== code)
  if (strays.length) throw new Error(`通用规范汉字表 differs at ${strays[0]}`)
  return new Map([...main, ...[...codes].filter(([char]) => !main.has(char))])
}

/** 常用字字形表 by the Education Bureau's own lookup: no. 0941 is drawn 媪, 「亦作媼」, and no. 2772 is
 * 睾, 「或作睪，今作睾」. 字統 gives the other form of each. */
const HONG_KONG_FORMS = new Map([['媼', '媪'], ['睪', '睾']])
/** @param {Map<string, string>} codes */
export const hongKongCodes = codes => new Map([...codes].map(([char, code]) => [HONG_KONG_FORMS.get(char) ?? char, code]))

/** @param {Map<string, string>} codes @param {Level} level */
export const levelMembers = (codes, level) => {
  const rule = new RegExp(level.match)
  return [...codes].filter(([, code]) => rule.test(code)).map(([char]) => char)
}

const escape = (/** @type {string} */ text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Write the tables, correct the sets that differ from their standard, and give levels to both.
 * @param {any[]} catalogue
 * @param {{ read: (file: string) => string, commit: string, jinmeiyo: Set<string>, jis0213: Map<string, string> }} inputs
 * @param {string} out the public charsets directory
 * @param {(text: string) => string} hans
 * @returns {any[]} the appended entries */
export function writeOfficialSets(catalogue, inputs, out, hans) {
  const localNames = (/** @type {Names} */ names) => ({ ...names, hans: hans(names.zh) })
  const store = (/** @type {string} */ id, /** @type {Map<string, string>} */ codes) => {
    writeFileSync(join(out, `${id}.txt`), membersText([...codes.keys()].sort((a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))))
    writeFileSync(join(out, `${id}.codes.tsv`), codeText([...codes].map(([char, code]) => ({ char, code }))))
  }
  const codesOf = (/** @type {string} */ id) => new Map(readFileSync(join(out, `${id}.codes.tsv`), 'utf8').split('\n').filter(Boolean)
    .map(line => /** @type {[string, string]} */ (line.split('\t'))))
  const levelsOf = (/** @type {Map<string, string>} */ codes, /** @type {Level[]} */ levels) => levels.map(level => {
    const count = levelMembers(codes, level).length
    if (!count) throw new Error(`Empty level ${level.names.en}`)
    return { names: localNames(level.names), match: level.match, count }
  })
  const entryOf = (/** @type {string} */ id) => {
    const entry = catalogue.find(row => row.id === id)
    if (!entry) throw new Error(`Missing set ${id}`)
    return entry
  }

  const corrected = {
    j_jm: jinmeiCodes(inputs.read('jp/人名用漢字表_一の表'), inputs.read('jp/人名用漢字表_二の表'), inputs.jinmeiyo),
    j3: jisCodes('1', inputs.jis0213), j4: jisCodes('2', inputs.jis0213),
    g_tg: guifanCodes(codesOf('g_tg'), inputs.read),
    h_cy: hongKongCodes(codesOf('h_cy')),
  }
  for (const [id, codes] of Object.entries(corrected)) {
    store(id, codes)
    Object.assign(entryOf(id), { chars: codes.size, encoded: codes.size })
  }
  Object.assign(entryOf('j_jm'), { total: corrected.j_jm.size, source: {
    name: '戸籍法施行規則 別表第三', url: 'https://www.moj.go.jp/content/001465737.pdf', dataUrl: `${REPOSITORY}/tree/${inputs.commit}/jp`, version: '2026-06-26',
    noteKey: 'charset.note.j_jm', compiler: compiler(inputs.commit),
  } })
  entryOf('h_cy').source = { name: '香港小學學習字詞表', url: 'https://www.edbchinese.hk/lexlist_ch/', dataUrl: 'https://zi.tools/api/ma/ma/h_cy.json', version: '2007', noteKey: 'charset.note.h_cy' }
  for (const entry of catalogue) delete entry.levels
  for (const [id, levels] of Object.entries(KNOWN_LEVELS)) entryOf(id).levels = levelsOf(codesOf(id), levels)

  const added = OFFICIAL_SETS.map(set => {
    const { codes, rows } = officialCodes(set, inputs.read)
    store(set.id, codes)
    const levels = set.levels ?? set.parts.filter(piece => piece.names.en).map(piece => ({ names: piece.names, match: `^${escape(piece.code)}` }))
    return {
      id: set.id, group: set.group, label: set.label, names: localNames(set.names),
      chars: codes.size, total: rows, encoded: codes.size, unencoded: 0,
      codes: `/charsets/${set.id}.codes.tsv`,
      ...(levels.length ? { levels: levelsOf(codes, levels) } : {}),
      source: {
        name: `${set.issuer} ${set.year}`, url: set.url, version: set.year,
        dataUrl: `${REPOSITORY}/blob/${inputs.commit}/${encodeURI(set.parts[0].file)}.txt`,
        ...(set.noteKey ? { noteKey: set.noteKey } : {}), compiler: compiler(inputs.commit),
      },
      recordsNote: false, columns: 10,
    }
  })
  catalogue.push(...added)

  writePageTables(PAGE_SETS.map(entryOf), codesOf, out)
  return added
}

/** The code range of one shard of the character page's tables. */
const SHARD_BITS = 10

/** For the character page: which tables list a character, and at which level. The tables are named once
 * in `index.json`; a shard holds 1,024 code points, one line each, as `set` or `set.level` numbers.
 * @param {any[]} entries @param {(id: string) => Map<string, string>} codesOf @param {string} out */
export function writePageTables(entries, codesOf, out) {
  const dir = join(out, 'tables')
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  /** @type {Map<string, string[]>} */
  const held = new Map()
  entries.forEach((entry, at) => {
    const codes = codesOf(entry.id)
    /** @type {Map<string, number>} */
    const levelOf = new Map()
    entry.levels?.forEach((/** @type {Level} */ level, /** @type {number} */ i) => { for (const char of levelMembers(codes, level)) levelOf.set(char, i) })
    for (const char of codes.keys()) {
      const level = levelOf.get(char)
      const mark = level === undefined ? String(at) : `${at}.${level}`
      const marks = held.get(char)
      if (marks) marks.push(mark)
      else held.set(char, [mark])
    }
  })
  /** @type {Map<number, string[]>} */
  const shards = new Map()
  for (const [char, marks] of [...held].sort(([a], [b]) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0))) {
    const shard = (char.codePointAt(0) ?? 0) >> SHARD_BITS
    const lines = shards.get(shard)
    if (lines) lines.push(`${char}\t${marks.join(' ')}`)
    else shards.set(shard, [`${char}\t${marks.join(' ')}`])
  }
  for (const [shard, lines] of shards) writeFileSync(join(dir, `${shard}.tsv`), lines.join('\n') + '\n')
  writeFileSync(join(dir, 'index.json'), JSON.stringify({
    shards: [...shards.keys()],
    sets: entries.map(entry => ({ id: entry.id, group: entry.group, names: entry.names, ...(entry.levels ? { levels: entry.levels.map((/** @type {{names: Names}} */ level) => level.names) } : {}) })),
  }) + '\n')
}
