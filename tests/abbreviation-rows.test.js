import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import stored from '../app/lib/abbreviation-rows.json' with { type: 'json' }
import glyphs from '../app/lib/abbreviation-glyphs.json' with { type: 'json' }
import { PAGE_SIZE, abbreviationFilters, correspondences, drawnForms, filterRows, parseSpellings } from '../app/lib/abbreviations.js'
import { abbreviationExport } from '../worker/records.js'

const rows = /** @type {import('../app/lib/abbreviations.js').Row[]} */ (/** @type {unknown} */ (stored.rows))
const spellings = new Map(Object.entries(stored.spellings))
const every = parseSpellings(readFileSync(new URL('../node_modules/ids-input/data/custom-forms.tsv', import.meta.url), 'utf8'))

describe('stored rows of the abbreviations page', () => {
  test('the first screen has all its drawings', () => {
    const shown = filterRows(rows, abbreviationFilters(''), spellings).slice(0, PAGE_SIZE)
    expect(shown).toHaveLength(PAGE_SIZE)
    for (const form of drawnForms(shown)) expect(Object.hasOwn(stored.paths, form), form).toBe(true)
    for (const [form, path] of Object.entries(stored.paths)) expect(/** @type {Record<string, string | null>} */ (glyphs.paths)[form]).toBe(path)
  })
  test('the spellings kept find the same rows as the whole table', () => {
    expect(spellings.size).toBeLessThan(every.size)
    const all = correspondences(rows, every).parts
    expect(correspondences(rows, spellings).parts).toEqual(all)
    for (const part of [...all.map(item => item.part), ...spellings.keys(), '云', '人', '{01}', '&CDP-89D7;', '龍']) {
      const filters = { ...abbreviationFilters('category:all'), part }
      expect(filterRows(rows, filters, spellings).length, part).toBe(filterRows(rows, filters, every).length)
    }
  })
})

describe('the live records', () => {
  test('only the records of the category pass, with the claims the page reads', () => {
    const tag = (/** @type {string} */ value) => ({ kind: 'tag', value })
    const doc = { dataset: { generated_at: 'x' }, entries: [
      { id: 1, code: 'R+0001', ids: '⿰彳ヱ', cover_key: 'a', claims: [tag('abbreviation'), { kind: 'meaning', value: '衛' }, { kind: 'relation', value: '衛', data: { relationship: 'variant' } }] },
      { id: 2, code: 'R+0002', claims: [tag('han')] }, { id: 3, code: 'R+0003' },
    ] }
    const { entries } = abbreviationExport(doc)
    expect(entries.map((/** @type {{ id: number }} */ entry) => entry.id)).toEqual([1])
    expect(entries[0].claims.map((/** @type {{ kind: string }} */ claim) => claim.kind)).toEqual(['tag', 'relation'])
    expect(entries[0].cover_key).toBeUndefined()
    expect(() => abbreviationExport({})).toThrow()
  })
})
