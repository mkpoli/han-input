import { describe, expect, test } from 'bun:test'
import {
  SEAL_CUT_EDITIONS,
  cutsForRecord,
  filterSealRows,
  isSmallSeal,
  parseSealCutIndex,
  sealSheetUrl,
  smallSealHex,
  variantPeersOf,
} from '../src/seal-cuts.js'

const SAMPLE_RAW = {
  cell: 160,
  rowsPerSheet: 20,
  cols: 10,
  total: 6,
  sheets: 1,
  radicals: [
    [1, '3D000', '一'],
    [10, '3D118', '丨'],
    [362, '3EB5C', '豕'],
  ],
  variants: {
    '中': '𠁩',
    '说': '說',
    '吏': '叓',
  },
  rows: [
    ['3D000', '一', 0, 0b1111111111, 'TE00026 巻1', 0, 0],
    ['3D001', '弌', 0, 0b0000101111, 'TE00026 巻1', 0, 1],
    ['3D119', '中', 1, 0b1101111111, 'TE00026 巻1', 14, 1],
    ['3D11B', '𠁩', 1, 0b0001111111, '', 14, 3],
    ['3EB5C', '豕', 2, 0b0111111111, 'TE00024 巻3', 350, 4],
    ['', '桓', -1, 0b0100000000, '', 567, 0],
  ],
}

describe('Small Seal cuts helpers', () => {
  test('detects Small Seal code points (U+3D000–U+3FC3F) and rejects BMP/multi-char strings', () => {
    expect(isSmallSeal(String.fromCodePoint(0x3d000))).toBe(true)
    expect(isSmallSeal(String.fromCodePoint(0x3fc3f))).toBe(true)
    expect(isSmallSeal('一')).toBe(false)
    expect(isSmallSeal('')).toBe(false)
    expect(isSmallSeal(String.fromCodePoint(0x3d000) + String.fromCodePoint(0x3d001))).toBe(false)
    expect(smallSealHex(String.fromCodePoint(0x3eb5c))).toBe('3EB5C')
    expect(smallSealHex('豕')).toBe('')
  })

  test('formats zero-padded sheet URLs and parses compact index', () => {
    expect(sealSheetUrl(0)).toBe('/data/seal-sheets/sheet-000.webp')
    expect(sealSheetUrl(350)).toBe('/data/seal-sheets/sheet-350.webp')
    const idx = parseSealCutIndex(SAMPLE_RAW)
    expect(idx.rows).toHaveLength(6)
    expect(idx.byCp.get('3EB5C')?.char).toBe(String.fromCodePoint(0x3eb5c))
    expect(idx.byCp.has('')).toBe(false)
    expect(idx.rows[5].unencoded).toBe(true)
    expect(idx.rows[5].han).toBe('桓')
    expect(idx.rows[5].hanCp).toBe('6853')
    expect(idx.radicals[2]).toEqual({ num: 362, cp: '3EB5C', han: '豕' })
  })

  test('extracts only attested edition cuts with volume metadata', () => {
    const idx = parseSealCutIndex(SAMPLE_RAW)
    const full = cutsForRecord(idx.byCp.get('3D000'))
    expect(full).toHaveLength(SEAL_CUT_EDITIONS.length)
    expect(full.find(c => c.edition.id === 'shinsen')?.volume).toBe('TE00026 巻1')

    const partial = cutsForRecord(idx.byCp.get('3D001'))
    expect(partial.map(c => c.edition.id)).toEqual(['thx', 'ccz', 'qjz', 'dyc', 'shinsen'])
    expect(cutsForRecord(null)).toEqual([])
  })

  test('filters by code point, Small Seal char, modern Han, radical, and coverage', () => {
    const idx = parseSealCutIndex(SAMPLE_RAW)
    expect(filterSealRows(idx, { query: 'U+3eb5c' }).map(r => r.cp)).toEqual(['3EB5C'])
    expect(filterSealRows(idx, { query: String.fromCodePoint(0x3eb5c) }).map(r => r.cp)).toEqual(['3EB5C'])
    expect(filterSealRows(idx, { query: '弌' }).map(r => r.cp)).toEqual(['3D001'])
    expect(filterSealRows(idx, { radicalIdx: 0 }).map(r => r.cp)).toEqual(['3D000', '3D001'])
    expect(filterSealRows(idx, { coverage: 'all7' }).map(r => r.cp)).toEqual(['3D000', '3D119', '3D11B', '3EB5C'])
    expect(filterSealRows(idx, { coverage: 'renju' }).map(r => r.cp)).toEqual(['3D000', '3D119', '3D11B', '3EB5C'])
    expect(filterSealRows(idx, { coverage: 'tang' }).map(r => r.cp)).toEqual(['3D000', '3EB5C'])
    expect(filterSealRows(idx, { coverage: 'hanjian' }).map(r => r.cp || r.han)).toEqual(['3D000', '3D119', '3EB5C', '桓'])
    expect(filterSealRows(idx, { coverage: 'guwen' }).map(r => r.cp)).toEqual(['3D000', '3D119'])
    expect(filterSealRows(idx, { coverage: 'unencoded' }).map(r => r.han)).toEqual(['桓'])
    expect(filterSealRows(idx, { query: 'U+6853' }).map(r => r.han)).toEqual(['桓'])
  })

  test('expands 異體字/simplified/Shuowen variants with exact matches ranked first', () => {
    const idx = parseSealCutIndex(SAMPLE_RAW)
    expect([...variantPeersOf(idx, '中')]).toEqual(['𠁩'])
    expect(filterSealRows(idx, { query: '中' }).map(r => r.cp)).toEqual(['3D119', '3D11B'])
  })
})
