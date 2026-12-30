import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { guifanCodes, jinmeiCodes, KNOWN_LEVELS, OFFICIAL_SETS, officialCodes, PAGE_SETS, tableRows } from '../scripts/sources/charsets-official.mjs'
import { roleCandidates } from '../app/lib/role-find.js'
import { compactTableTags, tablesOf } from '../app/lib/char-tables.js'

const base = new URL('../app/public/charsets/', import.meta.url)
const text = (/** @type {string} */ file) => readFileSync(new URL(file, base), 'utf8')
/** @type {import('../app/lib/charsets.js').Charset[]} */
const catalogue = JSON.parse(text('index.json'))
const entry = (/** @type {string} */ id) => /** @type {import('../app/lib/charsets.js').Charset} */ (catalogue.find(set => set.id === id))
const codes = (/** @type {string} */ id) => new Map(text(`${id}.codes.tsv`).split('\n').filter(Boolean).map(line => /** @type {[string, string]} */ (line.split('\t'))))
const counts = (/** @type {string} */ id) => entry(id).levels?.map(level => level.count)

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })
/** @type {string[]} */
const asked = []
const serve = () => {
  asked.length = 0
  globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
    asked.push(url)
    const file = new URL(url.replace('/charsets/', ''), base)
    return existsSync(file) ? new Response(readFileSync(file)) : new Response('', { status: 404 })
  })
}

describe('reading a table', () => {
  test('splits the listed form from the forms in brackets', () => {
    expect(tableRows('# head\n一\n乱〔亂〕\n户〔戶〕〔戸〕〔戶〕\n爱\t愛\n')).toEqual([
      { char: '一', forms: [] }, { char: '乱', forms: ['亂'] }, { char: '户', forms: ['戶', '戸', '戶'] }, { char: '爱', forms: [] }])
    expect(() => tableRows('乱亂')).toThrow()
  })
  test('marks the regional forms and leaves an IDS out', () => {
    const set = (/** @type {any} */ forms) => /** @type {any} */ ({ forms, parts: [{ file: 'a', code: '' }] })
    expect([...officialCodes(set('regions'), () => '户〔戶〕〔戸〕〔戶〕').codes]).toEqual([['户', '1'], ['戶', '1TK'], ['戸', '1J']])
    expect([...officialCodes(set('both'), () => '奬〔⿱戛犬〕\n鉢〔缽盋〕').codes]).toEqual([['奬', '1'], ['鉢', '2'], ['缽', '2X'], ['盋', '2X']])
    expect([...officialCodes(set('main'), () => '乱〔亂〕').codes]).toEqual([['乱', '1']])
  })
  test('a folded old form gets its own code point, and an unknown one fails', () => {
    const known = new Set(['渚', '\uFA46', '\uFA45', '緖'])
    expect([...jinmeiCodes('渚〔渚〕', '海〔海〕\n緖〔緒〕', known).keys()]).toEqual(['渚', '\uFA46', '\uFA45', '緖'])
    expect(() => jinmeiCodes('渚〔渚〕', '緒〔緒〕', known)).toThrow()
  })
  test('a listed character keeps its own number', () => {
    const read = (/** @type {string} */ file) => file.includes('一') ? '厂\n后' : file.includes('二') ? '嘏' : '㑇'
    expect(Object.fromEntries(guifanCodes(new Map([['厂', '0001'], ['后', '0001X'], ['廠', '0001X']]), read))).toEqual({ 厂: '0001', 后: '0002', 嘏: '0003', 㑇: '0004', 廠: '0001X' })
  })
})

describe('the official tables', () => {
  test('hold the numbers the tables state', () => {
    const sizes = Object.fromEntries(OFFICIAL_SETS.map(set => [set.id, entry(set.id).chars]))
    expect(sizes).toEqual({ j_gk: 1026, j_ty: 1983, j_tj: 1850, g_ty: 7000, g_dt: 256, g_bs: 201, g_yy: 5500, g_gj: 3000, g_sx: 1200, g_yj: 3500, g_jb: 300,
      g_yt: 1858, t_xz: 408, k_im: 9090, s_hl: 1655, cjk_808: 1137, cjk_common: 6387 })
    expect(counts('j_gk')).toEqual([80, 160, 200, 202, 193, 191])
    expect(counts('g_tg')?.slice(0, 3)).toEqual([3500, 3000, 1605])
    // Every member of a set whose parts cover it has a level, 廼 (0020Y1) of 通用规范 included.
    for (const id of ['g_tg', 'j_gk', 'g_1j', 'g_cy', 'g_yt', 'g_yy', 'g_gj', 'j_jm', 'k_gy', 'cjk_common']) expect([id, counts(id)?.reduce((a, b) => a + b, 0)]).toEqual([id, entry(id).chars])
    expect(counts('j0')).toEqual([2965, 3390])
    expect(counts('g0')).toEqual([3755, 3008])
    expect(counts('k_gy')).toEqual([900, 900])
  })
  test('every level counts its members, and no member is in two', () => {
    for (const set of catalogue.filter(row => row.levels)) {
      const held = codes(set.id)
      const seen = new Set()
      for (const level of set.levels ?? []) {
        const found = [...held].filter(([, code]) => new RegExp(level.match).test(code)).map(([char]) => char)
        expect([set.id, level.names.en, found.length]).toEqual([set.id, level.names.en, level.count])
        for (const char of found) { expect(seen.has(char)).toBe(false); seen.add(char) }
      }
    }
    expect(catalogue.filter(row => row.levels).map(row => row.id)).toEqual(expect.arrayContaining(Object.keys(KNOWN_LEVELS)))
  })
  test('member files, codes and catalogue agree', () => {
    for (const { id } of [...OFFICIAL_SETS, { id: 'j_jm' }, { id: 'j3' }, { id: 'j4' }, { id: 'g_tg' }]) {
      const members = text(`${id}.txt`).split('\n').filter(Boolean)
      expect(members).toHaveLength(entry(id).chars)
      expect(new Set(codes(id).keys())).toEqual(new Set(members))
    }
  })
  test('Hong Kong forms follow the Education Bureau', () => {
    const forms = codes('h_cy')
    expect([forms.get('媪'), forms.get('睾'), forms.has('媼'), forms.has('睪'), forms.size]).toEqual(['0941', '2772', false, false, 4762])
  })
  test('every note exists in every language', () => {
    for (const locale of ['en', 'ja', 'ko', 'zh-Hans', 'zh-Hant']) {
      const messages = JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'))
      for (const set of catalogue) if (set.source.noteKey) expect([locale, set.source.noteKey, typeof messages[set.source.noteKey]]).toEqual([locale, set.source.noteKey, 'string'])
      for (const { id } of OFFICIAL_SETS) expect(entry(id).source.note).toBeUndefined()
    }
  })
  test('personal-name kanji and JIS X 0213 keep the old forms', () => {
    const names = codes('j_jm')
    expect(names.size).toBe(864)
    for (const char of ['勒', '緖', '\uFA45']) expect(names.has(char)).toBe(true)
    for (const char of ['緒', '海']) expect(names.has(char)).toBe(false)
    expect([codes('j3').get('\uFA4F'), codes('j3').has('佑'), codes('j3').size, codes('j4').size]).toEqual(['8924', false, 1259, 2436])
  })
})

describe('on the pages', () => {
  test('a character names its tables and levels from one shard', async () => {
    serve()
    const found = await tablesOf('学')
    const level = (/** @type {string} */ id) => found.find(row => row.id === id)?.levelNames?.en
    expect([level('j_gk'), level('g_tg'), level('g_gj')]).toEqual(['Year 1', 'Level 1', 'Level 1'])
    expect(found.find(row => row.id === 'j_gk')?.level).toBe(1)
    expect(asked).toEqual(['/charsets/tables/index.json', '/charsets/tables/22.tsv'])
    expect(await tablesOf('ab')).toEqual([])
    expect(await tablesOf('\u{3FFFD}')).toEqual([])
  })
  test('the shards repeat the sets', async () => {
    serve()
    const has = async (/** @type {string} */ char) => new Set((await tablesOf(char)).map(row => row.id))
    for (const char of ['貓', '海', '勒', '\uFA45', '㑇']) expect(await has(char)).toEqual(new Set(PAGE_SETS.filter(id => codes(id).has(char))))
  })
  test('a component search stays inside the level', async () => {
    serve()
    const at = (/** @type {string} */ char) => /** @type {any} */ ({ mappedChar: char })
    const set = { ...entry('j_gk'), records: undefined }
    const found = await roleCandidates(null, set, ['学', '水'], [], [at('河'), at('学')])
    expect(found.map(row => row.mappedChar)).toEqual(['学'])
  })
  test('Find narrows a set to a level', async () => {
    serve()
    // Its own copy of the module: other tests leave a stand-in catalogue in the shared one.
    const { levelMembers, loadCharsets } = /** @type {typeof import('../app/lib/charsets.js')} */ (await import(`../app/lib/charsets.js?${'levels'}`))
    const set = (await loadCharsets()).find(row => row.id === 'j_gk')
    const all = new Set(codes('j_gk').keys())
    expect((await levelMembers(set, 1, all)).size).toBe(80)
    expect((await levelMembers(set, 0, all)).size).toBe(1026)
    expect((await levelMembers(set, 9, all)).size).toBe(1026)
  })
  test('compactTableTags picks at most one representative tag per region with g_tg level labels', async () => {
    serve()
    const east = await tablesOf('東')
    const eastTags = compactTableTags(east)
    expect(eastTags.map(tag => tag.row.id)).toEqual(['g_tg', 't_a', 'h_cy', 'j_jy', 'k_gy', 'cjk_808'])
    expect(eastTags.find(tag => tag.row.id === 'g_tg')?.labels.zh).toBe('通規附')
    const country = await tablesOf('国')
    const countryTags = compactTableTags(country)
    expect(countryTags.find(tag => tag.row.id === 'g_tg')?.labels.zh).toBe('通規一')
    expect(compactTableTags([])).toEqual([])
  })
})
