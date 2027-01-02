import { expect, test } from 'bun:test'
import { bandsOf, blockOf, chartUrl, comparedOutlines, filterRows, foldForms, parseQuery, partQuery, queryText, selectorNumber, withOwn, withSelector } from '../src/variation.js'

test('names selectors and writes sequences', () => {
  expect([selectorNumber('FE00'), selectorNumber('E0100'), selectorNumber('E01EF')]).toEqual([1, 17, 256])
  expect(withSelector('辻', 'E0101')).toBe('辻\u{E0101}')
  expect([blockOf('辻'), blockOf('𠮷')]).toEqual(['8f', '20b'])
})

test('a query names characters, code points or a part', () => {
  expect(parseQuery('辻と葛󠄀、辻').chars).toEqual(['辻', '葛'])
  expect(parseQuery('U+20BB7 u+908a').chars).toEqual(['𠮷', '邊'])
  expect(parseQuery('8FBB').chars).toEqual(['辻'])
  expect(parseQuery('U+110000 abc')).toEqual({ chars: [], part: '' })
  expect(parseQuery(partQuery('辶'))).toEqual({ chars: [], part: '辶' })
  expect(parseQuery('part:')).toEqual({ chars: [], part: '' })
  expect([parseQuery('part: 辶').part, parseQuery('part:辶⺿').part, parseQuery('part:a').part]).toEqual(['辶', '⺿', ''])
  expect([queryText('part:辶'), queryText('辶')]).toEqual(['辶', '辶'])
})

test('filters by collection, radical, strokes, part and number of forms', () => {
  /** @type {import('../src/variation.js').IndexRow[]} */
  const rows = [['令', 4, 2, [2, 0, 2]], ['葛', 10, 10, [7, 0, 3]], ['辻', 6, 4, [6, 0, 0]], ['邊', 21, 21, [0, 0, 21]]]
  /** @type {Record<string, { strokes: number, radical: string }>} */
  const known = { 令: { strokes: 5, radical: '9.3' }, 葛: { strokes: 12, radical: '140.9' }, 辻: { strokes: 6, radical: "162'.2" }, 邊: { strokes: 19, radical: '162.15' } }
  const shown = (/** @type {import('../src/variation.js').Filter} */ filter) => filterRows(rows, filter, char => known[char]).map(([char]) => char).join('')
  expect(shown({})).toBe('令葛辻邊')
  expect(shown({ chars: ['邊', '令', '木'] })).toBe('邊令')
  expect(shown({ collection: 2 })).toBe('令葛邊')
  expect(shown({ radical: 162 })).toBe('辻邊')
  expect(shown({ radical: 162, strokes: 6 })).toBe('辻')
  expect(shown({ forms: 5 })).toBe('葛邊')
  expect(shown({ part: new Set(['辻', '葛']) })).toBe('葛辻')
  expect(shown({ compare: { a: 0, b: 2, relation: 'differ' } })).toBe('葛辻邊')
  expect(shown({ compare: { a: 0, b: 2, relation: 'more' } })).toBe('葛辻')
  expect(shown({ compare: { a: 0, b: 2, relation: 'fewer' } })).toBe('邊')
  expect(shown({ compare: { a: 0, b: 2, relation: 'differ', both: true } })).toBe('葛')
})

test('a font’s own sequences stay out unless asked for', () => {
  const index = /** @type {any} */ ({ collections: ['Adobe-Japan1'], chars: [['令', 4, 2, [4]], ['葛', 10, 10, [10]]], fonts: [{ id: 'nomnatong', chars: '㐌葛' }] })
  const rows = withOwn(index)
  expect(rows.map(([char, sequences]) => [char, sequences])).toEqual([['㐌', 0], ['令', 4], ['葛', 10]])
  const shown = (/** @type {import('../src/variation.js').Filter} */ filter) => filterRows(rows, filter, () => undefined).map(([char]) => char).join('')
  expect(shown({})).toBe('令葛')
  expect(shown({ chars: ['㐌'] })).toBe('㐌')
  expect(shown({ own: new Set(['㐌', '葛']) })).toBe('㐌葛')
})

test('folds forms on the grounds of a font or GlyphWiki, never on a description', () => {
  /** @type {import('../src/variation.js').Sequence[]} */
  const sequences = [
    { vs: 'E0100', in: [], same: { glyphwiki: [1] } },
    { vs: 'E0101', in: [], same: { description: [1] } },
    { vs: 'E0102', in: [], same: { glyphwiki: [1], font: [1] } },
    { vs: 'E0103', in: [], same: { font: [1] } },
    { vs: 'E0104', in: [], same: { description: [1] } },
  ]
  expect(foldForms(sequences).map(form => [form.sequence.vs, form.others])).toEqual([
    ['E0100', ['E0102', 'E0103']], ['E0101', []], ['E0104', []],
  ])
})

test('one sequence joins two forms on two grounds', () => {
  expect(foldForms([
    { vs: 'E0100', in: [], same: { font: [1] } },
    { vs: 'E0101', in: [], same: { glyphwiki: [2] } },
    { vs: 'E0102', in: [], same: { font: [1], glyphwiki: [2] } },
  ])).toEqual([{ sequence: { vs: 'E0100', in: [], same: { font: [1] } }, others: ['E0101', 'E0102'] }])
})

test('compares outlines of one font only', () => {
  expect(comparedOutlines({ wiki: 1, font: ['noto-jp', 2] }, { wiki: 3, font: ['noto-jp', 4] })).toEqual({ witness: 'noto-jp', a: 2, b: 4 })
  expect(comparedOutlines({ wiki: 1, font: ['noto-jp', 2] }, { wiki: 3 })).toEqual({ witness: 'glyphwiki', a: 1, b: 3 })
  expect(comparedOutlines({ wiki: null }, { wiki: 3 })).toBe(null)
})

test('links the chart that shows the registered form', () => {
  expect(chartUrl('2026-08-03', 'MSARG', 'MA_1')).toBe('https://www.unicode.org/ivd/data/2026-08-03/IVD_Charts_MSARG.pdf')
  expect(chartUrl('2026-08-03', 'Standardized', 'U+F9A8')).toBe('https://www.unicode.org/charts/PDF/UF900.pdf')
  expect(chartUrl('2026-08-03', 'Standardized', 'U+2F804')).toBe('https://www.unicode.org/charts/PDF/U2F800.pdf')
})

test('puts the collections one above the other, Hanyo-Denshi and Moji_Joho in one band', () => {
  const collections = ['Adobe-Japan1', 'Hanyo-Denshi', 'KRName', 'Moji_Joho']
  /** @type {import('../src/variation.js').Sequence[]} */
  const sequences = [{ vs: 'E0100', in: [[0, 'CID+1'], [3, 'MJ1']] }, { vs: 'E0101', in: [[0, 'CID+2']] }, { vs: 'E0102', in: [[1, 'JA1'], [3, 'MJ2']] }]
  expect(bandsOf(sequences, collections).map(band => [band.collections.map(({ name, count }) => `${name} ${count}`), band.sequences.map(({ vs }) => vs)])).toEqual([
    [['Adobe-Japan1 2'], ['E0100', 'E0101']],
    [['Hanyo-Denshi 1', 'Moji_Joho 2'], ['E0100', 'E0102']],
  ])
})
