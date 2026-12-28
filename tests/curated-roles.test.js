import { describe, expect, test } from 'bun:test'
import { CURATED, curatedCardRoles, withCuratedRoles } from '../app/lib/curated-roles.js'
import { roleGroups, unicodeCandidates, unicodeComposition } from '../app/lib/roles.js'
import { seriesDescendants, seriesLinks } from '../app/lib/series-links.js'
import { ownLevels } from './own-levels.js'
import { seriesEntries, seriesFilters, traditionReadings } from '../app/lib/series.js'
import { isHan } from '../src/fold.js'
import { binaryParts } from '../src/role-source.js'

const built = [
  ['𧋹','虫','𡗶','kVietnamese','⿰虫𡗶','vi','giời'],
  ['𲵗','禾','𡗶','kMandarin','⿰禾𡗶','cmn',''],
  ['辻','辶','十','kMandarin','⿺辶十','cmn','shí'],
]

describe('curated component analyses', () => {
  test('replace any built analysis of the same character', () => {
    const rows = withCuratedRoles(built)
    expect(rows.filter(row => row[0] === '𲵗')).toEqual([['𲵗','移','𡗶',CURATED,'⿰移𡗶','vi','dời']])
    expect(rows.filter(row => row[0] === '辻')).toEqual([['辻','十','邁',CURATED,'⿺辶十','vi','mười mươi']])
    expect(rows.filter(row => row[0] === '𧋹')).toHaveLength(1)
  })

  test('file 𲵗 in the Chữ Nôm series of 𡗶 with its reading', async () => {
    const load = async (/** @type {string} */ id) => id === 'nom-standard' ? [{code:'trời',chars:['𡗶']},{code:'giời',chars:['𧋹']}] : []
    const nom = (await traditionReadings('nom', load)).index
    expect([...nom.get('𲵗') ?? []]).toEqual(['dời'])
    const filters = seriesFilters('nom phonophore:𡗶')
    const entries = seriesEntries(unicodeCandidates(withCuratedRoles(built), []), filters, {nom})
    const {series} = roleGroups(entries, [{role:'phonetic',part:'𡗶'}], 'all', {traditions:['nom'], byCharacter:true})
    expect(series[0].part).toBe('𡗶')
    expect([...series[0].buckets.flatMap(b => [...b.members.keys()])].sort()).toEqual(['𧋹','𲵗'])
  })

  test('reclassify 辻 from the 十 series to the 邁 series', async () => {
    const load = async () => []
    const nom = (await traditionReadings('nom', load)).index
    expect([...nom.get('辻') ?? []].sort()).toEqual(['mươi', 'mười'])
    const rows = unicodeCandidates(withCuratedRoles(built), [])
    const maiFilters = seriesFilters('zhuang nom bouyei phonophore:邁')
    const maiEntries = seriesEntries(rows, maiFilters, {nom})
    const mai = roleGroups(maiEntries, [{role:'phonetic',part:'邁'}], 'all', {traditions:['zhuang','nom','bouyei'], byCharacter:true})
    expect(mai.series).toHaveLength(1)
    expect(mai.series[0].part).toBe('邁')
    expect([...mai.series[0].buckets.flatMap(b => [...b.members.keys()])]).toEqual(['辻'])

    const shiFilters = seriesFilters('zhuang nom bouyei phonophore:十')
    const shiEntries = seriesEntries(rows, shiFilters, {nom})
    const shi = roleGroups(shiEntries, [{role:'phonetic',part:'十'}], 'all', {traditions:['zhuang','nom','bouyei'], byCharacter:true})
    expect(shi.series).toEqual([])
  })

  test('list each character once, with a Han description of its parts', () => {
    const chars = withCuratedRoles([]).map(row => row[0])
    expect(new Set(chars).size).toBe(chars.length)
    for (const [char,semantic,phonetic,,ids,language,readings] of withCuratedRoles([])) {
      const parts = binaryParts(ids)
      expect(isHan(semantic) && isHan(phonetic)).toBe(true)
      // The regular script of 爾 keeps 㸚 and loses the outline of 尒.
      if (char === '爾') expect([...ids].includes(semantic)).toBe(true)
      // A character with more than two parts names both of these in its description.
      else if (parts.length === 2) expect(parts.includes(semantic) || parts.includes(phonetic)).toBe(true)
      else expect([...ids].includes(semantic) && [...ids].includes(phonetic)).toBe(true)
      expect(semantic).not.toBe(phonetic)
      expect(char).not.toBe(phonetic)
      expect(char).not.toBe(semantic)
      expect(['vi', 'cmn']).toContain(language)
      expect(readings.trim()).not.toBe('')
    }
  })

  test('link 𡗉 (⿺堯多) as a subordinate phonetic under 堯', async () => {
    const load = async (/** @type {string} */ id) => id === 'nom-standard'
      ? [{code:'nhiều', chars:['𡗉', '𬲢']}]
      : []
    const nom = (await traditionReadings('nom', load)).index
    expect([...nom.get('𡗉') ?? []]).toEqual(['nhiều'])
    const rows = unicodeCandidates(withCuratedRoles([
      ['𬲢','飠','𡗉','nom-wiktionary','⿰飠𡗉','vi','nhiều'],
      ['𤄮','氵','𡗉','cns-zhuyin','⿰氵𡗉','cmn-Bopo','ㄇㄡˇ'],
    ]), [])
    const yaoFilters = seriesFilters('nom phonophore:堯')
    const yaoEntries = seriesEntries(rows, yaoFilters, {nom})
    expect(seriesLinks(rows, yaoEntries, yaoFilters)).toEqual([
      {first:'堯', second:'𡗉', sourceId:'𡗉', inferred:true, count:1},
    ])
    const level2 = seriesFilters('all levels:2 phonophore:堯')
    const levels = seriesDescendants(rows, level2)
    expect(levels.get('堯')).toBe(1)
    expect(levels.get('𡗉')).toBe(2)
    const grouped = roleGroups(rows, [{role:'phonetic', part:'堯'}], 'all', {byCharacter:true, phoneticLevels:levels})
    expect(grouped.series.map(g => [g.part, g.count])).toEqual([['堯', 1], ['𡗉', 2]])
  })

  test('reclassify simplified 寧-series characters from 宁 to 寧 while keeping classical 宁 (*zhù*) separate', () => {
    const sample = [
      ['貯','貝','宁','makemeahanzi','⿰貝宁','cmn','zhù'],
      ['苧','艹','宁','makemeahanzi','⿱艹宁','cmn','níng zhù'],
      ['柠','木','宁','makemeahanzi','⿰木宁','cmn','níng'],
      ['狞','犭','宁','makemeahanzi','⿰犭宁','cmn','níng'],
      ['咛','口','宁','makemeahanzi','⿰口宁','cmn','níng'],
      ['拧','扌','宁','makemeahanzi','⿰扌宁','cmn','níng'],
      ['聍','耳','宁','makemeahanzi','⿰耳宁','cmn','níng'],
      ['𰣩','疒','宁','kMandarin','⿸疒宁','cmn','níng'],
    ]
    const rows = unicodeCandidates(withCuratedRoles(sample), [])
    const ning = roleGroups(rows, [{role:'phonetic', part:'寧'}], 'all', {byCharacter:true})
    const ningChars = ning.series.flatMap(g => g.buckets.flatMap(b => [...b.members.keys()]))
    expect(ningChars).toEqual(expect.arrayContaining(['柠','狞','咛','拧','聍','𪥰','𮫂','𬲲','𰚔','𫛢','𬬾','𰣩']))
    const zhu = roleGroups(rows, [{role:'phonetic', part:'宁'}], 'all', {byCharacter:true})
    const zhuChars = zhu.series.flatMap(g => g.buckets.flatMap(b => [...b.members.keys()])).sort()
    expect(zhuChars).toEqual(['苧', '貯'])
  })

  test('file 剌, 辣, and 利 under 𣏮 and 賴 under 剌, separating them from 束', () => {
    const sample = [
      ['速','辶','束','makemeahanzi','⿺辶束','cmn','sù'],
      ['剌','刂','束','makemeahanzi','⿰束刂','cmn','là'],
      ['辣','辛','束','makemeahanzi','⿰辛束','cmn','là'],
      ['賴','負','束','makemeahanzi','⿰束負','cmn','lài'],
    ]
    const rows = unicodeCandidates(withCuratedRoles(sample), [])
    const shu = roleGroups(rows, [{role:'phonetic', part:'束'}], 'all', {byCharacter:true})
    expect(shu.series.flatMap(g => g.buckets.flatMap(b => [...b.members.keys()]))).toEqual(['速'])

    const levels = ownLevels(rows, seriesFilters('all levels:3 phonophore:𣏮'))
    expect(levels).toEqual(new Map([['𣏮', 1], ['剌', 2], ['辣', 2], ['利', 2], ['賴', 3]]))
    expect(ownLevels(rows, seriesFilters('all levels:3 phonophore:束'))).toEqual(new Map([['束', 1], ['速', 2]]))
  })

  test('give the card an inferred analysis', () => {
    const composition = unicodeComposition(curatedCardRoles('𲵗') ?? [])
    expect(composition?.evidence).toBe(CURATED)
    expect(composition?.parts.map(p => [p.part, p.role, p.inferred])).toEqual([['移','semantic',true],['𡗶','phonetic',true]])
    const tsuji = unicodeComposition(curatedCardRoles('辻') ?? [])
    expect(tsuji?.evidence).toBe(CURATED)
    expect(tsuji?.ids).toBe('⿺辶十')
    expect(tsuji?.parts.map(p => [p.part, p.role, p.inferred])).toEqual([['邁','phonetic',true],['十','semantic',true]])
    const nhieu = unicodeComposition(curatedCardRoles('𡗉') ?? [])
    expect(nhieu?.evidence).toBe(CURATED)
    expect(nhieu?.ids).toBe('⿺堯多')
    expect(nhieu?.parts.map(p => [p.part, p.role, p.inferred])).toEqual([['堯','phonetic',true],['多','semantic',true]])
    // Reclassified simplified 寧-series characters preserve graphical IDS order when 宁 is first.
    const ningMao = unicodeComposition(curatedCardRoles('𰚔') ?? [])
    expect(ningMao?.parts.map(p => [p.part, p.role])).toEqual([['寧','phonetic'],['毛','semantic']])
    const ningNiao = unicodeComposition(curatedCardRoles('𫛢') ?? [])
    expect(ningNiao?.parts.map(p => [p.part, p.role])).toEqual([['寧','phonetic'],['鸟','semantic']])
    const ningMu = unicodeComposition(curatedCardRoles('柠') ?? [])
    expect(ningMu?.parts.map(p => [p.part, p.role])).toEqual([['木','semantic'],['寧','phonetic']])
    expect(curatedCardRoles('海')).toBeUndefined()
  })
})
