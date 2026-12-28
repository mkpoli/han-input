import { describe, expect, test } from 'bun:test'
import rawData from '../data/peoples.json' with { type: 'json' }
import glyphs from '../app/lib/people-glyphs.json' with { type: 'json' }
import { COLUMNS, drawnSigns, namesOf, signsOf } from '../src/peoples.js'

const data = /** @type {import('../src/peoples.js').PeopleDataset} */ (/** @type {unknown} */ (rawData))
const sources = new Set(data.sources.map(({ id }) => id))

describe('written names of peoples', () => {
  test('every name and reading has a listed source and a place in it', () => {
    for (const group of data.groups) {
      const cited = [...namesOf(group).flatMap(name => { expect(name.sources.length, name.text).toBeGreaterThan(0); return name.sources }), ...(group.now?.sources ?? [])]
      for (const [id, at] of cited) {
        expect(sources.has(id), id).toBe(true)
        expect(at, `${group.id} ${id}`).toBeTruthy()
      }
    }
  })
  test('every source is used and listed once', () => {
    const used = new Set(data.groups.flatMap(group => [...namesOf(group), ...(group.now ? [group.now] : [])]).flatMap(({ sources }) => sources.map(([id]) => id)))
    expect([...sources].sort()).toEqual([...used].sort())
    expect(sources.size).toBe(data.sources.length)
  })
  test('a present name has a source', () => {
    for (const { id, now } of data.groups) if (now?.names.length) expect(now.sources.length, String(id)).toBeGreaterThan(0)
  })
  test('a name without a source is not in the table', () => {
    for (const { group, text } of data.wanted) {
      const names = data.groups.find(({ id }) => id === group)
      expect(names ? namesOf(names).some(name => name.text === text) : false, text).toBe(false)
    }
  })
  test('the columns follow the left side of the characters', () => {
    const all = (/** @type {typeof COLUMNS[number]} */ column) => data.groups.flatMap(group => group[column] ?? []).map(({ text }) => text)
    for (const text of all('sound')) expect(text).not.toMatch(/⿰[犭亻彳]/u)
    for (const text of all('person')) expect(text).not.toMatch(/犭/u)
  })
  test('a reading stands with a name of the table of 1940', () => {
    const read = data.groups.flatMap(namesOf).filter(({ sound }) => sound)
    expect(read.length).toBeGreaterThan(0)
    for (const { text, sources } of read) expect(sources.some(([id]) => id === 'table'), text).toBe(true)
  })
  test('splits a name into its characters', () => {
    expect(signsOf('⿰亻路𠐔')).toEqual(['⿰亻路', '𠐔'])
    expect(signsOf('⿱此立㱔扒')).toEqual(['⿱此立', '㱔', '扒'])
  })
  test('the stored drawings are those of the signs without a code point', () => {
    expect(Object.keys(glyphs).sort()).toEqual(drawnSigns(data))
  })
})
