import { describe, expect, test } from 'bun:test'
import entries from '../data/baiwen.json' with { type: 'json' }
import { findBaiwen, KINDS, plainReading } from '../app/lib/baiwen.js'

const found = query => findBaiwen(entries, query).map(entry => entry.ids)

describe('the made characters of the Bai', () => {
  test('every entry has a reading, a page and its parts or a second use', () => {
    expect(entries.length).toBe(389)
    expect(new Set(entries.map(entry => entry.at)).size).toBe(entries.length)
    for (const entry of entries) {
      expect(entry.ids).toMatch(/^[⿰-⿻]/)
      expect(entry.ipa).toMatch(/^\p{L}[\p{L}\p{M}]*[⁰-⁵¹²³]*$/u)
      expect(entry.page).toBeWithin(108, 136)
      expect(KINDS).toContain(entry.kind)
      if (entry.kind !== 'loan') expect(entry.sense ?? entry.sound).toBeTruthy()
    }
  })
  test('a printed row keeps its reading, meaning, parts and page', () => {
    expect(entries.find(entry => entry.at === '4-6.18')).toEqual({ ids: '⿱双年', ipa: 'sua⁴⁴', kind: 'sense-sound', sense: ['年'], sound: ['双'], zh: '年', hans: '年', word: '今年', wordHans: '今年', page: 114, at: '4-6.18' })
  })
  test('second uses of one character follow its first entry', () => {
    const at = entries.flatMap((entry, i) => (entry.ids === '⿱耦牛' ? [[i, entry.kind, entry.hans]] : []))
    expect(at.map(([, ...rest]) => rest)).toEqual([['sense-sound', '牛'], ['loan', '凝结']])
    expect(at[1][0] - at[0][0]).toBe(1)
  })
  test('search by reading with and without tones and diacritics', () => {
    expect(plainReading('sv̩⁵⁵')).toBe('sv55')
    expect(found('sv55')).toContain('⿱梳蔗')
    expect(found('sua44')).toEqual(['⿱双年', '⿱双血', '⿱双言'])
  })
  test('a component is found where the column differs from the glyph', () => {
    expect(found('束')).toContain('⿰木条')
    expect(found('得')).toContain('⿰扌㝵')
  })
  test('glyphs printed with strokes left out are marked and have no character', () => {
    const short = entries.filter(entry => entry.short)
    expect(short.map(entry => entry.at)).toEqual(['4-5.18', '4-6.88', '4-6.107'])
    expect(short.some(entry => entry.char)).toBe(false)
  })
  test('search by meaning in both scripts and by part', () => {
    expect(found('铁')).toEqual(['⿱鉄泰', '⿰金尺'])
    expect(found('鐵')).toEqual(found('铁'))
    expect(found('鐵尺')).toContain('⿱鉄泰')
    expect(found('牛')).toContain('⿱耦牛')
    expect(found('双')).toContain('⿱双年')
    expect(found('双 sua44')).toHaveLength(3)
  })
})
