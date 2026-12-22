import { describe, expect, test } from 'bun:test'
import { DEFAULT_IPA_SCHEME, IPA_SCHEMES, formatIpa, indexIpaRows, ipaSchemeOf, isIpaScheme, loadIpaReadings } from '../app/lib/ipa.js'
import { seriesFilters, seriesQuery } from '../app/lib/series.js'

describe('IPA phonological scheme metadata and formatting', () => {
  test('recognizes built-in schemes and off, and rejects unknown names', () => {
    expect(DEFAULT_IPA_SCHEME).toBe('panwuyun')
    expect(isIpaScheme('off')).toBe(true)
    for (const scheme of IPA_SCHEMES) {
      expect(isIpaScheme(scheme.id)).toBe(true)
      expect(ipaSchemeOf(scheme.id)).toEqual(scheme)
    }
    expect(isIpaScheme('invented')).toBe(false)
    expect(ipaSchemeOf('off')).toBeNull()
  })

  test('indexes rows into deduplicated per-character reading lists preserving order', () => {
    const map = indexIpaRows([
      { code: 'pᵚæ˧', chars: ['巴', '芭'] },
      { code: 'pᵚæ˧', chars: ['巴'] },
      { code: 'pᵚæ˥˩', chars: ['巴'] },
      { code: '', chars: ['巴'] },
    ])
    expect(map.get('巴')).toEqual(['pᵚæ˧', 'pᵚæ˥˩'])
    expect(map.get('芭')).toEqual(['pᵚæ˧'])
    expect(map.get('未')).toBeUndefined()
  })

  test('formats Middle Chinese and Old Chinese IPA with truncation and full tooltip', () => {
    expect(formatIpa(undefined)).toBeNull()
    expect(formatIpa([])).toBeNull()
    expect(formatIpa(['pᵚæ˧'], { era: 'mc' })).toEqual({
      text: '/pᵚæ˧/',
      full: '/pᵚæ˧/',
      truncated: false,
    })
    expect(formatIpa(['jiɤ˥˩', 'jiɤ˧', 'jiɤ˧˥'], { max: 2, era: 'mc' })).toEqual({
      text: '/jiɤ˥˩ · jiɤ˧…/',
      full: '/jiɤ˥˩ · jiɤ˧ · jiɤ˧˥/',
      truncated: true,
    })
    expect(formatIpa(['praː', '*paː'], { max: 2, era: 'oc' })).toEqual({
      text: '/*praː · *paː/',
      full: '/*praː · *paː/',
      truncated: false,
    })
  })
})

describe('IPA table loading and URL filter round-tripping', () => {
  test('loads Middle Chinese method tables and Old Chinese MCPDict variety tables', async () => {
    const mc = await loadIpaReadings('panwuyun', {
      loadMethod: async id => {
        expect(id).toBe('panwuyun')
        return [{ code: 'kuŋ˧', chars: ['工', '功'] }]
      },
    })
    expect(mc.get('工')).toEqual(['kuŋ˧'])

    const oc = await loadIpaReadings('zhengzhang', {
      loadVarieties: async () => [
        { n: 5, name: '上古擬音（鄭張尚芳）', short: '鄭張上古', version: '', atlas: '', order: '', region: '歷史音', place: '', at: '', source: '', refs: '', author: '', chars: 13114 },
      ],
      loadVariety: async n => {
        expect(n).toBe(5)
        return [{ code: 'koːŋ', folded: 'kong', digits: '', chars: ['工'] }]
      },
    })
    expect(oc.get('工')).toEqual(['koːŋ'])

    expect((await loadIpaReadings('off')).size).toBe(0)
  })

  test('throws when a variety table is absent from varieties.json', async () => {
    await expect(loadIpaReadings('zhengzhang', {
      loadVarieties: async () => [],
    })).rejects.toThrow('IPA variety unavailable')
  })

  test('round-trips non-default ipa filter in seriesQuery and omits default', () => {
    expect(seriesFilters('zhuang nom').ipa).toBe('panwuyun')
    expect(seriesQuery(seriesFilters('zhuang nom'))).toBe('zhuang nom')
    expect(seriesFilters('zhuang nom ipa:zhengzhang').ipa).toBe('zhengzhang')
    expect(seriesQuery(seriesFilters('zhuang nom ipa:zhengzhang'))).toBe('zhuang nom ipa:zhengzhang')
    expect(seriesFilters('zhuang nom ipa:off').ipa).toBe('off')
    expect(seriesQuery(seriesFilters('zhuang nom ipa:off'))).toBe('zhuang nom ipa:off')
    // Unknown IPA scheme falls back cleanly to default.
    expect(seriesFilters('zhuang nom ipa:unknown').ipa).toBe('panwuyun')
  })
})
