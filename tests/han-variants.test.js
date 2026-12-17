import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createFileStore } from 'han-variants/node'
import { parseComponentVariants, parseLayoutVariants } from 'han-variants/components'
import { buildComponentIndex } from 'han-variants/derive'
import { characterVariants, deriveFromWritings, mergeHanIdsVariants, mergeHanVariants } from '../src/variants.js'

const store = createFileStore()
const legacy = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'variants.json'), 'utf8'))
const dataDir = join(import.meta.dirname, '..', 'node_modules', 'han-variants', 'data')
const componentIndex = buildComponentIndex(parseComponentVariants(readFileSync(join(dataDir, 'components.tsv'), 'utf8')), 3)
const layouts = parseLayoutVariants(readFileSync(join(dataDir, 'layouts.tsv'), 'utf8'))

describe('han-variants integration in han-input', () => {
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
