import { describe, expect, test } from 'bun:test'
import {
  KANGXI_RADICALS,
  SPLIT_RADICALS,
  findSplitRadical,
  formatRadicalQuery,
  groupByResidualStrokes,
  hasSplitRadicals,
  parseRadicalQuery,
  splitsForRadical,
} from '../src/radicals.js'

describe('radicals', () => {
  test('lists all 214 Kangxi radicals', () => {
    expect(KANGXI_RADICALS).toHaveLength(214)
    expect(KANGXI_RADICALS[0]).toBe('\u2F00')
    expect(KANGXI_RADICALS[101]).toBe('\u2F65')
    expect(KANGXI_RADICALS[213]).toBe('\u2FD5')
  })

  test('curated split radicals are well-formed and include 男 under 田', () => {
    const ids = new Set()
    for (const entry of SPLIT_RADICALS) {
      expect(ids.has(entry.id)).toBe(false)
      ids.add(entry.id)
      expect(entry.parent).toBeGreaterThanOrEqual(1)
      expect(entry.parent).toBeLessThanOrEqual(214)
      expect(entry.strokes).toBeGreaterThan(0)
      expect(entry.parts.length).toBeGreaterThan(0)
      expect(entry.id).toBe(`${entry.parent}.${entry.glyph}`)
    }
    const nan = findSplitRadical(102, '男')
    expect(nan).not.toBeNull()
    expect(nan?.kind).toBe('compound')
    expect(nan?.strokes).toBe(7)
    expect(hasSplitRadicals(102)).toBe(true)
    expect(hasSplitRadicals(1)).toBe(false)
    expect(splitsForRadical(102).map(s => s.glyph)).toContain('男')
    const ji = findSplitRadical(30, '㗊')
    expect(ji).not.toBeNull()
    expect(ji?.kind).toBe('compound')
    expect(ji?.strokes).toBe(12)
    expect(splitsForRadical(10).map(s => [s.glyph, s.kind, s.strokes])).toEqual([
      ['光', 'compound', 6],
      ['先', 'compound', 6],
      ['克', 'compound', 7],
    ])
    expect(splitsForRadical(40).map(s => [s.glyph, s.kind, s.strokes])).toEqual([['𪧇', 'compound', 7]])
    expect(splitsForRadical(44).map(s => [s.glyph, s.kind, s.strokes])).toEqual([['尾', 'compound', 7]])
  })

  test('parseRadicalQuery handles Kangxi, split, cross-radical, remainder, component filter, and invalid queries', () => {
    expect(parseRadicalQuery('102')).toEqual({ radical: 102, split: null, remainder: false, allRadicals: false, filter: '' })
    const nan = parseRadicalQuery('102.男')
    expect(nan.radical).toBe(102)
    expect(nan.split?.id).toBe('102.男')
    expect(nan.remainder).toBe(false)
    expect(nan.allRadicals).toBe(false)
    expect(nan.filter).toBe('')

    const nanAll = parseRadicalQuery('102.男:all')
    expect(nanAll.radical).toBe(102)
    expect(nanAll.split?.id).toBe('102.男')
    expect(nanAll.allRadicals).toBe(true)

    const filtered = parseRadicalQuery('85.氵+木')
    expect(filtered.radical).toBe(85)
    expect(filtered.split?.id).toBe('85.氵')
    expect(filtered.filter).toBe('木')

    const plane2 = parseRadicalQuery('140+𠂇')
    expect(plane2.radical).toBe(140)
    expect(plane2.filter).toBe('𠂇')

    const xinAll = parseRadicalQuery('61.忄:all')
    expect(xinAll.split?.id).toBe('61.忄')
    expect(xinAll.allRadicals).toBe(false)

    expect(parseRadicalQuery('102.-')).toEqual({ radical: 102, split: null, remainder: true, allRadicals: false, filter: '' })
    expect(parseRadicalQuery('1.-')).toEqual({ radical: 1, split: null, remainder: false, allRadicals: false, filter: '' })
    expect(parseRadicalQuery('102.未知')).toEqual({ radical: 102, split: null, remainder: false, allRadicals: false, filter: '' })
    expect(parseRadicalQuery('')).toEqual({ radical: 0, split: null, remainder: false, allRadicals: false, filter: '' })
    expect(parseRadicalQuery('0')).toEqual({ radical: 0, split: null, remainder: false, allRadicals: false, filter: '' })
    expect(parseRadicalQuery('215')).toEqual({ radical: 0, split: null, remainder: false, allRadicals: false, filter: '' })
    expect(parseRadicalQuery('abc')).toEqual({ radical: 0, split: null, remainder: false, allRadicals: false, filter: '' })
  })

  test('formatRadicalQuery round-trips radical, split, scope, remainder, and component filter', () => {
    const nan = findSplitRadical(102, '男')
    expect(formatRadicalQuery({ radical: 140, filter: '日' })).toBe('140+日')
    expect(formatRadicalQuery({ radical: 102, split: nan, allRadicals: true, filter: '女' })).toBe('102.男:all+女')
    expect(formatRadicalQuery({ radical: 102, remainder: true, filter: '力' })).toBe('102.-+力')
    expect(formatRadicalQuery({ radical: 0, filter: '木' })).toBe('')
  })

  test('groupByResidualStrokes groups plain, compound split, cross-radical split, allograph split, remainder, and component filter', () => {
    const rows = new Map([
      ['田', { strokes: 5, radical: '102.0' }],
      ['男', { strokes: 7, radical: '102.2' }],
      ['𤱘', { strokes: 12, radical: '102.7' }],
      ['界', { strokes: 9, radical: '102.4' }],
      ['甥', { strokes: 12, radical: '100.7' }],
      ['舅', { strokes: 13, radical: '134.7' }],
      ['沐', { strokes: 7, radical: '85.4' }],
      ['淋', { strokes: 11, radical: '85.8' }],
      ['江', { strokes: 6, radical: '85.3' }],
      ['心', { strokes: 4, radical: '61.0' }],
      ['忙', { strokes: 6, radical: '61.3' }],
      ['思', { strokes: 9, radical: '61.5' }],
    ])

    expect(groupByResidualStrokes(rows, 102)).toEqual([
      [0, ['田']],
      [2, ['男']],
      [4, ['界']],
      [7, ['𤱘']],
    ])

    const nan = findSplitRadical(102, '男')
    expect(groupByResidualStrokes(rows, 102, { split: nan, memberSet: new Set(['𤱘', '甥', '舅']) })).toEqual([
      [0, ['男']],
      [5, ['𤱘']],
    ])

    expect(groupByResidualStrokes(rows, 102, { split: nan, memberSet: new Set(['𤱘', '甥', '舅']), allRadicals: true })).toEqual([
      [0, ['男']],
      [5, ['𤱘', '甥']],
      [6, ['舅']],
    ])

    expect(groupByResidualStrokes(rows, 102, { excludeSet: new Set(['男', '𤱘']) })).toEqual([
      [0, ['田']],
      [4, ['界']],
    ])

    const shuiLeft = findSplitRadical(85, '氵')
    expect(groupByResidualStrokes(rows, 85, {
      split: shuiLeft,
      memberSet: new Set(['沐', '淋', '江']),
      filterGlyph: '木',
      filterSet: new Set(['沐', '淋']),
    })).toEqual([
      [4, ['沐']],
      [8, ['淋']],
    ])

    const xinLeft = findSplitRadical(61, '忄')
    expect(groupByResidualStrokes(rows, 61, { split: xinLeft, memberSet: new Set(['忙']) })).toEqual([
      [3, ['忙']],
    ])
  })
})
