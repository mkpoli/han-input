import { describe, expect, test } from 'bun:test'
import {
  ATLAS_TABS,
  JAPAN_MAPS,
  JAPAN_ROWS,
  KOREA_KUN_ROWS,
  KOREA_KUN_TO_ON_ROWS,
  KOREA_MAPS,
  KR_KUN_CATEGORIES,
  PLACE_ATLAS_MAPS,
  VIETNAM_ATLAS,
  countPinsByType,
  filterKrKunRows,
  filterKrKunToOnRows,
  layoutAtlasPins,
  markerOffsets,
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
    expect(ATLAS_TABS).toEqual(['korea', 'japan', 'vietnam'])
    expect(resolveAtlasTab('')).toBe('korea')
    expect(resolveAtlasTab('korea')).toBe('korea')
    expect(resolveAtlasTab('japan')).toBe('japan')
    expect(resolveAtlasTab('JP')).toBe('japan')
    expect(resolveAtlasTab('vietnam')).toBe('vietnam')
    expect(resolveAtlasTab('vn')).toBe('vietnam')
    expect(resolveAtlasTab('vi')).toBe('vietnam')
    expect(resolveAtlasTab('unknown')).toBe('korea')
  })

  test('has complete base map geometry and valid reading types on every attested dot', () => {
    expect(PLACE_ATLAS_MAPS.korea.regions).toHaveLength(28)
    expect(PLACE_ATLAS_MAPS.japan.regions).toHaveLength(47)
    for (const spec of [...KOREA_MAPS, ...JAPAN_MAPS]) {
      const legendKeys = new Set(spec.legend.map(l => l.key))
      const counts = countPinsByType(spec)
      for (const item of spec.legend) {
        expect(counts[item.key], `${spec.id} legend ${item.key} has points`).toBeGreaterThan(0)
      }
      for (const pin of spec.pins) {
        expect(pin.types.length).toBeGreaterThan(0)
        for (const tKey of pin.types) {
          expect(legendKeys.has(tKey), `${spec.id} pin ${pin.id} invalid type ${tKey}`).toBe(true)
        }
      }
      // Every map supports co-existing multi-reading localities
      expect(spec.pins.some(p => p.types.length >= 2), `${spec.id} has co-existing dot site`).toBe(true)
    }
  })

  test('computes symmetric non-overlapping offsets and separates adjacent pins across all maps', () => {
    expect(markerOffsets(1)).toEqual([0])
    expect(markerOffsets(2, 10)).toEqual([-5, 5])
    expect(markerOffsets(3, 10)).toEqual([-10, 0, 10])
    for (const spec of [...KOREA_MAPS, ...JAPAN_MAPS]) {
      const laid = layoutAtlasPins(spec.geo, spec.pins)
      const dots = laid.flatMap(p => p.markers.map(m => ({ id: `${p.id}:${m.key}`, x: p.x + m.dx, y: p.y })))
      // Max marker half-extent (6.2 for diamond/triangle) + half-stroke (0.75) = 6.95 => 13.9 minimum separation
      for (let i = 0; i < dots.length; i++) {
        for (let j = i + 1; j < dots.length; j++) {
          const dist = Math.hypot(dots[j].x - dots[i].x, dots[j].y - dots[i].y)
          expect(dist, `${spec.id} ${dots[i].id} vs ${dots[j].id}`).toBeGreaterThanOrEqual(13.9)
        }
      }
    }
    // Regional aggregates are excluded from attested-site counts
    const jpMachi = JAPAN_MAPS.find(m => m.id === 'jp-machi')
    expect(jpMachi).toBeDefined()
    if (jpMachi) {
      const counts = countPinsByType(jpMachi)
      const nonAggMachi = jpMachi.pins.filter(p => !p.aggregate && p.types.includes('machi')).length
      const nonAggCho = jpMachi.pins.filter(p => !p.aggregate && p.types.includes('cho')).length
      expect(counts.machi).toBe(nonAggMachi)
      expect(counts.cho).toBe(nonAggCho)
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

  test('loads and filters the attested Korean place-name kun-reading rows and Japanese rows', () => {
    expect(KOREA_KUN_ROWS).toHaveLength(47)
    expect(JAPAN_ROWS.length).toBeGreaterThanOrEqual(5)
    expect(JAPAN_MAPS.some(m => m.id === 'jp-yama')).toBe(true)
    expect(JAPAN_ROWS.some(r => r.id === 'jp-yama' && r.chars.includes('山'))).toBe(true)
    for (const row of KOREA_KUN_ROWS) {
      expect(KR_KUN_CATEGORIES).toContain(row.category)
      expect(row.chars.length).toBeGreaterThan(0)
    }
    // Same-character kun readings are split into numbered rows (山1, 山2, 城1–城4, 谷1, 谷2, 洞1, 洞2, etc.)
    const san = KOREA_KUN_ROWS.filter(r => r.chars.includes('山'))
    expect(san.map(r => [r.hanzi, r.index])).toEqual([['山1', 1], ['山2', 2]])
    const seong = KOREA_KUN_ROWS.filter(r => r.chars.includes('城'))
    expect(seong.map(r => [r.hanzi, r.index])).toEqual([['城1', 1], ['城2', 2], ['城3', 3], ['城4', 4]])
    const gok = KOREA_KUN_ROWS.filter(r => r.chars.includes('谷'))
    expect(gok.map(r => [r.hanzi, r.index])).toEqual([['谷1', 1], ['谷2', 2]])
    const dong = KOREA_KUN_ROWS.filter(r => r.chars.includes('洞'))
    expect(dong.map(r => [r.hanzi, r.index])).toEqual([['洞1', 1], ['洞2', 2]])
    const valley = filterKrKunRows(KOREA_KUN_ROWS, { query: '골' })
    expect(valley.some(r => r.hanzi.includes('洞'))).toBe(true)
    const flora = filterKrKunRows(KOREA_KUN_ROWS, { category: 'flora' })
    expect(flora.every(r => r.category === 'flora')).toBe(true)
    expect(flora.length).toBeGreaterThan(0)
  })

  test('loads and filters the Korean kun-to-on shifted place-name list (#840)', () => {
    expect(KOREA_KUN_TO_ON_ROWS).toHaveLength(13)
    expect(KOREA_KUN_TO_ON_ROWS[0]?.name).toBe('大田')
    expect(KOREA_KUN_TO_ON_ROWS[0]?.onReading).toBe('대전')
    for (const row of KOREA_KUN_TO_ON_ROWS) {
      expect(row.chars.length).toBeGreaterThan(0)
      expect(row.onReading.length).toBeGreaterThan(0)
      expect(row.kunReading.length).toBeGreaterThan(0)
      expect(row.period.length).toBeGreaterThan(0)
      expect(row.source.length).toBeGreaterThan(0)
    }
    expect(filterKrKunToOnRows(KOREA_KUN_TO_ON_ROWS, '한밭').map(r => r.name)).toEqual(['大田'])
    expect(filterKrKunToOnRows(KOREA_KUN_TO_ON_ROWS, '늘읍실').map(r => r.name)).toEqual(['楡谷里'])
  })

  test('loads the 10-character Vietnam Sino-Vietnamese place-name atlas (#843)', () => {
    expect(VIETNAM_ATLAS.characters.map(c => c.char)).toEqual(['仁', '日', '本', '福', '義', '政', '盛', '泰', '合', '安'])
    expect(VIETNAM_ATLAS.land.some(l => l.vn && l.d.length > 0)).toBe(true)
    const an = VIETNAM_ATLAS.characters.find(c => c.char === '安')
    expect(an?.points.some(pt => pt[4] === '咸安' && pt[5] === 'Hàm Yên')).toBe(true)
    expect(an?.points.some(pt => pt[4] === '鹹安')).toBe(false)
    for (const item of VIETNAM_ATLAS.characters) {
      expect(item.readings).toHaveLength(2)
      const total = item.readings.reduce((s, r) => s + r.totalCount, 0)
      expect(item.points.length).toBe(total)
      for (const r of item.readings) {
        expect(r.districtCount + r.communeCount).toBe(r.totalCount)
        expect(r.examples.length).toBeGreaterThan(0)
      }
      for (const [x, y, ri, isDist] of item.points) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(VIETNAM_ATLAS.width)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(VIETNAM_ATLAS.height)
        expect([0, 1]).toContain(ri)
        expect([0, 1]).toContain(isDist)
      }
    }
  })
})
