import { expect, test } from 'bun:test'
import { roleGroups, unicodeCandidates } from '../app/lib/roles.js'
import { seriesDescendants, seriesLinks, seriesVariantLinks } from '../app/lib/series-links.js'
import { ownLevels } from './own-levels.js'
import { seriesFilters, seriesEntries, seriesQuery, indexReadings } from '../app/lib/series.js'

const source = unicodeCandidates([
  ['𤑞','火','蓮','cns-zhuyin','⿰火蓮','cmn-Bopo','ㄌㄧㄢˊ'],
  ['蓮','艹','連','makemeahanzi','⿱艹連','cmn','lián'],
],[])
const readings = {zhuang:indexReadings([{code:'renz',chars:['𤑞']}])}
const links = (query, rows = source) => {
  const filters = seriesFilters(query)
  return seriesLinks(rows, seriesEntries(rows,filters,readings), filters)
}
const chain = [{first:'連',second:'蓮',sourceId:'蓮',inferred:false,count:1}]

test('finds the same two levels from either end without requiring a reading for the intermediate', () => {
  expect(links('zhuang 聲旁:蓮')).toEqual(chain)
  expect(links('zhuang 聲旁:連')).toEqual(chain)
  expect(links('zhuang 聲旁:艹')).toEqual([])
  expect(links('zhuang')).toEqual([])
  expect(links('nom 聲旁:蓮')).toEqual([])
})

test('filters apply to members, with independent evidence on the second link', () => {
  expect(links('zhuang inferred 聲旁:連 形旁:火')).toEqual(chain)
  expect(links('zhuang listed 聲旁:連')).toEqual([])
  expect(links('zhuang 聲旁:蓮 形旁:艹')).toEqual([])
  expect(links('zhuang nom shared 聲旁:連')).toEqual([])
  expect(links('zhuang nom shared-chars 聲旁:連')).toEqual([])
  const unmapped = {...source[0],id:42,mappedChar:'',tags:['sawndip','nom'],readings:[]}
  expect(links('zhuang nom shared-chars unencoded 聲旁:連',[...source,unmapped])).toEqual(chain)
})

test('deduplicates analyses and keeps the strongest evidence without relying on the IDS alone', () => {
  const [member,base] = source
  const inferred = {...base,id:73,composition:{...base.composition,parts:base.composition.parts.map(p=>({...p,inferred:true}))}}
  expect(links('all 聲旁:蓮',[member,inferred])).toEqual([{...chain[0],sourceId:73,inferred:true}])
  expect(links('all 聲旁:蓮',[member,inferred,base])).toEqual(chain)
  expect(links('all 聲旁:蓮',[member,base,inferred])).toEqual(chain)
  expect(links('all 聲旁:蓮',[member,{...base,composition:undefined}])).toEqual([])
  expect(links('all 聲旁:蓮',[member,{...base,mappedChar:'連'}])).toEqual([])
})

test('shows both directions around 胡 without following a third link or merging series', () => {
  const rows = unicodeCandidates([
    ['胡','⺼','古','makemeahanzi','⿰古⺼'],
    ['湖','氵','胡','makemeahanzi','⿰氵胡'],
    ['糊','米','胡','makemeahanzi','⿰米胡'],
    ['𫉣','艹','湖','cns-zhuyin','⿱艹湖'],
    ['𫊊','艹','糊','cns-zhuyin','⿱艹糊'],
  ],[])
  const result = links('all 聲旁:胡',rows)
  expect(result.map(r=>[r.second,r.first,r.count])).toEqual([['胡','古',2],['湖','胡',1],['糊','胡',1]])
  expect(links('all 聲旁:胡',[...rows].reverse())).toEqual(result)
  const tagged = rows.map((row,id)=>({...row,id,tags:id===4?['nom']:['nom','sawndip']}))
  expect(links('zhuang nom shared 聲旁:胡',tagged).map(r=>r.second)).toEqual(['胡','湖'])
})

test('excluding reading-table inferences applies to both directions of a phonetic link', () => {
  const rows = unicodeCandidates([
    ['𠴑','口','𦬑','kVietnamese','⿰口𦬑'],
    ['𦬑','艹','女','nom-wiktionary','⿱艹女'],
  ],[])
  for (const part of ['𦬑','女']) {
    expect(links('all 聲旁:'+part,rows)).toHaveLength(1)
    expect(links('all no-table-inference 聲旁:'+part,rows)).toEqual([])
  }
  expect(links('zhuang no-table-inference 聲旁:蓮')).toEqual(chain)
})

test('links attested variant phonetic components that have matching series members', () => {
  const rows = unicodeCandidates([
    ['鑼','釒','羅','makemeahanzi','⿰釒羅','cmn','luó'],
    ['锣','钅','罗','makemeahanzi','⿰钅罗','cmn','luó'],
    ['箩','𥫗','罗','makemeahanzi','⿱𥫗罗','cmn','luó'],
    ['𱀀','口','𭁈','sawndip','⿰口𭁈','za','yij','yij'],
    ['嶼','山','與','makemeahanzi','⿰山與','cmn','yǔ'],
  ],[])
  const tables = {
    zhuang:indexReadings([{code:'loz',chars:['鑼','锣','箩']},{code:'yij',chars:['𱀀','嶼']}]),
  }
  const run = (q, targets) => {
    const filters = seriesFilters(q)
    return seriesVariantLinks(seriesEntries(rows, filters, tables), filters, targets)
  }
  expect(run('zhuang 聲旁:羅', ['羅','罗','邏'])).toEqual([{part:'罗', count:2}])
  expect(run('zhuang 聲旁:羅 形旁:钅', ['罗'])).toEqual([{part:'罗', count:1}])
  expect(run('zhuang 聲旁:與', ['与','𭁈'])).toEqual([])
  expect(run('zhuang listed 聲旁:與', ['与','𭁈'])).toEqual([])
  expect(run('zhuang', ['罗'])).toEqual([])
})

test('counts members of a merged phonetic component in the link of its head', () => {
  const rows = unicodeCandidates([
    ['肄','聿','𠤕','kMandarin','⿰𠤕聿','cmn','yì'],
    ['𩵿','魚','𪟽','nom-wiktionary','⿰魚𪟽','vi','ngờ','ngờ'],
    ['𠤕','匕','矢','cns-zhuyin','⿱匕矢','cmn-Bopo','ㄧˊ'],
  ],[])
  const filters = seriesFilters('all 聲旁:𪟽')
  expect(seriesLinks(rows, seriesEntries(rows,filters,{}), filters)).toEqual([{first:'矢',second:'𠤕',sourceId:'𠤕',inferred:true,count:2}])
})

test('seriesDescendants collects 1st, 2nd, and 3rd-level phonetic heads and roleGroups orders by level', () => {
  const rows = unicodeCandidates([
    ['胡','⺼','古','makemeahanzi','⿰古⺼'],
    ['姑','女','古','makemeahanzi','⿰女古'],
    ['湖','氵','胡','makemeahanzi','⿰氵胡'],
    ['糊','米','胡','makemeahanzi','⿰米胡'],
    ['𫉣','艹','湖','cns-zhuyin','⿱艹湖'],
    ['𫊊','艹','糊','cns-zhuyin','⿱艹糊'],
    ['𪪣','口','𫉣','kMandarin','⿰口𫉣'],
  ],[])
  const f1 = seriesFilters('all 聲旁:古')
  expect(f1.levels).toBe(1)
  expect([...seriesDescendants(rows, f1)]).toEqual([['古', 1]])

  const f2 = seriesFilters('all levels:2 聲旁:古')
  expect(f2.levels).toBe(2)
  expect(seriesQuery(f2)).toContain('levels:2')
  expect(ownLevels(rows, f2)).toEqual(new Map([['古', 1], ['胡', 2], ['姑', 2]]))

  const f3 = seriesFilters('all levels:3 聲旁:古')
  expect(f3.levels).toBe(3)
  const levels = ownLevels(rows, f3)
  expect(levels).toEqual(new Map([['古', 1], ['胡', 2], ['姑', 2], ['湖', 3], ['糊', 3]]))
  expect(levels.has('𫉣')).toBe(false)

  const grouped = roleGroups(rows, [{role:'phonetic', part:'古'}], 'all', {byCharacter:true, phoneticLevels:levels})
  expect(grouped.series.map(g => [g.part, g.count])).toEqual([['古', 2], ['胡', 2], ['湖', 1], ['糊', 1]])
  expect(grouped.count).toBe(6)

  // Clearing phonetic clears levels from filters and query.
  expect(seriesFilters('all levels:3').levels).toBe(1)
  expect(seriesQuery({...f3, phonetic:''})).not.toContain('levels:')
})

test('seriesDescendants respects excludeTableInferences and stops on cycles', () => {
  const rows = unicodeCandidates([
    ['𦬑','艹','女','nom-wiktionary','⿱艹女'],
    ['𠴑','口','𦬑','kVietnamese','⿰口𦬑'],
    ['女','亻','𠴑','makemeahanzi','⿰亻𠴑'],
  ],[])
  expect(ownLevels(rows, seriesFilters('all levels:3 聲旁:女'))).toEqual(new Map([['女', 1], ['𦬑', 2], ['𠴑', 3]]))
  expect(ownLevels(rows, seriesFilters('all no-table-inference levels:3 聲旁:女'))).toEqual(new Map([['女', 1]]))
})
