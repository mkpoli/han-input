import { expect, test } from 'bun:test'
import { compareTraditions, sharedCsv, traditionView } from '../app/lib/traditions.js'
import { parseRccExport } from '../app/lib/rcc-data.js'

const { entries } = parseRccExport({
  entries: [['古壯字', 'sawndip', '布依字', 'nom'], ['布依方塊字', '古壯字'], ['miao'], ['unrelated']].map((tags, index) => ({
    id: index + 1,
    ids: '=1+1',
    claims: [
      ...tags.map(value => ({ kind: 'tag', value })),
      { kind: 'reading', value: 'test' },
      ...(index ? [] : [{ kind: 'meaning', value: 'test' }]),
    ],
  })),
})

test('each record counts once per pair, including records tagged three ways', () => {
  const graph = compareTraditions(entries, false)
  expect(graph.shared.length).toBe(2)
  expect(graph.pairs.map(p => [p.key, p.items.length])).toEqual([
    ['zhuang-bouyei', 2], ['nom-bouyei', 1], ['zhuang-nom', 1],
  ])
  const pairCsv = sharedCsv({ ...graph, shared: graph.pairs[1].items }, 'en')
  expect(pairCsv).toContain('R+0001')
  expect(pairCsv).not.toContain('R+0002')
  expect(graph.coverage.find(row => row.key === 'zhuang')).toMatchObject({ count: 2, shared: 2, both: 1 })
  expect(graph.coverage.find(row => row.key === 'miao')).toMatchObject({ count: 1, shared: 0, both: 0 })
})

test('grouping removes internal overlaps, keeps explicit tags and protects CSV cells', () => {
  const graph = compareTraditions(entries, true)
  expect(graph.pairs.map(p => p.key)).toEqual(['sawndip-nom'])
  expect(graph.coverage[0]).toMatchObject({ key:'sawndip', count:2, shared:1, both:1 })
  const csv = sharedCsv(graph, 'ja')
  expect(csv.trim().split('\r\n')).toHaveLength(2)
  expect(csv).toContain('布依字')
  expect(csv).toContain('sawndip | nom')
  expect(csv).toContain('/ja/entry/1')
  expect(csv).toContain("'=1+1")
})

test('deep links select evidence, grouping and reference samples', () => {
  expect(traditionView('proposals:constructor').focus).toBe('sawndip')
  expect(traditionView('proposals:latin').focus).toBe('latin')
  expect(traditionView('combined:sawndip-nom')).toEqual({ view:'shared', combined:true, focus:'sawndip-nom' })
  expect(traditionView('manuscripts:bama').focus).toBe('bama')
})
