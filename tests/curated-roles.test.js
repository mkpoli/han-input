import { describe, expect, test } from 'bun:test'
import { CURATED, curatedCardRoles, withCuratedRoles } from '../app/lib/curated-roles.js'
import { roleGroups, unicodeCandidates, unicodeComposition } from '../app/lib/roles.js'
import { seriesEntries, seriesFilters, traditionReadings } from '../app/lib/series.js'

const built = [
  ['𧋹','虫','𡗶','kVietnamese','⿰虫𡗶','vi','giời'],
  ['𲵗','禾','𡗶','kMandarin','⿰禾𡗶','cmn',''],
]

describe('curated component analyses', () => {
  test('replace any built analysis of the same character', () => {
    const rows = withCuratedRoles(built)
    expect(rows.filter(row => row[0] === '𲵗')).toEqual([['𲵗','移','𡗶',CURATED,'⿰移𡗶','vi','dời']])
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

  test('list each character once, with a Han description of its two parts', () => {
    const chars = withCuratedRoles([]).map(row => row[0])
    expect(new Set(chars).size).toBe(chars.length)
    for (const [char,semantic,phonetic,,ids,language,readings] of withCuratedRoles([])) {
      expect([...ids].slice(1).sort()).toEqual([semantic,phonetic].sort())
      expect(char).not.toBe(phonetic)
      expect(language).toBe('vi')
      expect(readings.trim()).not.toBe('')
    }
  })

  test('give the card an inferred analysis', () => {
    const composition = unicodeComposition(curatedCardRoles('𲵗') ?? [])
    expect(composition?.evidence).toBe(CURATED)
    expect(composition?.parts.map(p => [p.part, p.role, p.inferred])).toEqual([['移','semantic',true],['𡗶','phonetic',true]])
    expect(curatedCardRoles('海')).toBeUndefined()
  })
})
