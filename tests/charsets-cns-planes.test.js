import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { CNS_PLANES, cnsMapping, LIVE_CELLS, planeRows } from '../scripts/sources/charsets-cns-planes.mjs'

const base = new URL('../app/public/charsets/', import.meta.url)
const codes = (/** @type {string} */ id) => new Map(readFileSync(new URL(`${id}.codes.tsv`, base), 'utf8').split('\n').filter(Boolean)
  .map(line => /** @type {[string, string]} */ (line.split('\t').reverse())))

describe('CNS planes', () => {
  test('the official character replaces a folded one, and a merged cell goes', () => {
    const mapping = cnsMapping(['\uFEFF3-2122\t2F80E\r\n3-2123\tFFF79\r\n3-2124\t4E00\n3-2125\tFF66\n4-2121\t4E01\n'])
    /** @type {[string, string][]} */
    const rows = [['0101', '坙'], ['0102', '免'], ['0103', '籯']]
    expect(planeRows(rows, 3, mapping, new Map())).toEqual([['0102', '\u{2F80E}'], ['0103', '籯'], ['0104', '一']])
  })
  test('the live site overrides the file', () => {
    expect(planeRows([['0101', '峀']], 4, cnsMapping(['4-2121\t5CC0\n']), new Map([['4-2121', 0x2B73A]]))).toEqual([['0101', '\u{2B73A}']])
    expect(LIVE_CELLS.size).toBe(10)
  })
  test('the published planes hold the official characters', () => {
    expect(codes('t3').get('0450')).toBe('\u{2F80E}')
    expect(codes('t4').get('0620')).toBe('\u{2B73A}')
    expect(codes('t7').get('1226')).toBe('\uFACE')
    expect([codes('t4').has('0365'), codes('t6').has('0967')]).toEqual([false, false])
    expect(Object.keys(CNS_PLANES).map(id => codes(id).size)).toEqual([6400, 7290, 8604, 6384, 6544, 249, 8813])
  })
})
