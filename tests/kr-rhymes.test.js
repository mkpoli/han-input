import { describe, expect, test } from 'bun:test'
import {
  ATTEST_SOURCE_BY_ID,
  KR_RHYME_BOOKS,
  KR_RHYME_ENTRIES,
  KR_RHYME_GROUPS,
  filterKrRhymes,
  groupCounts,
  rowReadingColors,
} from '../src/kr-rhymes.js'

describe('Korean rhyme books 東音/東俗音 dataset and helpers', () => {
  test('every entry has unique char, valid group, valid attestation sources, and at least one reading or attestation', () => {
    const seen = new Set()
    const groups = new Set(KR_RHYME_GROUPS)
    expect(KR_RHYME_ENTRIES.length).toBeGreaterThanOrEqual(50)
    expect(KR_RHYME_BOOKS.length).toBe(4)

    for (const e of KR_RHYME_ENTRIES) {
      expect(seen.has(e.char)).toBe(false)
      seen.add(e.char)
      expect(groups.has(e.group)).toBe(true)
      const hasReading = Boolean(e.dgju || e.hdje || e.sush || e.gjju)
      expect(hasReading || e.attest.length > 0).toBe(true)
      for (const a of e.attest) {
        expect(ATTEST_SOURCE_BY_ID.has(a.src)).toBe(true)
        expect(a.form.length).toBeGreaterThan(0)
        expect(a.gloss.length).toBeGreaterThan(0)
      }
    }
  })

  test('assigns identical color index to matching readings and distinct index to differing 東俗音', () => {
    const tong = KR_RHYME_ENTRIES.find(e => e.char === '穜')
    expect(tong).toBeDefined()
    if (!tong) return
    const colors = rowReadingColors(tong)
    expect(colors.get('동')).toBe(0)
    expect(colors.get('종')).toBe(1)
  })

  test('covers all rhyme groups and filters by group, feature, and query', () => {
    const counts = groupCounts(KR_RHYME_ENTRIES)
    for (const g of KR_RHYME_GROUPS) {
      expect(counts.get(g)).toBeGreaterThan(0)
    }
    expect(filterKrRhymes(KR_RHYME_ENTRIES, { query: '한듕만록' }).map(e => e.char)).toEqual(['中'])
    expect(filterKrRhymes(KR_RHYME_ENTRIES, { query: '\u1103\u1173\u11F0' }).map(e => e.char)).toEqual(['登'])
    expect(filterKrRhymes(KR_RHYME_ENTRIES, { feature: 'sok' }).length).toBeGreaterThanOrEqual(3)
    expect(filterKrRhymes(KR_RHYME_ENTRIES, { group: 'dgju1' }).length).toBe(16)
  })
})
