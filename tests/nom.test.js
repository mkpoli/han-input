import { describe, expect, test } from 'bun:test'
import data from '../data/nom-words.json' with { type: 'json' }
import { findNom, scanUrl } from '../app/lib/nom.js'

const words = text => findNom(data.words, text).map(row => row.word)

describe('the Nôm table', () => {
  test('lists the books by date', () => {
    const years = data.books.map(book => parseInt(book.year))
    expect(years).toEqual([...years].sort((a, b) => a - b))
  })
  test('links the modern dictionaries apart from the dated books', () => {
    expect(data.lookups.length).toBeGreaterThan(0)
    for (const site of data.lookups) {
      expect(site.by).toBeTruthy()
      expect(new URL(site.url).protocol).toBe('https:')
    }
  })
  test('names the edition each book was read in', () => {
    for (const book of data.books) {
      expect(book.edition).toBeTruthy()
      expect(book.imprint.length).toBeGreaterThan(1)
    }
  })
  test('gives one character, or the parts of one without a code, and a place for every book of every word, with 1761 where it was read', () => {
    for (const row of data.words) for (const book of data.books) {
      const use = row.uses[book.id]
      if (!use && book.id === 'chi-nam') continue
      if (use.ids) {
        expect(use.char).toBeUndefined()
        expect(use.ids).toMatch(/^[⿰-⿻]\p{Script=Han}+/u)
      } else {
        expect([...use.char]).toHaveLength(1)
        expect(use.char).toMatch(/\p{Script=Han}/u)
      }
      expect(use.n).toBeGreaterThan(0)
      expect(scanUrl(book, use)).not.toContain('{')
    }
  })
  test('quotes a definition for every word, and gives each meaning in English at least', () => {
    for (const row of data.words) {
      expect(row.uses['quoc-am'].text).toMatch(/\.$/)
      if (row.gloss) expect(row.gloss.en).toBeTruthy()
    }
    expect(data.words.filter(row => !row.gloss).map(row => row.word)).toEqual(['khản'])
  })
  test('keeps the characters in which 大南國音字彙 differs', () => {
    const differs = data.words.filter(row => row.uses['quoc-ngu'].char !== row.uses['quoc-am'].char)
    expect(differs.map(row => [row.word, row.uses['quoc-ngu'].char, row.uses['quoc-am'].char ?? row.uses['quoc-am'].ids])).toEqual([
      ['cày', '𦓿', '掑'], ['con', '𡥵', '昆'], ['đêm', '𣈘', '店'],
      ['đứa', '𠀲', '丁'], ['khản', '𠸦', '看'], ['người', '𠊛', '𠊚'], ['sân', '𡑝', '\u{31614}'], ['trong', '𥪝', '冲'],
    ])
  })
  test('keeps the characters in which Génibrel differs from 大南國音字彙', () => {
    const differs = data.words.filter(row => row.uses.genibrel.char !== row.uses['quoc-am'].char)
    expect(differs.map(row => row.word + row.uses.genibrel.char)).toEqual(['bước北', 'cày𦓿', 'giữa𡧲', 'hùm𧳘'])
  })
  test('has the characters of Génibrel 1898 in Taberd 1838, except for giữa', () => {
    const differs = data.words.filter(row => row.uses.taberd.char !== row.uses.genibrel.char)
    expect(differs.map(row => row.word + row.uses.taberd.char)).toEqual(['giữa𡨌'])
  })
  test('keeps the characters of 1761 that no longer stand in 1851', () => {
    const older = data.words.filter(row => row.uses['chi-nam'] && row.uses['chi-nam'].char !== row.uses['nhat-dung'].char)
    expect(older.map(row => row.word + row.uses['chi-nam'].char)).toEqual(['ba巴', 'con昆', 'dài曳', 'trong中'])
  })
})

describe('searching', () => {
  test('finds a word with or without its marks', () => {
    expect(words('rắn')).toEqual(['rắn'])
    expect(words('ran')).toEqual(['rắn', 'răng'])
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
  test('finds a word by characters attested in the modern dictionaries', () => {
    expect(words('三')).toContain('ba')
    expect(words('𡓋')).toContain('đuôi')
    expect(words('來\u{16FF1}')).toContain('dài')
    expect(words('無\u{16FF1}')).not.toContain('dài')
    expect(words('來\u{16FF0}')).not.toContain('dài')
  })
  test('finds a word by IDS without splitting the description into single characters', () => {
    const idsMatches = new Map([
      ['⿰土𠃓', { described: new Set(['𡑝']), contains: new Set(['𡓋']) }],
      ['⿰口⬚', { described: new Set(), contains: new Set(['𠸦']) }],
      ['⿻木从', { described: new Set(['來']), contains: new Set() }],
    ])
    expect(findNom(data.words, '⿰土𠃓', idsMatches).map(row => row.word)).toEqual(['sân', 'đuôi'])
    expect(findNom(data.words, '⿰口⬚', idsMatches).map(row => row.word)).toEqual(['hai', 'khản'])
    // Wildcards also match unencoded IDS descriptions directly.
    expect(findNom(data.words, '⿰本⬚').map(row => row.word)).toContain('bốn')
    // Trailing Nôm reading marks distinguish U+16FF1 from U+16FF0.
    expect(findNom(data.words, '⿻木从\u{16FF1}', idsMatches).map(row => row.word)).toContain('dài')
    expect(findNom(data.words, '⿻木从\u{16FF0}', idsMatches).map(row => row.word)).not.toContain('dài')
    // Without resolved characters, an IDS query matches only direct unencoded IDS forms (not single component characters like 土).
    expect(findNom(data.words, '⿰土𠃓')).toEqual([])
  })
})

describe('modern Nôm dictionaries', () => {
  test('record exact-headword coverage across all five modern dictionaries', () => {
    const counts = Object.fromEntries(data.lookups.map(site => [
      site.id,
      data.words.filter(row => row.modern?.[site.id]?.entries.length).length,
    ]))
    expect(counts).toEqual({ btcn: 46, takeuchi: 47, giup: 47, tdcndg: 47, qatd: 37 })
  })
  test('contain no raw private-use code points in char or ids fields', () => {
    const puaRe = /[\uE000-\uF8FF\u{F0000}-\u{10FFFF}]/u
    const unresolved = []
    for (const row of data.words) {
      for (const [siteId, use] of Object.entries(row.modern ?? {})) {
        for (const entry of use.entries) {
          if (entry.char) expect(entry.char, `${row.word}/${siteId}`).not.toMatch(puaRe)
          if (entry.ids) expect(entry.ids, `${row.word}/${siteId}`).not.toMatch(puaRe)
          if (!entry.char && !entry.ids) {
            expect(entry.pua).toMatch(/^U\+F[0-9A-F]{4}$/)
            unresolved.push(`${row.word}/${siteId}/${entry.pua}`)
          }
        }
      }
    }
    expect(unresolved).toEqual(['nằm/tdcndg/U+F1DFA'])
  })
})
