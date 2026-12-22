import { describe, expect, test } from 'bun:test'
import { applyTSourceIdsToRecords, indexZitongPlane, parseTSourceCode, pickBabelStoneIds, resolveTSourceIds } from '../scripts/tsource-ids.mjs'
import { recordIdsSource } from '../app/lib/glyph-ids.js'

describe('parseTSourceCode', () => {
  test('converts CNS GL hex bytes to 4-digit decimal ku-ten', () => {
    expect(parseTSourceCode('TC-214E')).toEqual({ code: 'TC-214E', plane: 'tc', kuten: '0146' })
    expect(parseTSourceCode('TD-3944')).toEqual({ code: 'TD-3944', plane: 'td', kuten: '2536' })
    expect(parseTSourceCode('TE-2B6A')).toEqual({ code: 'TE-2B6A', plane: 'te', kuten: '1174' })
  })

  test('extracts a T-source code from multi-source fields', () => {
    expect(parseTSourceCode('TC-2D59 G_XC201924')).toEqual({ code: 'TC-2D59', plane: 'tc', kuten: '1357' })
  })

  test('returns null for non-T sources and out-of-range coordinates', () => {
    expect(parseTSourceCode('G_ZFY00754')).toBeNull()
    expect(parseTSourceCode('JK-75314')).toBeNull()
    expect(parseTSourceCode('UTC00249')).toBeNull()
    expect(parseTSourceCode('TC-0021')).toBeNull()
    expect(parseTSourceCode('TC-7F21')).toBeNull()
    expect(parseTSourceCode(null)).toBeNull()
  })
})

describe('pickBabelStoneIds', () => {
  test('prefers the Taiwan (T) sequence and avoids placeholders', () => {
    expect(pickBabelStoneIds('⿰月皇(G) ⿰⺼皇(T)', 'T')).toBe('⿰⺼皇')
    expect(pickBabelStoneIds('⿳𫜹巩寸(GT) ⿱{43}𭔫(P)', 'T')).toBe('⿳𫜹巩寸')
    expect(pickBabelStoneIds('⿺辶圣(G)', 'T')).toBe('⿺辶圣')
    expect(pickBabelStoneIds('一(GHTJKPV)', 'T')).toBeNull()
  })
})

describe('resolveTSourceIds and applyTSourceIdsToRecords', () => {
  const planes = new Map([
    ['tc', indexZitongPlane({ rows: [['1307', '⿱十且', {}], ['5376', '𡬶', {}]] })],
    ['td', indexZitongPlane({ rows: [['2828', '𬛍', {}]] })],
  ])
  const encodedIds = {
    zitools: new Map([['𬛍', '⿰⺼泰']]),
    babelstone: new Map([['𡬶', '⿳𫜹巩寸'], ['𬛍', '⿰月泰']]),
  }

  test('resolves direct Zitong IDS and encoded character fallbacks', () => {
    expect(resolveTSourceIds('TC-2D27', planes, encodedIds)).toEqual({ ids: '⿱十且', idsSource: 'zi.tools' })
    expect(resolveTSourceIds('TD-3C3C', planes, encodedIds)).toEqual({ ids: '⿰⺼泰', idsSource: 'zi.tools', idsEntry: '𬛍' })
    expect(resolveTSourceIds('TC-556C', planes, encodedIds)).toEqual({ ids: '⿳𫜹巩寸', idsSource: 'zi.tools', idsEntry: '𡬶' })
    expect(resolveTSourceIds('TE-2121', planes, encodedIds)).toBeNull()
  })

  test('replaces guesses on T-source records and keeps guesses on non-T-source records', () => {
    const records = [
      { serial: '2A7F5', source: 'TC-2D27', guess: { ids: '⿱十⿴𠀃三', confidence: 0.71, model: 'han2ids-v0.14-zitools-soup', variant: 'em' } },
      { serial: '2A84A', source: 'G_ZFY00754', guess: { ids: '⿰口芉', confidence: 0.92, model: 'han2ids-v0.14-zitools-soup', variant: 'em' } },
      { serial: '2AA06', source: 'TC-556C', guess: { ids: '⿳𫜹巩寸', confidence: 0.88, model: 'han2ids-v0.14-zitools-soup', variant: 'em' } },
    ]
    const stats = applyTSourceIdsToRecords(records, planes, encodedIds)
    expect(stats).toEqual({ matched: 2, replacedGuess: 2, keptGuess: 1 })
    expect(records[0]).toEqual({ serial: '2A7F5', source: 'TC-2D27', ids: '⿱十且', idsSource: 'zi.tools' })
    expect(records[1].ids).toBeUndefined()
    expect(records[1].guess).toEqual({ ids: '⿰口芉', confidence: 0.92, model: 'han2ids-v0.14-zitools-soup', variant: 'em' })
    expect(records[2]).toEqual({ serial: '2AA06', source: 'TC-556C', ids: '⿳𫜹巩寸', idsSource: 'zi.tools', idsEntry: '𡬶' })
  })
})

describe('recordIdsSource', () => {
  test('links to the zi.tools entry for both direct IDS and encoded characters', () => {
    expect(recordIdsSource({ ids: '⿱十且', idsSource: 'zi.tools' })).toEqual({
      name: 'zi.tools',
      url: 'https://zi.tools/zi/%E2%BF%B1%E5%8D%81%E4%B8%94',
    })
    expect(recordIdsSource({ ids: '⿳𫜹巩寸', idsSource: 'zi.tools', idsEntry: '𡬶' })).toEqual({
      name: 'zi.tools',
      url: 'https://zi.tools/zi/%F0%A1%AC%B6',
    })
    expect(recordIdsSource({ ids: '⿱十且' })).toBeNull()
  })
})
