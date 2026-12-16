import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { componentForms, links, linksFor } from '../app/lib/tradition-examples.js'
import paths from '../app/lib/tradition-glyphs.json' with { type: 'json' }
import { compareTraditions, exampleCsv, proposals, sharedCsv, traditionView } from '../app/lib/traditions.js'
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

test('every proposed pair deep-links to sourced examples with local glyphs', () => {
  const nodes = proposals.map(([key]) => key)
  expect(linksFor(traditionView('').focus)).toHaveLength(8)
  for (const link of links) {
    const { focus } = traditionView('proposals:' + link.key)
    expect(linksFor(focus)).toEqual([link])
    for (const key of [link.a, link.b]) {
      expect(nodes).toContain(key)
      expect(linksFor(key)).toContain(link)
    }
    expect(link.citation).toBeTruthy()
    expect(new URL(link.url).protocol).toBe('https:')
    expect(link.examples.length).toBeGreaterThan(0)
    for (const { form, image } of link.examples) {
      if (image) expect(existsSync(new URL('../app/public/traditions/' + image + '.png', import.meta.url))).toBe(true)
      else if ([...form].length !== 1) expect(paths[form]).toMatch(/^M/)
    }
  }
})

test('the K-shaped examples match the distinct forms in G方块壮字', () => {
  const { records } = JSON.parse(readFileSync(new URL('../app/public/charsets/g_fkzz.ids.json', import.meta.url), 'utf8'))
  const forms = records.map(row => row.source).filter(form => form.includes('𰀠'))
  expect([...new Set(forms)].sort()).toEqual([...componentForms].sort())
  const [latin] = linksFor('latin')
  expect(latin.kind).toBe('resemblance')
  expect(latin.examples.map(example => example.form)).toContain('⿰𰀠老')
})

test('example exports follow the comparison and retain separate source and lookup URLs', () => {
  expect(exampleCsv('en').trim().split('\r\n')).toHaveLength(17)
  const csv = exampleCsv('en', linksFor('latin-sawndip'))
  expect(csv.trim().split('\r\n')).toHaveLength(7)
  expect(csv).toContain('zi.tools')
  expect(csv).toContain('https://ids.mkpo.li/' + encodeURIComponent('⿰𰀠老'))
  expect(csv).not.toContain('⿰乂也')
  expect(exampleCsv('ja', linksFor('maonan'))).toContain('/ja/entry/15')
  expect(linksFor('maonan')[0].note).toBe('maonanOnly')
})
