import { describe, expect, test } from 'bun:test'
import {
  PODU_ENTRIES,
  PODU_POLARITIES,
  PODU_SOURCES,
  PODU_TYPES,
  dictKindOf,
  filterPodu,
  groupPodu,
  polarityCounts,
  typeCounts,
} from '../src/podu.js'

describe('破讀字 (podu) reference dataset and helpers', () => {
  test('every entry has valid type, polarity, >=2 readings, OC/MC, dictionary and corpus provenance', () => {
    expect(PODU_ENTRIES.length).toBeGreaterThanOrEqual(50)
    expect(PODU_SOURCES.length).toBeGreaterThanOrEqual(12)

    const validTypes = new Set(PODU_TYPES)
    const validPolarities = new Set(PODU_POLARITIES)
    for (const entry of PODU_ENTRIES) {
      expect(validTypes.has(entry.type)).toBe(true)
      expect(validPolarities.has(entry.polarity)).toBe(true)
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

  test('counts, grouping, dictionary classification, and filtering work cleanly', () => {
    const tCounts = typeCounts(PODU_ENTRIES)
    expect([...tCounts.values()].reduce((a, b) => a + b, 0)).toBe(PODU_ENTRIES.length)

    const pCounts = polarityCounts(PODU_ENTRIES)
    expect([...pCounts.values()].reduce((a, b) => a + b, 0)).toBe(PODU_ENTRIES.length)

    expect(groupPodu(PODU_ENTRIES, 'type').length).toBe(3)
    expect(groupPodu(PODU_ENTRIES, 'polarity').length).toBe(5)

    expect(dictKindOf('《廣韻》')).toBe('guangyun')
    expect(dictKindOf('《集韻》')).toBe('jiyun')
    expect(dictKindOf('《羣經音辨》')).toBe('qunjing')
    expect(dictKindOf('《經典釋文》')).toBe('shiwen')
    expect(dictKindOf('段玉裁《說文注》')).toBe('shuowen')

    expect(filterPodu(PODU_ENTRIES, { query: '昨代切' }).map(e => e.id)).toEqual(['zai'])
    expect(filterPodu(PODU_ENTRIES, { query: 'tsə̂h' }).map(e => e.id)).toEqual(['zai'])
    expect(filterPodu(PODU_ENTRIES, { query: 'k-hlaʔ' }).map(e => e.id)).toEqual(['chu'])
    expect(filterPodu(PODU_ENTRIES, { query: '載輸爾載' }).map(e => e.id)).toEqual(['zai'])
    expect(filterPodu(PODU_ENTRIES, { query: 'thuộc' }).map(e => e.id)).toEqual(['shu'])
    expect(filterPodu(PODU_ENTRIES, { polarity: 'causative' }).every(e => e.polarity === 'causative')).toBe(true)
  })
})
