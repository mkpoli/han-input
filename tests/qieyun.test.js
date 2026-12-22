import { describe, expect, test } from 'bun:test'
import { DEFAULT_QIEYUN_SCHEME, QIEYUN_SCHEMES, formatQieyun, indexQieyunRows, isQieyunScheme, loadQieyunReadings, qieyunSchemeOf } from '../app/lib/qieyun.js'
import { seriesFilters, seriesQuery } from '../app/lib/series.js'

describe('Qieyun (tshet-uinh) scheme metadata and formatting', () => {
  test('recognizes built-in tshet-uinh schemes and off, and rejects IPA or unknown names', () => {
    expect(DEFAULT_QIEYUN_SCHEME).toBe('place')
    expect(isQieyunScheme('off')).toBe(true)
    for (const scheme of QIEYUN_SCHEMES) {
      expect(isQieyunScheme(scheme.id)).toBe(true)
      expect(qieyunSchemeOf(scheme.id)).toEqual(scheme)
    }
    expect(isQieyunScheme('panwuyun')).toBe(false)
    expect(isQieyunScheme('zhengzhang')).toBe(false)
    expect(qieyunSchemeOf('off')).toBeNull()
  })

  test('indexes rows into deduplicated per-character reading lists preserving order', () => {
    const map = indexQieyunRows([
      { code: '來三鍾平', chars: ['龍', '籠'] },
      { code: '來三鍾平', chars: ['龍'] },
      { code: '來一東平', chars: ['籠'] },
      { code: '', chars: ['龍'] },
    ])
    expect(map.get('龍')).toEqual(['來三鍾平'])
    expect(map.get('籠')).toEqual(['來三鍾平', '來一東平'])
    expect(map.get('未')).toBeUndefined()
  })

  test('formats Han and Latin Qieyun readings with truncation and full tooltip', () => {
    expect(formatQieyun(undefined)).toBeNull()
    expect(formatQieyun([])).toBeNull()
    expect(formatQieyun(['來三鍾平'], { kind: 'han' })).toEqual({
      text: '來三鍾平',
      full: '來三鍾平',
      truncated: false,
    })
    expect(formatQieyun(['明一灰上', '明一灰去'], { max: 1, kind: 'han' })).toEqual({
      text: '明一灰上…',
      full: '明一灰上、明一灰去',
      truncated: true,
    })
    expect(formatQieyun(['leng', 'lengh', 'liaeng'], { max: 2, kind: 'latin' })).toEqual({
      text: 'leng · lengh…',
      full: 'leng · lengh · liaeng',
      truncated: true,
    })
  })
})

describe('Qieyun table loading and URL filter round-tripping', () => {
  test('loads tshet-uinh method tables by sourceId and returns empty map for off', async () => {
    const seen = []
    const place = await loadQieyunReadings('place', async id => {
      seen.push(id)
      return [{ code: '幫二麻平', chars: ['巴'] }]
    })
    expect(seen).toEqual(['guangyun-place'])
    expect(place.get('巴')).toEqual(['幫二麻平'])

    const tupa = await loadQieyunReadings('tupa', async id => {
      seen.push(id)
      return [{ code: 'pae', chars: ['巴'] }]
    })
    expect(seen).toEqual(['guangyun-place', 'tupa'])
    expect(tupa.get('巴')).toEqual(['pae'])

    expect((await loadQieyunReadings('off')).size).toBe(0)
  })

  test('round-trips non-default qieyun filter in seriesQuery and omits default', () => {
    expect(seriesFilters('zhuang nom').qieyun).toBe('place')
    expect(seriesQuery(seriesFilters('zhuang nom'))).toBe('zhuang nom')
    expect(seriesFilters('zhuang nom qieyun:tupa').qieyun).toBe('tupa')
    expect(seriesQuery(seriesFilters('zhuang nom qieyun:tupa'))).toBe('zhuang nom qieyun:tupa')
    expect(seriesFilters('zhuang nom qieyun:off').qieyun).toBe('off')
    expect(seriesQuery(seriesFilters('zhuang nom qieyun:off'))).toBe('zhuang nom qieyun:off')
    expect(seriesFilters('zhuang nom qieyun:panwuyun').qieyun).toBe('place')
  })
})
