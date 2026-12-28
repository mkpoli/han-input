import { expect, test } from 'bun:test'
import { changeSelector, stripSelectors, textSequences } from '../src/variation-text.js'

const VS17 = '\u{E0100}'
const VS18 = '\u{E0101}'

test('lists the characters of a text with their selectors, in the order of the text', () => {
  expect(textSequences(`葛${VS17}城、葛飾、葛${VS17}と令\uFE00 A`)).toEqual([
    { char: '葛', vs: 'E0100', count: 2, at: 0 },
    { char: '城', vs: '', count: 1, at: 1 },
    { char: '葛', vs: '', count: 1, at: 2 },
    { char: '飾', vs: '', count: 1, at: 3 },
    { char: '令', vs: 'FE00', count: 1, at: 5 },
  ])
  expect(textSequences('')).toEqual([])
})

test('reads characters beyond the BMP', () => {
  expect(textSequences(`𠮟${VS18}`)).toEqual([{ char: '𠮟', vs: 'E0101', count: 1, at: 0 }])
})

test('changes one sequence and leaves the others of the character', () => {
  const text = `葛${VS17}・葛・葛${VS18}・辻${VS17}`
  expect(changeSelector(text, '葛', 'E0100', 'E0101')).toBe(`葛${VS18}・葛・葛${VS18}・辻${VS17}`)
  expect(changeSelector(text, '葛', '', 'E0100')).toBe(`葛${VS17}・葛${VS17}・葛${VS18}・辻${VS17}`)
  expect(changeSelector(text, '葛', 'E0101', '')).toBe(`葛${VS17}・葛・葛・辻${VS17}`)
})

test('a second selector in a row goes with the first', () => {
  expect(textSequences(`葛${VS17}${VS18}`)).toEqual([{ char: '葛', vs: 'E0100', count: 1, at: 0 }])
  expect(changeSelector(`葛${VS17}${VS18}`, '葛', 'E0100', 'E0102')).toBe('葛\u{E0102}')
  expect(stripSelectors(`葛${VS17}${VS18}`)).toBe('葛')
})

test('strips the selectors of Han characters only', () => {
  expect(stripSelectors(`葛${VS17}と❤\uFE0F、令\uFE00`)).toBe('葛と❤\uFE0F、令')
})
