import { describe, expect, test } from 'bun:test'
import { seriesQuery, seriesFilters, seriesEntries, indexReadings, traditionReadings } from '../app/lib/series.js'
import { roleGroups, unicodeCandidates } from '../app/lib/roles.js'
import { parseRccExport } from '../app/lib/rcc-data.js'

const rows = unicodeCandidates([
  ['海','氵','每','makemeahanzi','⿰氵每','cmn','hǎi'],
  ['釔','釒','乙','kMandarin','⿰釒乙','cmn','yǐ'],
  ['梅','木','每','makemeahanzi','⿰木每','cmn','méi'],
  ['清','氵','青','makemeahanzi','⿰氵青','vi','thanh'],
],[])
const readings = {
  zhuang:indexReadings([{code:'hai',chars:['海']},{code:'hai',chars:['海']},{code:'moiz',chars:['梅']}]),
  nom:indexReadings([{code:'hải',chars:['海']}]),
}
const clues = [{role:'phonetic',part:''}]
const run = (query, entries = rows) => {
  const filters = seriesFilters(query)
  const parts = [{role:'phonetic',part:filters.phonetic}]
  if (filters.semantic) parts.push({role:'semantic',part:filters.semantic})
  return roleGroups(seriesEntries(entries,filters,readings),parts,filters.evidence,{comparison:filters.comparison, byCharacter:true})
}

describe('phonetic series across writing traditions', () => {
  test('round-trips filters in any interface language and scopes shared-only to the pair', () => {
    const filters = seriesFilters('nom zhuang shared encoded inferred 聲旁:乙 形旁:釒')
    expect(seriesFilters(seriesQuery(filters))).toEqual(filters)
    expect(seriesFilters('zhuang shared').comparison).toBe('all')
    expect(seriesFilters('声符:乙 意符:釒')).toMatchObject({phonetic:'乙',semantic:'釒'})
  })

  test('uses table membership, keeps the two readings separate and counts each character once', () => {
    expect(run('').count).toBe(2)
    expect(run('all').count).toBe(4)
    expect(seriesQuery(seriesFilters('all'))).toBe('all')
    expect(run('nom').count).toBe(1)
    expect(run('zhuang').count).toBe(2)
    const groups = run('zhuang nom')
    expect(groups.count).toBe(2)
    expect(groups.series[0].count).toBe(2)
    expect(groups.series[0].buckets.map(b=>[b.tradition,...b.members.get('海').values])).toEqual([['zhuang','hai'],['nom','hải']])
    expect(rows[0].readings[0].value).toBe('hǎi')
    expect(run('zhuang nom unencoded').count).toBe(0)
  })

  test('intersects characters under the same phonetic and keeps both sets of readings', () => {
    const query = 'zhuang nom shared-chars'
    expect(seriesQuery(seriesFilters(query))).toBe(query)
    expect(seriesFilters('nom shared-chars').comparison).toBe('all')
    expect(seriesQuery(seriesFilters(query+' shared'))).toBe(query)
    expect(run(query+' 聲旁:每 形旁:氵').count).toBe(1)
    expect(run(query+' 聲旁:每 形旁:木').count).toBe(0)
    expect(run('zhuang nom shared').count).toBe(2)
    const result = run(query)
    expect(result.count).toBe(1)
    expect(result.series).toHaveLength(1)
    expect(result.series[0].count).toBe(1)
    expect(result.series[0].buckets.map(b=>[b.tradition,...b.members.keys(),...b.members.get('海').values]))
      .toEqual([['zhuang','海','hai'],['nom','海','hải']])
  })

  test('matches encoded characters by value and unencoded forms by catalogue record', () => {
    const query = 'zhuang nom shared-chars'
    const record = {...rows[0],id:12,tags:['nom','sawndip'],mappedChar:'',readings:[]}
    expect(run(query+' unencoded',[record]).count).toBe(1)
    const nom = {...record,tags:['nom']}
    const zhuang = {...record,id:13,tags:['sawndip']}
    expect(run(query,[nom,zhuang]).count).toBe(0)
    const mapped = [nom,zhuang].map(row=>({...row,mappedChar:'海'}))
    expect(run(query,mapped).count).toBe(1)
    expect(run(query,[mapped[0],{...mapped[1],composition:rows[3].composition}]).count).toBe(0)
  })

  test('retains reading layers and excludes matches lost to the evidence filter', () => {
    const query = 'zhuang nom shared-chars'
    const base = {...rows[0],id:11,tags:['nom'],readings:[{doculect:'vi',value:'hải',layer:'a'},{doculect:'vi',value:'hái',rhyme:'b'}]}
    const other = {...base,id:12,tags:['sawndip'],readings:[],composition:{...base.composition,
      parts:base.composition.parts.map(part=>({...part,inferred:true}))}}
    const matches = [base,other,rows[2]]
    const group = run(query,matches).series[0]
    expect(group.buckets.map(b=>[b.tradition,b.layer,b.rhyme,...b.members.get('海').values]))
      .toEqual([['zhuang','','','hai'],['nom','','b','hái'],['nom','a','','hải']])
    expect(run(query+' listed',matches).count).toBe(0)
    expect(run(query+' inferred',matches).count).toBe(0)
    const second = {...base,id:14,tags:['nom','sawndip'],composition:rows[3].composition}
    const groups = run(query,[...matches,second])
    expect(groups.series).toHaveLength(2)
    expect(groups.count).toBe(1)
  })

  test('excludes only the role assignments based on the four comparison tables', () => {
    const filters = seriesFilters('zhuang nom shared-chars inferred no-table-inference 聲旁:北 形旁:扌')
    expect(filters.excludeTableInferences).toBe(true)
    expect(seriesFilters(seriesQuery(filters))).toEqual(filters)
    for (const method of ['sawndip','sawndip-wiktionary','nom-standard','nom-wiktionary']) {
      const [local] = unicodeCandidates([['𢫣','扌','北',method,'⿰扌北']],[])
      expect(run('all',[local]).count).toBe(1)
      expect(run('all no-table-inference',[local]).count).toBe(0)
      const mixed = [...rows,local]
      expect(run('all inferred',mixed).count).toBe(2)
      expect(run('all inferred no-table-inference',mixed).series.map(g=>g.part)).toEqual(['乙'])
      expect(run('all listed no-table-inference',mixed)).toEqual(run('all listed',mixed))
    }
  })

  test('filters evidence per analysis before matching traditions or merging identities', () => {
    const [local] = unicodeCandidates([['𢫣','扌','北','sawndip','⿰扌北','za','baek','baek']],[])
    const record = {...local,id:17,tags:['nom'],composition:{...local.composition,evidence:undefined},readings:[]}
    const tables = {zhuang:new Map([['𢫣',new Set(['baek'])]]),nom:new Map([['𢫣',new Set(['bắc'])]])}
    const filters = seriesFilters('zhuang nom shared no-table-inference')
    const entries = seriesEntries([local,record],filters,tables)
    expect(entries.map(e=>[e.id,e.tradition,e.readings[0].value])).toEqual([[17,'nom','bắc']])
    expect(roleGroups(entries,clues,'all',{comparison:'shared',byCharacter:true}).count).toBe(0)
    const both = {...record,tags:['sawndip','nom']}
    const retained = seriesEntries([local,both],filters,tables)
    const shared = roleGroups(retained,clues,'all',{comparison:'shared-chars',byCharacter:true})
    expect(shared.count).toBe(1)
    expect(shared.series[0].buckets.map(b=>[b.tradition,b.members.get('𢫣').entry.id,...b.members.get('𢫣').values]))
      .toEqual([['zhuang',17,'baek'],['nom',17,'bắc']])
    const unencoded = {...both,mappedChar:''}
    expect(run('zhuang nom shared-chars unencoded no-table-inference',[unencoded]).count).toBe(1)
  })

  test('retains the primary table when a supplement is absent', async () => {
    const result = await traditionReadings('nom',async id => {
      if (id === 'nom-wiktionary') throw new Error('offline')
      return [{code:'hải',chars:['海']}]
    })
    expect(result.missing).toEqual(['nom-wiktionary'])
    expect([...result.index.get('海')]).toEqual(['hải'])
  })

  test('avoids an unread duplicate for a mapped record without altering its claims', () => {
    const record = {...rows[0],id:37,tags:['nom'],allIds:['⿰氵每'],readings:[]}
    const group = run('nom',[...rows,record]).series[0]
    expect(group.buckets).toHaveLength(1)
    expect(group.buckets[0].members.size).toBe(1)
    expect(record.readings).toEqual([])
  })

  test('counts a mapped character once even when its Unicode row is missing', () => {
    const records = [101,102].map(id => ({...rows[0],id,tags:['nom'],readings:[]}))
    const group = run('nom',records)
    expect(group.count).toBe(1)
    expect(group.series[0].count).toBe(1)
    expect(group.series[0].buckets[0].members.size).toBe(1)
    expect(run('all',records).count).toBe(1)
    expect(run('nom',records.map(row=>({...row,mappedChar:''}))).count).toBe(2)
    expect(roleGroups(records,clues,'all').count).toBe(2)
  })

  test('tests sharing after evidence filters and allows different characters under one component', () => {
    const entries = parseRccExport([{id:42,ids:'⿰魚每',claims:[
      {kind:'tag',value:'nom'},
      {kind:'composition',value:'⿰魚每',data:{parts:['魚','每'],roles:['形旁','疑似聲旁']}},
      {kind:'reading',value:'x',data:{doculect:'cmn'}},
    ]}]).entries
    const source = [rows[2],...entries]
    const shared = run('zhuang nom shared',source)
    expect(shared.count).toBe(2)
    expect(shared.series[0].buckets.find(b=>b.tradition==='nom').hasReading).toBe(false)
    expect(run('zhuang nom shared listed',source).count).toBe(0)
    expect(run('zhuang nom shared encoded',source).count).toBe(0)
    expect(run('nom unencoded',source).count).toBe(1)
  })
})
