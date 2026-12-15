import { describe, expect, test } from 'bun:test'
import { roleCandidates } from '../app/lib/rcc-find.js'
import { parseRccExport } from '../app/lib/rcc-data.js'
import { parseComposition, roleGroups, splitRoleQuery, roleSearch, focusPart } from '../app/lib/rcc-roles.js'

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
