import { describe, expect, test } from 'bun:test'
import { errata, errataOf } from '../app/lib/errata.js'

describe('differences between copies', () => {
  test('a character finds the row it stands in, as a headword or as the form proposed', () => {
    for (const char of ['㗪', '𠹦']) expect(errataOf(char).map(row => row.proposed)).toEqual(['𠹦'])
    expect(errataOf('斝')).toEqual(errataOf('䑝'))
    expect(errataOf('學')).toEqual([])
    expect(errataOf('')).toEqual([])
  })
  test('every row shows a difference and cites its source', () => {
    for (const row of errata) {
      expect(new Set(Object.values(row.copies)).size).toBeGreaterThan(1)
      expect(row.source).toContain('https://')
      if (row.patched) expect(Object.keys(row.copies)).toContain(row.patched)
      expect(row.copies.shanghai).not.toBe(row.copies[row.patched ?? 'taipei'])
    }
  })
})
