import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import letters from '../data/music-jianzi.json' with { type: 'json' }
import rawData from '../data/music.json' with { type: 'json' }
import { buildJianziEntries, ENCODED, foldNames, parseCsv, subsystemOf } from '../src/jianzi-n2645.js'
import { filterMusicEntries } from '../src/music.js'

const TABLES = join(import.meta.dir, '../scripts/sources/irg-n2645')
/** @param {string} name */
const read = name => readFileSync(join(TABLES, name), 'utf8')
const tables = { a: read('app-a.csv'), b: read('app-b.csv'), c: read('app-c.csv'), g: read('app-g.csv') }
const entries = /** @type {import('../src/music.js').MusicEntry[]} */ (letters)
/** @param {string} glyph */
const letter = glyph => entries.find(entry => (entry.char ?? entry.ids) === glyph)

describe('IRG N2645 fingering letters', () => {
  test('the stored data is what the tables and descriptions build', () => {
    expect(entries).toEqual(buildJianziEntries(tables, JSON.parse(read('descriptions.json')).groups))
  })

  test('every table row is one entry and no glyph repeats across the 減字譜 section', () => {
    expect([tables.a, tables.b, tables.c].map(text => parseCsv(text).length)).toEqual([277, 4, 136])
    const compounds = rawData.entries.filter(entry => entry.system === 'jianzi')
    expect(compounds.every(entry => entry.subsystem === 'compound')).toBe(true)
    const glyphs = [...entries, ...compounds].map(entry => entry.char ?? entry.ids)
    expect(glyphs.length).toBe(417 + compounds.length)
    expect(new Set(glyphs).size).toBe(glyphs.length)
  })

  test('sequences encoded in Unicode 17.0 are listed by their character', () => {
    const table = parseCsv(tables.c)
    for (const [sequence, char] of Object.entries(ENCODED)) {
      expect(table.some(row => row.Glyph === sequence)).toBe(true)
      expect(letter(char)?.id).toBe(`jz-u${char.codePointAt(0)?.toString(16)}`)
      expect(letter(sequence)).toBeUndefined()
    }
    expect(letter('𬺪')?.pitch).toBe('擺猱')
    expect(letter('𬺥')?.pitch).toBe('齊撮')
  })

  test('a letter without a description names the handbooks of Appendix G that use it', () => {
    expect(letter('⿴囗叀')).toMatchObject({ roleZh: '', refs: ['qinxue-congshu', 'tianwenge', 'qinxue-beiyao-n2645'] })
    expect(letter('点')?.refs).toEqual(['chengyitang'])
    expect(letter('𬺪')?.refs).toEqual(['qinxue-congshu']) // listed as &113;
    expect(letter('⿰彳⿱山𠮛')?.refs).toEqual(['woyunlou']) // described
    expect(entries.filter(entry => !entry.roleZh && entry.refs)).toHaveLength(21)
  })

  test('spellings of one name fold and different names stay', () => {
    expect(foldNames('弹 彈 弾')).toEqual(['彈'])
    expect(foldNames('勾 拘')).toEqual(['勾', '拘'])
    expect(foldNames('锁 琐 鎖 瑣 鏁 𬭲')).toEqual(['鎖', '瑣'])
    expect(letter('厶')?.pitch).toBe('蠲／涓／捐／疊蠲／疊涓／疊捐')
    expect(letter('一')?.pitch).toBe('一徽／一分／一弦／一次／一')
  })

  test('element marks set the category', () => {
    expect(['C', 'LS', 'MNS', 'MO', 'IS', 'A', 'T', ''].map(subsystemOf)).toEqual([
      'core-fingering', 'left-finger', 'position', 'position', 'initial', 'auxiliary', 'other-sign', 'small-sign',
    ])
  })

  test('folded spellings still find the letter', () => {
    const found = filterMusicEntries(entries, { query: '弹' }).map(entry => entry.char)
    expect(found).toContain('單')
    expect(filterMusicEntries(entries, { query: '夹弹' }).map(entry => entry.ids)).toEqual(['⿺乚尸'])
  })
})
