import { expect, test } from 'bun:test'
import { readingTable, withTable } from '../app/lib/tradition-table.js'

test('opening and closing tables keeps independent filters and page numbers', () => {
  const first = withTable([], 'kanji', {page:1, filter:''})
  expect(first).toEqual(['kanji'])
  const both = withTable(first, 'hanja', {page:2, filter:'산'})
  const changed = withTable(both, 'kanji', {page:3, filter:'さん'})
  expect(both).toEqual(['kanji','hanja:2:산'])
  expect(readingTable(changed, 'kanji')).toEqual({page:3, filter:'さん'})
  expect(readingTable(changed, 'hanja')).toEqual({page:2, filter:'산'})
  const closed = withTable(changed, 'kanji', null)
  expect(closed).toEqual(['hanja:2:산'])
  expect(readingTable(closed, 'kanji')).toBeNull()
})

test('address encoding preserves literal search punctuation and supplementary characters', () => {
  const table = {page:1, filter:'𪮷 山:川 & + # % :'}
  const params = new URLSearchParams()
  for (const value of withTable(['tay:4'], 'kanji', table)) params.append('table', value)
  const tables = new URLSearchParams(params.toString()).getAll('table')
  expect(readingTable(tables, 'kanji')).toEqual(table)
  expect(readingTable(tables, 'tay')).toEqual({page:4, filter:''})
})

test('unrecognized keys and invalid pages cannot select another table', () => {
  expect(readingTable(['kanji:2:やま'], 'kan')).toBeNull()
  for (const raw of ['0', '-2', '2.5', 'Infinity', 'nan', '2x', '9007199254740992']) {
    expect(readingTable(['kanji:' + raw + ':山'], 'kanji')).toEqual({page:1, filter:'山'})
  }
  expect(withTable(['kanji:2','kanji:3','kanji2:1'], 'kanji', null)).toEqual(['kanji2:1'])
})
