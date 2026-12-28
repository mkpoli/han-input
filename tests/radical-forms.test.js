import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import data from '../data/radical-forms.json' with { type: 'json' }
import { filterRadicalForms, formSource, formatFormsQuery, parseFormsQuery, radicalChar } from '../src/radical-forms.js'

const rows = /** @type {import('../src/radical-forms.js').RadicalFormRow[]} */ (data.radicals)
/** @param {string} filter */
const found = filter => filterRadicalForms(rows, filter).map(row => radicalChar(row.radical))

describe('radical shapes', () => {
  test('䖝 is a shape of 虫, with its source and a pair that shows it', () => {
    expect(rows.find(row => row.radical === 142)?.forms).toMatchObject([{ char: '䖝', sources: ['ucv:275a'], pairs: [['蛗', '𧋰']] }])
  })
  test('the three shapes of 辶 share a code point and are told apart by their drawings', () => {
    const drawn = rows.find(row => row.radical === 162)?.forms.find(form => form.char === '辶')?.drawings ?? []
    expect(drawn).toHaveLength(3)
    expect(new Set(drawn.map(drawing => drawing.d)).size).toBe(3)
  })
  test('a shape carries the places it usually takes, the most usual first', () => {
    /** @param {number} radical @param {string} char */
    const places = (radical, char) => rows.find(row => row.radical === radical)?.forms.find(form => form.char === char)?.places
    expect(places(9, '亻')).toEqual(['left'])
    expect(places(9, '𠆢')).toEqual(['top'])
    expect(places(61, '忄')).toEqual(['left'])
    expect(places(86, '灬')).toEqual(['bottom'])
    expect(places(122, '罒')?.[0]).toBe('top')
    expect(places(162, '辶')).toEqual(['bottom-left'])
    // 阝 stands on the right under 邑 and on the left under 阜; 月 on the left in 肚, below in 背.
    expect([places(163, '阝'), places(170, '阝')]).toEqual([['right'], ['left']])
    expect(places(130, '月')).toEqual(['left', 'bottom'])
    // Most descriptions of these two carry regional marks.
    expect([places(113, '𥘅'), places(129, '肀')]).toEqual([['left'], ['top']])
    // Its few characters do not agree on a place.
    expect(places(168, '长')).toEqual([])
    // Too few characters to count, but CJKVI records a place.
    expect(places(75, '朩')).toEqual(['bottom'])
  })
  test('every place has a label in each language', () => {
    const used = [...new Set(rows.flatMap(row => row.forms.flatMap(form => form.places)))]
    for (const locale of ['en', 'ja', 'ko', 'zh-Hans', 'zh-Hant']) {
      const messages = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'messages', `${locale}.json`), 'utf8'))
      expect(used.filter(place => !messages[`radicals.forms.place.${place}`])).toEqual([])
    }
  })
  test('a pair differs in the radical alone', () => {
    const pairs = rows.flatMap(row => row.forms.flatMap(form => form.pairs.map(pair => pair.join(''))))
    expect(pairs).toContain('蛗𧋰')
    // 謡 and 謠 differ on the right, 韘 and 𩏁 too.
    for (const wrong of ['謡謠', '韘𩏁']) expect(pairs).not.toContain(wrong)
  })
  test('common characters come before rare ones', () => {
    /** @param {number} radical @param {string} char */
    const examples = (radical, char) => rows.find(row => row.radical === radical)?.forms.find(form => form.char === char)?.chars
    expect(examples(9, '亻')).toContain('他')
    expect(examples(140, '艹')).toContain('花')
    expect(examples(162, '辶')).toHaveLength(4)
    // 阝 stands under two radicals, and 月 under 肉.
    expect(examples(170, '阝')).toContain('防')
    expect(examples(163, '阝')).toContain('那')
    expect(examples(130, '月')).toHaveLength(4)
  })
  test('a character of its own is not a shape of the radical it is filed under', () => {
    /** @param {number} radical */
    const shapes = radical => rows.find(row => row.radical === radical)?.forms.map(form => form.char) ?? []
    for (const [radical, char] of /** @type {const} */ ([[52, '乡'], [34, '𡕒'], [80, '毌'], [87, '𤓰'], [102, '甲']])) expect(shapes(radical)).not.toContain(char)
  })
  test('every shape names a source, and no radical is listed as its own shape', () => {
    for (const { radical, forms } of rows) for (const form of forms) {
      expect(form.sources.length).toBeGreaterThan(0)
      for (const source of form.sources) expect(formSource(source, data.sources).href).toStartWith('https://')
      if (!form.drawings) expect(form.char).not.toBe(radicalChar(radical))
    }
  })
  test('a filter finds a radical by number, by itself, by a shape and by an example', () => {
    expect(found('142')).toEqual(['虫'])
    expect(found('虫')).toEqual(['虫'])
    expect(found('⾍')).toEqual(['虫'])
    expect(found('䖝')).toEqual(['虫'])
    expect(found('蛗')).toEqual(['虫'])
    expect(found('')).toHaveLength(rows.length)
    expect(found('x')).toEqual([])
    expect(found('虫 示')).toEqual(['示', '虫'])
    // An example is found beside a radical too.
    expect(found('他')).toEqual(['人'])
    expect(found('虫 他')).toEqual(['人', '虫'])
  })
  test('the address carries the filter', () => {
    expect(parseFormsQuery('forms')).toBe('')
    expect(parseFormsQuery(formatFormsQuery('虫'))).toBe('虫')
    expect(parseFormsQuery('142')).toBeNull()
    // A space typed before the next character stays.
    expect(parseFormsQuery(formatFormsQuery('虫 '))).toBe('虫 ')
    expect(formSource('nucv:404', data.sources).label).toBe('NUCV 404')
    expect(formSource('ucv:275a', data.sources)).toEqual({ label: 'UCV 275a', href: 'https://ids.mkpo.li/ucv.html#ucv-275a' })
  })
})
