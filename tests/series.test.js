import { describe, expect, test } from 'bun:test'
import { seriesQuery, seriesFilters, seriesEntries, indexReadings, traditionReadings, isSpecialPhonetic, specialPhonetics } from '../app/lib/series.js'
import { roleGroups, semanticReadingLayer, unicodeCandidates } from '../app/lib/roles.js'
import { readingIpa } from '../app/lib/tay-ipa.js'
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
  return roleGroups(seriesEntries(entries,filters,readings),parts,filters.evidence,{comparison:filters.comparison, traditions:filters.traditions, byCharacter:true})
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

  test('excludes only the role assignments based on comparison tables', () => {
    const filters = seriesFilters('zhuang nom shared-chars inferred no-table-inference 聲旁:北 形旁:扌')
    expect(filters.excludeTableInferences).toBe(true)
    expect(seriesFilters(seriesQuery(filters))).toEqual(filters)
    for (const method of ['sawndip','sawndip-wiktionary','nom-standard','nom-wiktionary','nom-unihan','jyutping']) {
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
    expect(roleGroups(entries,clues,'all',{...filters,byCharacter:true}).count).toBe(0)
    const both = {...record,tags:['sawndip','nom']}
    const retained = seriesEntries([local,both],filters,tables)
    const shared = roleGroups(retained,clues,'all',{...filters,comparison:'shared-chars',byCharacter:true})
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

describe('Bouyei in phonetic series', () => {
  const entries = unicodeCandidates([
    ['垠','土','艮','makemeahanzi','⿰土艮','cmn','yín'],
    ['眼','目','艮','makemeahanzi','⿰目艮','cmn','yǎn'],
    ['背','⺼','北','makemeahanzi','⿱北⺼','cmn','bèi'],
  ],[])
  const readings = {
    zhuang:indexReadings([{code:'haenz',chars:['垠']},{code:'nganx',chars:['眼']},{code:'beq',chars:['背']}]),
    nom:indexReadings([{code:'ngăn',chars:['垠']},{code:'nhãn',chars:['眼']}]),
    bouyei:indexReadings(['anl','anz','hanx'].map(code=>({code,chars:['垠']})).concat({code:'beil',chars:['背']})),
  }
  const compare = (query, source = entries, indexes = readings) => {
    const filters = seriesFilters(query)
    return roleGroups(seriesEntries(source,filters,indexes),clues,filters.evidence,{...filters,byCharacter:true})
  }

  test('excludes Bouyei inferences while retaining readings for independent analyses', () => {
    const [candidate] = unicodeCandidates([['𪫦','忄','左','bouyei','⿰忄左','pcc','soc sog souc','soc souc']],[])
    const indexes = {...readings,bouyei:new Map([...readings.bouyei,['𪫦',new Set(['soc','sog','souc'])]])}
    const source = [...entries,candidate]
    expect(compare('bouyei inferred',source,indexes).count).toBe(1)
    expect(compare('bouyei listed',source,indexes).count).toBe(2)
    expect(compare('bouyei no-table-inference',source,indexes)).toEqual(compare('bouyei'))
    expect(compare('all no-table-inference',source,indexes)).toEqual(compare('all'))

    const record = {...candidate,id:17,tags:['bouyei'],readings:[],composition:{...candidate.composition,evidence:undefined}}
    const filtered = compare('bouyei no-table-inference',[candidate,record],indexes)
    const member = filtered.series[0].buckets[0].members.get('𪫦')
    expect(member.entry.id).toBe(17)
    expect([...member.values]).toEqual(['soc','sog','souc'])
  })

  test('keeps the original pair by default and round-trips every Bouyei selection', () => {
    expect(seriesFilters('').traditions).toEqual(['zhuang','nom'])
    for (const query of ['bouyei','nom bouyei shared','zhuang bouyei shared-chars','zhuang nom bouyei shared-chars']) {
      expect(seriesQuery(seriesFilters(query))).toBe(query)
    }
    expect(seriesQuery({...seriesFilters('bouyei'),traditions:['bouyei','nom']})).toBe('nom bouyei')
    const allThree = 'zhuang nom bouyei shared-chars no-table-inference'
    expect(seriesQuery(seriesFilters(allThree))).toBe(allThree)
    expect(compare(allThree).count).toBe(1)
    expect(seriesQuery(seriesFilters('bouyei shared'))).toBe('bouyei')
    expect(compare('bouyei').count).toBe(2)
    expect(compare('nom bouyei shared-chars').count).toBe(1)
    expect(compare('zhuang bouyei shared-chars').count).toBe(2)
  })

  test('requires every selected tradition and preserves all readings under one character', () => {
    expect(compare('zhuang nom bouyei').count).toBe(3)
    expect(compare('zhuang nom bouyei shared').count).toBe(2)
    const result = compare('zhuang nom bouyei shared-chars')
    expect(result.count).toBe(1)
    expect(result.series[0].buckets.map(b=>[b.tradition,b.language,...b.members.get('垠').values]))
      .toEqual([['zhuang','za','haenz'],['nom','vi','ngăn'],['bouyei','pcc','anl','anz','hanx']])
    expect(compare('zhuang nom bouyei shared',entries,{...readings,bouyei:new Map()}).count).toBe(0)
    expect(compare('zhuang nom bouyei shared-chars',entries,{...readings,bouyei:new Map()}).count).toBe(0)
  })

  test('uses explicit catalogue tags, respects Bouyei doculects and leaves the original record intact', () => {
    const record = {...entries[0],id:71,tags:['布依方塊字'],readings:[{doculect:'布依語',value:'anl'},{doculect:'pcc',value:'anz'},{doculect:'za',value:'haenz'}]}
    const result = compare('bouyei',[record])
    expect(result.series[0].buckets).toHaveLength(1)
    expect([...result.series[0].buckets[0].members.get('垠').values]).toEqual(['anl','anz'])
    const merged = compare('bouyei',[...entries,record]).series.find(g=>g.part==='艮')
    expect(merged.buckets).toHaveLength(1)
    expect([...merged.buckets[0].members.get('垠').values]).toEqual(['anl','anz','hanx'])
    expect(record.readings[0].doculect).toBe('布依語')
    expect(compare('bouyei',[{...record,tags:['nom']}]).count).toBe(0)
    expect(compare('bouyei',[{...record,tags:['bouyei'],readings:[]}]).series[0].buckets[0].language).toBe('pcc')
    const shared = {...record,tags:['布依字','nom','sawndip'],mappedChar:''}
    expect(compare('zhuang nom bouyei shared-chars unencoded',[shared]).count).toBe(1)
  })

  test('retries a failed Bouyei table and decodes all readings from the compressed rows', async () => {
    const fetch = globalThis.fetch
    const paths = []
    try {
      globalThis.fetch = async path => {
        paths.push(path)
        if (paths.length === 1) return new Response('',{status:503})
        return new Response(Bun.gzipSync('anl\t垠\nanz\t垠\nhanx\t垠\nhans\t很𭦂\n'))
      }
      const failed = await traditionReadings('bouyei')
      expect(failed.missing).toEqual(['bouyei'])
      expect(failed.index.size).toBe(0)
      const result = await traditionReadings('bouyei')
      expect(paths).toEqual(['/data/s/bouyei.tsv.gz','/data/s/bouyei.tsv.gz'])
      expect(result.missing).toEqual([])
      expect([...result.index.get('垠')]).toEqual(['anl','anz','hanx'])
      expect([...result.index.get('𭦂')]).toEqual(['hans'])
    } finally {
      globalThis.fetch = fetch
    }
  })
})

describe('semantic-reading (訓讀) split in phonetic series', () => {
  const entries = unicodeCandidates([
    ['嘿','口','黑','makemeahanzi','⿰口黑','cmn','hēi'],
    ['𩻤','魚','黑','kMandarin','⿰魚黑','cmn','hēi'],
    ['㩏','扌','黑','cns-zhuyin','⿰扌黑','cmn-Bopo','ㄏㄟ'],
    ['䆀','禾','黑','sawndip','⿰禾黑','za','ndaem','ndaem'],
    ['𣘸','木','黑','sawndip-wiktionary','⿰木黑','za','ndaem','ndaem'],
    ['𮤸','门','黑','sawndip','⿵门黑','za','laep ndaem','ndaem'],
    ['𨶯','門','黑','sawndip','⿵門黑','za','ndaem','ndaem'],
    ['黯','黑','音','makemeahanzi','⿰黑音','cmn','àn'],
  ],[])
  const tables = {
    zhuang:indexReadings([
      {code:'ndaep',chars:['嘿']},
      {code:'hwk',chars:['𩻤']},
      {code:'moeb',chars:['㩏']},
      {code:'laep',chars:['𮤸']},
      {code:'ndaem',chars:['䆀','㩏','𣘸','𮤸','𨶯','黯']},
    ]),
    bouyei:indexReadings([
      {code:'ndaml',chars:['䆀']},
    ]),
  }
  const query = (q, source = entries) => {
    const filters = seriesFilters(q)
    const parts = [{role:'phonetic',part:filters.phonetic}]
    if (filters.semantic) parts.push({role:'semantic',part:filters.semantic})
    return roleGroups(seriesEntries(source,filters,tables),parts,filters.evidence,{comparison:filters.comparison,traditions:filters.traditions,byCharacter:true})
  }

  test('separates the ndaem/ndaep/ndaml semantic-reading series under 黑 without double-counting', () => {
    const result = query('zhuang bouyei 聲旁:黑')
    expect(result.count).toBe(7)
    const group = result.series[0]
    expect(group.part).toBe('黑')
    expect(group.count).toBe(7)
    expect(group.buckets.map(b => [b.tradition,b.layer,[...b.members.keys()],...b.members.values()].slice(0,3)))
      .toEqual([
        ['zhuang','',['𩻤','㩏','𮤸']],
        ['zhuang','semantic-reading',['嘿','㩏','䆀','𣘸','𮤸','𨶯']],
        ['bouyei','semantic-reading',['䆀']],
      ])
    expect([...group.buckets[0].members.get('㩏').values]).toEqual(['moeb'])
    expect([...group.buckets[1].members.get('㩏').values]).toEqual(['ndaem'])
    expect([...group.buckets[1].members.get('嘿').values]).toEqual(['ndaep'])
    expect([...group.buckets[2].members.get('䆀').values]).toEqual(['ndaml'])
  })

  test('preserves shared-chars intersection and explicit catalogue layers, and scopes to 黑', () => {
    const shared = query('zhuang bouyei shared-chars 聲旁:黑')
    expect(shared.count).toBe(1)
    expect(shared.series[0].buckets.map(b => [b.tradition,b.layer,...b.members.get('䆀').values]))
      .toEqual([['zhuang','semantic-reading','ndaem'],['bouyei','semantic-reading','ndaml']])

    const other = query('zhuang 聲旁:音')
    expect(other.series[0].buckets.map(b => [b.tradition,b.layer,...b.members.get('黯').values]))
      .toEqual([['zhuang','','ndaem']])

    const explicit = {...entries[3],id:901,tags:['sawndip'],readings:[{doculect:'za',value:'ndaem',layer:'白讀'}]}
    expect(query('zhuang 聲旁:黑',[explicit]).series[0].buckets[0].layer).toBe('白讀')

    const bouyeiAlias = {...entries[3],id:902,tags:['bouyei'],readings:[{doculect:'布依語',value:'ndaml'}]}
    expect(query('all 聲旁:黑',[bouyeiAlias]).series[0].buckets[0].layer).toBe('semantic-reading')

    expect(semanticReadingLayer('黑','za','ndaem')).toBe('semantic-reading')
    expect(semanticReadingLayer('黑','za','ndaep')).toBe('semantic-reading')
    expect(semanticReadingLayer('黑','pcc','ndaml')).toBe('semantic-reading')
    expect(semanticReadingLayer('黑','布依語','ndaml')).toBe('semantic-reading')
    expect(semanticReadingLayer('黑','za','hwk')).toBe('')
    expect(semanticReadingLayer('黑','vi','ndaem')).toBe('')
    expect(semanticReadingLayer('音','za','ndaem')).toBe('')
  })
})

describe('special phonetic components hint bar', () => {
  test('classifies non-Han, numbered, composite IDS and supplementary-plane phonetics', () => {
    expect(isSpecialPhonetic('3')).toBe(true)
    expect(isSpecialPhonetic('{3}')).toBe(true)
    expect(isSpecialPhonetic('⿰𦮔房')).toBe(true)
    expect(isSpecialPhonetic('𠬶')).toBe(true)
    expect(isSpecialPhonetic('蓮')).toBe(false)
    expect(isSpecialPhonetic('黑')).toBe(false)
    expect(isSpecialPhonetic('')).toBe(false)
  })

  test('ranks non-Han and composite phonetics ahead of supplementary-plane ones and ignores active phonetic filter', () => {
    const unicode = unicodeCandidates([
      ['𢬶','扌','𠬶','kMandarin','⿰扌𠬶','cmn','jìn'],
      ['𢬷','木','𠬶','kMandarin','⿰木𠬶','cmn','jìn'],
      ['海','氵','每','makemeahanzi','⿰氵每','cmn','hǎi'],
    ],[])
    const rcc = parseRccExport([
      { id:7574, ids:'⿰扌3', claims:[
        { kind:'tag', value:'古壯字' },
        { kind:'composition', value:'⿰扌3', data:{ parts:['扌','3'], roles:['semantic','phonetic'] } },
      ] },
      { id:7575, ids:'⿰土3', claims:[
        { kind:'tag', value:'古壯字' },
        { kind:'composition', value:'⿰土3', data:{ parts:['土','3'], roles:['semantic','phonetic'] } },
      ] },
      { id:8001, ids:'⿰口⿰𦮔房', claims:[
        { kind:'tag', value:'古壯字' },
        { kind:'composition', value:'⿰口⿰𦮔房', data:{ parts:['口','⿰𦮔房'], roles:['semantic','phonetic'] } },
      ] },
    ]).entries
    const tables = { zhuang:indexReadings([{code:'ndaemq',chars:['𢬶','𢬷']},{code:'hai',chars:['海']}]) }
    const filters = seriesFilters('zhuang 聲旁:3')
    const list = specialPhonetics(seriesEntries([...unicode,...rcc], filters, tables), filters)
    expect(list).toEqual([
      { part:'3', count:2 },
      { part:'⿰𦮔房', count:1 },
      { part:'𠬶', count:2 },
    ])
    const semanticOnly = seriesFilters('zhuang 形旁:扌')
    expect(specialPhonetics(seriesEntries([...unicode,...rcc], semanticOnly, tables), semanticOnly)).toEqual([
      { part:'3', count:1 },
      { part:'𠬶', count:1 },
    ])
  })
})

describe('Tày readings beside Zhuang ones', () => {
  test('one character keeps a separate reading group for each tradition', () => {
    const tables = {
      zhuang:indexReadings([{code:'moiz',chars:['梅']},{code:'hai',chars:['海']}]),
      tay:indexReadings([{code:'mòi',chars:['梅']}]),
    }
    const run = (/** @type {string} */ q) => {
      const filters = seriesFilters(q)
      return roleGroups(seriesEntries(rows, filters, tables), [{role:'phonetic',part:filters.phonetic}], 'all', {comparison:filters.comparison, traditions:filters.traditions, byCharacter:true})
    }
    expect(seriesQuery(seriesFilters('tay zhuang shared-chars 聲旁:每'))).toBe('zhuang tay shared-chars phonophore:每')
    const [group] = run('zhuang tay 聲旁:每').series
    expect(group.buckets.map(b => [b.tradition, b.language, [...b.members].map(([char, m]) => [char, [...m.values]])])).toEqual([
      ['zhuang', 'za', [['海', ['hai']], ['梅', ['moiz']]]],
      ['tay', 'tyz', [['梅', ['mòi']]]],
    ])
    expect(run('zhuang tay shared-chars').count).toBe(1)
  })

  test('the Tày table is read from the dictionary alone', async () => {
    /** @type {string[]} */
    const asked = []
    const {index} = await traditionReadings('tay', async id => { asked.push(id); return [{code:'đao',chars:['刀']}] })
    expect(asked).toEqual(['tay-nom'])
    expect(index.get('刀')).toEqual(new Set(['đao']))
  })

  test('IPA follows the 1961 rules, and hỏi gives both tones it is printed for', () => {
    expect(readingIpa('tay', 'hò')).toBe('hɔː˧˨')
    expect(readingIpa('tay', 'nả')).toBe('naː˨˩˧/˩')
    expect(readingIpa('tay', 'nạ')).toBe('naː˧˨ˀ')
    for (const raw of ['bảc', 'gia', 'chuyển', 'mã']) expect(readingIpa('tay', raw)).toBeNull()
    expect(readingIpa('zhuang', 'goj')).toBe('koː˥')
  })
})

describe('Japanese kun-reading phonetic series (ja-kun)', () => {
  const entries = unicodeCandidates([
    ['柾','木','正','kKorean','⿰木正','ko','KWU CENG'],
    ['政','攵','正','makemeahanzi','⿰正攵','cmn','zhèng'],
    ['喰','口','食','kKorean','⿰口食','ko','SIK'],
  ],[])
  const tables = {
    'ja-kun':indexReadings([
      {code:'masa',chars:['正','柾']},
      {code:'tadasu',chars:['正','政']},
      {code:'matsurigoto',chars:['政']},
      {code:'kuu',chars:['食','喰']},
      {code:'kui',chars:['喰']},
    ]),
  }
  const run = (q, source = entries) => {
    const filters = seriesFilters(q)
    const parts = [{role:'phonetic',part:filters.phonetic}]
    if (filters.semantic) parts.push({role:'semantic',part:filters.semantic})
    return roleGroups(seriesEntries(source, filters, tables), parts, filters.evidence, {comparison:filters.comparison, traditions:filters.traditions, byCharacter:true, kunReadings:tables['ja-kun']})
  }

  test('round-trips ja-kun and separates shared component kun readings into semantic-reading layer', () => {
    expect(seriesQuery(seriesFilters('ja-kun 聲旁:正'))).toBe('ja-kun phonophore:正')
    const group = run('ja-kun 聲旁:正').series[0]
    expect(group.count).toBe(2)
    expect(group.buckets.map(b => [b.tradition, b.layer, [...b.members.keys()]]))
      .toEqual([
        ['ja-kun', '', ['政']],
        ['ja-kun', 'semantic-reading', ['柾', '政']],
      ])
    expect([...group.buckets[0].members.get('政').values]).toEqual(['matsurigoto'])
    expect([...group.buckets[1].members.get('柾').values]).toEqual(['masa'])
    expect([...group.buckets[1].members.get('政').values]).toEqual(['tadasu'])

    const food = run('ja-kun 聲旁:食').series[0]
    expect(food.buckets.map(b => [b.tradition, b.layer, [...b.members.get('喰').values]]))
      .toEqual([
        ['ja-kun', '', ['kui']],
        ['ja-kun', 'semantic-reading', ['kuu']],
      ])
  })

  test('includes Japanese catalogue records by tag and preserves explicit catalogue layers', () => {
    const kana = parseRccExport([{
      id:1578, ids:'⿰舟ツ', claims:[
        {kind:'tag', value:'日本'},
        {kind:'tag', value:'假名聲旁字'},
        {kind:'composition', value:'⿰舟ツ', data:{parts:['舟','ツ'], roles:['semantic','phonetic']}},
        {kind:'reading', value:'tsu', data:{doculect:'日語'}},
      ],
    }]).entries[0]
    const result = run('ja-kun', [kana])
    expect(result.count).toBe(1)
    expect(result.series[0].buckets[0].language).toBe('ja')
    expect([...result.series[0].buckets[0].members.get(1578).values]).toEqual(['tsu'])

    const explicit = {...entries[0], id:999, tags:['kokuji'], readings:[{doculect:'ja', value:'masa', layer:'慣用訓'}]}
    expect(run('ja-kun 聲旁:正', [explicit]).series[0].buckets[0].layer).toBe('慣用訓')

    const multi = parseRccExport([{
      id:1001, ids:'⿰正食', claims:[
        {kind:'tag', value:'日本'},
        {kind:'composition', value:'⿰正食', data:{parts:['正','食'], roles:['phonetic','phonetic']}},
        {kind:'reading', value:'masa', data:{doculect:'ja'}},
      ],
    }]).entries[0]
    const groups = run('ja-kun', [multi]).series
    expect(groups.find(g => g.part === '正').buckets[0].layer).toBe('semantic-reading')
    expect(groups.find(g => g.part === '食').buckets[0].layer).toBe('')
  })

})

test('files a merged phonetic component under its head', () => {
  const merged = unicodeCandidates([
    ['肄','聿','𠤕','kMandarin','⿰𠤕聿','cmn','yì'],
    ['𩵿','魚','𪟽','nom-wiktionary','⿰魚𪟽','vi','ngờ','ngờ'],
  ],[])
  expect(seriesFilters('all 聲旁:𪟽').phonetic).toBe('𠤕')
  for (const query of ['all', 'all 聲旁:𠤕', 'all 聲旁:𪟽']) {
    const {series} = run(query, merged)
    expect(series.map(group => [group.part, group.count])).toEqual([['𠤕',2]])
  }
  expect(unicodeCandidates([['𩵿','魚','𪟽','nom-wiktionary','⿰魚𪟽','vi','ngờ','ngờ']], [{role:'phonetic',part:'𠤕'}])).toHaveLength(1)
  const members = run('all', merged).series[0].buckets.flatMap(bucket => [...bucket.members])
  expect(new Map(members).get('𩵿').entry.composition.parts.find(p => p.role === 'phonetic').part).toBe('𪟽')
})

test('files the variant phonetic series requested on 2026-12-18 under their heads', () => {
  const merged = unicodeCandidates([
    ['㶞','氵','曩','kMandarin','⿰氵曩','cmn','nǎng'],
    ['𪱆','日','𱢒','nom-wiktionary','⿰日𱢒','vi','nắng','nắng'],
    ['瀝','氵','歷','makemeahanzi','⿰氵歷','cmn','lì'],
    ['𧙼','衤','𱤽','nom-wiktionary','⿰衤𱤽','vi','rách','rách'],
  ],[])
  expect(seriesFilters('all 聲旁:𱢒').phonetic).toBe('曩')
  expect(seriesFilters('all 聲旁:𱤽').phonetic).toBe('歷')
  expect(run('all', merged).series.map(group => [group.part, group.count]).sort()).toEqual([['曩',2],['歷',2]])
  expect(run('all 聲旁:𱤽', merged).series.map(group => [group.part, group.count])).toEqual([['歷',2]])
  const luo = unicodeCandidates([
    ['鑼','釒','羅','makemeahanzi','⿰釒羅','cmn','luó'],
    ['𱺵','罒','𪜀','nom-wiktionary','⿱罒𪜀','vi','là','là'],
    ['𪡔','口','𱺵','nom-wiktionary','⿰口𱺵','vi','là','là'],
  ],[])
  for (const query of ['all 聲旁:羅', 'all 聲旁:𪜀', 'all 聲旁:𱺵'])
    expect(run(query, luo).series.map(group => [group.part, group.count])).toEqual([['羅',3]])
  for (const [part, head] of [['𭁈','與'],['𱽐','葻'],['𱑏','舉'],['𲋄','風'],['𠬠','𠬛'],['𬢱','議'],['𦥷','興'],['𡆫','圍'],['㪯','舉'],['対','對'],['𤰞','卑']])
    expect(seriesFilters('all 聲旁:'+part).phonetic).toBe(head)
  const bei = unicodeCandidates([
    ['碑','石','卑','makemeahanzi','⿰石卑','cmn','bēi'],
    ['𥓓','石','𤰞','cns-zhuyin','⿰石𤰞','cmn-Bopo','ㄅㄟ'],
  ],[])
  for (const query of ['all 聲旁:卑', 'all 聲旁:𤰞'])
    expect(run(query, bei).series.map(group => [group.part, group.count])).toEqual([['卑',2]])
  const ju = unicodeCandidates([['𲈳','門','𱑏','nom-wiktionary','⿵門𱑏','vi','cửa','cửa']],[])
  expect(run('all 聲旁:舉', ju).series.map(group => [group.part, group.count])).toEqual([['舉',1]])
})

describe('Cantonese phonetic series (yue)', () => {
  const entries = unicodeCandidates([
    ['啲','口','的','cns-zhuyin','⿰口的','cmn-Bopo','ㄉㄧ'],
    ['𠱓','口','危','kCantonese','⿰口危','yue','ngai1'],
    ['𢳂','扌','畢','jyutping','⿰扌畢','yue','bat1','bat1'],
  ],[])
  const tables = {
    yue:indexReadings([
      {code:'di1',chars:['啲']},
      {code:'ngai1',chars:['𠱓']},
      {code:'bat1',chars:['𢳂']},
    ]),
    zhuang:indexReadings([{code:'di',chars:['啲']}]),
  }
  const compare = (query, source = entries) => {
    const filters = seriesFilters(query)
    const parts = [{role:'phonetic',part:filters.phonetic}]
    if (filters.semantic) parts.push({role:'semantic',part:filters.semantic})
    return roleGroups(seriesEntries(source, filters, tables), parts, filters.evidence, {comparison:filters.comparison, traditions:filters.traditions, byCharacter:true})
  }

  test('round-trips yue queries and compares Cantonese with other traditions', () => {
    expect(seriesQuery(seriesFilters('yue 聲旁:的'))).toBe('yue phonophore:的')
    expect(seriesQuery(seriesFilters('zhuang yue shared-chars'))).toBe('zhuang yue shared-chars')
    expect(compare('yue').count).toBe(3)
    expect(compare('zhuang yue shared-chars').count).toBe(1)
    expect(compare('yue no-table-inference').count).toBe(2)
  })

  test('includes Cantonese catalogue records by tag and doculect aliases', () => {
    const record = parseRccExport([{
      id:2026, ids:'⿰口毕', claims:[
        {kind:'tag', value:'yue'},
        {kind:'composition', value:'⿰口毕', data:{parts:['口','毕'], roles:['semantic','phonetic']}},
        {kind:'reading', value:'bat1', data:{doculect:'粵語'}},
      ],
    }]).entries[0]
    const result = compare('yue', [record])
    expect(result.count).toBe(1)
    expect(result.series[0].buckets[0].language).toBe('yue')
    expect([...result.series[0].buckets[0].members.get(2026).values]).toEqual(['bat1'])
  })
})
