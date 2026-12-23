import { afterEach, expect, test } from 'bun:test'
import { roleGroups, unicodeCandidates } from '../app/lib/roles.js'
import { seriesDescendants, seriesLinks } from '../app/lib/series-links.js'
import { seriesEntries, seriesFilters } from '../app/lib/series.js'
import { setCommunityRules } from '../app/lib/merged-phonetics.js'
import {
  applyHierarchyRules,
  buildBaseHierarchy,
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

test('linking 亭 under 丁 adds a 2nd-level sub-phonophore and recomputes 2nd and 3rd levels', () => {
  const rows = unicodeCandidates([
    ['頂', '頁', '丁', 'makemeahanzi', '⿰丁頁'],
    ['停', '亻', '亭', 'makemeahanzi', '⿰亻亭'],
    ['渟', '氵', '亭', 'makemeahanzi', '⿰氵亭'],
    ['𠼱', '口', '停', 'cns-zhuyin', '⿰口停'],
  ], [])

  // Without community hierarchy rule, 亭 is not under 丁 (only 頂 is).
  expect(seriesDescendants(rows, seriesFilters('all levels:3 聲旁:丁'))).toEqual(new Map([['丁', 1], ['頂', 2]]))
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:丁'))).toEqual([])

  // Link 亭 -> 丁 as a 2nd-level sub-phonophore.
  setCommunityHierarchy([hRule('亭', '丁', true, 'NGWU YOH, Matrix #zh, 2026-12-22')])

  const f2 = seriesFilters('all levels:2 聲旁:丁')
  expect(seriesDescendants(rows, f2)).toEqual(new Map([['丁', 1], ['頂', 2], ['亭', 2]]))

  const f3 = seriesFilters('all levels:3 聲旁:丁')
  const levels = seriesDescendants(rows, f3)
  expect(levels).toEqual(new Map([['丁', 1], ['頂', 2], ['亭', 2], ['停', 3], ['渟', 3]]))

  const grouped = roleGroups(rows, [{ role: 'phonetic', part: '丁' }], 'all', { byCharacter: true, phoneticLevels: levels })
  expect(grouped.series.map(g => [g.part, g.count])).toEqual([['丁', 1], ['亭', 2], ['停', 1]])

  // Both 丁 and 亭 views see the community link.
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:丁'))).toEqual([
    { first: '丁', second: '亭', inferred: false, sourceId: 'community', community: true, source: 'NGWU YOH, Matrix #zh, 2026-12-22', note: undefined, count: 2 },
  ])
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:亭')).map(r => [r.second, r.first, r.count, !!r.community])).toEqual([
    ['亭', '丁', 2, true],
    ['停', '亭', 1, false],
  ])
})

test('unlinking suppresses a base parent-child edge and removes descendants from level grouping', () => {
  const rows = unicodeCandidates([
    ['胡', '⺼', '古', 'makemeahanzi', '⿰古⺼'],
    ['湖', '氵', '胡', 'makemeahanzi', '⿰氵胡'],
    ['𫉣', '艹', '湖', 'cns-zhuyin', '⿱艹湖'],
  ], [])
  expect(seriesDescendants(rows, seriesFilters('all levels:3 聲旁:古'))).toEqual(new Map([['古', 1], ['胡', 2], ['湖', 3]]))

  setCommunityHierarchy([hRule('胡', '古', false)])
  expect(seriesDescendants(rows, seriesFilters('all levels:3 聲旁:古'))).toEqual(new Map([['古', 1]]))
  expect(seriesLinks(rows, rows, seriesFilters('all 聲旁:古'))).toEqual([])
})

test('reparenting moves a sub-phonophore from its old parent to a new parent', () => {
  const rows = unicodeCandidates([
    ['亭', '亠', '高', 'makemeahanzi', '⿱高丁'],
    ['停', '亻', '亭', 'makemeahanzi', '⿰亻亭'],
  ], [])
  expect(seriesDescendants(rows, seriesFilters('all levels:2 聲旁:高'))).toEqual(new Map([['高', 1], ['亭', 2]]))

  setCommunityHierarchy([
    hRule('亭', '高', false),
    hRule('亭', '丁', true),
  ])
  expect(seriesDescendants(rows, seriesFilters('all levels:2 聲旁:高'))).toEqual(new Map([['高', 1]]))
  expect(seriesDescendants(rows, seriesFilters('all levels:3 聲旁:丁'))).toEqual(new Map([['丁', 1], ['亭', 2], ['停', 3]]))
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
  expect(edges.size).toBe(0)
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
