import { describe, expect, test } from 'bun:test'
import { topParts } from '../scripts/ids_parts.mjs'

/** @param {string} description */
const read = description => { const { operator, parts } = topParts(description); return [operator, ...parts].join(' ') }

describe('the parts of a description', () => {
  test('an unmarked description', () => {
    expect(read('⿰𥘅土')).toBe('⿰ 𥘅 土')
    expect(read('⿲𥘅⿳白𠂊巾彡')).toBe('⿲ 𥘅 ⿳白𠂊巾 彡')
    expect(topParts('一').parts).toEqual([])
  })
  test('regional marks are no parts', () => {
    expect(read('⿰𥘅s氐H(J)')).toBe('⿰ 𥘅 氐')
    expect(read('⿰𥘅氐(.,J)')).toBe('⿰ 𥘅 氐')
    expect(read('⿱肀.⿵冂.⿰心卪(.)')).toBe('⿱ 肀 ⿵冂⿰心卪')
    expect(read('⿰舟j..y⿻肀.一(q354c3)')).toBe('⿰ 舟 ⿻肀一')
  })
  test('a prefix and an option of the operator are no parts', () => {
    expect(read('{?0𱍐}⿱一.𥘅s(U)')).toBe('⿱ 一 𥘅')
    expect(read('⿻[1:]丨日')).toBe('⿻ 丨 日')
  })
  test('a number, an entity and a chain of strokes are one part each', () => {
    expect(read('⿱⿰𠃍{111}一')).toBe('⿱ ⿰𠃍{111} 一')
    expect(read('⿱&CDP-8BC0;一')).toBe('⿱ &CDP-8BC0; 一')
    expect(read('⿱一.#(丨-一㇄)(T)')).toBe('⿱ 一 #(丨-一㇄)')
  })
  test('CHISE\'s special operators and a subtraction are read', () => {
    expect(read('&U-i001+2FFB;⿱十大皕')).toBe('⿻ ⿱十大 皕')
    expect(read('⿰㇯𨸏㇒井')).toBe('⿰ ㇯𨸏㇒ 井')
    expect(topParts('㇯且𠄠').parts).toEqual([])
  })
  test('a description that does not read has none', () => {
    for (const wrong of ['⿰', '⿰𥘅', '⿰𥘅⿱土', '⿰𥘅土土', '⿰𥘅土(J', '𥘅土', '']) expect(topParts(wrong).parts).toEqual([])
  })
})
