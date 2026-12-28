import { describe, expect, test } from 'bun:test'
import entries from '../data/gukja.json' with { type: 'json' }
import { chartsOf, lettersOf, toneOf } from '../app/lib/gukja.js'

const { charts, left } = chartsOf(entries)

describe('the rhyme table of Korean gukja', () => {
  test('a syllable is taken apart into its letters', () => {
    expect(lettersOf('곱')).toEqual({ initial: 'ㄱ', vowel: 'ㅗ', final: 'ㅂ' })
    expect(lettersOf('하')).toEqual({ initial: 'ㅎ', vowel: 'ㅏ', final: '' })
    expect(lettersOf('뿔')).toEqual({ initial: 'ㅃ', vowel: 'ㅜ', final: 'ㄹ' })
    expect(lettersOf('비롯')).toBeNull()
    expect(lettersOf('')).toBeNull()
  })
  test('every entry stands once, in the tables or beside them', () => {
    const placed = charts.flatMap(chart => chart.rows.flatMap(row => row.cells.flat()))
    expect(placed.length + left.length).toBe(entries.length)
    expect(new Set([...placed, ...left]).size).toBe(entries.length)
    expect(left.map(entry => [entry.char, entry.reading])).toEqual([['㗠', '비롯'], ['𬼝', '']])
    expect(placed.filter(entry => entry.gugyeol)).toHaveLength(13)
  })
  test('finals, vowels and initials keep the order of a rhyme table', () => {
    expect(charts.map(chart => chart.finals.map(head => head.final))).toEqual([['ㅁ', 'ㅂ'], ['', 'ㅇ', 'ㄱ'], ['ㄴ', 'ㄹ'], ['ㅅ', 'ㅈ']])
    expect(['', 'ㅇ', 'ㄱ'].map(toneOf)).toEqual(['yin', 'yang', 'ru'])
    const tongue = charts[2]
    expect(tongue.columns.filter(column => column.final === 'ㄹ').map(column => column.vowel).join('')).toBe('ㅏㅐㅓㅡㅗㅘㅜㅣㅕㅛㅠ')
    expect(tongue.rows.map(row => row.initial).join('')).toBe('ㅎㅇㄱㅂㅍㅃㅁㅈㅊㅅㅆㄷㅌㄸㄴㄹ')
  })
  test('the spans of the heads cover the columns and rows', () => {
    for (const chart of charts) {
      expect(chart.finals.reduce((sum, head) => sum + head.span, 0)).toBe(chart.columns.length)
      expect(chart.hus.reduce((sum, head) => sum + head.span, 0)).toBe(chart.columns.length)
      expect(chart.rows.reduce((sum, row) => sum + row.span, 0)).toBe(chart.rows.length)
    }
  })
  test('𰅶 and 䯩 share the cell 곱', () => {
    const lip = charts[0], at = lip.columns.findIndex(column => column.final === 'ㅂ' && column.vowel === 'ㅗ')
    expect(lip.rows.find(row => row.initial === 'ㄱ')?.cells[at].map(entry => entry.char)).toEqual(['𰅶', '䯩'])
  })
})
