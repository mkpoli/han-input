import { describe, expect, test } from 'bun:test'
import data from '../data/nom-dialects.json' with { type: 'json' }
import mapData from '../data/nom-dialect-map.json' with { type: 'json' }
import { dialectGlyphs, findNomDialects, mapPointsOf } from '../app/lib/nom-dialects.js'
import { SPOTS } from '../scripts/sources/nom-dialect-map.mjs'

describe('Nôm dialect-split comparison table', () => {
  test('covers all five phonological split groups and 30 attested words', () => {
    expect(data.groups.map(g => g.id)).toEqual(['bl', 'ml', 's', 'tl', 'nh-d'])
    expect(data.words).toHaveLength(30)
    const counts = Object.fromEntries(data.groups.map(g => [g.id, data.words.filter(w => w.group === g.id).length]))
    expect(counts).toEqual({ bl: 6, ml: 9, s: 1, tl: 6, 'nh-d': 8 })
  })

  test('every word has glosses in all five locales and valid character/IDS entries without PUA', () => {
    const puaRe = /[\uE000-\uF8FF\u{F0000}-\u{10FFFF}]/u
    for (const word of data.words) {
      for (const locale of ['zh-Hant', 'zh-Hans', 'en', 'ja', 'ko']) {
        expect(word.gloss[locale], `${word.id}/${locale}`).toBeTruthy()
      }
      expect(word.rows.length).toBeGreaterThanOrEqual(3)
      for (const row of word.rows) {
        for (const item of row.chars ?? []) {
          expect(item.phonetic, `${word.id}/${row.label}`).toBeTruthy()
          if (item.ids) {
            expect(item.char).toBeUndefined()
            expect(item.ids).toMatch(/^[⿰-⿻]/u)
            expect(item.ids).not.toMatch(puaRe)
          } else {
            expect([...item.char]).toHaveLength(1)
            expect(item.char).toMatch(/\p{Script=Han}/u)
            expect(item.char).not.toMatch(puaRe)
          }
        }
      }
    }
  })

  test('places dual-reading characters 𨤰, 𥙧, 𨤧 in both south and north rows for lẽ/nhẽ', () => {
    const reason = data.words.find(w => w.id === 'reason')
    expect(reason).toBeDefined()
    const southChars = reason.rows.find(r => r.kind === 'south').chars.map(c => c.char)
    const northChars = reason.rows.find(r => r.kind === 'north').chars.map(c => c.char)
    for (const ch of ['𨤰', '𥙧', '𨤧']) {
      expect(southChars).toContain(ch)
      expect(northChars).toContain(ch)
    }
  })

  test('marks Middle Vietnamese ml-/l- and mnh-/nh- dialect variants and places 𢁋 under 中古', () => {
    const moon = data.words.find(w => w.id === 'moon')
    expect(moon.rows.find(r => r.kind === 'old').chars.map(c => c.char)).toContain('𢁋')

    const mistake = data.words.find(w => w.id === 'mistake')
    expect(mistake.rows.filter(r => r.label.startsWith('old-')).map(r => r.label)).toEqual(['old-ml', 'old-l', 'old-mnh'])
  })

  test('records Jing three-island initial correspondences and unencoded ⿰俞陆 for six', () => {
    expect(data.jingInitials).toHaveLength(4)
    const six = data.words.find(w => w.id === 'six')
    const jing = six.rows.find(r => r.kind === 'jing')
    expect(jing.reading).toContain('tʰaːu³⁵')
    expect(jing.chars[0].ids).toBe('⿰俞陆')
  })
})

describe('dialect search filtering', () => {
  test('matches Vietnamese readings with or without diacritics, glosses, and Nôm characters', () => {
    expect(findNomDialects(data.words, 'bloi').map(w => w.id)).toContain('sky')
    expect(findNomDialects(data.words, '𨤰').map(w => w.id)).toEqual(['reason'])
    expect(findNomDialects(data.words, '道理').map(w => w.id)).toEqual(['reason'])
    expect(findNomDialects(data.words, 'tʰaːu').map(w => w.id)).toEqual(['six'])
    expect(findNomDialects(data.words, 'trời, sáu').map(w => w.id)).toEqual(['sky', 'six'])
    expect(findNomDialects(data.words, '', 'bl')).toHaveLength(6)
  })

  test('collects unique single-character glyphs for font loading', () => {
    const glyphs = dialectGlyphs(data.words)
    expect(glyphs).toContain('𢁋')
    expect(glyphs).toContain('𨤰')
    expect(glyphs).not.toContain('⿰俞陆')
  })

  test('maps attested dialect rows to valid geographic spots and basemap geometry', () => {
    expect(mapData.land.length).toBeGreaterThan(100)
    expect(mapData.borders.length).toBeGreaterThan(100)
    for (const word of data.words) {
      const pts = mapPointsOf(word)
      expect(pts.length, word.id).toBeGreaterThan(0)
      for (const pt of pts) {
        expect(SPOTS[pt.spotId], `${word.id}/${pt.spotId}`).toBeDefined()
        expect(pt.reading, `${word.id}/${pt.spotId}`).toBeTruthy()
      }
    }
    const sky = mapPointsOf(data.words.find(w => w.id === 'sky'))
    expect(sky.map(p => p.spotId)).toEqual(['south', 'north', 'jing', 'hoabinh', 'bi', 'sonla', 'thanhhoa'])
    const six = mapPointsOf(data.words.find(w => w.id === 'six'))
    expect(six.map(p => p.spotId)).toEqual(['jing', 'hoabinh', 'bi', 'sonla', 'thanhhoa'])
  })

  test('finds dialect words by resolved IDS matches and direct unencoded IDS (including wildcards)', () => {
    const idsMatches = new Map([['⿰車𠦳', { described: new Set(['𨤰']), contains: new Set() }]])
    expect(findNomDialects(data.words, '⿰車𠦳', 'all', idsMatches).length).toBeGreaterThan(0)
    expect(findNomDialects(data.words, '⿰俞陆', 'all').length).toBeGreaterThan(0)
    expect(findNomDialects(data.words, '⿰俞⬚', 'all').length).toBeGreaterThan(0)
  })
})
