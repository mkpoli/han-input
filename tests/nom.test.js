import { describe, expect, test } from 'bun:test'
import data from '../data/nom-words.json' with { type: 'json' }
import { findNom, scanUrl } from '../app/lib/nom.js'

const words = text => findNom(data.words, text).map(row => row.word)
const spelling = (word, book) => data.words.find(row => row.word === word).uses[book]

describe('the Nôm table', () => {
  test('lists the books by date', () => {
    const years = data.books.map(book => parseInt(book.year))
    expect(years).toEqual([...years].sort((a, b) => a - b))
  })
  test('gives one character and a place for every book of every word', () => {
    for (const row of data.words) for (const book of data.books) {
      const use = row.uses[book.id]
      expect([...use.char]).toHaveLength(1)
      expect(use.char).toMatch(/\p{Script=Han}/u)
      expect(use.n).toBeGreaterThan(0)
      expect(scanUrl(book, use)).not.toContain('{')
    }
  })
  test('keeps the different character of 大南國音字彙 for sân', () => {
    expect(spelling('sân', 'quoc-am').char.codePointAt(0)).toBe(0x31614)
    expect(spelling('sân', 'quoc-ngu').char).toBe('𡑝')
  })
})

describe('searching', () => {
  test('finds a word with or without its marks', () => {
    expect(words('rắn')).toEqual(['rắn'])
    expect(words('ran')).toEqual(['rắn'])
    expect(words('di')).toEqual(['đi'])
  })
  test('finds a word by any of its characters', () => {
    expect(words('𡑝')).toEqual(['sân'])
    expect(words('\u{31614}')).toEqual(['sân'])
  })
  test('shows every word asked for, and all words for an empty query', () => {
    expect(words('mây sân').sort()).toEqual(['mây', 'sân'])
    expect(words('')).toHaveLength(data.words.length)
  })
})
