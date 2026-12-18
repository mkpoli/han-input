import { describe, expect, test } from 'bun:test'
import { crossPairs, elementsOf, operandsOf, recombinations } from '../src/recombine.js'
import { wholeRun } from '../scripts/sources/ids.mjs'

describe('operandsOf', () => {
  test('splits an arrangement into its operands', () => {
    expect(operandsOf('⿰扌乚')).toEqual(['扌', '乚'])
    expect(operandsOf('⿲彳山攵')).toEqual(['彳', '山', '攵'])
    expect(operandsOf('⿰糹⿱爫木')).toEqual(['糹', '⿱爫木'])
  })
  test('keeps overlaid shapes whole', () => {
    expect(operandsOf('⿻𠔾⿱丶丶')).toEqual([])
    expect(operandsOf('舟')).toEqual([])
  })
  test('reads numbered components as one operand', () => {
    expect(operandsOf('⿰立{12}')).toEqual(['立', '{12}'])
  })
})

describe('recombinations', () => {
  test('pairs 舟 with the parts of 扎 in every order the query does not already write', () => {
    const chars = ['舟', '扎']
    const { elements, written } = elementsOf(chars, [['⿻𠔾⿱丶丶'], ['⿰扌乚']])
    expect(elements.map(element => element.text)).toEqual(['舟', '扎', '扌', '乚'])
    const pairs = recombinations(elements, written, chars).map(pair => pair.join(''))
    expect(pairs).toContain('扌舟')
    expect(pairs).toContain('舟乚')
    expect(pairs).toContain('扎舟')
    expect(pairs).toContain('乚扌')
    expect(pairs).not.toContain('舟扎')
    expect(pairs).not.toContain('扌乚')
    expect(pairs).not.toContain('扎扌')
  })
  test('tries triples that mix characters, in every order', () => {
    const chars = ['舟', '扎']
    const { elements, written } = elementsOf(chars, [[], ['⿰扌乚']])
    const triples = recombinations(elements, written, chars, 3).map(triple => triple.join(''))
    expect(triples).toContain('扌舟乚')
    expect(triples).toContain('乚舟扌')
    expect(triples.some(triple => triple.includes('扎'))).toBe(false)
  })
  test('pairs elements of different characters for the characters that hold both', () => {
    const { elements } = elementsOf(['舟', '扎'], [[], ['⿰扌乚']])
    expect(crossPairs(elements).map(pair => pair.join(''))).toEqual(['舟扎', '舟扌', '舟乚'])
  })
  test('leaves out parts written out as descriptions of their own', () => {
    const { elements } = elementsOf(['䌽', '木'], [['⿰糹⿱爫木'], []])
    expect(elements.map(element => element.text)).toEqual(['䌽', '木', '糹'])
  })
})

describe('wholeRun', () => {
  test('takes a description that is one operator over single parts', () => {
    expect(wholeRun('⿰扌舟')).toEqual({ operator: '⿰', run: '扌舟' })
    expect(wholeRun('⿳亠口小')).toEqual({ operator: '⿳', run: '亠口小' })
  })
  test('leaves nested and numbered descriptions out', () => {
    expect(wholeRun('⿰糹⿱爫木')).toBeNull()
    expect(wholeRun('⿰立{12}')).toBeNull()
    expect(wholeRun('⿰扌')).toBeNull()
  })
})
