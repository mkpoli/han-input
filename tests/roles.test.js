import { describe, expect, test } from 'bun:test'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { componentPairs, indexRoleReadings, roleRow } from '../scripts/sources/roles.mjs'
import { nomStandardPairs } from '../scripts/sources/extended.mjs'
import { nomUnihanEntries } from '../scripts/sources/unihan.mjs'
import { compoundRoles, readCompoundRoles } from '../scripts/sources/wiktionary-roles.mjs'
import { roleCandidates } from '../app/lib/role-find.js'
import { parseRccExport } from '../app/lib/rcc-data.js'
import { unicodeCandidates, unicodeComposition, parseComposition, roleGroups, splitRoleQuery, roleSearch, focusPart } from '../app/lib/roles.js'

/** @param {string} q */
const roleQuery = q => splitRoleQuery(q)?.clues ?? null
const fish = { id:1064, ids:'⿰魚越', description:'cá vược', claims:[
  { kind:'composition', value:'⿰魚越', data:{ parts:['魚','越'], roles:['疑似形旁','疑似聲旁'], formation:'疑似形聲' } },
] }
const mark = { id:536, ids:'⿰固𠃑', claims:[
  { kind:'composition', value:'⿰固𠃑', data:{ parts:['固','𠃑'], roles:['','symbol'], functions:['','疑似喃字附號（dấu nháy）'] } },
] }
const sample = { id:1, ids:'⿰A越', claims:[
  { kind:'composition', value:'⿰A越', data:{ parts:['A','越'], roles:['semantic','phonetic'] } },
  { kind:'reading', value:'x', data:{doculect:'vi', layer:'L1', rhyme:'r1'} },
  { kind:'reading', value:'y', data:{doculect:'vi', layer:'L1', rhyme:'r1'} },
  { kind:'reading', value:'y', data:{doculect:'vi', layer:'L1', rhyme:'r2'} },
  { kind:'reading', value:'x', data:{doculect:'vi', layer:'L2', rhyme:'r1'} },
  { kind:'reading', value:'x', data:{doculect:'za', layer:'L1', rhyme:'r1'} },
] }
const entries = parseRccExport([fish,mark,sample]).entries

describe('component roles in the live catalogue', () => {
  test('keeps ordered parts and symbol notes without filling an unassigned role', () => {
    const data = entries.find(e => e.id === mark.id)?.composition
    expect(data?.parts[0].role).toBeNull()
    expect(data?.parts[1]).toMatchObject({ part:'𠃑', role:'symbol', inferred:true, note:'疑似喃字附號（dấu nháy）' })
    expect(parseComposition('a', {parts:['a','b'], roles:['semantic']})).toBeNull()
    expect(parseComposition('a', {parts:['a',null], roles:['','symbol']})).toBeNull()
    expect(parseRccExport([{...fish,ids:'⿰AB'}]).entries[0].composition).toBeUndefined()
  })

  test('keeps formation-only records and selects the matching analysis independent of claim order', () => {
    const other = {kind:'composition', value:'⿰AB', data:{parts:[],roles:[],formation:'single'}}
    for (const claims of [[other,...fish.claims],[...fish.claims,other]]) {
      expect(parseRccExport([{...fish,claims}]).entries[0].composition?.parts[1].part).toBe('越')
      expect(parseRccExport([{...fish,ids:other.value,claims}]).entries[0].composition?.formation).toBe('single')
    }
  })

  test('accepts exact role clues and leaves ordinary input to Find', () => {
    for (const q of ['R+0428','魚 越','pinyin:x','phonetic:123','⿰魚越','']) expect(roleQuery(q)).toBeNull()
    expect(roleQuery('形旁：魚 声旁:越')).toEqual(roleQuery('phonophore:越 semantic:魚'))
    expect(splitRoleQuery('形旁:魚 聲旁: 8畫')?.rest).toEqual(['8畫'])
    expect(focusPart('形旁:魚 聲旁: 8畫','phonetic','越')).toBe('形旁:魚 聲旁:越 8畫')
    for (const locale of ['ja','ko','zh-Hant','zh-Hans','en']) {
      expect(roleQuery(roleSearch('phonetic','也',locale))).toEqual([{role:'phonetic',part:'也'}])
    }
    expect(roleQuery('符号:𠃑')).toEqual([{role:'symbol',part:'𠃑'}])
    expect(roleQuery(roleSearch('phonetic','⿰AB'))).toEqual([{role:'phonetic',part:'⿰AB'}])
  })

  test('intersects role searches with a catalogue number', async () => {
    const data = parseRccExport([mark, fish])
    const candidates = await roleCandidates(data, null, undefined, ['R+0428'])
    expect(candidates.map(e => e.code)).toEqual(['R+0428'])
  })

  test('supports unencoded forms, combining roles and separating tentative matches', () => {
    expect(roleGroups(entries,roleQuery('聲旁:越 形旁:魚') ?? [],'all').count).toBe(1)
    expect(roleGroups(entries,roleQuery('聲旁:魚') ?? [],'all').count).toBe(0)
    expect(roleGroups(entries,roleQuery('符號:𠃑') ?? [],'inferred').count).toBe(1)
    expect(roleGroups(entries,roleQuery('聲旁:𠃑') ?? [],'all').count).toBe(0)
    const query = roleQuery('聲旁:') ?? []
    const groups = roleGroups(entries,query,'all')
    expect(groups.count).toBe(2)
    expect(groups.series.map(g => g.part)).toEqual(['越'])
    const guessed = roleGroups(entries,query,'inferred')
    expect(guessed.count).toBe(1)
    expect(guessed.series[0].buckets[0].members.get(fish.id)?.values.size).toBe(0)
    expect(roleGroups(entries,query,'listed').count).toBe(1)
  })

  test('groups readings by component, doculect, layer and rhyme without duplicating a record', () => {
    const result = roleGroups(entries,roleQuery('聲旁:越') ?? [],'listed')
    const group = result.series[0]
    expect(group.count).toBe(1)
    expect(group.buckets.map(b => [b.language,b.layer,b.rhyme])).toEqual([
      ['vi','L1','r1'], ['vi','L1','r2'], ['vi','L2','r1'], ['za','L1','r1'],
    ])
    expect([...group.buckets[0].members.get(sample.id)?.values ?? []]).toEqual(['x','y'])
  })
})

test('secondary constraints preserve the certainty of the selected phonetic component', () => {
  const mixed = parseRccExport([{id:1, ids:'⿰AB',claims:[
    { kind:'composition',value:'⿰AB',data:{parts:['A','B'],roles:['疑似形旁','phonetic']} },
  ]}])
  const clues = roleQuery('形旁:A 聲旁:B') ?? []
  expect(roleGroups(mixed.entries,clues,'listed').count).toBe(1)
  expect(roleGroups(mixed.entries,clues,'inferred').count).toBe(0)
})

describe('Unicode component roles', () => {
  const listed = ['清','氵','青','makemeahanzi','⿰氵青','cmn','qīng']
  const inferred = ['龦','火','常','kCantonese','⿰火常','yue','soeng4']
  const ids = new Map([['清',[{text:'⿰氵青'}]]])
  const radical = new Map([['清','85.8'],['氵','85.0']])
  const fields = (key, first, second) => new Map([['kRSUnicode',radical],[key,new Map([['清',first],['青',second]])]])
  const pair = (key, first, second) => componentPairs(fields(key,first,second),ids,new Map()).get('清')

  test('published pairs take priority, other published formation types block inference', () => {
    const analyses = new Map([['問',{type:'pictophonetic',semantic:'口',phonetic:'門'}],['清',{type:'ideographic'}]])
    const pairs = componentPairs(fields('kMandarin','qīng','qīng'),ids,analyses)
    expect(pairs.get('問')).toMatchObject({evidence:'makemeahanzi',semantic:'口',phonetic:'門'})
    expect(pairs.has('清')).toBe(false)
    expect(unicodeComposition(['口','門','makemeahanzi','⿵門口']).parts.map(p => p.role)).toEqual(['phonetic','semantic'])
    expect(unicodeComposition([])).toBeUndefined()
  })

  test('requires a radical and independent sound evidence, including CNS and dictionary readings', () => {
    for (const [key,a,b] of [['kMandarin','qíng','qīng'],['kHanyuPinyin','10001.010:qíng','10001.020:qīng'],['cns-zhuyin','ㄑㄧㄥˊ','ㄑㄧㄥ'],['kCantonese','cing1','cing2']]) {
      expect(pair(key,a,b)).toMatchObject({semantic:'氵', phonetic:'青', evidence:key})
    }
    expect(pair('kMandarin','ê','e')).toBeUndefined()
    expect(pair('kMandarin','lǜ','lù')).toBeUndefined()
    expect(pair('kPhonetic','23','23')).toBeUndefined()
    expect(componentPairs(new Map([['kRSUnicode',radical]]),ids,new Map()).size).toBe(0)
    expect(componentPairs(new Map([['kMandarin',new Map([['清','qīng'],['青','qīng']])]]),ids,new Map()).size).toBe(0)
  })

  const localIds = new Map([['𢫣',[{text:'⿰扌北'}]]])
  const localFields = () => new Map([['kRSUnicode',new Map([['𢫣','64.5'],['扌','64.0']])]])
  for (const [id,whole,part,expected] of [
    ['nom-standard-telex',['bawcs'],['bawcs'],false],
    ['nom-wiktionary',['bâc','bắc nam'],['bắc'],false],
    ['sawndip-wiktionary',['-boux','dax-'],['-boux','dax-'],false],
    ['nom-wiktionary',['bắc'.normalize('NFD')],['bắc'],true],
    ['nom-wiktionary',['băc'],['bắc'],true],
    ['sawndip',['baek'],['baek'],true],
    ['jyutping',['bat1','bat1 pat1'],['bat6'],true],
  ]) {
    test('local table matching for '+id+' '+whole.join(', '), () => {
      const data = localFields()
      indexRoleReadings(data,id,new Map([['𢫣',whole],['北',part]]))
      const result = componentPairs(data,localIds,new Map()).get('𢫣')
      if (expected) expect(result).toMatchObject({semantic:'扌',phonetic:'北',evidence:id})
      else expect(result).toBeUndefined()
    })
  }

  test('requires one table, a radical and no contradictory published analysis', () => {
    const data = localFields()
    indexRoleReadings(data,'nom-standard',new Map([['𢫣',['bắc']]]))
    indexRoleReadings(data,'nom-wiktionary',new Map([['北',['bắc']]]))
    expect(componentPairs(data,localIds,new Map()).size).toBe(0)
    indexRoleReadings(data,'sawndip',new Map([['𢫣',['baek']],['北',['baek']]]))
    expect(componentPairs(data,localIds,new Map([['𢫣',{type:'ideographic'}]])).size).toBe(0)
    data.delete('kRSUnicode')
    expect(componentPairs(data,localIds,new Map()).size).toBe(0)
  })

  test('a Nôm reading identifies the phonetic beside a meaning part that is not a radical', () => {
    const rs = (/** @type {[string,string][]} */ rows) => new Map([['kRSUnicode',new Map(rows)]])
    const pair = (/** @type {Map<string,any>} */ data, /** @type {string} */ char, /** @type {string} */ ids) =>
      componentPairs(data,new Map([[char,[{text:ids}]]]),new Map()).get(char)
    // 𪳔 son: 朱 carries the radical, 侖 gives the sound.
    let data = rs([['𪳔','75.8'],['朱','75.2'],['侖','9.6']])
    indexRoleReadings(data,'nom-wiktionary',new Map([['𪳔',['son']],['侖',['lùn','son']]]))
    expect(pair(data,'𪳔','⿱朱侖')).toMatchObject({semantic:'朱',phonetic:'侖',evidence:'nom-wiktionary'})
    // The Sino-Vietnamese reading of the sound part also counts: 𬫀 quê, 野 "countryside" beside 圭 quê.
    data = rs([['𬫀','166.10'],['野','166.4'],['圭','32.3']])
    data.set('kVietnamese',new Map([['圭','quê']]))
    indexRoleReadings(data,'nom-wiktionary',new Map([['𬫀',['quê']]]))
    expect(pair(data,'𬫀','⿰野圭')).toMatchObject({semantic:'野',phonetic:'圭',evidence:'nom-wiktionary'})
    expect(roleRow(data,pair(data,'𬫀','⿰野圭')).at(-1)).toBe('quê')
    // The match lists readings found in the table and through kVietnamese alike (𠫆 dày đầy).
    data = rs([['𠫆','27.16'],['厚','27.7'],['苔','140.5']])
    data.set('kVietnamese',new Map([['苔','đầy']]))
    indexRoleReadings(data,'nom-wiktionary',new Map([['𠫆',['dày','đầy']],['苔',['dày']]]))
    expect(roleRow(data,pair(data,'𠫆','⿰厚苔')).at(-1)).toBe('dày đầy')
    // 𤮟 ngói: the matching part alone carries the radical, so 瓦 is the meaning.
    data = rs([['𤮟','98.13'],['瓦','98.0'],['塊','32.10']])
    indexRoleReadings(data,'nom-wiktionary',new Map([['𤮟',['ngói']],['瓦',['ngói']]]))
    expect(pair(data,'𤮟','⿰瓦塊')).toBeUndefined()
    // 亇 marks a Nôm reading and is never the meaning part.
    data = rs([['𫧣','8.9'],['亇','8.1'],['南','24.7']])
    indexRoleReadings(data,'nom-wiktionary',new Map([['𫧣',['năm']],['南',['nam','năm']]]))
    expect(pair(data,'𫧣','⿰南亇')).toBeUndefined()
    data = rs([['𫧣','24.7'],['亇','8.1'],['夕','36.0']])
    indexRoleReadings(data,'nom-wiktionary',new Map([['𫧣',['cá']],['亇',['cá']]]))
    expect(pair(data,'𫧣','⿰夕亇')).toBeUndefined()
    // Both parts sharing the reading leaves the analysis open.
    data = rs([['𱗬','32.6'],['在','32.3'],['於','70.4']])
    indexRoleReadings(data,'nom-wiktionary',new Map([['𱗬',['ở']],['在',['ở']],['於',['ở']]]))
    expect(pair(data,'𱗬','⿱在於')).toBeUndefined()
    // A reading in another table only does not count.
    data = rs([['𪳔','75.8'],['朱','75.2'],['侖','9.6']])
    indexRoleReadings(data,'nom-standard',new Map([['𪳔',['son']]]))
    indexRoleReadings(data,'nom-wiktionary',new Map([['侖',['son']]]))
    expect(pair(data,'𪳔','⿱朱侖')).toBeUndefined()
    // Stroke radicals 1–6 still allow non-radical Sawndip/Nôm matches (𬻹 ⿰个恩 under radical 2).
    data = rs([['𬻹','2.12'],['个','2.2'],['恩','61.6']])
    indexRoleReadings(data,'sawndip',new Map([['𬻹',['aen']],['恩',['aen']]]))
    expect(pair(data,'𬻹','⿰个恩')).toMatchObject({semantic:'个',phonetic:'恩',evidence:'sawndip'})
    // Non-radical matching also falls back to toneless matches and Unihan variants when only one part matches.
    data = rs([['𱷃','116.8'],['空','116.3'],['包','20.3']])
    indexRoleReadings(data,'sawndip',new Map([['𱷃',['bauz']],['包',['bau']]]))
    expect(pair(data,'𱷃','⿰空包')).toMatchObject({semantic:'空',phonetic:'包',evidence:'sawndip'})
    expect(roleRow(data, /** @type {any} */ (pair(data,'𱷃','⿰空包'))).at(-1)).toBe('bauz')
    // Radical-semantic Nôm matching also checks Unihan kVietnamese on the phonetic component.
    data = rs([['𤃛','85.11'],['氵','85.0']])
    data.set('kVietnamese',new Map([['瓢','bầu']]))
    indexRoleReadings(data,'nom-wiktionary',new Map([['𤃛',['bầu']]]))
    expect(pair(data,'𤃛','⿰氵瓢')).toMatchObject({semantic:'氵',phonetic:'瓢',evidence:'nom-wiktionary'})
  })

  test('Wiktionary names the parts of a Nôm character, above any reading match', () => {
    const compound = (/** @type {Record<string,string>} */ args, lang = 'vi', word = '𤄍') => ({ word, lang_code:'vi', etymology_templates:[{ name:'Han compound', args:{ lang, ls:'psc', ...args } }] })
    expect(compoundRoles(compound({ 1:'酒', 2:'留', c1:'s', c2:'p' }))).toEqual([['酒','留']])
    expect(compoundRoles(compound({ 1:'先', 2:'信', c1:'p', c2:'s' }, 'vi', '𠒷'))).toEqual([['信','先']])
    expect(compoundRoles(compound({ 1:'酒', 2:'留', c1:'s', c2:'p' }, 'za'))).toEqual([])
    expect(compoundRoles(compound({ 1:'酒', 2:'留', 3:'水', c1:'s', c2:'p', c3:'s' }))).toEqual([])
    expect(compoundRoles(compound({ 1:'酒', 2:'留', c1:'s', c2:'s' }))).toEqual([])
    // An empty third slot (箕|記||) still leaves two parts.
    expect(compoundRoles(compound({ 1:'箕', 2:'記', 3:'', c1:'p', c2:'s' }, 'vi', '𫂮'))).toEqual([['記','箕']])
    // 𤄍 rượu: 酒 shares the reading through its meaning, so inference alone would take it as the sound.
    const data = new Map([['kRSUnicode',new Map([['𤄍','85.17'],['酒','164.3'],['留','102.5']])]])
    indexRoleReadings(data,'nom-wiktionary',new Map([['𤄍',['rượu']],['酒',['rượu']]]))
    const ids = new Map([['𤄍',[{text:'⿰酒留'}]]])
    const named = new Map([['𤄍',{semantic:'酒',phonetic:'留',language:'vi'}]])
    const pair = componentPairs(data,ids,new Map(),named).get('𤄍')
    expect(pair).toMatchObject({semantic:'酒',phonetic:'留',evidence:'wiktionary',ids:'⿰酒留'})
    expect(roleRow(data,/** @type {any} */ (pair))).toEqual(['𤄍','酒','留','wiktionary','⿰酒留','vi','rượu'])
    expect(unicodeComposition(['酒','留','wiktionary','⿰酒留']).parts.every(p => !p.inferred)).toBe(true)
    // The description's spelling of a radical is kept (水 as 氵); a sound part that is not a component is refused.
    const forms = new Map([['kRSUnicode',new Map([['㳥','85.7'],['氵','85.0'],['水','85.0'],['弄','55.4'],['㭙','75.6'],['木','75.0'],['寺','41.3'],['持','64.6']])]])
    const both = new Map([['㳥',{semantic:'水',phonetic:'弄',language:'vi'}],['㭙',{semantic:'木',phonetic:'持',language:'vi'}]])
    const found = componentPairs(forms,new Map([['㳥',[{text:'⿰氵弄'}]],['㭙',[{text:'⿰木寺'}]]]),new Map(),both)
    expect(found.get('㳥')).toMatchObject({semantic:'氵',phonetic:'弄',ids:'⿰氵弄',evidence:'wiktionary'})
    expect(found.get('㭙')).toBeUndefined()
    // Without a reading in its own language, the row carries none.
    const silent = new Map([['kRSUnicode',new Map([['㳥','85.7'],['氵','85.0'],['水','85.0'],['弄','55.4']])],['kMandarin',new Map([['㳥','nòng']])]])
    expect(roleRow(silent,/** @type {any} */ (found.get('㳥')))).toEqual(['㳥','氵','弄','wiktionary','⿰氵弄','vi',''])
    // Two parts with one radical could stand in either role.
    const twin = componentPairs(new Map([['kRSUnicode',new Map([['𣲷','85.4'],['氵','85.0'],['水','85.0']])]]),new Map([['𣲷',[{text:'⿰氵水'}]]]),new Map(),new Map([['𣲷',{semantic:'水',phonetic:'氵',language:'vi'}]]))
    expect(twin.size).toBe(0)
    // Make Me a Hanzi keeps a character it already analyses, whatever its formation.
    const listed = new Map([['𤄍',{type:'pictophonetic',semantic:'水',phonetic:'留'}]])
    expect(componentPairs(data,ids,listed,named).get('𤄍')?.evidence).toBe('makemeahanzi')
    expect(componentPairs(data,ids,new Map([['𤄍',{type:'ideographic'}]]),named).size).toBe(0)
  })

  test('a character Wiktionary analyses two ways keeps neither', () => {
    const file = join(mkdtempSync(join(tmpdir(),'wikt-')),'compounds.tsv')
    writeFileSync(file,'vi\t𤄍\t酒\t留\nvi\t𢧚\t成\t年\nza\t𢧚\t年\t成\n')
    expect([...readCompoundRoles(file)]).toEqual([['𤄍',{semantic:'酒',phonetic:'留',language:'vi'}]])
    expect(readCompoundRoles(join(tmpdir(),'missing-wikt-compounds.tsv')).size).toBe(0)
  })

  test('serializes the exact match separately from the complete list of readings', () => {
    const data = new Map([['kRSUnicode',new Map([['𤴭','104.2'],['疒','104.0']])],
      ['kPhonetic',new Map([['𤴭','1'],['八','1']])]])
    const ids = new Map([['𤴭',[{text:'⿸疒八'}]]])
    expect(componentPairs(data,ids,new Map()).size).toBe(0)
    indexRoleReadings(data,'sawndip',new Map([['𤴭',['bamz','mbad','mbat']],['八',['mbat']]]))
    const row = roleRow(data,componentPairs(data,ids,new Map()).get('𤴭'))
    expect(row).toEqual(['𤴭','疒','八','sawndip','⿸疒八','za','bamz mbad mbat','mbat'])
    const entry = unicodeCandidates([row],[])[0]
    expect(entry.composition.match).toBe('mbat')
    expect(entry.composition.parts.every(p=>p.inferred)).toBe(true)
    expect(entry.readings.map(r=>r.value)).toEqual(['bamz','mbad','mbat'])
    expect(unicodeComposition([...row.slice(1,5),row[7]])).toEqual(entry.composition)
    expect(unicodeCandidates([row.slice(0,7)],[])[0].composition.match).toBeUndefined()
  })

  test('Bouyei evidence preserves tone and distinguishes matches from other readings', () => {
    const ids = new Map([['𪫦',[{text:'⿰忄左'}]]])
    const fields = new Map([['kRSUnicode',new Map([['𪫦','61.5'],['忄','61.0']])]])
    const infer = () => componentPairs(fields,ids,new Map()).get('𪫦')
    indexRoleReadings(fields,'bouyei',new Map([['𪫦',['sog']],['左',['soc','souc']]]))
    expect(infer()).toBeUndefined()
    indexRoleReadings(fields,'bouyei',new Map([['𪫦',['soc','sog','souc']],['左',['soc','souc']]]))
    const pair = infer()
    expect(pair).toMatchObject({semantic:'忄',phonetic:'左',evidence:'bouyei'})
    const row = roleRow(fields,pair)
    expect(row.slice(5)).toEqual(['pcc','soc sog souc','soc souc'])
    const [entry] = unicodeCandidates([row],[])
    expect(entry.composition.parts.every(p => p.inferred)).toBe(true)
    expect(entry.composition.match).toBe('soc souc')
  })

  test('Sawndip takes priority over an exact Bouyei match regardless of load order', () => {
    const fields = new Map([['kRSUnicode',new Map([['𱪦','86.3'],['火','86.0']])]])
    const ids = new Map([['𱪦',[{text:'⿰火千'}]]])
    const infer = () => componentPairs(fields,ids,new Map()).get('𱪦')
    indexRoleReadings(fields,'bouyei',new Map([['𱪦',['xianl']],['千',['xianl']]]))
    expect(infer().evidence).toBe('bouyei')
    indexRoleReadings(fields,'sawndip',new Map([['𱪦',['cied','cieg','cien']],['千',['cien']]]))
    expect(infer().evidence).toBe('sawndip')
    expect(roleRow(fields,infer()).at(-1)).toBe('cien')
  })

  test('local readings neither override established roles nor break ties in conflicting descriptions', () => {
    const data = fields('kMandarin','qīng','qīng')
    const entries = new Map([['清',[{text:'⿰氵青'},{text:'⿰氵靑'}]]])
    const resolve = () => componentPairs(data,entries,new Map()).get('清')
    indexRoleReadings(data,'nom-wiktionary',new Map([['清',['thanh']],['靑',['thanh']]]))
    expect(resolve()).toMatchObject({evidence:'kMandarin',phonetic:'青'})
    data.get('kMandarin').set('靑','qīng')
    expect(resolve()).toBeUndefined()
    data.delete('kMandarin')
    indexRoleReadings(data,'nom-wiktionary',new Map([['清',['thanh']],['青',['thanh']],['靑',['thanh']]]))
    expect(resolve()).toBeUndefined()
  })

  test('resolves alternate radical spellings with an attested positional form in either source order', () => {
    for (const [char,first,second,rs,key,reading,sound] of [
      ['釔','⿰釒乙','⿰金乙','167.1','kMandarin','yǐ','yǐ'],
      ['笂','⿱𥫗丸','⿱竹丸','118.3','kMandarin','wán','wán'],
      ['訉','⿰訁凡','⿰言凡','149.3','kMandarin','fàn','fán'],
      ['祃','⿰礻马','⿰示马','113.3','kMandarin','mà','mǎ'],
      ['犠','⿰牜義','⿰牛義','93.13','kCantonese','ji6','ji6'],
      ['糽','⿰糹丁','⿰糸丁','120.2','kHanyuPinyin','53361.040:zhěng,zhēng','10002.050:dīng,zhēng'],
      ['飣','⿰飠丁','⿰𩙿丁','184.2','kMandarin','dìng','dīng'],
      ['𫗒','⿰飠安','⿰食安','184.6','cns-zhuyin','ㄢ','ㄢ'],
    ]) {
      const [,semantic,phonetic] = [...first]
      const radical = rs.split('.')[0]+'.0'
      const fields = new Map([
        ['kRSUnicode', new Map([[char,rs],[semantic,radical],[[...second][1],radical]])],
        [key, new Map([[char,reading],[phonetic,sound]])],
      ])
      const resolve = (...texts) => componentPairs(fields,new Map([[char,texts.map(text=>({text}))]]),new Map()).get(char)
      for (const rows of [[first,second],[second,first]]) {
        expect(resolve(...rows)).toEqual({char,semantic,phonetic,ids:first,evidence:key})
      }
      expect(resolve(second)?.ids).toBe(second)
      const pair = resolve(first,second)
      const row = [char,pair.semantic,pair.phonetic,pair.evidence,pair.ids]
      const clues = roleQuery('聲旁:'+phonetic)
      const matches = unicodeCandidates([row],clues)
      expect(roleGroups(matches,clues,'inferred').count).toBe(1)
      expect(roleGroups(matches,clues,'listed').count).toBe(0)
      expect(unicodeCandidates([row],roleQuery('形旁:'+[...second][1]))).toHaveLength(0)
    }
  })

  test('requires the same position, operator and phonetic when combining different radical spellings', () => {
    const fields = new Map([
      ['kRSUnicode', new Map([['釔','167.1'],['釒','167.0'],['金','167.0'],['钅',"167'.0"]])],
      ['kMandarin', new Map([['釔','yǐ'],['乙','yǐ'],['以','yǐ']])],
    ])
    const resolve = (...texts) => componentPairs(fields,new Map([['釔',texts.map(text=>({text}))]]),new Map()).get('釔')
    for (const other of ['⿰乙金','⿱金乙','⿰钅乙','⿰金以']) {
      expect(resolve('⿰釒乙',other)).toBeUndefined()
      expect(resolve('⿰釒乙','⿰金乙',other)).toBeUndefined()
    }
    expect(resolve('⿱釒乙','⿱金乙')).toBeUndefined()
    // Two layouts that already agree on both roles need no spelling resolution.
    expect(resolve('⿰金乙','⿱金乙')).toMatchObject({semantic:'金',phonetic:'乙'})
    fields.delete('kMandarin')
    expect(resolve('⿰釒乙','⿰金乙')).toBeUndefined()

    const food = new Map([
      ['kRSUnicode',new Map([['飣','184.2'],['食','184.0'],['𩙿','184.0']])],
      ['kMandarin',new Map([['飣','dìng'],['丁','dīng']])],
    ])
    const alternatives = new Map([['飣',[{text:'⿰食丁'},{text:'⿰𩙿丁'}]]])
    expect(componentPairs(food,alternatives,new Map()).has('飣')).toBe(false)
  })

  test('ambiguous pairs and unsupported descriptions stay unresolved', () => {
    const sources = fields('kMandarin','qīng','qīng')
    sources.get('kMandarin').set('靑','qīng')
    for (const rows of [['⿰氵青','⿰氵靑'],['⿰氵⿱青青'],['⿲氵青青'],['⿰氵氵']]) {
      expect(componentPairs(sources,new Map([['清',rows.map(text=>({text}))]]),new Map()).size).toBe(0)
    }
  })

  test('preserves non-Mandarin readings, scalar codes and the distinction between listed and inferred', () => {
    const clues = roleQuery('聲旁:')
    const items = unicodeCandidates([listed,inferred,['𠝜','刂','青','kPhonetic','⿰青刂','',''],[]],clues)
    expect(items.map(e=>e.code)).toEqual(['U+6E05','U+9FA6','U+2075C'])
    expect(items[1].readings).toEqual([{value:'soeng4',doculect:'yue'}])
    expect(roleGroups(items,clues,'listed').count).toBe(1)
    expect(roleGroups(items,clues,'inferred').count).toBe(2)
    expect(unicodeCandidates([listed],roleQuery('符號:青'))).toEqual([])
    expect(unicodeCandidates([listed],roleQuery('形旁:青'))).toEqual([])
  })

  test('scopes local results to the chosen set and merges mapped catalogue occurrences', async () => {
    const clues=roleQuery('聲旁:青')
    const local=unicodeCandidates([listed],clues)
    expect(await roleCandidates(null,{id:'example'},['清'],[],local)).toEqual(local)
    expect(await roleCandidates(null,{id:'example'},['晴'],[],local)).toEqual([])
    expect(await roleCandidates(null,{id:'rcc'},undefined,[],local)).toEqual([])
    const extra={...entries[0],id:99,mappedChar:'清',composition:local[0].composition,readings:local[0].readings}
    const result=roleGroups([...local,extra],clues,'all')
    expect(result.count).toBe(1)
    expect(result.series[0].buckets[0].members.size).toBe(1)
  })

  test('recognizes positional radicals 月/⺼ (130), 阝 (163), and 王 (96) and resolves 月 vs ⺼', () => {
    const data = new Map([
      ['kRSUnicode', new Map([['𦢄','130.14'],['月','74.0'],['裴','145.8'],['邦','163.4'],['阝','170.0'],['珍','96.5'],['王','96.-1']])],
      ['kMandarin', new Map([['邦','bāng'],['丰','fēng'],['珍','zhēn'],['㐱','zhěn']])],
    ])
    indexRoleReadings(data, 'nom-wiktionary', new Map([['𦢄',['buồi']],['裴',['buồi']]]))
    const ids = new Map([
      ['𦢄', [{text:'⿰月裴'}, {text:'⿰⺼裴'}]],
      ['珍', [{text:'⿰王㐱'}]],
    ])
    const pairs = componentPairs(data, ids, new Map())
    expect(pairs.get('𦢄')).toMatchObject({ semantic:'月', phonetic:'裴', evidence:'nom-wiktionary', ids:'⿰月裴' })
    expect(pairs.get('珍')).toMatchObject({ semantic:'王', phonetic:'㐱', evidence:'kMandarin', ids:'⿰王㐱' })
  })

  test('supports toneless fallback with radical, non-radical Sawndip/Bouyei, and Unihan variant phonetics', () => {
    // Toneless fallback with radical for Sawndip (a vs aq), Chữ Nôm (bê vs bề), Bouyei (bul vs buz)
    const data = new Map([
      ['kRSUnicode', new Map([
        ['𮬨','196.3'],['鳥','196.0'],
        ['𠶎','30.8'],['口','30.0'],
        ['㳅','85.4'],['氵','85.0'],
        ['𫨰','28.15'],['去','28.3'],['悲','61.8'],
        ['𱒔','30.6'],
      ])],
      ['kTraditionalVariant', new Map([['压','U+58D3']])],
    ])
    indexRoleReadings(data, 'sawndip', new Map([
      ['𮬨',['a']], ['丫',['aq']],
      ['𫨰',['bae']], ['悲',['bae']],
      ['𱒔',['aep']], ['壓',['aep']],
    ]))
    indexRoleReadings(data, 'nom-wiktionary', new Map([['𠶎',['bê']],['彼',['bề']]]))
    indexRoleReadings(data, 'bouyei', new Map([['㳅',['bul']],['不',['buz']]]))
    const ids = new Map([
      ['𮬨', [{text:'⿰丫鳥'}]],
      ['𠶎', [{text:'⿰口彼'}]],
      ['㳅', [{text:'⿰氵不'}]],
      ['𫨰', [{text:'⿰悲去'}]],
      ['𱒔', [{text:'⿰口压'}]],
    ])
    const pairs = componentPairs(data, ids, new Map())
    expect(pairs.get('𮬨')).toMatchObject({ semantic:'鳥', phonetic:'丫', evidence:'sawndip' })
    expect(roleRow(data, /** @type {any} */ (pairs.get('𮬨'))).at(-1)).toBe('a')
    expect(pairs.get('𠶎')).toMatchObject({ semantic:'口', phonetic:'彼', evidence:'nom-wiktionary' })
    expect(pairs.get('㳅')).toMatchObject({ semantic:'氵', phonetic:'不', evidence:'bouyei' })
    expect(pairs.get('𫨰')).toMatchObject({ semantic:'去', phonetic:'悲', evidence:'sawndip' })
    expect(pairs.get('𱒔')).toMatchObject({ semantic:'口', phonetic:'压', evidence:'sawndip' })
    expect(roleRow(data, /** @type {any} */ (pairs.get('𱒔'))).at(-1)).toBe('aep')
  })

  test('parses NomStandardization.csv pipe alternatives and aligned compounds and filters Unihan V-source Nôm', () => {
    const csv = [
      'No\tTELEX\tQNC\tCHUNOM\tENG',
      '1\taamf\tầm\t𩆢\tboom',
      '11\taamr\tẩm\t飲|𤀔（𣼩？）\tdamp',
      '14\taamr uwowts\tẩm ướt\t𤀔㲸\twet',
      '15\tsenz ngos\tsen ngó\t？𦬶\tlotus',
    ].join('\n')
    const { quocNgu, telex } = nomStandardPairs(csv)
    expect(quocNgu).toEqual([['ầm','𩆢'], ['ẩm','飲'], ['ẩm','𤀔'], ['ẩm','𤀔'], ['ướt','㲸'], ['ngó','𦬶']])
    expect(telex).toEqual([['aamf','𩆢'], ['aamr','飲'], ['aamr','𤀔'], ['aamr','𤀔'], ['uwowts','㲸'], ['ngos','𦬶']])

    const unihan = new Map([
      ['kVietnamese', new Map([['一','nhất'], ['㑫','nộm'], ['𠁄','luồn'], ['㬿','thôn']])],
      ['kIRG_VSource', new Map([['一','V1-4A21'], ['㑫','V0-3031'], ['𠁄','V4-4021'], ['㬿','VN-03B3F']])],
    ])
    expect([...nomUnihanEntries(unihan)]).toEqual([['nộm','㑫'], ['luồn','𠁄'], ['thôn','㬿']])
  })
})
