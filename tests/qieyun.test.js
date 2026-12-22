import { describe, expect, test } from 'bun:test'
import { DEFAULT_QIEYUN_SCHEME, QIEYUN_SCHEMES, formatQieyun, indexQieyunRows, isQieyunScheme, loadAllQieyunReadings, loadQieyunReadings, qieyunDetails, qieyunSchemeOf } from '../app/lib/qieyun.js'
import { seriesFilters, seriesQuery } from '../app/lib/series.js'

describe('Qieyun (tshet-uinh) scheme metadata and formatting', () => {
  test('defaults to tupa, recognizes built-in tshet-uinh schemes and off, and rejects IPA or unknown names', () => {
    expect(DEFAULT_QIEYUN_SCHEME).toBe('tupa')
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

  test('collects all available tshet-uinh detail rows for hover display in scheme order', () => {
    const tables = {
      tupa: new Map([['龍', ['luong']]]),
      place: new Map([['龍', ['來三鍾平']]]),
      fanqie: new Map([['龍', ['力鍾']]]),
      baxter: new Map([['龍', ['ljowng']]]),
    }
    expect(qieyunDetails('龍', tables).map(r => [r.scheme.id, r.value])).toEqual([
      ['tupa', 'luong'],
      ['place', '來三鍾平'],
      ['fanqie', '力鍾'],
      ['baxter', 'ljowng'],
    ])
    expect(qieyunDetails('未', tables)).toEqual([])
  })
})

describe('Qieyun table loading and URL filter round-tripping', () => {
  test('loads individual and combined tshet-uinh tables and returns empty map for off', async () => {
    const seen = []
    const tupa = await loadQieyunReadings('tupa', async id => {
      seen.push(id)
      return [{ code: 'pae', chars: ['巴'] }]
    })
    expect(seen).toEqual(['tupa'])
    expect(tupa.get('巴')).toEqual(['pae'])

    const all = await loadAllQieyunReadings(async id => {
      if (id === 'baxter') throw new Error('offline')
      return [{ code: id, chars: ['巴'] }]
    })
    expect(all.tupa?.get('巴')).toEqual(['tupa'])
    expect(all.place?.get('巴')).toEqual(['guangyun-place'])
    expect(all.fanqie?.get('巴')).toEqual(['guangyun-fanqie'])
    expect(all.baxter).toBeUndefined()

    expect((await loadQieyunReadings('off')).size).toBe(0)
  })

  test('round-trips non-default qieyun filter in seriesQuery and omits default tupa', () => {
    expect(seriesFilters('zhuang nom').qieyun).toBe('tupa')
    expect(seriesQuery(seriesFilters('zhuang nom'))).toBe('zhuang nom')
    expect(seriesFilters('zhuang nom qieyun:place').qieyun).toBe('place')
    expect(seriesQuery(seriesFilters('zhuang nom qieyun:place'))).toBe('zhuang nom qieyun:place')
    expect(seriesFilters('zhuang nom qieyun:off').qieyun).toBe('off')
    expect(seriesQuery(seriesFilters('zhuang nom qieyun:off'))).toBe('zhuang nom qieyun:off')
    expect(seriesFilters('zhuang nom qieyun:panwuyun').qieyun).toBe('tupa')
  })
})
