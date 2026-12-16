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
  return roleGroups(seriesEntries(entries,filters,readings),clues,filters.evidence,{shared:filters.shared, byCharacter:true})
}

describe('phonetic series across writing traditions', () => {
  test('round-trips filters in any interface language and scopes shared-only to the pair', () => {
    const filters = seriesFilters('nom zhuang shared encoded inferred 聲旁:乙 形旁:釒')
    expect(seriesFilters(seriesQuery(filters))).toEqual(filters)
    expect(seriesFilters('zhuang shared').shared).toBe(false)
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
