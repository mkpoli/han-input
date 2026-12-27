import { afterEach, expect, test } from 'bun:test'
import { roleGroups, unicodeCandidates } from '../app/lib/roles.js'
import { seriesLinks } from '../app/lib/series-links.js'
import { ownLevels } from './own-levels.js'
import { seriesEntries, seriesFilters } from '../app/lib/series.js'
import { shuowenSeries } from '../app/lib/shuowen-series.js'
import { setCommunityRules } from '../app/lib/merged-phonetics.js'
import {
  applyHierarchyRules,
  buildBaseHierarchy,
  SHUOWEN,
  findHierarchyCycle,
  isHierarchyRuleInForce,
  setCommunityHierarchy,
  wouldCreateHierarchyCycle,
} from '../app/lib/phonetic-hierarchy.js'

afterEach(() => {
  setCommunityHierarchy([])
  setCommunityRules([])
})

const hRule = (part, parent, link = true, source = 'fixture', note = undefined) => ({ part, parent, link, source, note })

// 凹 and 凸 stand in for phonetics that 《說文解字》 does not link.
test('linking 凸 under 凹 adds a 2nd-level sub-phonophore and recomputes 2nd and 3rd levels', () => {
  const rows = unicodeCandidates([
    ['頂', '頁', '凹', 'makemeahanzi', '⿰凹頁'],
    ['停', '亻', '凸', 'makemeahanzi', '⿰亻凸'],
    ['渟', '氵', '凸', 'makemeahanzi', '⿰氵凸'],
    ['𠼱', '口', '停', 'cns-zhuyin', '⿰口停'],
  ], [])

  // Without community hierarchy rule, 凸 is not under 凹 (only 頂 is).
  expect(ownLevels(rows, seriesFilters('all levels:3 聲旁:凹'))).toEqual(new Map([['凹', 1], ['頂', 2]]))
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:凹'))).toEqual([])

  // Link 凸 -> 凹 as a 2nd-level sub-phonophore.
  setCommunityHierarchy([hRule('凸', '凹', true, 'NGWU YOH, Matrix #zh, 2026-12-22')])

  const f2 = seriesFilters('all levels:2 聲旁:凹')
  expect(ownLevels(rows, f2)).toEqual(new Map([['凹', 1], ['頂', 2], ['凸', 2]]))

  const f3 = seriesFilters('all levels:3 聲旁:凹')
  const levels = ownLevels(rows, f3)
  expect(levels).toEqual(new Map([['凹', 1], ['頂', 2], ['凸', 2], ['停', 3], ['渟', 3]]))

  const grouped = roleGroups(rows, [{ role: 'phonetic', part: '凹' }], 'all', { byCharacter: true, phoneticLevels: levels })
  expect(grouped.series.map(g => [g.part, g.count])).toEqual([['凹', 1], ['凸', 2], ['停', 1]])

  // Both 凹 and 凸 views see the community link.
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:凹'))).toEqual([
    { first: '凹', second: '凸', inferred: false, sourceId: 'community', community: true, source: 'NGWU YOH, Matrix #zh, 2026-12-22', note: undefined, count: 2 },
  ])
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:凸')).map(r => [r.second, r.first, r.count, !!r.community])).toEqual([
    ['凸', '凹', 2, true],
    ['停', '凸', 1, false],
  ])
})

test('unlinking suppresses a base parent-child edge and removes descendants from level grouping', () => {
  const rows = unicodeCandidates([
    ['胡', '⺼', '古', 'makemeahanzi', '⿰古⺼'],
    ['湖', '氵', '胡', 'makemeahanzi', '⿰氵胡'],
    ['𫉣', '艹', '湖', 'cns-zhuyin', '⿱艹湖'],
  ], [])
  expect(ownLevels(rows, seriesFilters('all levels:3 聲旁:古'))).toEqual(new Map([['古', 1], ['胡', 2], ['湖', 3]]))

  setCommunityHierarchy([hRule('胡', '古', false)])
  expect(ownLevels(rows, seriesFilters('all levels:3 聲旁:古'))).toEqual(new Map([['古', 1]]))
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:古'))).toEqual([])
})

test('reparenting moves a sub-phonophore from its old parent to a new parent', () => {
  const rows = unicodeCandidates([
    ['凸', '亠', '高', 'makemeahanzi', '⿱高凹'],
    ['停', '亻', '凸', 'makemeahanzi', '⿰亻凸'],
  ], [])
  expect(ownLevels(rows, seriesFilters('all levels:2 聲旁:高'))).toEqual(new Map([['高', 1], ['凸', 2]]))

  setCommunityHierarchy([
    hRule('凸', '高', false),
    hRule('凸', '凹', true),
  ])
  expect(ownLevels(rows, seriesFilters('all levels:2 聲旁:高'))).toEqual(new Map([['高', 1]]))
  expect(ownLevels(rows, seriesFilters('all levels:3 聲旁:凹'))).toEqual(new Map([['凹', 1], ['凸', 2], ['停', 3]]))
})

test('cycle detection catches direct, transitive, and self loops while ignoring replaced edge on reparent', () => {
  const rows = unicodeCandidates([
    ['胡', '⺼', '古', 'makemeahanzi', '⿰古⺼'],
    ['湖', '氵', '胡', 'makemeahanzi', '⿰氵胡'],
  ], [])

  expect(wouldCreateHierarchyCycle(rows, '古', '古')).toEqual(['古', '古'])
  expect(wouldCreateHierarchyCycle(rows, '古', '胡')).toEqual(['古', '胡', '古'])
  expect(wouldCreateHierarchyCycle(rows, '古', '湖')).toEqual(['古', '湖', '胡', '古'])
  expect(wouldCreateHierarchyCycle(rows, '亭', '丁')).toBeNull()

  // Reparenting 胡 away from 古 to a descendant 湖 is still a cycle (湖 -> 胡),
  // whereas reparenting 古 -> 湖 if 胡 -> 古 is being removed would not be.
  expect(wouldCreateHierarchyCycle(rows, '胡', '湖', { ignoreEdge: ['胡', '古'] })).toEqual(['胡', '湖', '胡'])
  expect(wouldCreateHierarchyCycle(rows, '古', '湖', { ignoreEdge: ['胡', '古'] })).toBeNull()

  // Direct findHierarchyCycle check
  const graph = buildBaseHierarchy(rows)
  expect(findHierarchyCycle(graph, '古', '湖')).toEqual(['古', '湖', '胡', '古'])
})

test('cyclic community rules are set aside and reported as not in force until the blocking edge is unlinked', () => {
  const rows = unicodeCandidates([
    ['胡', '⺼', '古', 'makemeahanzi', '⿰古⺼'],
  ], [])
  const cyclic = hRule('古', '胡', true)
  const edges = applyHierarchyRules(buildBaseHierarchy(rows), [cyclic])
  expect(isHierarchyRuleInForce(edges, cyclic)).toBe(false)
  expect(edges.get('古')).toBeUndefined()

  // Once 胡 -> 古 is unlinked, 古 -> 胡 takes effect.
  const flipped = applyHierarchyRules(buildBaseHierarchy(rows), [hRule('胡', '古', false), cyclic])
  expect(isHierarchyRuleInForce(flipped, cyclic)).toBe(true)
  expect(flipped.get('古')?.has('胡')).toBe(true)
})

test('community links remain visible in seriesLinks even with zero members in the filtered tradition', () => {
  const rows = unicodeCandidates([
    ['停', '亻', '亭', 'makemeahanzi', '⿰亻亭'],
  ], [])
  setCommunityHierarchy([hRule('亭', '丁', true)])
  const filters = seriesFilters('zhuang 聲旁:丁')
  const entries = seriesEntries(rows, filters, {})
  expect(seriesLinks(rows, entries, filters)).toEqual([
    { first: '丁', second: '亭', inferred: false, sourceId: 'community', community: true, source: 'fixture', note: undefined, count: 0 },
  ])
})

test('merged components resolve through seriesHead and ignore collapsed self-links', () => {
  setCommunityRules([{ part: '甲', head: '乙', merge: true, source: 'fixture' }])
  const collapsed = hRule('甲', '乙', true)
  const edges = applyHierarchyRules(new Map(), [collapsed])
  expect(edges.has('甲')).toBe(false)
  expect(edges.get('乙')?.has('乙') ?? false).toBe(false)
  expect(isHierarchyRuleInForce(edges, collapsed)).toBe(false)
})

test('unlinking removes a character from its parent level-1 series and linking adds it to a new parent series', () => {
  const rows = unicodeCandidates([
    ['速', '辶', '束', 'makemeahanzi', '⿺辶束'],
    ['辣', '辛', '束', 'makemeahanzi', '⿰辛束'],
  ], [])

  // Before unlinking, both 速 and 辣 appear in 束's series.
  const before = roleGroups(rows, [{ role: 'phonetic', part: '束' }], 'all', { byCharacter: true })
  expect(before.series[0].buckets.flatMap(b => [...b.members.keys()]).sort()).toEqual(['辣', '速'])

  // Unlink 辣 -> 束 and link 辣 -> 𣏮.
  setCommunityHierarchy([
    hRule('辣', '束', false),
    hRule('辣', '𣏮', true),
  ])

  const afterShu = roleGroups(rows, [{ role: 'phonetic', part: '束' }], 'all', { byCharacter: true })
  expect(afterShu.series[0].buckets.flatMap(b => [...b.members.keys()])).toEqual(['速'])

  const afterChuci = roleGroups(rows, [{ role: 'phonetic', part: '𣏮' }], 'all', { byCharacter: true })
  expect(afterChuci.series[0].buckets.flatMap(b => [...b.members.keys()])).toEqual(['辣'])
})

test('canonical rule deduplication lets a newer unlink override an older link across merged heads', () => {
  setCommunityRules([{ part: '乔', head: '喬', merge: true, source: 'fixture' }])
  const rows = unicodeCandidates([
    ['矯', '矢', '喬', 'makemeahanzi', '⿰矢喬'],
  ], [])
  const edges = applyHierarchyRules(buildBaseHierarchy(rows), [
    hRule('矯', '喬', true),
    hRule('矯', '乔', false),
  ])
  expect(edges.get('矯')?.has('喬')).toBeFalsy()
})

test('《說文解字》 links each phonetic to the one directly above it', () => {
  const rows = unicodeCandidates([
    ['檀', '木', '亶', 'makemeahanzi', '⿰木亶'],
    ['灗', '氵', '蟺', 'cns-zhuyin', '⿰氵蟺'],
  ], [])
  const graph = applyHierarchyRules(buildBaseHierarchy(rows))
  expect([...graph.get('蟺').keys()]).toEqual(['亶'])
  expect([...graph.get('亶').keys()]).toEqual(['旦'])
  expect(graph.get('亶').get('旦')).toEqual({ inferred: false, sourceId: SHUOWEN, source: '《說文解字》「旦聲」' })
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:亶')).map(r => [r.second, r.first, r.sourceId])).toEqual([
    ['亶', '旦', SHUOWEN], ['蟺', '亶', SHUOWEN],
  ])
})

test('a 《說文解字》 link gives way to an analysis it would close a loop with, and to community decisions', () => {
  const reversed = unicodeCandidates([['丁', '一', '亭', 'makemeahanzi', '⿱一亭']], [])
  const graph = applyHierarchyRules(buildBaseHierarchy(reversed))
  expect(graph.get('丁').has('亭')).toBe(true)
  expect(graph.get('亭')?.has('丁') ?? false).toBe(false)

  // Unlinking the analysis removes the loop, so the 《說文解字》 link returns.
  const freed = applyHierarchyRules(buildBaseHierarchy(reversed), [hRule('丁', '亭', false)])
  expect(freed.get('亭').has('丁')).toBe(true)

  // A reader's link in the other direction wins.
  const linked = applyHierarchyRules(buildBaseHierarchy([]), [hRule('丁', '亭')])
  expect(linked.get('丁').get('亭').community).toBe(true)
  expect(linked.get('亭')?.has('丁') ?? false).toBe(false)

  const edges = applyHierarchyRules(buildBaseHierarchy([]), [hRule('亭', '丁', false)])
  expect(edges.get('亭')?.has('丁') ?? false).toBe(false)
  expect(edges.get('亶').has('旦')).toBe(true)
})

test('《說文解字》 files every phonetic under one parent without loops', () => {
  const children = shuowenSeries.map(([child]) => child)
  expect(new Set(children).size).toBe(children.length)
  const parent = new Map(shuowenSeries.map(([child, head]) => [child, head]))
  for (const part of children) {
    const seen = new Set()
    for (let at = part; at; at = parent.get(at)) {
      expect(seen.has(at)).toBe(false)
      seen.add(at)
    }
  }
})

test('a curated analysis keeps its phonetic apart from the 《說文解字》 series', () => {
  expect(shuowenSeries.some(([child, head]) => child === '賴' && head === '剌')).toBe(true)
  const graph = applyHierarchyRules(buildBaseHierarchy([]))
  expect(graph.get('賴')?.has('剌') ?? false).toBe(false)
  expect(graph.get('亶').has('旦')).toBe(true)
})
