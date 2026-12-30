import { describe, expect, test } from 'bun:test'
import {
  TRILINGUAL_ENTRIES,
  TRILINGUAL_SOURCES,
  filterTrilingual,
  trilingualCounts,
} from '../src/trilingual.js'

describe('trilingual (漢京壯三語對照)', () => {
  test('dataset has 55 verified entries with complete Pinghua and Vietnamese IPA', () => {
    expect(TRILINGUAL_ENTRIES.length).toBe(55)
    for (const entry of TRILINGUAL_ENTRIES) {
      expect(entry.pinghua.readings.length).toBeGreaterThan(0)
      expect(entry.vi.sv.length).toBeGreaterThan(0)
      expect(entry.vi.svIpa.length).toBeGreaterThan(0)
      expect(entry.vi.word.length).toBeGreaterThan(0)
      expect(entry.vi.ipaHanoi.length).toBeGreaterThan(0)
      for (const z of entry.zhuang) {
        expect(z.source).toBe('wiktionary')
        expect(z.ipa.length).toBeGreaterThan(0)
      }
    }
    expect(TRILINGUAL_SOURCES.wiktionary).toContain('CC BY-SA 4.0')
  })

  test('opening section preserves 《三千字》 order and rhyme chains', () => {
    const opening = filterTrilingual(TRILINGUAL_ENTRIES, { filter: 'opening' })
    expect(opening.length).toBe(40)
    expect(opening.slice(0, 6).map(e => e.char)).toEqual(['天', '地', '舉', '存', '子', '孫'])
    expect(opening[1].vi.rhyme).toBe('-ất')
    expect(opening[2].vi.rhyme).toBe('-ất')
  })

  test('counts and filters isolate Tai-Kadai surveys and Vietnamese dialect splits', () => {
    const counts = trilingualCounts(TRILINGUAL_ENTRIES)
    expect(counts.all).toBe(55)
    expect(counts.opening).toBe(40)
    expect(counts.surveys).toBeGreaterThanOrEqual(16)
    expect(counts['vi-dialects']).toBeGreaterThanOrEqual(7)

    const surveyRows = filterTrilingual(TRILINGUAL_ENTRIES, { filter: 'surveys' })
    expect(surveyRows.every(e => Boolean(e.surveys?.length))).toBe(true)

    const viDialectRows = filterTrilingual(TRILINGUAL_ENTRIES, { filter: 'vi-dialects' })
    expect(viDialectRows.some(e => e.char === '天')).toBe(true)
  })

  test('search matches across Han, Pinghua, Vietnamese, Zhuang, and survey places', () => {
    expect(filterTrilingual(TRILINGUAL_ENTRIES, { query: 'mbwn' }).map(e => e.char)).toEqual(['天'])
    expect(filterTrilingual(TRILINGUAL_ENTRIES, { query: 'trời' }).map(e => e.char)).toEqual(['天'])
    expect(filterTrilingual(TRILINGUAL_ENTRIES, { query: 'troi' }).map(e => e.char)).toEqual(['天'])
    expect(filterTrilingual(TRILINGUAL_ENTRIES, { query: '望謨' }).length).toBeGreaterThan(0)
  })

  test('homophones keep senses and Sawndip forms strictly separated', () => {
    const gui = TRILINGUAL_ENTRIES.find(e => e.char === '歸')
    expect(gui?.surveys).toBeUndefined()
    expect(gui?.zhuang[0]?.forms).toBeUndefined()

    const hua = TRILINGUAL_ENTRIES.find(e => e.char === '花')
    expect(hua?.zhuang[0]?.forms).not.toContain('骼')

    const zu = TRILINGUAL_ENTRIES.find(e => e.char === '足')
    expect(zu?.zhuang[0]?.forms).toBeUndefined()

    const nan = TRILINGUAL_ENTRIES.find(e => e.char === '難')
    expect(nan?.zhuang[0]?.forms).toBeUndefined()

    const ai = TRILINGUAL_ENTRIES.find(e => e.char === '愛')
    expect(ai?.zhuang[0]?.wiktEdition).toBe('zh')

    const yue = TRILINGUAL_ENTRIES.find(e => e.char === '月')
    expect(yue?.zhuang[0]?.dialectal).toBe(true)
    expect(yue?.zhuang[0]?.forms).not.toContain('蚓')
  })
})
