import { describe, expect, test } from 'bun:test'
import { GROUP_CHARS, GROUP_HITS, answerChars, groupPages, initialAnswer, partLevels, partRun, readClue, readQuery } from '../app/lib/search.js'

describe('readClue', () => {
  test('reads a private-use code point as its slot, whatever scheme it belongs to', () => {
    expect(readClue('U+E43B', true)).toEqual({ kind: 'pua', text: 'U+E43B', char: '\uE43B' })
    expect(readClue('u+f0015', true)).toEqual({ kind: 'pua', text: 'u+f0015', char: '\u{F0015}' })
  })
  test('reads a private-use character and a CB code', () => {
    expect(readClue('\u{F0015}', true)).toEqual({ kind: 'pua', text: '\u{F0015}', char: '\u{F0015}' })
    expect(readClue('cb00021', true)).toEqual({ kind: 'pua', text: 'cb00021', code: 'CB00021' })
  })
  test('keeps bare hex a code, since methods use letters and digits', () => {
    expect(readClue('E43B', true)).toEqual({ kind: 'code', text: 'E43B' })
  })
  test('keeps ordinary code points', () => {
    expect(readClue('U+5B57', true)).toEqual({ kind: 'point', text: 'U+5B57', value: 0x5B57 })
  })
  test('reads explicit R+XXXX codes as Rare Character Compendium records', () => {
    expect(readClue('R+0004', true)).toEqual({ kind: 'rcc', text: 'R+0004', value: 4 })
    expect(readClue('r+10000', true)).toEqual({ kind: 'rcc', text: 'r+10000', value: 0x10000 })
    expect(readClue('R+0000', true).kind).toBe('code')
    expect(readClue('R+00004', true).kind).toBe('code')
  })
  test('keeps hex the MOE table does not assign as a code', () => {
    expect(readClue('0000', true)).toEqual({ kind: 'code', text: '0000' })
    expect(readClue('A672', true)).toEqual({ kind: 'code', text: 'A672' })
  })
  test('keeps hex beyond the code space as a code point or a code, without throwing', () => {
    expect(readClue('U+FFFFFF', true)).toEqual({ kind: 'point', text: 'U+FFFFFF', value: 0xFFFFFF })
    expect(readClue('FFFFFF', true)).toEqual({ kind: 'code', text: 'FFFFFF' })
    expect(readClue('123456', true)).toEqual({ kind: 'code', text: '123456' })
  })
  test('reads a description as its own clue, open slots included', () => {
    expect(readClue('⿰氵青', true)).toEqual({ kind: 'ids', text: '⿰氵青' })
    expect(readClue('⿱⿰木木⬚', false)).toEqual({ kind: 'ids', text: '⿱⿰木木⬚' })
    expect(readClue('⿰', true).kind).toBe('code')
  })
  test('reads a 破字 formula as its own clue', () => {
    expect(readClue('氵+飛', true)).toEqual({ kind: 'arithmetic', text: '氵+飛' })
    expect(readClue('▼{日/央}', true).kind).toBe('arithmetic')
    expect(readClue('囗@大', true).kind).toBe('arithmetic')
    expect(readClue('cangjie5:jnd', false).kind).toBe('scoped')
    expect(readClue('2026-11-09', true).kind).toBe('code')
  })
})

describe('answerChars', () => {
  test('takes a private-use clue’s characters as they are', () => {
    const answer = {
      clue: { kind: 'pua', text: 'U+E4DE', char: '\uE4DE' },
      chars: ['羴'],
      hits: [],
      readings: [], meaning: [], parts: [],
    }
    expect(answerChars(/** @type {any} */ (answer))).toEqual(['羴'])
  })
  test('adds no code hits to an ordinary clue', () => {
    const answer = {
      clue: { kind: 'text', text: '羴' },
      chars: ['羴'],
      hits: [{ method: 'big5', code: 'e4de', chars: ['鬿'], exact: false, literal: false }],
      readings: [], meaning: [], parts: [],
    }
    expect(answerChars(/** @type {any} */ (answer))).toEqual(['羴'])
  })
})

describe('groupPages', () => {
  /** @param {string} method @param {number[]} sizes */
  const group = (method, sizes) => ({
    method,
    hits: sizes.map((count, at) => ({ method, code: `${method}${at}`, chars: '字'.repeat(count), exact: true, literal: true })),
    literal: true,
    exact: true,
    total: sizes.reduce((sum, count) => sum + count, 0),
  })

  test('keeps groups whole and turns the page on the tile budget', () => {
    const pages = groupPages([group('a', [10, 10]), group('b', [10]), group('c', [10, 10])], 40)
    expect(pages.map(page => page.map(entry => entry.method))).toEqual([['a', 'b'], ['c']])
  })

  test('gives a group larger than the budget its own page', () => {
    const pages = groupPages([group('a', [100]), group('b', [1])], 20)
    expect(pages.map(page => page.map(entry => entry.method))).toEqual([['a'], ['b']])
  })

  test('counts only the codes and characters its section draws', () => {
    const wide = group('wide', Array.from({ length: GROUP_HITS + 4 }, () => GROUP_CHARS + 10))
    expect(groupPages([wide, group('b', [1])], 2).map(page => page.length)).toEqual([1, 1])
  })

  test('fills a page with as many small groups as the budget takes', () => {
    const groups = Array.from({ length: 11 }, (_, at) => group(`m${at}`, [1]))
    expect(groupPages(groups, 4).map(page => page.length)).toEqual([4, 4, 3])
  })

  test('has no page when there are no groups', () => {
    expect(groupPages([])).toEqual([])
  })
})

describe('partLevels', () => {
  test('groups by depth and notes the parts in between', () => {
    const levels = partLevels(['黨', '儻', '𪓀', '默'], new Map([['儻', '黨'], ['𪓀', '儻']]))
    expect(levels.map(group => [group.level, group.chars])).toEqual([[1, ['黨', '默']], [2, ['儻']], [3, ['𪓀']]])
    expect(levels[1].notes.get('儻')).toBe('黨')
    expect(levels[2].notes.get('𪓀')).toBe('儻›黨')
    expect(levels[0].notes.size).toBe(0)
  })
  test('walks the whole chain when the list is filtered', () => {
    const levels = partLevels(['𪓀'], new Map([['儻', '黨'], ['𪓀', '儻']]))
    expect(levels).toEqual([{ level: 3, chars: ['𪓀'], notes: new Map([['𪓀', '儻›黨']]) }])
  })
  test('stops on a loop in the data', () => {
    const levels = partLevels(['甲', '乙'], new Map([['甲', '乙'], ['乙', '甲']]))
    expect(levels.flatMap(group => group.chars).sort()).toEqual(['乙', '甲'])
  })
})

describe('partRun', () => {
  const run = (/** @type {string} */ query) => partRun(readQuery(query))
  test('joins the parts a query lists, spaced or not', () => {
    expect(run('竹口口口人小丶')).toBe('竹口口口人小丶')
    expect(run('竹 口口口 人 小 丶')).toBe('竹口口口人小丶')
    expect(run('𥫗品人⺗')).toBe('𥫗品人⺗')
    expect(run('木㇒')).toBe('木㇒')
  })
  test('leaves one part, a description and any other clue alone', () => {
    for (const query of ['竹', '⿰氵青', '竹 12畫', '竹 river', 'か竹', '']) expect(run(query)).toBeNull()
  })
})

describe('initialAnswer', () => {
  test('returns immediate character result for a single Han text query', () => {
    const ans = initialAnswer(readClue('剛', true))
    expect(ans).not.toBeNull()
    expect(ans?.chars).toEqual(['剛'])
    expect(ans?.hits).toEqual([])
    expect(ans?.variants).toEqual([])
  })

  test('returns immediate character result for a Unicode code point query', () => {
    const ans = initialAnswer(readClue('U+525B', true))
    expect(ans).not.toBeNull()
    expect(ans?.chars).toEqual(['剛'])
  })

  test('returns null for code, RCC, and IDS clues that require async lookup', () => {
    expect(initialAnswer(readClue('jnd', true))).toBeNull()
    expect(initialAnswer(readClue('R+0004', true))).toBeNull()
    expect(initialAnswer(readClue('⿰氵青', true))).toBeNull()
  })
})
