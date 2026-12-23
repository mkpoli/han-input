import { describe, expect, test } from 'bun:test'
import { STROKE_KEYS, STROKE_METHODS, nextKeys, normalizeStrokeQuery, strokeKeyOf, strokeKeysHint } from '../src/strokes.js'
import { disambiguateMethodNames, sourceTag } from '../src/method-names.js'

describe('stroke-order methods', () => {
  test('numbers the five stroke classes in their order with digit and Rime letter', () => {
    expect(STROKE_KEYS.map(key => key.digit + key.letter + key.stroke).join(' ')).toBe('1h㇐ 2s㇑ 3p㇒ 4n㇔ 5z㇕')
    expect([...STROKE_METHODS]).toEqual(['stroke', 'wubihua', 'cns-stroke-order', 'open-stroke-order'])
  })

  test('picks h/s/p/n/z for Rime stroke and 1–5 for digit stroke methods', () => {
    expect(STROKE_KEYS.map(key => strokeKeyOf('stroke', key))).toEqual(['h', 's', 'p', 'n', 'z'])
    expect(STROKE_KEYS.map(key => strokeKeyOf('wubihua', key))).toEqual(['1', '2', '3', '4', '5'])
    expect(strokeKeysHint('stroke')).toBe('h, s, p, n, z / 1–5')
    expect(strokeKeysHint('wubihua')).toBe('1–5')
  })

  test('normalizes both 1–5 and h/s/p/n/z queries for stroke-order methods', () => {
    expect(normalizeStrokeQuery('stroke', '12345')).toBe('hspnz')
    expect(normalizeStrokeQuery('stroke', 'hspnz')).toBe('hspnz')
    expect(normalizeStrokeQuery('wubihua', 'hspnz')).toBe('12345')
    expect(normalizeStrokeQuery('wubihua', '12345')).toBe('12345')
    expect(normalizeStrokeQuery('cangjie5', '12345')).toBe('12345')
  })

  test('names the keys a code goes on with', () => {
    const rows = ['1', '11', '1121', '251', '53'].map(folded => ({ folded }))
    expect([...nextKeys(rows, '')].sort()).toEqual(['1', '2', '5'])
    expect([...nextKeys(rows, '1')]).toEqual(['1'])
    expect([...nextKeys(rows, '112')]).toEqual(['1'])
    expect([...nextKeys(rows, '1121')]).toEqual([])
    expect([...nextKeys(rows, '3')]).toEqual([])

    const rimeRows = ['h', 'hh', 'hhsh', 'szh'].map(folded => ({ folded }))
    expect([...nextKeys(rimeRows, '')].sort()).toEqual(['h', 's'])
    expect([...nextKeys(rimeRows, 'h')]).toEqual(['h'])
  })
})

describe('method name disambiguation', () => {
  test('extracts concise source tags', () => {
    expect(sourceTag('rime/rime-stroke, stroke.dict.yaml')).toBe('rime-stroke')
    expect(sourceTag('wb.csv, as carried by 漢字音典 (MCPDict) 20261104')).toBe('MCPDict')
    expect(sourceTag('Unihan 18.0.0, kFourCornerCode')).toBe('Unihan')
    expect(sourceTag('chiahsien/RimeDayi, dayi4.dict.yaml')).toBe('RimeDayi')
    expect(sourceTag('4corner.cin, cin-tables')).toBe('4corner.cin')
  })

  test('disambiguates methods colliding in zh/hans even when en differs, and is idempotent', () => {
    const list = [
      { id: 'wubihua', names: { en: 'Five-stroke order', zh: '五筆畫', hans: '五笔画' }, source: { name: 'wb.csv, as carried by 漢字音典 (MCPDict) 20261104' } },
      { id: 'stroke', names: { en: 'Five strokes', zh: '五筆畫', hans: '五笔画' }, source: { name: 'rime/rime-stroke, stroke.dict.yaml' } },
      { id: 'wubi98', names: { en: 'Wubi 98', zh: '五筆字型 98', hans: '五笔字型 98' }, source: { name: 'wb.csv, as carried by 漢字音典 (MCPDict) 20261104' } },
    ]
    disambiguateMethodNames(list)
    expect(list[0].names).toEqual({ en: 'Five-stroke order', zh: '五筆畫 · MCPDict', hans: '五笔画 · MCPDict' })
    expect(list[1].names).toEqual({ en: 'Five strokes', zh: '五筆畫 · rime-stroke', hans: '五笔画 · rime-stroke' })
    expect(list[2].names).toEqual({ en: 'Wubi 98', zh: '五筆字型 98', hans: '五笔字型 98' })
    // Idempotent on second call
    disambiguateMethodNames(list)
    expect(list[0].names.zh).toBe('五筆畫 · MCPDict')
    expect(list[1].names.zh).toBe('五筆畫 · rime-stroke')
  })
})
