import { describe, expect, test } from 'bun:test'
import {
  PODU_ENTRIES,
  PODU_SOURCES,
  PODU_TYPES,
  filterPodu,
  typeCounts,
} from '../src/podu.js'

describe('破讀字 (podu) reference dataset and helpers', () => {
  test('every entry has valid morphological type, >=2 readings, OC/MC, dictionary and corpus provenance', () => {
    expect(PODU_ENTRIES.length).toBeGreaterThanOrEqual(20)
    expect(PODU_SOURCES.length).toBeGreaterThanOrEqual(10)

    const validTypes = new Set(PODU_TYPES)
    for (const entry of PODU_ENTRIES) {
      expect(validTypes.has(entry.type)).toBe(true)
      expect(entry.chars.length).toBeGreaterThan(0)
      expect(entry.readings.length).toBeGreaterThanOrEqual(2)
      for (const r of entry.readings) {
        expect(r.oc.ocm.length).toBeGreaterThan(0)
        expect(r.oc.bs.length).toBeGreaterThan(0)
        expect(r.oc.zz.length).toBeGreaterThan(0)
        expect(r.mc.fanqie.length).toBeGreaterThan(0)
        expect(r.mc.tupa.length).toBeGreaterThan(0)
        expect(r.dicts.length).toBeGreaterThan(0)
        expect(r.corpus.length).toBeGreaterThan(0)
        expect(r.dialects.mandarin.length).toBeGreaterThan(0)
        expect(r.dialects.cantonese.length).toBeGreaterThan(0)
      }
    }
  })

  test('verifies the 4 featured chart families and 屬/付/附 transitivity distinction', () => {
    const featured = filterPodu(PODU_ENTRIES, { featuredOnly: true })
    expect(featured.map(e => e.id)).toEqual(['shu', 'fu-fu', 'zai', 'qu', 'bie'])

    const shu = PODU_ENTRIES.find(e => e.id === 'shu')
    expect(shu).toBeDefined()
    const zhiyu = shu?.readings.find(r => r.mc.fanqie === '之欲切')
    const shiyu = shu?.readings.find(r => r.mc.fanqie === '市玉切')
    expect(zhiyu?.label).toContain('他動')
    expect(shiyu?.label).toContain('自動')

    const zai = PODU_ENTRIES.find(e => e.id === 'zai')
    expect(zai?.readings.map(r => r.mc.fanqie)).toEqual(['作亥切', '作代切', '昨代切'])
  })

  test('typeCounts sums to total entries and filterPodu searches across fanqie, OC, dialects, and corpus', () => {
    const counts = typeCounts(PODU_ENTRIES)
    const sum = [...counts.values()].reduce((a, b) => a + b, 0)
    expect(sum).toBe(PODU_ENTRIES.length)

    expect(filterPodu(PODU_ENTRIES, { query: '昨代切' }).map(e => e.id)).toEqual(['zai'])
    expect(filterPodu(PODU_ENTRIES, { query: 'tsə̂h' }).map(e => e.id)).toEqual(['zai'])
    expect(filterPodu(PODU_ENTRIES, { query: 'k-hlaʔ' }).map(e => e.id)).toEqual(['chu'])
    expect(filterPodu(PODU_ENTRIES, { query: '載輸爾載' }).map(e => e.id)).toEqual(['zai'])
    expect(filterPodu(PODU_ENTRIES, { query: 'thuộc' }).map(e => e.id)).toEqual(['shu'])
    expect(filterPodu(PODU_ENTRIES, { type: 'voicing' }).every(e => e.type === 'voicing')).toBe(true)
  })
})
