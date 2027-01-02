// Characters a single doculect coined or gave its own use, one set per doculect. A set takes only a
// source's dialect-specific tier: the 全國漢語方言用字總表 strict list (嚴式方言字) for the Chinese
// varieties, and the kokuji and gukja lists for Japanese and Korean. Its broad tier (寬式), which
// lends ordinary characters a dialect sense, stays out. A row described only by an IDS is a record.
import { createHash } from 'node:crypto'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { membersText } from '../charset-members.mjs'

export const DIALECT_GROUP = 'Dialect characters'

/** A source row. `readings` pairs a place with its form; a kokuji or gukja reading has no place.
 * @typedef {{ char: string, ids: string | null, group: string[], cities: string[], def: string, readings: [string, string][], note: string, source?: string }} Row */
/** @typedef {{ id: string, label: string, en: string, zh: string, ja: string, ko: string, source: 'fangyanzi' | 'kokuji' | 'gukja', keep: (row: Row) => boolean, note?: string }} DialectSet */

const inGroup = (/** @type {string} */ group) => (/** @type {Row} */ row) => row.group.includes(group)
const readAt = (/** @type {string[]} */ cities) => (/** @type {Row} */ row) =>
  row.group.includes('閩') && row.cities.some(city => cities.some(target => city === target || city.endsWith(target)))

/** @type {Record<string, string>} */
const GROUP_ALIASES = { 吴: '吳', 晋: '晉', 赣: '贛', 粤: '粵', 闽: '閩' }
const VALID_GROUPS = new Set(['官', '晉', '吳', '徽', '贛', '湘', '客', '粵', '閩', '平'])

/** IDS sequences left unencoded in upstream sources (`fangyanzi.json`, `open-data/descriptions.tsv`)
 * that have verified Unicode code points (URO `鿇` U+9FC7 and CJK Extension J, Unicode 17.0).
 * @type {Record<string, string>} */
export const ENCODED_BY_IDS = {
  // Chinese dialect characters (全國漢語方言用字總表 strict tier)
  '⿱十八': '𲓝', // U+324DD
  '⿲㇇丨𰛅': '𲨱', // U+32A31
  '⿰氵丈': '𲨶', // U+32A36
  '⿰扌五': '𲡜', // U+3285C
  '⿰亻爭': '鿇', // U+9FC7
  '⿰弗用': '𲰵', // U+32C35
  '⿰目因': '𲲡', // U+32CA1
  '⿱𥫗卡': '𲵵', // U+32D75
  '⿰米各': '𲷃', // U+32DC3
  '⿰米鬼': '𲷓', // U+32DD3
  '⿰缶𦐇': '𲸷', // U+32E37
  '⿰禾然': '𲵓', // U+32D53
  '⿰勿愛': '𲓖', // U+324D6
  '⿰飠勞': '𳋤', // U+332E4
  '⿰米戀': '𲷨', // U+32DE8
  // Korean gukja (국자 음역자, Unicode 17.0 CJK Extension J)
  '⿱小乙': '𲏈', // U+323C8
  '⿱夫乙': '𲏋', // U+323CB
  '⿱少乙': '𲏍', // U+323CD
  '⿱介乙': '𲏎', // U+323CE
  '⿱古乙': '𲏔', // U+323D4
  '⿱未乙': '𲏕', // U+323D5
  '⿱右乙': '𲏖', // U+323D6
  '⿱叱乙': '𲏗', // U+323D7
  '⿱句乙': '𲏙', // U+323D9
  '⿱代乙': '𲏚', // U+323DA
}

/** Promote an unencoded row whose IDS has a verified Unicode code point.
 * @param {Row} row
 * @returns {Row} */
function resolveEncoded(row) {
  if (row.char || !row.ids) return row
  const char = ENCODED_BY_IDS[row.ids]
  return char ? { ...row, char } : row
}

/** @type {DialectSet[]} */
export const DIALECT_SETS = [
  { id: 'dialect_guan', label: '官話', en: 'Mandarin', zh: '官話方言字', ja: '官話の方言字', ko: '관화 방언자', source: 'fangyanzi', keep: inGroup('官') },
  { id: 'dialect_jin', label: '晉語', en: 'Jin', zh: '晉語方言字', ja: '晋語の方言字', ko: '진어 방언자', source: 'fangyanzi', keep: inGroup('晉') },
  { id: 'dialect_wu', label: '吳語', en: 'Wu', zh: '吳語方言字', ja: '呉語の方言字', ko: '오어 방언자', source: 'fangyanzi', keep: inGroup('吳') },
  { id: 'dialect_hui', label: '徽語', en: 'Huizhou', zh: '徽語方言字', ja: '徽語の方言字', ko: '휘어 방언자', source: 'fangyanzi', keep: inGroup('徽') },
  { id: 'dialect_gan', label: '贛語', en: 'Gan', zh: '贛語方言字', ja: '贛語の方言字', ko: '감어 방언자', source: 'fangyanzi', keep: inGroup('贛') },
  { id: 'dialect_xiang', label: '湘語', en: 'Xiang', zh: '湘語方言字', ja: '湘語の方言字', ko: '상어 방언자', source: 'fangyanzi', keep: inGroup('湘') },
  { id: 'dialect_hakka', label: '客家話', en: 'Hakka', zh: '客家話方言字', ja: '客家語の方言字', ko: '객가어 방언자', source: 'fangyanzi', keep: inGroup('客') },
  { id: 'dialect_yue', label: '粵語', en: 'Cantonese', zh: '粵語方言字', ja: '粤語の方言字', ko: '월어 방언자', source: 'fangyanzi', keep: inGroup('粵') },
  { id: 'dialect_min', label: '閩語', en: 'Min', zh: '閩語方言字', ja: '閩語の方言字', ko: '민어 방언자', source: 'fangyanzi', keep: inGroup('閩') },
  { id: 'dialect_min_dong', label: '閩東語', en: 'Eastern Min', zh: '閩東語方言字', ja: '閩東語の方言字', ko: '민동어 방언자', source: 'fangyanzi', keep: readAt(['福州', '古田']),
    note: 'Min rows read at Fuzhou or Gutian.' },
  { id: 'dialect_min_nan', label: '閩南語', en: 'Southern Min', zh: '閩南語方言字', ja: '閩南語の方言字', ko: '민남어 방언자', source: 'fangyanzi', keep: readAt(['廈門', '漳州', '漳平']),
    note: 'Min rows read at Xiamen, Zhangzhou or Zhangping.' },
  { id: 'dialect_ping', label: '平話', en: 'Pinghua', zh: '平話方言字', ja: '平話の方言字', ko: '평화 방언자', source: 'fangyanzi', keep: inGroup('平') },
  { id: 'dialect_kokuji', label: '日本國字', en: 'Japanese kokuji', zh: '日本國字', ja: '国字', ko: '일본 국자', source: 'kokuji', keep: () => true },
  { id: 'dialect_gukja', label: '朝鮮國字', en: 'Korean gukja', zh: '朝鮮國字', ja: '朝鮮の国字', ko: '국자', source: 'gukja', keep: () => true },
]

/** The strict tier of the 全國漢語方言用字總表, one row per entry. The transcription spells one
 * group label in simplified form; it is folded into the traditional label the rest use.
 * @param {unknown} json fangyanzi.json
 * @returns {Row[]} */
export function fangyanziRows(json) {
  if (!Array.isArray(json)) throw new Error('fangyanzi.json is not an array')
  return json.filter(entry => entry.type === '嚴式').map(entry => ({
    char: entry.char ?? '',
    ids: entry.ids ?? null,
    group: entry.group.map((/** @type {string} */ group) => group === '吴' ? '吳' : group),
    cities: Object.keys(entry.pinyin ?? {}),
    def: entry.def ?? '',
    readings: /** @type {[string, string][]} */ (Object.entries(entry.pinyin ?? {})),
    note: entry.note ?? '',
  }))
}

/** Curated dialect-character entries transcribed from 《漢語方言大詞典》 (許寶華、宮田一郎, 1999).
 * @param {unknown} data data/dialect-fangyan-dacidian.json
 * @returns {Row[]} */
export function fangyanDacidianRows(data) {
  if (data == null) return []
  if (typeof data !== 'object' || !('entries' in data) || !Array.isArray(data.entries)) {
    throw new Error('dialect-fangyan-dacidian.json entries is not an array')
  }
  const sourceObj = 'source' in data && data.source && typeof data.source === 'object' ? data.source : null
  const rawCitation = sourceObj && 'citation' in sourceObj ? sourceObj.citation : undefined
  if (rawCitation !== undefined && (typeof rawCitation !== 'string' || !rawCitation.trim())) {
    throw new Error('Invalid citation in dialect-fangyan-dacidian.json')
  }
  const citation = rawCitation ?? '許寶華、宮田一郎主編《漢語方言大詞典》（中華書局，1999）'
  return data.entries.map((entry, index) => {
    if (!entry || typeof entry !== 'object') throw new Error(`Invalid entry at index ${index}`)
    const char = entry.char === undefined ? '' : entry.char
    if (typeof char !== 'string') throw new Error(`Invalid char at index ${index}`)
    const ids = entry.ids === undefined || entry.ids === null ? null : entry.ids
    if (ids !== null && typeof ids !== 'string') throw new Error(`Invalid ids at index ${index}`)
    if (!char && !ids) throw new Error(`Entry at index ${index} requires char or ids`)
    if (!Array.isArray(entry.group) || !entry.group.length) throw new Error(`Invalid group at index ${index}`)
    const group = entry.group.map((/** @type {unknown} */ raw) => {
      if (typeof raw !== 'string') throw new Error(`Invalid group label at index ${index}`)
      const normalized = GROUP_ALIASES[raw] ?? raw
      if (!VALID_GROUPS.has(normalized)) throw new Error(`Unsupported dialect group "${raw}" at index ${index}`)
      return normalized
    })
    const rawReadings = entry.readings === undefined ? [] : entry.readings
    if (!Array.isArray(rawReadings)) throw new Error(`Invalid readings at index ${index}`)
    /** @type {[string, string][]} */
    const readings = rawReadings.map((pair, pairIndex) => {
      if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string' || typeof pair[1] !== 'string') {
        throw new Error(`Invalid reading tuple at entry ${index}[${pairIndex}]`)
      }
      return [pair[0], pair[1]]
    })
    const def = entry.def === undefined ? '' : entry.def
    if (typeof def !== 'string') throw new Error(`Invalid def at index ${index}`)
    const note = entry.note === undefined ? '' : entry.note
    if (typeof note !== 'string') throw new Error(`Invalid note at index ${index}`)
    if (entry.page !== undefined && (!Number.isInteger(entry.page) || entry.page <= 0)) {
      throw new Error(`Invalid page at index ${index}`)
    }
    return {
      char,
      ids,
      group,
      cities: readings.map(([place]) => place),
      def,
      readings,
      note,
      source: entry.page ? `${citation}，第${entry.page}頁` : citation,
    }
  })
}

/** The rows of one open-IDS group: the character, or its IDS when it has no code point.
 * @param {string} tsv descriptions.tsv
 * @param {string} group
 * @returns {Row[]} */
export function openIdsRows(tsv, group) {
  const [head, ...lines] = tsv.trimEnd().split('\n')
  const columns = head.split('\t')
  const at = (/** @type {string} */ name) => columns.indexOf(name)
  return lines.map(line => line.split('\t')).filter(cells => cells[at('group')] === group).map(cells => ({
    char: cells[at('char')] ?? '',
    ids: cells[at('ids')] || null,
    group: [],
    cities: [],
    def: '',
    readings: /** @type {[string, string][]} */ (cells[at('reading')] ? [['', cells[at('reading')]]] : []),
    note: '',
  }))
}

/** @type {Record<DialectSet['source'], { name: string, url: string, licence?: string, note: string }>} */
export const DIALECT_SOURCES = {
  fangyanzi: {
    name: '全國漢語方言用字總表；《漢語方言大詞典》',
    url: 'https://github.com/ambar/fangyanzi',
    licence: 'https://github.com/ambar/fangyanzi/blob/760a0a2de3e02bb902807372556cedaef9d117f0/LICENSE',
    note: 'The 嚴式方言字 list (ambar/fangyanzi) supplemented with verified entries from 許寶華、宮田一郎《漢語方言大詞典》（中華書局，1999）.',
  },
  kokuji: {
    name: 'IDS Workshop open IDS',
    url: 'https://github.com/mkpoli/ids-input/tree/a35965b21260748d9eb0bdf21a6c3246b015b163/data/open-data',
    licence: 'https://creativecommons.org/publicdomain/zero/1.0/',
    note: 'From the sljfaq.org kokuji list and English Wikipedia’s Kokuji.',
  },
  gukja: {
    name: 'IDS Workshop open IDS',
    url: 'https://github.com/mkpoli/ids-input/tree/a35965b21260748d9eb0bdf21a6c3246b015b163/data/open-data',
    licence: 'https://creativecommons.org/publicdomain/zero/1.0/',
    note: 'From Korean Wikipedia’s 국자의 음역자와 구결자.',
  },
}

/** Source rows lack persistent IDs. Bind corrections to the exact sense so
 * inserting or reordering homographs cannot redirect an existing edit.
 * @param {import('../../app/lib/dialects.js').DialectRow[]} rows */
export function identifyRows(rows) {
  const seen = new Set()
  return rows.map(row => {
    const idChar = row.ids && ENCODED_BY_IDS[row.ids] === row.char ? '' : row.char
    const content = [idChar, row.ids, [...row.sets].sort(), row.def, row.readings, row.note, ...(row.source ? [row.source] : [])]
    const id = 'row-' + createHash('sha256').update(JSON.stringify(content)).digest('hex').slice(0, 32)
    if (seen.has(id)) throw new Error('Duplicate dialect sense ' + id)
    seen.add(id)
    return { ...row, id }
  })
}

/** Every source row once, with the sets it belongs to, for the dialect page.
 * @param {Record<DialectSet['source'], Row[]>} rows */
function pageRows(rows) {
  return /** @type {const} */ (['fangyanzi', 'kokuji', 'gukja']).flatMap(source => rows[source].map(row => ({
    char: row.char, ...(row.ids ? { ids: row.ids } : {}),
    sets: DIALECT_SETS.filter(set => set.source === source && set.keep(row)).map(set => set.id),
    ...(row.def ? { def: row.def } : {}), ...(row.readings.length ? { readings: row.readings } : {}), ...(row.note ? { note: row.note } : {}), ...(row.source ? { source: row.source } : {}),
  }))).filter(row => (row.char || row.ids) && row.sets.length)
}

/** Write each doculect's set and its IDS records, and append the catalogue entries.
 * @param {any[]} catalogue
 * @param {{ fangyanzi: unknown, fangyanDacidian?: unknown, openIds: string }} inputs
 * @param {string} out the public charsets directory
 * @param {(text: string) => string} hans
 * @returns {any[]} the appended entries */
export function writeDialectSets(catalogue, inputs, out, hans) {
  /** @type {Record<DialectSet['source'], Row[]>} */
  const rows = {
    fangyanzi: [...fangyanziRows(inputs.fangyanzi), ...fangyanDacidianRows(inputs.fangyanDacidian)].map(resolveEncoded),
    kokuji: openIdsRows(inputs.openIds, 'kokuji').map(resolveEncoded),
    gukja: openIdsRows(inputs.openIds, 'korean').map(resolveEncoded),
  }
  /** @type {any[]} */
  const added = []
  for (const set of DIALECT_SETS) {
    const kept = rows[set.source].filter(set.keep)
    const members = [...new Set(kept.filter(row => row.char).map(row => row.char))]
    const described = [...new Set(kept.filter(row => !row.char && row.ids).map(row => /** @type {string} */ (row.ids)))]
    if (!members.length) throw new Error(`Empty dialect set ${set.id}`)
    writeFileSync(join(out, `${set.id}.txt`), membersText(members))
    let records
    const idsFile = join(out, `${set.id}.ids.json`)
    if (described.length) {
      const file = `${set.id}.ids.json`
      writeFileSync(idsFile, JSON.stringify({
        title: `${set.label} IDS descriptions`, complete: true,
        scope: 'Rows whose only glyph is an Ideographic Description Sequence; no Unicode scalar is assigned.',
        documents: [], records: described.map(source => ({ document: 'ids', source, kind: 'ids' })),
      }) + '\n')
      records = { file: `/charsets/${file}`, count: described.length, glyphs: 0 }
    } else {
      rmSync(idsFile, { force: true })
    }
    const source = DIALECT_SOURCES[set.source]
    const entry = {
      id: set.id, group: DIALECT_GROUP, label: set.label,
      names: { en: set.en, zh: set.zh, hans: hans(set.zh), ja: set.ja, ko: set.ko },
      chars: members.length, total: kept.length, encoded: members.length, unencoded: described.length,
      ...(records ? { records, recordsNote: false } : {}),
      source: { ...source, note: set.note ? `${source.note} ${set.note}` : source.note },
      columns: 10,
    }
    catalogue.push(entry)
    added.push(entry)
  }
  writeFileSync(join(out, 'dialect_rows.json'), JSON.stringify(identifyRows(pageRows(rows))) + '\n')
  return added
}
