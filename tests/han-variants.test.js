import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createFileStore } from 'han-variants/node'
import { parseComponentVariants, parseLayoutVariants } from 'han-variants/components'
import { buildComponentIndex } from 'han-variants/derive'
import { characterVariants, deriveFromWritings, mergeHanIdsVariants, mergeHanVariants, variantGroupOf } from '../src/variants.js'

const store = createFileStore()
const legacy = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'variants.json'), 'utf8'))
const dataDir = join(import.meta.dirname, '..', 'node_modules', 'han-variants', 'data')
const componentIndex = buildComponentIndex(parseComponentVariants(readFileSync(join(dataDir, 'components.tsv'), 'utf8')), 3)
const layouts = parseLayoutVariants(readFileSync(join(dataDir, 'layouts.tsv'), 'utf8'))

describe('han-variants integration in han-input', () => {
  test('groups simplified and shinjitai forms as abbreviations', () => {
    expect(variantGroupOf('simplified')).toBe('abbreviation')
    expect(variantGroupOf('shinjitai')).toBe('abbreviation')
    expect(variantGroupOf('borrowed')).toBe('borrowed')
  })

  test('enriches 叔 from 0 legacy variants to full attributed 異體字 including 𠦑', async () => {
    const before = characterVariants('叔', legacy)
    const links = (await store.lookup('叔', { writtenOnly: true })).links
    const after = mergeHanVariants(before, links)
    expect(before.length).toBe(0)
    expect(after.length).toBeGreaterThan(10)
    expect(after.some(row => row.char === '𠦑')).toBe(true)
    expect(after.some(row => row.char === '尗')).toBe(true)
    const shuVar = after.find(row => row.char === '𠦑')
    expect(shuVar?.sources).toContain('moedict-variants')
    expect(shuVar?.sources).toContain('cbeta')
    expect(shuVar?.note).toContain('A00474-002')
    const idsVars = mergeHanIdsVariants(links)
    expect(idsVars.some(row => row.ids === '⿰尗刂')).toBe(true)
    // Duplicate IDS links merge sources and notes instead of dropping subsequent entries
    const mergedIds = mergeHanIdsVariants([
      { target: '⿰尗刂', kind: 'ids', written: true, widens: true, simplified: false, relations: [], sources: ['glyphwiki'] },
      { target: '⿰尗刂', kind: 'ids', written: true, widens: true, simplified: false, relations: [], sources: ['rcc'], note: 'R+1234' },
    ])
    expect(mergedIds).toEqual([{ ids: '⿰尗刂', sources: ['rcc', 'glyphwiki'], note: 'R+1234' }])
    // Compatibility base rows with source='unicode' do not duplicate 'unicode-ucd'
    const deduped = mergeHanVariants(
      [{ char: '豈', relation: 'compatibility', source: 'unicode' }],
      [{ target: '豈', kind: 'char', written: true, widens: true, simplified: false, relations: [], sources: ['unicode-ucd', 'cjkvi-variants'] }],
    )
    expect(deduped[0].sources).toEqual(['unicode', 'cjkvi-variants'])
  })

  test('preserves existing IWDS/Unicode rows and surfaces RCC variants without duplicate characters', async () => {
    const before = characterVariants('崠', legacy)
    const links = (await store.lookup('崠', { writtenOnly: true })).links
    const after = mergeHanVariants(before, links)
    expect(after.some(row => row.source === 'rcc')).toBe(true)
    const chars = after.map(row => row.char)
    expect(new Set(chars).size).toBe(chars.length)
  })

  test('surfaces han-simplified historical simplification links and unencoded IDS forms', async () => {
    const yanLinks = (await store.lookup('鹽', { writtenOnly: true })).links
    const yanRows = mergeHanVariants([], yanLinks)
    const yan1935 = yanRows.find(row => row.char === '𥂁')
    expect(yan1935?.sources).toContain('han-simplified')
    expect(yan1935?.relation).toBe('simplified')

    const diaoLinks = (await store.lookup('雕', { writtenOnly: true })).links
    const diaoIds = mergeHanIdsVariants(diaoLinks)
    const diao1977 = diaoIds.find(row => row.ids === '⿰刁鸟')
    expect(diao1977?.sources).toContain('han-simplified')

    const biLinks = (await store.lookup('鼻', { writtenOnly: true })).links
    const biRows = mergeHanVariants([], biLinks)
    const bi1977 = biRows.find(row => row.char === '𢍂')
    expect(bi1977?.sources).toContain('han-simplified')
    expect(bi1977?.relation).toBe('simplified')

    const faLinks = (await store.lookup('發', { writtenOnly: true })).links
    const faRows = mergeHanVariants([], faLinks)
    const fa1934 = faRows.find(row => row.char === '癹')
    expect(fa1934?.sources).toContain('han-simplified')
    expect(fa1934?.relation).toBe('simplified')
  })

  test('keeps loans, substitutes, simplified forms and PUA links, and skips non-cognate and spoofing pairs', () => {
    const link = overrides => ({
      target: '', kind: 'char', written: false, widens: false, simplified: false,
      relations: [], sources: ['cjkvi-variants'], ...overrides,
    })
    const rows = mergeHanVariants([], [
      link({ target: '愧', relations: [{ dir: '=', relation: 'borrowed' }] }),
      link({ target: '規', relations: [{ dir: '>', relation: 'substitute' }] }),
      link({ target: '归', written: true, simplified: true, relations: [{ dir: '<', relation: 'reduction' }, { dir: '>', relation: 'simplified' }] }),
      link({ target: '\uE400', kind: 'pua', written: true, relations: [{ dir: '>', relation: 'pua' }] }),
      link({ target: '喊', relations: [{ dir: '<', relation: 'non-cognate' }] }),
      link({ target: '𠰌', relations: [{ dir: '=', relation: 'spoofing' }] }),
    ])
    expect(rows.map(row => [row.char, row.relation])).toEqual([
      ['愧', 'borrowed'],
      ['規', 'substitute'],
      ['归', 'simplified'],
      ['\uE400', 'allograph'],
    ])
    const upgraded = mergeHanVariants(
      [{ char: '归', relation: 'variant', source: 'iwds' }],
      [link({ target: '归', written: true, simplified: true, relations: [], sources: ['opencc'] })],
    )
    expect(upgraded[0].relation).toBe('simplified')
    expect(upgraded[0].sources).toEqual(['iwds', 'opencc'])

    const links = [
      link({ target: '归', written: true, relations: [{ dir: '=', relation: 'borrowed' }] }),
      link({ target: '归', written: true, simplified: true, relations: [{ dir: '=', relation: 'simplified' }] }),
    ]
    expect(mergeHanVariants([], links)[0].relation).toBe('simplified')
    expect(mergeHanVariants([], [...links].reverse())[0].relation).toBe('simplified')

    const writtenSubstitute = mergeHanVariants([], [
      link({
        target: '嫺', written: true,
        relations: [
          { dir: '>', relation: 'reduction' },
          { dir: '<', relation: 'substitute' },
          { dir: '<', relation: 'variant' },
        ],
      }),
    ])
    expect(writtenSubstitute[0].relation).toBe('allograph')
  })

  test('surfaces every 歸 link in han-variants', async () => {
    const links = (await store.lookup('歸')).links
    const rows = mergeHanVariants(characterVariants('歸', legacy), links)
    const ids = mergeHanIdsVariants(links)
    expect(rows.length + ids.length).toBe(links.length)
    expect(rows.find(row => row.char === '愧')?.relation).toBe('borrowed')
    expect(rows.find(row => row.char === '饋')?.relation).toBe('borrowed')
    expect(rows.find(row => row.char === '規')?.relation).toBe('substitute')
    expect(rows.find(row => row.char === '归')?.relation).toBe('simplified')
    expect(rows.some(row => row.char === '\uE400')).toBe(true)
  })

  test('derives 1-step structural 異寫字 from attested IDS writings without duplicating attested inputs or IDS variants', async () => {
    const derived = deriveFromWritings(['⿰亻木'], componentIndex, layouts, 8)
    expect(derived.length).toBeGreaterThan(0)
    expect(derived.length).toBeLessThanOrEqual(8)
    expect(derived.every(row => row.ids !== '⿰亻木' && row.count >= 3)).toBe(true)
    const idsList = derived.map(row => row.ids)
    expect(new Set(idsList).size).toBe(idsList.length)

    // Excludes RCC-attested IDS targets (㒕 -> ⿰亻雝) from derived forms
    const attestedIds = (await store.lookup('㒕', { writtenOnly: true })).links
      .filter(l => l.kind === 'ids')
      .map(l => l.target)
    expect(attestedIds).toContain('⿰亻雝')
    const derivedYong = deriveFromWritings(['⿰亻雍'], componentIndex, layouts, 12, attestedIds)
    expect(derivedYong.some(row => row.ids === '⿰亻雝')).toBe(false)

    // Strict layout anchor position: 仙 (⿰亻山) must not derive ⿱亻山 from ⿰山⬚ -> ⿱山⬚
    const derivedXian = deriveFromWritings(['⿰亻山'], componentIndex, layouts, 12)
    expect(derivedXian.some(row => row.ids === '⿱亻山')).toBe(false)
  })
})
