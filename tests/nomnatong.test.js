import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { isPuaChar, loadPua, loadPuaCodes, readingsOf } from '../src/pua.js'

const pua = await loadPua()
const names = await loadPuaCodes()
const scheme = pua.scheme('nomnatong')
const ids = names.get('nomnatong').ids

describe('the Nom Na Tong scheme', () => {
  test('maps slots to encoded characters only, and names the rest apart from them', () => {
    expect(Object.keys(scheme.mappings)).toHaveLength(2362)
    for (const [slot, text] of Object.entries(scheme.mappings)) {
      expect(isPuaChar(slot)).toBe(true)
      expect(text).toMatch(/^\p{Script=Han}[\u{16FF0}\u{16FF1}]?$/u)
      expect(ids[slot]).toBeUndefined()
    }
    expect(Object.values(ids).filter(Boolean)).toHaveLength(3526)
  })
  test('follows each published source', () => {
    /** @param {string} text */
    const convert = text => pua.convert(text, 'nomnatong', names).text
    expect(convert('\u{F1634}')).toBe('\u{31357}') // 5.01 table
    expect(convert('\u{F168F}')).toBe('\u{323B4}') // 5.15 notes
    expect(convert('\u{F0302}')).toBe('\u{3065C}') // 5.06 notes
    expect(convert('\u{F178C}')).toBe('\u{3158D}') // 5.09 notes
    expect(convert('\u{F0016}')).toBe('\u{4E99}\u{16FF0}') // road map, cá
    expect(convert('\u{F07F5}')).toBe('\u{793C}\u{16FF1}') // issue 57, corrected to nháy
  })
  test('marks the mappings no source publishes', () => {
    expect([...scheme.derived].map(slot => scheme.mappings[slot])).toEqual(['\u{2CA32}', '\u{304BA}', '\u{32BB9}'])
    expect(readingsOf(pua, names, '\u{F05A2}').find(reading => reading.source === 'nomnatong')?.derived).toBe(true)
    expect(readingsOf(pua, names, '\u{F1634}').find(reading => reading.source === 'nomnatong')?.derived).toBeUndefined()
  })
  test('describes an unencoded slot, and writes the IDS when asked', () => {
    expect(ids['\u{F0004}']).toBe('⿺冘下')
    expect(ids['\u{F061A}']).toBe('〾𩈘')
    expect(ids['\u{F04F6}']).toBe('⿱艹⿵冂⿲纟丨虫') // 5.19 notes, after the chart
    expect(pua.convert('\u{F0004}', 'nomnatong', names)).toEqual({ text: '\u{F0004}', converted: 0, unmapped: 1, ambiguous: 0, conflicts: [] })
    expect(pua.convert('\u{F1634}\u{F0004}\u{F0761}', 'nomnatong', names, { writeIds: true }))
      .toEqual({ text: '\u{31357}⿺冘下\u{F0761}', converted: 1, unmapped: 1, ambiguous: 0, described: 1, conflicts: [] })
  })
  test('names the characters added in 5.21, also where the notes use a private-use component', () => {
    expect(pua.convert('\u{F2FAB}\u{F31D5}', 'nomnatong', names, { writeIds: true }).text).toBe('⿰星箒⿰⿱𭕄竜望')
    expect(ids['\u{F0579}']).toBe('⿰𧾷⿻一井')
    expect(ids['\u{F2DBA}']).toBe('⿰手⿰矢斗') // printed ⿰手 and U+F20EE
    expect(ids['\u{F2E1D}']).toBe('⿰冫顔') // as drawn; the notes print ⿰忄顔
    expect(ids['\u{F02C2}']).toBe('⿰手毛') // as drawn
    expect(ids['\u{F2A88}']).toBe('⿰口⿰手毛')
    expect(ids['\u{F2819}']).toBe('⿰亻⿰⿱㇒𰀁⿱㇒𰀁')
    expect(ids['\u{F2562}']).toBe('⿰⿱口䒑⿱口肎')
    expect(ids['\u{F261A}']).toBe('⿰犭主')
    for (const text of [...Object.values(scheme.mappings), ...Object.values(ids)]) expect([...text].some(isPuaChar)).toBe(false)
  })
  test('writes no code that Unicode 18 leaves unassigned', () => {
    // 5.21 moves this slot to U+2FB45.
    expect(pua.convert('\u{F0761}', 'nomnatong', names).text).toBe('\u{F0761}')
    expect([...Object.values(scheme.mappings), ...Object.values(ids)].join('')).not.toMatch(/[\u{2FA20}-\u{2FFFF}]/u)
  })
  test('reads the codes 5.21 gives ahead of Unicode as the slots they stand for', () => {
    const aliases = Object.entries(scheme.aliases ?? {})
    expect(aliases).toHaveLength(20)
    for (const [code, slot] of aliases) {
      for (const id of ['nomnatong', 'all']) for (const writeIds of [false, true]) {
        const result = pua.convert(code, id, names, { writeIds })
        expect(result.converted).toBe(0)
        expect(result.text).toBe(writeIds && ids[slot] ? ids[slot] : slot)
      }
    }
    expect(pua.convert('\u{2FB45}', 'nomnatong', names)).toEqual({ text: '\u{F0761}', converted: 0, unmapped: 1, ambiguous: 0, conflicts: [] })
    expect(pua.convert('\u{2FADC}', 'nomnatong', names, { writeIds: true }).text).toBe(ids['\u{F1F1F}'])
    expect(pua.convert('\u{2FB45}', 'moe', names).text).toBe('\u{2FB45}')
  })
  test('lists described and derived slots in the table', () => {
    const rows = pua.table('nomnatong', names)
    expect(rows).toHaveLength(2362 + 3526)
    expect(rows.find(row => row.legacy === '\u{F0004}')).toEqual({ legacy: '\u{F0004}', standard: '', source: 'nomnatong', ids: '⿺冘下' })
    expect(rows.filter(row => row.derived)).toHaveLength(3)
  })
  test('bundles the marked characters under the font’s licence', () => {
    expect(readFileSync(new URL('../LICENSE-NomNaTong.txt', import.meta.url), 'utf8')).toContain('MIT License')
    expect(readFileSync(new URL('../app/fonts/nom-marks.woff2', import.meta.url)).subarray(0, 4).toString()).toBe('wOF2')
  })
})
