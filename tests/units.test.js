import { describe, expect, test } from 'bun:test'
import rawData from '../data/units.json' with { type: 'json' }
import glyphs from '../app/lib/unit-glyphs.json' with { type: 'json' }
import { COMPARED, QUANTITIES, cellsOf, comparedRows, drawnSigns, kanaRows, signOf } from '../src/units.js'

const data = /** @type {import('../src/units.js').UnitDataset} */ (rawData)
const lists = data.proposers.flatMap(({ parts }) => parts)

describe('unit signs', () => {
  test('every proposal names a listed source and every list has its own id', () => {
    const sources = new Set(data.sources.map(({ id }) => id))
    for (const { id, source } of data.proposers) expect(sources.has(source), id).toBe(true)
    expect(sources.size).toBe(data.sources.length)
    expect(new Set(data.proposers.map(({ id }) => id)).size).toBe(data.proposers.length)
    expect(new Set(lists.map(({ id }) => id)).size).toBe(lists.length)
    for (const id of ['cn-1932', 'cn-1932-other', 'cn-7th']) expect(lists.some(list => list.id === id), id).toBe(true)
    for (const id of ['zihui', 'wu']) expect(sources.has(id), id).toBe(true)
    for (const { id, rows } of lists) expect(new Set(rows.map(({ quantity }) => quantity)).size, id).toBe(rows.length)
  })
  test('every cell has one sign and one unit, once in its row', () => {
    for (const { id, rows } of lists) for (const { quantity, cells } of rows) {
      expect(QUANTITIES).toContain(quantity)
      expect(new Set(cells.map(({ unit }) => unit)).size, `${id} ${quantity}`).toBe(cells.length)
      for (const cell of cells) {
        expect(Boolean(cell.char) !== Boolean(cell.ids), `${id} ${cell.unit}`).toBe(true)
        if (cell.char) expect([...cell.char]).toHaveLength(1)
      }
    }
  })
  test('the stored drawings are those of the signs without a code point', () => {
    expect(Object.keys(glyphs).sort()).toEqual(drawnSigns(data))
  })
  test('the side-by-side view has one column for each unit', () => {
    for (const quantity of /** @type {(keyof typeof COMPARED)[]} */ (Object.keys(COMPARED))) {
      const rows = comparedRows(data, quantity)
      expect(rows.length).toBeGreaterThan(1)
      for (const { columns } of rows) expect(columns).toHaveLength(COMPARED[quantity].length)
    }
  })
  test('the kana view puts both books in the row of a sign, in the order of size', () => {
    const { books, rows } = kanaRows(data, 'length')
    expect(books.map(({ id }) => id)).toEqual(['takebayashi', 'kageyama'])
    expect(rows[0].cell.unit).toBe('km')
    expect(rows[0].kana.map(cell => cell?.readings?.[0])).toEqual(['キロメートル', 'キロメートル'])
    expect(rows.find(({ cell }) => cell.unit === 'hm')?.kana[1]).toBeUndefined()
  })
  test('no sign is empty', () => { for (const cell of cellsOf(data)) expect(signOf(cell)).toBeTruthy() })
})
