import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ENCODED_BY_IDS, fangyanDacidianRows, fangyanziRows, openIdsRows, writeDialectSets } from '../scripts/sources/charsets-dialect.mjs'

const base = new URL('../app/public/charsets/', import.meta.url)
const members = (/** @type {string} */ id) => new Set(readFileSync(new URL(`${id}.txt`, base), 'utf8').split('\n').filter(Boolean))

test('a dialect set keeps the strict tier and leaves ordinary characters out', () => {
  expect(members('dialect_yue')).toContain('嘅')
  expect(members('dialect_yue')).toContain('咗')
  expect(members('dialect_guan')).toContain('甭')
  expect(members('dialect_wu')).toContain('嫑')
  expect(members('dialect_wu')).toContain('㬟')
  // 乞 and 比 sit only in the broad tier, which gives ordinary characters a dialect sense.
  expect(members('dialect_hakka').has('乞')).toBe(false)
  expect(members('dialect_wu').has('比')).toBe(false)
})

test('the Min sets split by where the list reads each row', () => {
  const min = members('dialect_min')
  for (const id of ['dialect_min_dong', 'dialect_min_nan']) for (const char of members(id)) expect(min).toContain(char)
  expect(members('dialect_min_dong')).toContain('乇')
})

test('a row with only an IDS becomes a record, never a member', () => {
  const rows = fangyanziRows([
    { type: '嚴式', char: '', ids: '⿱十八', group: ['吴'], pinyin: { 金華: 'tɛ' } },
    { type: '寬式', char: '比', group: ['吳'], pinyin: {} },
  ])
  expect(rows).toEqual([{ char: '', ids: '⿱十八', group: ['吳'], cities: ['金華'], def: '', readings: [['金華', 'tɛ']], note: '' }])
  const gukja = openIdsRows('ids\tchar\tcodepoint\tgroup\n⿱加乙\t乫\tU+4E6B\tkorean\n⿱乙丁\t\t\tkorean\n⿰土下\t圷\tU+5737\tkokuji\n', 'korean')
  expect(gukja.map(row => row.char || row.ids)).toEqual(['乫', '⿱乙丁'])
  const catalogue = JSON.parse(readFileSync(new URL('index.json', base), 'utf8'))
  const gukjaSet = catalogue.find((/** @type {{id: string}} */ row) => row.id === 'dialect_gukja')
  expect(gukjaSet.unencoded).toBe(gukjaSet.records.count)
})

test('a dialect set counts every source row, repeated characters included', () => {
  const out = mkdtempSync(join(tmpdir(), 'dialect-'))
  const rows = [
    { type: '嚴式', char: '乜', group: ['粵'], pinyin: { 廣州: 'mɐt' } },
    { type: '嚴式', char: '乜', group: ['粵'], pinyin: { 廣州: 'mɛ' } },
    { type: '嚴式', char: '', ids: '⿰口乜', group: ['粵'], pinyin: { 廣州: 'x' } },
    ...['官', '晉', '吳', '徽', '贛', '湘', '客', '平'].map(group => ({ type: '嚴式', char: '甭', group: [group], pinyin: {} })),
    { type: '嚴式', char: '乇', group: ['閩'], pinyin: { 福州: 'noʔ', 廈門: 'x' } },
  ]
  const openIds = 'ids\tchar\tcodepoint\tgroup\n⿰土下\t圷\tU+5737\tkokuji\n⿱加乙\t乫\tU+4E6B\tkorean\n'
  const catalogue = /** @type {any[]} */ ([])
  writeDialectSets(catalogue, { fangyanzi: rows, openIds }, out, text => text)
  const yue = catalogue.find(row => row.id === 'dialect_yue')
  expect([yue.chars, yue.unencoded, yue.total]).toEqual([1, 1, 3])
  const page = JSON.parse(readFileSync(join(out, 'dialect_rows.json'), 'utf8'))
  expect(page.find((/** @type {{ char: string }} */ row) => row.char === '乇').sets).toEqual(['dialect_min', 'dialect_min_dong', 'dialect_min_nan'])
  expect(page.find((/** @type {{ char: string }} */ row) => row.char === '圷').readings).toBeUndefined()
  rmSync(out, { recursive: true })
})

test('a Min row and its Fuzhou or Xiamen reading count as one doculect', async () => {
  const { doculects, groupDialects } = await import('../app/lib/dialects.js')
  expect(doculects([{ sets: ['dialect_min', 'dialect_min_dong'] }])).toBe(1)
  expect(doculects([{ sets: ['dialect_min', 'dialect_min_dong', 'dialect_min_nan'] }])).toBe(2)
  expect(doculects([{ sets: ['dialect_min', 'dialect_yue'] }])).toBe(2)
  // A Min row read only at Yong'an beside one read at Xiamen: two Min varieties.
  expect(doculects([{ sets: ['dialect_min'] }, { sets: ['dialect_min', 'dialect_min_nan'] }])).toBe(2)
  const sets = /** @type {any[]} */ (['dialect_yue', 'dialect_min'].map(id => ({ id })))
  const { entries } = groupDialects(sets, [
    { char: '乜', sets: ['dialect_min'], def: 'a' },
    { char: '乜', sets: ['dialect_yue'], def: 'b' },
    { char: '', ids: '⿰口乜', sets: ['dialect_yue'] },
  ])
  expect(entries.map(entry => [entry.key, entry.sets, entry.doculects, entry.rows.length])).toEqual([['乜', ['dialect_yue', 'dialect_min'], 2, 2], ['⿰口乜', ['dialect_yue'], 1, 1]])
})

test('curated 漢語方言大詞典 trial entries carry page citations and merge into dialect sets', () => {
  const data = JSON.parse(readFileSync(new URL('../data/dialect-fangyan-dacidian.json', import.meta.url), 'utf8'))
  const rows = fangyanDacidianRows(data)
  expect(rows.length).toBeGreaterThanOrEqual(20)
  for (const row of rows) {
    expect(Boolean(row.char || row.ids)).toBe(true)
    expect(row.group.length).toBeGreaterThan(0)
    expect(row.def.length).toBeGreaterThan(0)
    expect(row.source).toMatch(/《漢語方言大詞典》（中華書局，1999），第\d+頁$/)
  }
  expect(members('dialect_yue')).toContain('叻')
  expect(members('dialect_yue')).toContain('吖')
  expect(members('dialect_gan')).toContain('嗰')
  expect(members('dialect_hui')).toContain('朩')
  const page = JSON.parse(readFileSync(new URL('dialect_rows.json', base), 'utf8'))
  const unencoded = page.find((/** @type {{ ids?: string }} */ row) => row.ids === '⿰力乞')
  expect(unencoded).toBeDefined()
  expect(unencoded.sets).toContain('dialect_min')
  expect(unencoded.source).toContain('第1496頁')
})

test('writeDialectSets merges fangyanDacidian with validation, Min city matching, and stable legacy IDs', () => {
  const out = mkdtempSync(join(tmpdir(), 'dialect-dacidian-'))
  try {
    const baseFangyanzi = [
      { type: '嚴式', char: '乜', group: ['粵'], pinyin: { 廣州: 'mɐt' } },
      ...['官', '晉', '吳', '徽', '贛', '湘', '客', '平'].map(group => ({ type: '嚴式', char: '甭', group: [group], pinyin: {} })),
      { type: '嚴式', char: '乇', group: ['閩'], pinyin: { 福州: 'noʔ', 廈門: 'x' } },
    ]
    const openIds = 'ids\tchar\tcodepoint\tgroup\n⿰土下\t圷\tU+5737\tkokuji\n⿱加乙\t乫\tU+4E6B\tkorean\n'
    const dacidian = {
      entries: [
        { char: '叻', group: ['粤'], readings: [['廣東廣州', 'lɛk⁵⁵']], def: '聰明', page: 1220 },
        { char: '𰇇', ids: '⿰口二', group: ['闽'], readings: [['福建福州', 'no°'], ['福建廈門', 'no°']], def: '嘆詞', page: 1204 },
        { char: '', ids: '⿰力乞', group: ['閩'], readings: [['廣東汕頭', 'ŋik⁵']], def: '夾' },
      ],
    }
    const baseCatalogue = /** @type {any[]} */ ([])
    writeDialectSets(baseCatalogue, { fangyanzi: baseFangyanzi, openIds }, out, text => text)
    const legacyId = JSON.parse(readFileSync(join(out, 'dialect_rows.json'), 'utf8')).find((/** @type {{ char: string }} */ r) => r.char === '乜').id

    const mergedCatalogue = /** @type {any[]} */ ([])
    writeDialectSets(mergedCatalogue, { fangyanzi: baseFangyanzi, fangyanDacidian: dacidian, openIds }, out, text => text)
    const mergedRows = JSON.parse(readFileSync(join(out, 'dialect_rows.json'), 'utf8'))
    expect(mergedRows.find((/** @type {{ char: string }} */ r) => r.char === '乜').id).toBe(legacyId)
    expect(mergedRows.find((/** @type {{ char: string }} */ r) => r.char === '叻').sets).toEqual(['dialect_yue'])
    expect(mergedRows.find((/** @type {{ char: string }} */ r) => r.char === '𰇇').sets).toEqual(['dialect_min', 'dialect_min_dong', 'dialect_min_nan'])
    expect(mergedRows.find((/** @type {{ ids?: string }} */ r) => r.ids === '⿰力乞').source).toBe('許寶華、宮田一郎主編《漢語方言大詞典》（中華書局，1999）')
    expect(() => fangyanDacidianRows({ entries: [{ char: 17, group: ['粵'] }] })).toThrow()
    expect(() => fangyanDacidianRows({ entries: [{ char: '叻', group: ['粵'], readings: ['福州'] }] })).toThrow()
    expect(() => fangyanDacidianRows({ entries: [{ char: '叻', group: ['無效'] }] })).toThrow()
    expect(() => fangyanDacidianRows({ entries: [{ char: '叻', group: ['粵'], page: 0 }] })).toThrow()
  } finally {
    rmSync(out, { recursive: true })
  }
})

test('promotes encoded IDS rows across dialect_rows.json and charset files (#847)', () => {
  const page = JSON.parse(readFileSync(new URL('dialect_rows.json', base), 'utf8'))
  // All 8 characters reported in #847 plus audited Ext J Chinese dialect & Korean gukja rows are encoded.
  for (const [ids, char] of Object.entries(ENCODED_BY_IDS)) {
    const matching = page.filter((/** @type {{ ids?: string }} */ row) => row.ids === ids)
    expect(matching.length, ids).toBeGreaterThan(0)
    for (const row of matching) {
      expect(row.char, ids).toBe(char)
    }
  }
  expect(members('dialect_wu')).toContain('𲨶')
  expect(members('dialect_wu')).toContain('𲰵')
  expect(members('dialect_wu')).toContain('𲓝')
  expect(members('dialect_guan')).toContain('𲡜')
  expect(members('dialect_guan')).toContain('鿇')
  expect(members('dialect_guan')).toContain('𲷃')
  expect(members('dialect_hui')).toContain('𲲡')
  expect(members('dialect_min')).toContain('𲵵')
  expect(members('dialect_gukja')).toContain('𲏎')
  const catalogue = JSON.parse(readFileSync(new URL('index.json', base), 'utf8'))
  const hui = catalogue.find((/** @type {{ id: string }} */ row) => row.id === 'dialect_hui')
  expect(hui.unencoded).toBe(0)
  expect(hui.records).toBeUndefined()
})
