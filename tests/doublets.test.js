import { describe, expect, test } from 'bun:test'
import {
  DOUBLET_COLUMNS,
  DOUBLET_SOURCES,
  DOUBLETS,
  columnCounts,
  filterDoublets,
  glossKey,
} from '../src/doublets.js'

const VALID_STRATA = new Set(['go', 'kan', 'to', 'kanyo'])

describe('Japanese kanji-word doublets dataset and helpers', () => {
  test('every entry has unique word, at least two distinct readings, and matching morpheme parts', () => {
    const seen = new Set()
    expect(DOUBLETS.length).toBeGreaterThanOrEqual(30)
    for (const entry of DOUBLETS) {
      expect(seen.has(entry.word)).toBe(false)
      seen.add(entry.word)

      const readings = DOUBLET_COLUMNS.flatMap(col => entry[col] ?? [])
      expect(readings.length).toBeGreaterThanOrEqual(2)
      const uniqueKana = new Set(readings.map(r => r.kana))
      expect(uniqueKana.size).toBe(readings.length)

      for (const r of readings) {
        expect(r.parts.map(p => p.k).join('')).toBe(entry.word)
        expect(r.parts.map(p => p.r).join('')).toBe(r.kana)
        for (const p of r.parts) {
          expect(VALID_STRATA.has(p.s)).toBe(true)
        }
        for (const lang of ['en', 'ja', 'zhHant', 'zhHans', 'ko']) {
          expect(typeof r.gloss[lang]).toBe('string')
          expect(r.gloss[lang].trim().length).toBeGreaterThan(0)
        }
      }
    }
  })

  test('covers all four columns (go, kan, mixed, to) and cites authoritative sources', () => {
    const counts = columnCounts(DOUBLETS)
    for (const col of DOUBLET_COLUMNS) {
      expect(counts.get(col)).toBeGreaterThan(0)
    }
    expect(DOUBLET_SOURCES.length).toBeGreaterThanOrEqual(3)
  })

  test('filters by kanji, kana, localized gloss, and column', () => {
    expect(filterDoublets(DOUBLETS, { query: '和尚' }).map(e => e.word)).toEqual(['和尚'])
    expect(filterDoublets(DOUBLETS, { query: 'おしょう' }).map(e => e.word)).toEqual(['和尚'])
    expect(filterDoublets(DOUBLETS, { query: 'ゆいごん' }).map(e => e.word)).toEqual(['遺言'])
    expect(filterDoublets(DOUBLETS, { column: 'to' }).every(e => (e.to?.length ?? 0) > 0)).toBe(true)
    expect(filterDoublets(DOUBLETS, { column: 'mixed', query: 'いごん' }).map(e => e.word)).toEqual(['遺言'])
  })

  test('maps UI locales to gloss keys', () => {
    expect(glossKey('ja')).toBe('ja')
    expect(glossKey('ko')).toBe('ko')
    expect(glossKey('zh-Hant')).toBe('zhHant')
    expect(glossKey('zh-Hans')).toBe('zhHans')
    expect(glossKey('en')).toBe('en')
  })
})
