import { describe, expect, test } from 'bun:test'
import rawData from '../data/shiwen-authors.json' with { type: 'json' }
import rawXilian from '../data/shiwen-xilian.json' with { type: 'json' }
import { CATEGORIES, classicsOf, filterAuthors, filterReadings, migrationArc } from '../src/shiwen.js'

const data = /** @type {import('../src/shiwen.js').ShiwenDataset} */ (/** @type {unknown} */ (rawData))

describe('Jingdian Shiwen commentators dataset and filters', () => {
  test('every author has a valid category and verified source', () => {
    expect(data.authors.length).toBeGreaterThanOrEqual(30)
    const ids = new Set()
    for (const a of data.authors) {
      expect(ids.has(a.id)).toBe(false)
      ids.add(a.id)
      expect(CATEGORIES).toContain(a.cat)
      expect(a.source.length).toBeGreaterThan(0)
      if (a.cat === 'qiao') {
        expect(a.qiao).toBeTruthy()
        expect(a.qmx).toBeDefined()
        expect(a.qmy).toBeDefined()
      }
    }
  })

  test('strictly separates 北人, 吳人, and 僑人 (e.g. 徐邈 as 僑人 at 京口)', () => {
    const xumiao = data.authors.find(a => a.id === 'xumiao')
    expect(xumiao?.cat).toBe('qiao')
    expect(xumiao?.origin).toBe('東莞姑幕')
    expect(xumiao?.qiao).toBe('京口')
    expect(xumiao?.totalReadings).toBeGreaterThan(100)

    const north = filterAuthors(data.authors, 'north')
    const wu = filterAuthors(data.authors, 'wu')
    const qiao = filterAuthors(data.authors, 'qiao')
    expect(north.every(a => a.cat === 'north')).toBe(true)
    expect(wu.every(a => a.cat === 'wu')).toBe(true)
    expect(qiao.every(a => a.cat === 'qiao')).toBe(true)
    expect(north.length).toBeGreaterThan(0)
    expect(wu.length).toBeGreaterThan(0)
    expect(qiao.length).toBeGreaterThan(0)
  })

  test('filters readings by kind (反切 / 直音), classic, and search query', () => {
    const xumiao = data.authors.find(a => a.id === 'xumiao')
    expect(xumiao).toBeDefined()
    const all = xumiao?.readings ?? []
    const fq = filterReadings(all, 'fq', 'all', '')
    const zy = filterReadings(all, 'zy', 'all', '')
    expect(fq.length).toBeGreaterThan(0)
    expect(zy.length).toBeGreaterThan(0)
    expect(fq.every(r => r.k === 'fq')).toBe(true)
    expect(zy.every(r => r.k === 'zy')).toBe(true)

    const cs = classicsOf(all)
    expect(cs.length).toBeGreaterThan(1)
    const firstClassic = filterReadings(all, 'all', cs[0], '')
    expect(firstClassic.every(r => r.c === cs[0])).toBe(true)
  })

  test('migrationArc returns a valid quadratic SVG path', () => {
    const d = migrationArc(100, 200, 300, 400, 1)
    expect(d).toMatch(/^M[\d.-]+,[\d.-]+ Q[\d.-]+,[\d.-]+ [\d.-]+,[\d.-]+$/)
  })

  test('per-author fanqie 系聯 covers all 5 initial pairs with attested entries', () => {
    expect(rawXilian.pairs.map(p => p.id)).toEqual(['duan-zhi', 'jing-zhuang', 'bang-fei', 'cong-xie', 'chuan-chan'])
    expect(rawXilian.authors.length).toBe(35)

    const xumiao = rawXilian.authors.find(a => a.id === 'xumiao')
    expect(xumiao).toBeDefined()
    expect(xumiao?.pairs['bang-fei'].directCount).toBeGreaterThanOrEqual(30)

    const guopu = rawXilian.authors.find(a => a.id === 'guopu')
    expect(guopu?.pairs['duan-zhi'].directCount).toBeGreaterThanOrEqual(3)

    const xieqiao = rawXilian.authors.find(a => a.id === 'xieqiao')
    expect(xieqiao?.pairs['chuan-chan'].directCount).toBeGreaterThanOrEqual(1)
    expect(xieqiao?.pairs['chuan-chan'].entries.some(e => e.w === '椉' && e.r === '市證反')).toBe(true)

    const ludeming = rawXilian.authors.find(a => a.id === 'ludeming')
    expect(ludeming?.pairs['cong-xie'].entries.some(e => e.w === '繒' && e.r === '似陵反')).toBe(true)
    // Polyphonic speller 丁 must not create a false 端知 chain in 陸德明
    expect(ludeming?.pairs['duan-zhi'].chainCount).toBe(0)
  })
})
