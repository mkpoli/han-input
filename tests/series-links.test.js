import { expect, test } from 'bun:test'
import { unicodeCandidates } from '../app/lib/roles.js'
import { seriesLinks } from '../app/lib/series-links.js'
import { seriesFilters, seriesEntries, indexReadings } from '../app/lib/series.js'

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
