import { describe, expect, test } from 'bun:test'
import data from '../data/etymons.json' with { type: 'json' }
import { etymonFilters, etymonQuery, findEtymons, wiktionaryUrl } from '../app/lib/etymons.js'
import { buildEtymons, statedEtymons, WOLD_ONLY } from '../scripts/sources/etymons.mjs'

const rows = data.entries
const etymons = text => statedEtymons(text).map(item => item.etymon)
const words = (text, lang = '') => findEtymons(rows, { lang, text }).map(row => row.word)

describe('reading an etymology section', () => {
  test('takes the character a source derives the word from', () => {
    expect(statedEtymons('Non-Sino-Vietnamese reading of Chinese 房 (“room”, SV: phòng). Doublet of phòng.')).toEqual([{ etymon: '房', unsettled: false }])
    expect(etymons('From Proto-Tai *ɣoːᴬ (“neck”), from Middle Chinese 喉 (MC huw).')).toEqual(['喉'])
    expect(statedEtymons('From Chinese 氣 /气 (SV: khí).')).toEqual([{ etymon: '氣', simplified: '气', unsettled: false }])
  })
  test('leaves out resemblance, denial, wider kinship and semantic loans', () => {
    for (const text of ['Compare Chinese 鴉 /鸦 (yā).', 'Not related to Chinese 代 (dài).', 'Not derived from Chinese 頷 (MC homX).',
      'Possibly related to Chinese 署 (thự).', 'The particle sense is likely a semantic loan from Chinese 到 (dào).',
      'Unlikely from Eastern Han Chinese 菹 (*tsra) and thus non-Sino-Vietnamese reading of Chinese 菹.']) expect(etymons(text)).toEqual([])
  })
  test('leaves out a word of several characters', () => {
    expect(etymons('From Chinese 東西 (dōngxi).')).toEqual([])
  })
  test('ignores a character named to explain another word, and keeps a stated alternative', () => {
    expect(etymons('Non-Sino-Vietnamese reading of Chinese 蒜 (SV: toán). The coda is as in tươi, from Old Chinese 鮮.')).toEqual(['蒜'])
    expect(statedEtymons('Non-Sino-Vietnamese reading of Chinese 霧 (SV: vụ). Or Non-Sino-Vietnamese reading of Chinese 瞀 (SV: mậu).'))
      .toEqual([{ etymon: '霧', unsettled: true }, { etymon: '瞀', unsettled: true }])
  })
  test('marks a possible, proposed or rejected etymon', () => {
    expect(statedEtymons('Possibly from Chinese 膋 (OC *reːw).')[0].unsettled).toBe(true)
    expect(statedEtymons('Alves (2023) proposes that this is a non-Sino-Vietnamese reading of Chinese 盂 (SV: vu).')[0].unsettled).toBe(true)
    expect(statedEtymons('Non-Sino-Vietnamese reading of Chinese 濁 (SV: trọc). Note that Phan (2013) has rejected this etymology.')[0].unsettled).toBe(true)
    expect(statedEtymons('From Chinese 腰 (SV: yêu), most likely through a Tai language.')[0].unsettled).toBe(false)
  })
  test('drops the etymon itself and its other forms from the characters of the word', () => {
    const forms = 'ID,Language_ID,Form,Word_ID,Age,reference,Borrowed_score\n' + WOLD_ONLY.map(([word], at) => `v${at},Vietnamese,${word},${at},Han Dynasty,,1`).join('\n')
    const borrowings = 'Target_Form_ID,Source_word,Source_meaning,Source_certain,Source_languoid\n' + WOLD_ONLY.map(([, etymon], at) => `v${at},${etymon},"a, b",yes,Chinese`).join('\n')
    const { entries } = buildEtymons({ forms, borrowings, pinghua: new Map([['筆', ['pɐt7b']]]), variants: 'U+7B46\tkSimplifiedVariant\tU+7B14',
      entries: [{ lang: 'za', word: 'bit', text: 'From Chinese 筆 (MC pit).', forms: ['筆', '笔', '𣭈', 'bit'], glosses: ['pen'] }] })
    expect(entries.find(row => row.word === 'bit')).toEqual({ lang: 'za', word: 'bit', etymon: '筆', alt: '笔', gloss: 'pen', chars: ['𣭈'], text: 'From Chinese 筆 (MC pit).', pinghua: ['pɐt7b'] })
    expect(entries.length).toBe(WOLD_ONLY.length + 1)
  })
})

describe('the table', () => {
  test('gives every row a source, a character and an etymon apart from it', () => {
    for (const row of rows) {
      expect(!!(row.text || row.wold), row.word).toBe(true)
      expect(row.chars.length, row.word).toBeGreaterThan(0)
      expect([...row.etymon].length, row.word).toBe(1)
      for (const char of row.chars) expect(row.etymon === char || row.alt?.includes(char), `${row.word} ${char}`).toBeFalsy()
      if (row.text) expect(row.text).toContain(row.etymon)
    }
  })
  test('has the words the sources are known to derive', () => {
    const of = word => rows.filter(row => row.word === word).map(row => row.etymon)
    expect(of('gương')).toEqual(['鏡'])
    expect(of('giếng')).toEqual(['井'])
    expect(of('bit')).toEqual(['筆'])
    expect(of('đổi')).toEqual([])
    expect(of('hàm')).not.toContain('頷')
  })
})

describe('search', () => {
  test('keeps the script in the address beside the text', () => {
    expect(etymonFilters('lang:za bit')).toEqual({ lang: 'za', text: 'bit' })
    expect(etymonFilters('lang:vi')).toEqual({ lang: 'vi', text: '' })
    expect(etymonFilters('nom')).toEqual({ lang: '', text: 'nom' })
    expect(etymonFilters('lang:zawgyi')).toEqual({ lang: '', text: 'lang:zawgyi' })
    expect(etymonQuery({ lang: 'za', text: 'bit' })).toBe('lang:za bit')
    expect(etymonQuery({ lang: '', text: '' })).toBe('')
  })
  test('finds a word by reading, with or without its marks', () => {
    expect(words('gương')[0]).toBe('gương')
    expect(words('guong')).toContain('gương')
    expect(words('duong')).toContain('đường')
    expect(words('giếng')).toEqual(['giếng'])
  })
  test('finds a word by its character, its etymon in either form, or its meaning', () => {
    expect(words('𠻁')).toContain('gương')
    expect(words('鏡')).toContain('gương')
    expect(words('镜')).toContain('gương')
    expect(words('mirror')).toContain('gương')
    expect(words('bit', 'vi')).not.toContain('bit')
  })
  test('links the section of the word in its language', () => {
    expect(wiktionaryUrl({ word: 'giếng', lang: 'vi' })).toBe('https://en.wiktionary.org/wiki/gi%E1%BA%BFng#Vietnamese')
  })
})
