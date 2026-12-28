// Turns the fingering-letter tables of IRG N2645 (Appendices A, B, C, G) into 減字譜 entries.
// Spellings of one name in simplified, traditional, or variant characters become one traditional
// name, and search folds a query the same way. Different names of a fingering are all kept.

/** @typedef {import('./music.js').MusicEntry} MusicEntry */
/** @typedef {{ glyphs: string[], refs: string[], zh: string, en: string }} DescriptionGroup */
/** @typedef {Record<string, string>} Row */

export const N2645_SOURCE = 'irg-n2645'

// Traditional character, then the simplified and variant spellings the tables and searches use for it.
const SPELLINGS = [
  '應应応', '變变変', '帶带帯', '兩两両', '並并幷竝併倂', '乘乗', '亂乱', '動动', '從从従', '輪轮', '終终', '勢势',
  '許许', '滸浒', '彈弹弾', '綽绰', '即卽', '卻却', '歷历歴', '疊叠疉疂', '雙双', '齪龊𮯇', '駛驶', '後后', '過过',
  '對对対', '輕轻軽', '堅坚', '聲声', '復复', '無无', '實实実', '遲迟遅', '頓顿', '鎖锁鏁𬭲', '瑣琐', '細细', '拂払',
  '來来', '間间', '殺杀', '懶懒', '軟软', '氣气気', '渾浑', '漸渐', '點点㸃', '緩缓', '撥拨𫝼', '潑泼溌', '盡尽',
  '絡络', '調调', '搖摇揺', '臨临', '虛虚', '頭头', '連连', '轉转転', '闇𬮴', '隨随', '進进', '飛飞', '勁劲',
  '圓圆円', '摟搂', '遠远', '長长', '齊齐斉', '鈴铃', '滾滚', '袞衮', '開开', '泛氾', '喚唤', '換换', '渙涣', '節节',
  '擺摆', '緊紧', '蕩荡', '遊游', '夾夹', '牽牵',
  '宮宫', '譜谱',
]

/** @type {Map<string, string>} */
const TRADITIONAL = new Map(SPELLINGS.flatMap(row => {
  const [head, ...rest] = [...row]
  return rest.map(ch => /** @type {[string, string]} */ ([ch, head]))
}))

/** @param {string} name */
export const traditionalName = name => [...name].map(ch => TRADITIONAL.get(ch) ?? ch).join('')

/** Distinct names of one P.I cell, in order. @param {string} cell */
export const foldNames = cell => [...new Set(cell.split(/\s+/u).filter(Boolean).map(traditionalName))]

// Letters the tables spell as sequences, with the characters Unicode 17.0 encodes them as.
/** @type {Record<string, string>} */
export const ENCODED = {
  '⿱一八': '𬺢', '⿱口一': '𬺣', '⿱亠早': '𬺥', '⿱亠品': '𬺦', '⿱⺈𫩏': '𬺨', '⿱⺊日': '𬺩', '⿰犭罢': '𬺪',
}

// Source ids of the handbooks behind Appendix G's codes, as far as a letter without a description is found in them.
/** @type {Record<string, string>} */
const HANDBOOKS = {
  BPZ: 'baipingzhai', CYT: 'chengyitang', HYM: 'huiyan-mizhi-ding', QXC: 'qinxue-congshu', TWG: 'tianwenge',
  GYZ: 'guqin-yanzoufa', CMJ: 'chongxiu-menjing', QBY: 'qinxue-beiyao-n2645',
}

/** RFC 4180 rows keyed by the header line. @param {string} text @returns {Row[]} */
export function parseCsv(text) {
  /** @type {string[][]} */
  const rows = [['']]
  let quoted = false
  const source = text.replace(/^\uFEFF/u, '')
  for (let i = 0; i < source.length; i++) {
    const ch = source[i]
    const row = rows[rows.length - 1]
    if (quoted) {
      if (ch !== '"') row[row.length - 1] += ch
      else if (source[i + 1] === '"') { row[row.length - 1] += '"'; i++ }
      else quoted = false
    } else if (ch === '"') quoted = true
    else if (ch === ',') row.push('')
    else if (ch === '\n') rows.push([''])
    else if (ch !== '\r') row[row.length - 1] += ch
  }
  const [header, ...body] = rows.filter(row => row.some(Boolean))
  return body.map(row => {
    if (row.length !== header.length) throw new Error(`expected ${header.length} cells: ${row.join(',')}`)
    return Object.fromEntries(header.map((key, i) => [key, row[i].trim()]))
  })
}

/**
 * The handbooks Appendix G gives as direct evidence (Map) or as a unifiable form (Unify) of each letter.
 * @param {{ c: string, g: string }} tables @returns {Map<string, string[]>}
 */
export function handbooksOf(tables) {
  const serials = new Map(parseCsv(tables.c).map(row => [Number(row.SN), row.Glyph]))
  /** @type {Map<string, string[]>} */
  const found = new Map()
  for (const row of parseCsv(tables.g)) {
    const books = Object.keys(row).filter(key => /^Src\d+$/u.test(key)).map(key => HANDBOOKS[row[key].slice(0, 3)]).filter(Boolean)
    // "&037;" is a serial number of Appendix C; WS2021 serials are characters outside the three tables.
    for (const [, serial, code] of `${row.Map} ${row.Unify}`.matchAll(/&(\d+);|U\+([0-9A-F]+)/gu)) {
      const listed = serial ? serials.get(Number(serial)) : String.fromCodePoint(parseInt(code, 16))
      if (!listed) throw new Error(`${row.SN}: no letter ${serial} in Appendix C`)
      const glyph = ENCODED[listed] ?? listed
      found.set(glyph, [...new Set([...(found.get(glyph) ?? []), ...books])])
    }
  }
  return found
}

/** Category from the element marks of Table 2.3 (“Big” column). @param {string} marks */
export function subsystemOf(marks) {
  if (!marks) return 'small-sign'
  if (marks.includes('L')) return 'left-finger'
  if (/[MNS]/u.test(marks) && !marks.includes('I')) return 'position'
  if (marks.includes('C')) return 'core-fingering'
  if (marks.includes('A')) return 'auxiliary'
  if (marks.includes('I')) return 'initial'
  return 'other-sign'
}

// Stable ids of the letters the page leads with.
/** @type {Record<string, string>} */
const LEADING = {
  木: 'jz-mo', 乚: 'jz-tiao', 勹: 'jz-gou', '⿱冂勹': 'jz-ti', 丁: 'jz-da', '⿳亠丷𠃌': 'jz-zhai', 尸: 'jz-bo', 乇: 'jz-tuo',
  大: 'jz-da-l', 人: 'jz-shi-l', 中: 'jz-zhong-l', 夕: 'jz-ming-l', '𧾷': 'jz-gui-l', 卄: 'jz-san', '⿱丿丶': 'jz-fan',
}

/**
 * @param {{ a: string, b: string, c: string, g: string }} tables CSV text of the four appendices
 * @param {readonly DescriptionGroup[]} groups
 * @returns {MusicEntry[]}
 */
export function buildJianziEntries(tables, groups) {
  /** @type {Map<string, DescriptionGroup>} */
  const described = new Map()
  for (const group of groups) {
    for (const glyph of group.glyphs) {
      if (described.has(glyph)) throw new Error(`two descriptions for ${glyph}`)
      described.set(glyph, group)
    }
  }
  const handbooks = handbooksOf(tables)
  /** @type {Map<string, MusicEntry>} */
  const entries = new Map()
  for (const row of [tables.a, tables.b, tables.c].flatMap(parseCsv)) {
    const listed = row['Char.'] ?? row.Glyph
    const glyph = ENCODED[listed] ?? listed
    if (entries.has(glyph)) throw new Error(`${glyph} is listed twice`)
    const encoded = [...glyph].length === 1
    const note = described.get(glyph)
    // A description names its own sources; without one, the handbooks show where the letter is used.
    const refs = (note?.refs ?? handbooks.get(glyph) ?? []).filter(id => id !== N2645_SOURCE)
    const serial = encoded ? `u${glyph.codePointAt(0)?.toString(16)}` : `c${row.SN.padStart(3, '0')}`
    entries.set(glyph, {
      id: LEADING[glyph] ?? `jz-${serial}`,
      system: 'jianzi',
      subsystem: subsystemOf(row.Big),
      ...(encoded ? { char: glyph } : { ids: glyph }),
      reading: row['P.III'].split(/\s+/u).filter(Boolean).join(' '),
      pitch: foldNames(row['P.I']).join('／'),
      roleZh: note?.zh ?? '',
      roleEn: note?.en ?? '',
      sourceId: N2645_SOURCE,
      ...(refs.length ? { refs } : {}),
    })
  }
  for (const glyph of [...described.keys(), ...Object.keys(LEADING)]) {
    if (!entries.has(glyph)) throw new Error(`${glyph} is not in the N2645 tables`)
  }
  const first = Object.keys(LEADING).map(glyph => /** @type {MusicEntry} */ (entries.get(glyph)))
  return [...first, ...[...entries.values()].filter(entry => !first.includes(entry))]
}
