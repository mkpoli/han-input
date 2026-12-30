// Builds data/trilingual.json for /trilingual (漢京壯三語對照, modeled on 《三千字》).
//
// Sources (all verified locally, zero invented readings):
//   - 《三千字》 (Tam thiên tự, Ngô Thì Nhậm): canonical Han, Sino-Vietnamese, and Vietnamese glosses
//   - 南寧亭子平話: LeiMaau 2019 (MIT) via 漢字音典 MCPDict + tingzi-1be08c3e.tsv (level > 1 flagged derived)
//   - Chữ Nôm & Vietnamese dialects: data/nom-words.json, data/nom-dialects.json, src/vietnamese-ipa.js (Kirby 2011)
//   - Standard Zhuang & Sawndip: data/sawndip-words.json (English Wiktionary, CC BY-SA 4.0) + src/bouyei-zhuang.js
//   - Zhuang/Bouyei/Tày/Nùng/Cao Lan/Giáy survey readings: data/sawndip-places.json, data/sawndip-wuming.json
//
//   bun scripts/import_trilingual.mjs
import { Database } from 'bun:sqlite'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CACHE } from './lib.mjs'
import { PLACES } from './sources/sawndip-places.mjs'
import { vietnameseToIpa } from '../src/vietnamese-ipa.js'
import { zhuangToIpa } from '../src/bouyei-zhuang.js'

const ROOT = join(import.meta.dirname, '..')
const OUT = join(ROOT, 'data', 'trilingual.json')

const db = new Database(join(CACHE, 'mcpdict/x/assets/databases/mcpdict.db'), { readonly: true })
/** @type {Map<string, string[]>} */
const pinghuaMap = new Map()
for (const row of /** @type {{ chars: string, reading: string }[]} */ (
  db.query('select 字組 as chars, 讀音 as reading from langs where 語言 = ?').all('南寧亭子')
)) {
  for (const ch of row.chars.split(' ')) {
    const list = pinghuaMap.get(ch) ?? []
    if (!list.includes(row.reading)) list.push(row.reading)
    pinghuaMap.set(ch, list)
  }
}

/** Lowest level in LeiMaau's 南寧亭子平話 table (level 1 = reviewed common; >1 = possibly derived). */
const tingziLevel = new Map()
for (const line of readFileSync(join(CACHE, 'tingzi-1be08c3e.tsv'), 'utf8').trim().split('\n').slice(1)) {
  const cells = line.trimEnd().split('\t')
  const ch = cells[1]
  const lvl = Number(cells.at(-1))
  if (!Number.isFinite(lvl)) continue
  if (!tingziLevel.has(ch) || lvl < tingziLevel.get(ch)) tingziLevel.set(ch, lvl)
}

const nomWords = JSON.parse(readFileSync(join(ROOT, 'data', 'nom-words.json'), 'utf8')).words
const nomByWord = new Map(nomWords.map((/** @type {{ word: string }} */ w) => [w.word, w]))

const nomDialects = JSON.parse(readFileSync(join(ROOT, 'data', 'nom-dialects.json'), 'utf8')).words
const nomDialectById = new Map(nomDialects.map((/** @type {{ id: string }} */ w) => [w.id, w]))

const sawndipWords = JSON.parse(readFileSync(join(ROOT, 'data', 'sawndip-words.json'), 'utf8'))
const sawndipByWord = new Map(sawndipWords.map((/** @type {{ word: string }} */ w) => [w.word, w]))

const sawndipPlaces = JSON.parse(readFileSync(join(ROOT, 'data', 'sawndip-places.json'), 'utf8'))
/** @type {Map<string, any[]>} */
const placesByWord = new Map()
for (const p of sawndipPlaces) {
  const list = placesByWord.get(p.word) ?? []
  list.push(p)
  placesByWord.set(p.word, list)
}

const wumingRaw = JSON.parse(readFileSync(join(ROOT, 'data', 'sawndip-wuming.json'), 'utf8'))
/** @type {Map<string, { sound: string, tone: number, zh: string, page: number }[]>} */
const wumingByWord = new Map()
for (const [word, sound, tone, zh, page] of wumingRaw) {
  const list = wumingByWord.get(word) ?? []
  list.push({ sound, tone, zh, page })
  wumingByWord.set(word, list)
}

/**
 * @typedef {{
 *   word: string,
 *   senseZh?: string,
 *   senseEn?: string,
 *   multiWord?: boolean,
 *   placeConcept?: string,
 *   formsOnly?: string[],
 *   skipWuming?: boolean,
 *   wiktEdition?: 'en' | 'zh',
 *   dialectal?: boolean,
 * }} ZhuangSpec
 *
 * @typedef {{
 *   index: number,
 *   section: 'opening' | 'survey',
 *   char: string,
 *   alt?: string,
 *   en: string,
 *   sv: string,
 *   vi: string,
 *   rhyme?: string,
 *   viNoteKey?: string,
 *   nomDialectId?: string,
 *   zhuang: ZhuangSpec[],
 * }} EntrySpec
 */

/** @type {EntrySpec[]} */
const SPECS = [
  // Part 1: 《三千字》開篇（第1–40字，20聯）
  { index: 1, section: 'opening', char: '天', en: 'sky, heaven', sv: 'thiên', vi: 'trời', nomDialectId: 'sky',
    zhuang: [
      { word: 'mbwn', senseZh: '天（天空）', senseEn: 'sky' },
      { word: 'ngoenz', senseZh: '天（日、白天）', senseEn: 'day' },
    ] },
  { index: 2, section: 'opening', char: '地', en: 'earth, land', sv: 'địa', vi: 'đất', rhyme: '-ất',
    zhuang: [
      { word: 'namh', senseZh: '地、泥土', senseEn: 'earth, soil' },
      { word: 'dieg', senseZh: '地、地方', senseEn: 'land, place' },
    ] },
  { index: 3, section: 'opening', char: '舉', en: 'lift, raise', sv: 'cử', vi: 'cất', rhyme: '-ất',
    zhuang: [{ word: 'yaeuj', senseZh: '抬、舉', senseEn: 'to lift, carry' }] },
  { index: 4, section: 'opening', char: '存', en: 'remain, exist', sv: 'tồn', vi: 'còn', rhyme: '-on',
    zhuang: [] },
  { index: 5, section: 'opening', char: '子', en: 'child, son', sv: 'tử', vi: 'con', rhyme: '-on',
    zhuang: [{ word: 'lwg', senseZh: '子、孩子', senseEn: 'child, son' }] },
  { index: 6, section: 'opening', char: '孫', en: 'grandchild', sv: 'tôn', vi: 'cháu', rhyme: '-áu',
    zhuang: [{ word: 'lan', senseZh: '孫、外孫', senseEn: 'grandchild' }] },
  { index: 7, section: 'opening', char: '六', en: 'six', sv: 'lục', vi: 'sáu', rhyme: '-áu', nomDialectId: 'six',
    zhuang: [{ word: 'loeg', senseZh: '六', senseEn: 'six' }] },
  { index: 8, section: 'opening', char: '三', en: 'three', sv: 'tam', vi: 'ba', rhyme: '-a',
    zhuang: [{ word: 'sam', senseZh: '三', senseEn: 'three' }] },
  { index: 9, section: 'opening', char: '家', en: 'house, home', sv: 'gia', vi: 'nhà', rhyme: '-a', nomDialectId: 'house',
    zhuang: [{ word: 'ranz', senseZh: '房屋、家', senseEn: 'house, home' }] },
  { index: 10, section: 'opening', char: '國', en: 'country, state', sv: 'quốc', vi: 'nước', rhyme: '-ước',
    zhuang: [{ word: 'guek', senseZh: '國、地區', senseEn: 'country' }] },
  { index: 11, section: 'opening', char: '前', en: 'front, before', sv: 'tiền', vi: 'trước', rhyme: '-ước', nomDialectId: 'before',
    zhuang: [] },
  { index: 12, section: 'opening', char: '後', en: 'back, after', sv: 'hậu', vi: 'sau', rhyme: '-au',
    zhuang: [{ word: 'laeng', senseZh: '後、背後', senseEn: 'back, behind' }] },
  { index: 13, section: 'opening', char: '牛', en: 'ox, buffalo', sv: 'ngưu', vi: 'trâu', rhyme: '-au', nomDialectId: 'buffalo',
    zhuang: [
      { word: 'vaiz', senseZh: '水牛', senseEn: 'water buffalo' },
      { word: 'moz', senseZh: '黃牛、牛', senseEn: 'cattle, ox' },
    ] },
  { index: 14, section: 'opening', char: '馬', en: 'horse', sv: 'mã', vi: 'ngựa', rhyme: '-ựa',
    zhuang: [{ word: 'max', senseZh: '馬', senseEn: 'horse' }] },
  { index: 15, section: 'opening', char: '距', en: 'cock spur', sv: 'cự', vi: 'cựa', rhyme: '-ựa',
    zhuang: [] },
  { index: 16, section: 'opening', char: '牙', en: 'tooth', sv: 'nha', vi: 'răng', rhyme: '-ăng',
    zhuang: [{ word: 'heuj', senseZh: '牙、齒', senseEn: 'tooth' }] },
  { index: 17, section: 'opening', char: '無', en: 'not, without', sv: 'vô', vi: 'chăng', rhyme: '-ăng',
    zhuang: [{ word: 'mbouj', senseZh: '不、無、沒有', senseEn: 'not, without' }] },
  { index: 18, section: 'opening', char: '有', en: 'have, exist', sv: 'hữu', vi: 'có', rhyme: '-ó',
    zhuang: [{ word: 'miz', senseZh: '有、擁有', senseEn: 'to have' }] },
  { index: 19, section: 'opening', char: '犬', en: 'dog', sv: 'khuyển', vi: 'chó', rhyme: '-ó',
    zhuang: [{ word: 'ma', senseZh: '狗', senseEn: 'dog' }] },
  { index: 20, section: 'opening', char: '羊', en: 'sheep, goat', sv: 'dương', vi: 'dê', rhyme: '-ê',
    zhuang: [{ word: 'yiengz', senseZh: '羊、山羊', senseEn: 'sheep, goat' }] },
  { index: 21, section: 'opening', char: '歸', en: 'return home', sv: 'qui', vi: 'về', rhyme: '-ê',
    zhuang: [{ word: 'ma', senseZh: '歸、返回', senseEn: 'to return', formsOnly: [], skipWuming: true }] },
  { index: 22, section: 'opening', char: '走', en: 'walk, run', sv: 'tẩu', vi: 'chạy', rhyme: '-ạy',
    zhuang: [{ word: 'byaij', senseZh: '走、步行', senseEn: 'to walk', placeConcept: 'to walk' }] },
  { index: 23, section: 'opening', char: '拜', en: 'bow, worship', sv: 'bái', vi: 'lạy', rhyme: '-ạy',
    zhuang: [] },
  { index: 24, section: 'opening', char: '跪', en: 'kneel', sv: 'quỵ', vi: 'quỳ', rhyme: '-i',
    zhuang: [] },
  { index: 25, section: 'opening', char: '去', en: 'go', sv: 'khứ', vi: 'đi', rhyme: '-i',
    zhuang: [{ word: 'bae', senseZh: '去', senseEn: 'to go' }] },
  { index: 26, section: 'opening', char: '來', en: 'come', sv: 'lai', vi: 'lại', rhyme: '-ai',
    zhuang: [{ word: 'daeuj', senseZh: '來', senseEn: 'to come' }] },
  { index: 27, section: 'opening', char: '女', en: 'female, woman', sv: 'nữ', vi: 'gái', rhyme: '-ai',
    zhuang: [
      { word: 'mbwk', senseZh: '女（雌、女性）', senseEn: 'female' },
      { word: 'meh', senseZh: '母、女性', senseEn: 'mother, woman' },
    ] },
  { index: 28, section: 'opening', char: '男', en: 'male, man', sv: 'nam', vi: 'trai', rhyme: '-ai',
    zhuang: [
      { word: 'sai', senseZh: '男、男子', senseEn: 'male, man' },
      { word: 'daeg', senseZh: '雄、男', senseEn: 'male' },
    ] },
  { index: 29, section: 'opening', char: '帶', en: 'belt, sash', sv: 'đái', vi: 'đai', rhyme: '-ai',
    zhuang: [{ word: 'sai', senseZh: '帶、腰帶', senseEn: 'belt, ribbon', formsOnly: [] }] },
  { index: 30, section: 'opening', char: '冠', en: 'cap, hat', sv: 'quan', vi: 'mũ', rhyme: '-u',
    zhuang: [{ word: 'mauh', senseZh: '帽子', senseEn: 'hat, cap' }] },
  { index: 31, section: 'opening', char: '足', en: 'enough, sufficient', sv: 'túc', vi: 'đủ', rhyme: '-u',
    zhuang: [{ word: 'cuk', senseZh: '足、足夠', senseEn: 'enough, sufficient', formsOnly: [] }] },
  { index: 32, section: 'opening', char: '多', en: 'many, much', sv: 'đa', vi: 'nhiều', rhyme: '-iêu',
    zhuang: [{ word: 'lai', senseZh: '多、許多', senseEn: 'many, much' }] },
  { index: 33, section: 'opening', char: '愛', en: 'love', sv: 'ái', vi: 'yêu', rhyme: '-iêu',
    zhuang: [{ word: 'ndiep', senseZh: '愛、疼愛', senseEn: 'to love', wiktEdition: 'zh' }] },
  { index: 34, section: 'opening', char: '憎', en: 'hate, detest', sv: 'tăng', vi: 'ghét', rhyme: '-ét',
    zhuang: [] },
  { index: 35, section: 'opening', char: '識', en: 'know, recognize', sv: 'thức', vi: 'biết', rhyme: '-ét',
    zhuang: [{ word: 'rox', senseZh: '知道、識', senseEn: 'to know' }] },
  { index: 36, section: 'opening', char: '知', en: 'know, be aware', sv: 'tri', vi: 'hay', rhyme: '-ay',
    zhuang: [{ word: 'rox', senseZh: '知道', senseEn: 'to know' }] },
  { index: 37, section: 'opening', char: '木', en: 'tree, wood', sv: 'mộc', vi: 'cây', rhyme: '-ay',
    zhuang: [{ word: 'faex', senseZh: '樹、木', senseEn: 'tree, wood' }] },
  { index: 38, section: 'opening', char: '根', en: 'root', sv: 'căn', vi: 'rễ', rhyme: '-ễ',
    zhuang: [{ word: 'rag', senseZh: '樹根', senseEn: 'root' }] },
  { index: 39, section: 'opening', char: '易', en: 'easy', sv: 'dị', vi: 'dễ', rhyme: '-ễ',
    zhuang: [] },
  { index: 40, section: 'opening', char: '難', en: 'difficult', sv: 'nan', vi: 'khôn', rhyme: '-ôn',
    zhuang: [{ word: 'nanz', senseZh: '難', senseEn: 'difficult', formsOnly: [] }] },

  // Part 2: 《三千字》附壯侗方言點實調字例（15字，與第22字「走」合共16條實調詞）
  { index: 119, section: 'survey', char: '石', en: 'stone', sv: 'thạch', vi: 'đá',
    zhuang: [{ word: 'rin', senseZh: '石頭', senseEn: 'stone', placeConcept: 'stone' }] },
  { index: 206, section: 'survey', char: '林', en: 'forest, woods', sv: 'lâm', vi: 'rừng',
    zhuang: [{ word: 'ndoeng', senseZh: '樹林', senseEn: 'forest', placeConcept: 'forest' }] },
  { index: 235, section: 'survey', char: '目', en: 'eye', sv: 'mục', vi: 'mắt',
    zhuang: [{ word: 'da', senseZh: '眼睛', senseEn: 'eye', placeConcept: 'eye' }] },
  { index: 237, section: 'survey', char: '頭', en: 'head', sv: 'đầu', vi: 'đầu',
    zhuang: [{ word: 'gyaeuj', senseZh: '頭', senseEn: 'head', placeConcept: 'head' }] },
  { index: 239, section: 'survey', char: '髮', en: 'hair', sv: 'phát', vi: 'tóc',
    zhuang: [{ word: 'byoem', senseZh: '頭髮', senseEn: 'hair', placeConcept: 'hair' }] },
  { index: 276, section: 'survey', char: '見', en: 'see', sv: 'kiến', vi: 'thấy',
    zhuang: [{ word: 'raen', senseZh: '看見', senseEn: 'to see', placeConcept: 'to see' }] },
  { index: 322, section: 'survey', char: '肩', en: 'shoulder', sv: 'kiên', vi: 'vai',
    zhuang: [{ word: 'mbaq', senseZh: '肩', senseEn: 'shoulder', placeConcept: 'shoulder' }] },
  { index: 422, section: 'survey', char: '尾', en: 'tail', sv: 'vĩ', vi: 'đuôi',
    zhuang: [{ word: 'rieng', senseZh: '尾巴', senseEn: 'tail', placeConcept: 'tail' }] },
  { index: 427, section: 'survey', char: '月', en: 'month, moon', sv: 'nguyệt', vi: 'tháng', nomDialectId: 'moon',
    viNoteKey: 'trilingual.note.moon',
    zhuang: [{
      word: 'ndwen',
      senseZh: '月份（量詞；名詞「月亮／月份」為方言義）',
      senseEn: 'month (classifier; noun "moon/month" dialectal)',
      dialectal: true,
      placeConcept: 'moon',
      formsOnly: ['⿰月天', '𬚻', '𰗅', '脌'],
    }] },
  { index: 478, section: 'survey', char: '飛', en: 'fly', sv: 'phi', vi: 'bay',
    zhuang: [{ word: 'mbin', senseZh: '飛', senseEn: 'to fly', placeConcept: 'to fly' }] },
  { index: 792, section: 'survey', char: '骨', en: 'bone', sv: 'cốt', vi: 'xương',
    zhuang: [{ word: 'ndok', senseZh: '骨', senseEn: 'bone', placeConcept: 'bone' }] },
  { index: 883, section: 'survey', char: '卵', en: 'egg', sv: 'noãn', vi: 'trứng', nomDialectId: 'egg',
    zhuang: [{ word: 'gyaeq', senseZh: '蛋', senseEn: 'egg', placeConcept: 'egg' }] },
  { index: 926, section: 'survey', char: '紅', en: 'red', sv: 'hồng', vi: 'đỏ',
    zhuang: [{ word: 'nding', senseZh: '紅', senseEn: 'red', placeConcept: 'red' }] },
  { index: 1001, section: 'survey', char: '花', en: 'flower', sv: 'hoa', vi: 'hoa',
    zhuang: [{ word: 'ndok', senseZh: '花', senseEn: 'flower', placeConcept: 'flower', formsOnly: ['𫇥', '⿰若朵'] }] },
  { index: 1061, section: 'survey', char: '腳', alt: '脚', en: 'leg, foot', sv: 'cước', vi: 'chân',
    zhuang: [{ word: 'ga', senseZh: '腳', senseEn: 'leg', placeConcept: 'leg' }] },
]

/** Collect attested Nôm characters from data/nom-words.json (dated books first, then modern). @param {string} viWord */
function collectNomChars(viWord) {
  const row = nomByWord.get(viWord)
  if (!row) return { chars: [], bookCount: 0 }
  /** @type {string[]} */
  const chars = []
  for (const use of Object.values(row.uses ?? {})) {
    const form = use.char ?? use.ids
    if (form && !chars.includes(form)) chars.push(form)
  }
  const bookCount = Object.keys(row.uses ?? {}).length
  if (!chars.length) {
    for (const mod of Object.values(row.modern ?? {})) {
      for (const e of mod.entries ?? []) {
        const form = e.char ?? e.ids
        if (form && !chars.includes(form)) chars.push(form)
      }
    }
  }
  return { chars: chars.slice(0, 4), bookCount }
}

/** Collect attested Northern/Southern/Old/Kinh splits from data/nom-dialects.json. @param {string | undefined} id */
function collectNomDialects(id) {
  if (!id) return undefined
  const entry = nomDialectById.get(id)
  if (!entry) return undefined
  return entry.rows
    .filter((/** @type {{ kind: string }} */ r) => ['old', 'north', 'south', 'jing'].includes(r.kind))
    .map((/** @type {{ kind: string, reading?: string, source?: string }} */ r) => ({
      kind: r.kind,
      reading: r.reading,
      ...(r.source ? { source: r.source } : {}),
    }))
}

/** Collect survey readings from data/sawndip-places.json + data/sawndip-wuming.json. @param {ZhuangSpec[]} zhuangSpecs */
function collectSurveys(zhuangSpecs) {
  /** @type {{ group: string, place: string, reading: string, forms?: string[], source: string }[]} */
  const out = []
  for (const spec of zhuangSpecs) {
    const wm = spec.skipWuming ? undefined : wumingByWord.get(spec.word)
    if (wm?.length) {
      for (const item of wm) {
        out.push({
          group: 'zhuang-survey',
          place: '武鳴馬頭',
          reading: `${item.sound}${item.tone}`,
          source: `Li Fang-kuei 1956, p. ${item.page}`,
        })
      }
    }
    const candidates = placesByWord.get(spec.word) ?? []
    const place = spec.placeConcept
      ? candidates.find(p => p.en === spec.placeConcept)
      : candidates[0]
    if (!place) continue

    // Representative Zhuang dialect points from ABVD (up to 4 distinct forms across north/south)
    /** @type {string[]} */
    const seen = []
    for (const line of place.lines ?? []) {
      for (const [reading, ids] of line.readings ?? []) {
        if (seen.length >= 4 || seen.includes(reading)) continue
        seen.push(reading)
        const placeNames = ids.slice(0, 2).map((/** @type {string} */ id) => PLACES[id]?.zh ?? id).join('、')
        const extra = ids.length > 2 ? `等${ids.length}點` : ''
        const isWeiya = ids.includes('weiya')
        out.push({
          group: 'zhuang-survey',
          place: `${placeNames}${extra}`,
          reading,
          source: isWeiya && place.pages?.weiya
            ? `ABVD; 王宇宙 2022, p. ${place.pages.weiya}`
            : 'ABVD',
        })
      }
    }
    if (place.bouyei) {
      out.push({
        group: 'bouyei',
        place: '望謨（布依）',
        reading: `${place.bouyei.word}${place.bouyei.said?.length ? ` [${place.bouyei.said.join('/')}]` : ''}`,
        ...(place.bouyei.forms?.length ? { forms: place.bouyei.forms.slice(0, 3) } : {}),
        source: 'ABVD 望謨; zi.tools 布依字表',
      })
    }
    if (place.tay?.length) {
      const tayWords = place.tay.map((/** @type {{ word: string }} */ t) => t.word).join(' / ')
      const tayForms = [...new Set(place.tay.flatMap((/** @type {{ entries: [string, string][] }} */ t) => t.entries.map(([f]) => f)))].slice(0, 3)
      out.push({
        group: 'tay',
        place: '岱語（Nôm Tày）',
        reading: tayWords,
        ...(tayForms.length ? { forms: tayForms } : {}),
        source: 'Từ điển chữ Nôm Tày (2003, VNPF)',
      })
    }
    if (place.caoBang?.length) {
      out.push({ group: 'tay', place: '高平（岱）', reading: place.caoBang.join(' / '), source: 'ABVD 高平' })
    }
    if (place.jinlong) {
      out.push({ group: 'tay', place: '金龍（岱）', reading: place.jinlong[0], source: `李生蘭 2022, p. ${place.jinlong[1]}` })
    }
    if (place.haLang) {
      out.push({ group: 'tay', place: '下琅（岱）', reading: place.haLang[0], source: `李生蘭 2022, p. ${place.haLang[1]}` })
    }
    if (place.langSon) {
      out.push({ group: 'nung', place: '諒山（儂）', reading: place.langSon[0], source: `蒲春春 2011, p. ${place.langSon[1]}` })
    }
    if (place.caoLan) {
      out.push({ group: 'caolan', place: '宣光（高欄）', reading: place.caoLan[0], source: `Gregerson & Edmondson 1998, p. ${place.caoLan[1]}` })
    }
    if (place.giay) {
      out.push({ group: 'giay', place: '老街（熱依）', reading: place.giay[0], source: `Gregerson & Edmondson 1998, p. ${place.giay[1]}` })
    }
  }
  return out
}

const entries = SPECS.map(spec => {
  const phKey = pinghuaMap.has(spec.char) ? spec.char : (spec.alt && pinghuaMap.has(spec.alt) ? spec.alt : spec.char)
  const phReadings = pinghuaMap.get(phKey) ?? []
  const phLvl = tingziLevel.get(spec.char) ?? (spec.alt ? tingziLevel.get(spec.alt) : undefined)
  const derived = phLvl !== undefined && phLvl > 1

  const { chars: nomChars, bookCount } = collectNomChars(spec.vi)
  const viDialects = collectNomDialects(spec.nomDialectId)

  const zhuangItems = spec.zhuang.map(z => {
    const sw = sawndipByWord.get(z.word)
    if (!sw) throw new Error(`Zhuang word "${z.word}" for ${spec.char} not found in data/sawndip-words.json`)
    const ipa = zhuangToIpa(z.word) ?? ''
    const forms = z.formsOnly !== undefined ? z.formsOnly : (sw.forms ?? []).slice(0, 4)
    return {
      word: z.word,
      ipa,
      ...(forms.length ? { forms } : {}),
      ...(z.senseZh ? { senseZh: z.senseZh } : {}),
      ...(z.senseEn ? { senseEn: z.senseEn } : {}),
      ...(z.multiWord ? { multiWord: true } : {}),
      ...(z.dialectal ? { dialectal: true } : {}),
      source: 'wiktionary',
      wiktEdition: z.wiktEdition ?? 'en',
    }
  })

  const surveys = collectSurveys(spec.zhuang)

  return {
    index: spec.index,
    section: spec.section,
    char: spec.char,
    en: spec.en,
    pinghua: {
      readings: phReadings,
      ...(phLvl !== undefined ? { level: phLvl } : {}),
      ...(derived ? { derived: true } : {}),
    },
    vi: {
      sv: spec.sv,
      svIpa: vietnameseToIpa(spec.sv, 'hanoi') ?? '',
      word: spec.vi,
      ipaHanoi: vietnameseToIpa(spec.vi, 'hanoi') ?? '',
      ipaSaigon: vietnameseToIpa(spec.vi, 'saigon') ?? '',
      ...(spec.rhyme ? { rhyme: spec.rhyme } : {}),
      ...(nomChars.length ? { nom: nomChars, nomBooks: bookCount } : {}),
      ...(spec.viNoteKey ? { noteKey: spec.viNoteKey } : {}),
      ...(viDialects?.length ? { dialects: viDialects } : {}),
    },
    zhuang: zhuangItems,
    ...(surveys.length ? { surveys } : {}),
  }
})

const payload = {
  sources: {
    sanqianzi: '吳時任《三千字》（字學纂要），據越南語維基文庫 Tam thiên tự 核對',
    pinghua: 'LeiMaau《南寧亭子平話單字讀音表（總表）》（2019，MIT），經漢字音典 MCPDict 20261104；表內 1 級以外標為「可能為推導」',
    vietnamese: '越南語國語字與音標依 Kirby (2011) 河內／西貢音系（src/vietnamese-ipa.js）；喃字與南北方言分歧取自本站 data/nom-words.json、data/nom-dialects.json（含 de Rhodes 1651、Génibrel 1898、語保 2021）',
    wiktionary: '標準壯語拉丁壯文、詞義與部分古壯字取自英文及中文維基詞典（English & Chinese Wiktionary, CC BY-SA 4.0），武鳴音標依 src/bouyei-zhuang.js 推算並附詞條與授權連結',
    surveys: '壯侗實調分列於標準壯語之外，取自 ABVD、Li Fang-kuei (1956) 武鳴馬頭、Từ điển chữ Nôm Tày (2003, VNPF)、Gregerson & Edmondson (1998)、蒲春春 (2011)、王宇宙 (2022)、李生蘭 (2022)',
  },
  entries,
}

writeFileSync(OUT, `${JSON.stringify(payload, null, 2)}\n`)
console.log(`Wrote ${entries.length} trilingual entries (${entries.filter(e => e.section === 'opening').length} opening, ${entries.filter(e => e.surveys?.length).length} with surveys, ${entries.filter(e => e.vi.dialects?.length).length} with Vi dialect splits)`)
