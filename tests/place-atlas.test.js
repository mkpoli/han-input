import { describe, expect, test } from 'bun:test'
import {
  ATLAS_TABS,
  JAPAN_MAPS,
  JAPAN_ROWS,
  KOREA_KUN_ROWS,
  KOREA_MAPS,
  KR_KUN_CATEGORIES,
  PLACE_ATLAS_MAPS,
  filterKrKunRows,
  projectAtlasPoint,
  resolveAtlasTab,
} from '../src/place-atlas.js'
import { navGroupOf, pageOf } from '../app/lib/paths.js'

describe('geographic toponymic atlas (/atlas)', () => {
  test('registers /atlas under the regional nav section', () => {
    expect(pageOf('/atlas')).toBe('atlas')
    expect(navGroupOf('atlas')).toBe('regional')
  })

  test('resolves URL query tabs cleanly with korea as default', () => {
    expect(ATLAS_TABS).toEqual(['korea', 'japan'])
    expect(resolveAtlasTab('')).toBe('korea')
    expect(resolveAtlasTab('korea')).toBe('korea')
    expect(resolveAtlasTab('japan')).toBe('japan')
    expect(resolveAtlasTab('JP')).toBe('japan')
    expect(resolveAtlasTab('unknown')).toBe('korea')
  })

  test('covers every Korean province (28) and Japanese prefecture (47) in Natural Earth geometry', () => {
    expect(PLACE_ATLAS_MAPS.korea.regions).toHaveLength(28)
    expect(PLACE_ATLAS_MAPS.japan.regions).toHaveLength(47)
    for (const spec of KOREA_MAPS) {
      const legendKeys = new Set(spec.legend.map(l => l.key))
      for (const r of PLACE_ATLAS_MAPS.korea.regions) {
        expect(legendKeys.has(spec.regions[r.id]), `${spec.id} missing ${r.id}`).toBe(true)
      }
    }
    for (const spec of JAPAN_MAPS) {
      const legendKeys = new Set(spec.legend.map(l => l.key))
      for (const r of PLACE_ATLAS_MAPS.japan.regions) {
        expect(legendKeys.has(spec.regions[r.id]), `${spec.id} missing ${r.id}`).toBe(true)
      }
    }
  })

  test('projects attested pins inside their map viewBox bounds', () => {
    for (const spec of [...KOREA_MAPS, ...JAPAN_MAPS]) {
      const geo = PLACE_ATLAS_MAPS[spec.geo]
      for (const pin of spec.pins) {
        const [x, y] = projectAtlasPoint(spec.geo, pin.lon, pin.lat, pin.inset)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(geo.width)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(geo.height)
        expect(pin.chars.length).toBeGreaterThan(0)
      }
    }
  })

  test('loads and filters the 30 attested Korean place-name kun-reading rows and Japanese rows', () => {
    expect(KOREA_KUN_ROWS).toHaveLength(30)
    expect(JAPAN_ROWS.length).toBeGreaterThanOrEqual(4)
    for (const row of KOREA_KUN_ROWS) {
      expect(KR_KUN_CATEGORIES).toContain(row.category)
      expect(row.chars.length).toBeGreaterThan(0)
    }
    const valley = filterKrKunRows(KOREA_KUN_ROWS, { query: '골' })
    expect(valley.some(r => r.hanzi.includes('洞'))).toBe(true)
    const flora = filterKrKunRows(KOREA_KUN_ROWS, { category: 'flora' })
    expect(flora.every(r => r.category === 'flora')).toBe(true)
    expect(flora.length).toBeGreaterThan(0)
  })
})
