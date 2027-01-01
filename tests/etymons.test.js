import { describe, expect, test } from 'bun:test'
import data from '../data/etymons.json' with { type: 'json' }
import { etymonFilters, etymonQuery, etymonsOf, findEtymons, onlyProposed, PROPOSAL_SOURCES, wiktionaryUrl } from '../app/lib/etymons.js'
import { isHan } from '../src/fold.js'
import { buildEtymons, PROPOSED, RIVALS, statedEtymons, WOLD_ONLY } from '../scripts/sources/etymons.mjs'
import { compareSyllables, syllable } from '../scripts/sources/syllable-order.mjs'

const rows = data.entries
const etymons = text => statedEtymons(text).map(item => item.etymon)
const words = (text, lang = '') => findEtymons(rows, { lang, text }).map(row => row.word)

describe('reading an etymology section', () => {
  test('takes the character a source derives the word from', () => {
    expect(statedEtymons('Non-Sino-Vietnamese reading of Chinese 房 (“room”, SV: phòng). Doublet of phòng.')).toEqual([{ etymon: '房', unsettled: false }])
    expect(etymons('From Proto-Tai *ɣoːᴬ (“neck”), from Middle Chinese 喉 (MC huw).')).toEqual(['喉'])
    expect(statedEtymons('From Chinese 氣 /气 (SV: khí).')).toEqual([{ etymon: '氣', second: '气', unsettled: false }])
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
  test('reads doubt past an initial, and not from a quoted meaning', () => {
    expect(statedEtymons('Sagart proposes a loan and hence treats V. biết as a non-Sino-Vietnamese reading of Chinese 別 (SV: biệt).')).toEqual([{ etymon: '別', unsettled: true }])
    expect(statedEtymons('Non-Sino-Vietnamese reading of Chinese 爭 (“to contest; to dispute”, SV: tranh).')).toEqual([{ etymon: '爭', unsettled: false }])
  })
  test('lists both etymons of "X or Y"', () => {
    expect(statedEtymons('Non-Sino-Vietnamese reading of Chinese 事 (“to serve”, SV: sự) or 示 (thị, “altar”).')).toEqual([{ etymon: '事', unsettled: true }, { etymon: '示', unsettled: true }])
    expect(statedEtymons('From Old Chinese 里 (OC *(mə.)rəʔ) (B-S) (SV: lí) or 俚.').map(item => item.etymon)).toEqual(['里', '俚'])
  })
  test('drops the etymon itself and its other forms from the characters of the word', () => {
    /** @type {[string, string, string?][]} */
    const loans = [...WOLD_ONLY.map(([word, etymon]) => /** @type {[string, string]} */ ([word, etymon])), ...RIVALS.map(([word, theirs]) => /** @type {[string, string]} */ ([word, theirs])), ['mong', '望', '0.5'], ['cầu', '橋', '0.0']]
    const forms = 'ID,Language_ID,Parameter_ID,Form,Word_ID,Age,reference,Borrowed_score\n' + loans.map(([word,, score = '1'], at) => `v${at},Vietnamese,p,${word},${at},Han Dynasty,,${score}`).join('\n')
    const borrowings = 'Target_Form_ID,Source_word,Source_meaning,Source_certain,Source_languoid\n' + loans.map(([, etymon], at) => `v${at},${etymon},"a, b",yes,Chinese`).join('\n')
    /** @param {string} word @param {string} etymon @param {string[]} forms @param {string} gloss */
    const entry = (word, etymon, forms, gloss) => ({ lang: /** @type {const} */ ('vi'), word, text: `Non-Sino-Vietnamese reading of Chinese ${etymon}.`, forms, glosses: [gloss] })
    const { entries } = buildEtymons({ forms, borrowings, meanings: 'ID,Name\np,the meaning', pinghua: new Map([['筆', ['pɐt7b']], ['鷂', ['jiu6']]]), common: new Set(['筆']), variants: 'U+7B46\tkSimplifiedVariant\tU+7B14',
      entries: [...RIVALS.map(([word,, ours]) => entry(word, ours, ['𠀀'], 'x')),
        entry('ngói', '瓦', ['𤬪'], 'tile'), entry('ngói', '瓦', ['𪇋'], 'turtle dove'), entry('bện', '辮/編', ['絆', '辮'], 'to plait'),
        entry('mong', '望', ['懞'], 'to hope'), entry('cầu', '橋', ['梂'], 'bridge'), { lang: 'za', word: 'bit', text: 'From Chinese 筆 (MC pit).', forms: ['筆', '笔', '𣭈', 'bit'], glosses: ['pen'] },
        { lang: 'za', word: 'yiuh', text: 'From Chinese 鷂 (MC yewH).', forms: ['鷂', '𪀕'], glosses: ['hawk'] }] })
    expect(entries.find(row => row.word === 'bit')).toEqual({ lang: 'za', word: 'bit', etymon: '筆', alt: '笔', gloss: 'pen', chars: ['𣭈'], text: 'From Chinese 筆 (MC pit).', pinghua: ['pɐt7b'], rhyme: 'it' })
    // A character outside level 1 of the table keeps its reading, marked.
    expect(entries.find(row => row.word === 'yiuh')).toMatchObject({ etymon: '鷂', pinghua: ['jiu6'], rare: true })
    /** @param {string} word */
    const of = word => entries.filter(row => row.word === word).map(row => [row.etymon, row.chars.join(''), !!row.unsettled, !!row.wold])
    expect(of('ngói')).toEqual([['瓦', '𤬪', false, false]])
    expect(of('bện').sort()).toEqual([['編', '絆', true, false], ['辮', '絆', true, false]])
    expect(of('mong')).toEqual([['望', '懞', true, true]])
    expect(of('cầu')).toEqual([['橋', '梂', false, false]])
    expect(of('chị').sort()).toEqual([['姊', '𠀀', true, false], ['姐', '𠀀', true, true]])
    expect(entries.find(row => row.word === 'đủ')?.gloss).toBe('the meaning')
  })
})

describe('the table', () => {
  test('gives every row a source, a character and an etymon apart from it', () => {
    for (const row of rows) {
      expect(!!(row.text || row.wold || row.proposals), row.word).toBe(true)
      expect(row.chars.length, row.word).toBeGreaterThan(0)
      expect([...row.etymon].length, row.word).toBe(1)
      for (const char of row.chars) expect(row.etymon === char || row.alt?.includes(char), `${row.word} ${char}`).toBeFalsy()
      if (row.text) expect(row.text).toContain(row.etymon)
    }
  })
  test('credits each proposed etymon to its own article', () => {
    for (const [by, word, etymon, char] of PROPOSED) {
      const row = rows.find(item => item.lang === 'za' && item.word === word && item.etymon === etymon && item.chars.includes(char))
      expect(row?.proposals, `${word} ${etymon}`).toEqual([by])
      expect(PROPOSAL_SOURCES[by].url).toStartWith('https://')
    }
    expect(rows.filter(row => row.proposals).length).toBe(PROPOSED.length)
    expect(rows.filter(row => row.proposals && !onlyProposed(row)).map(row => row.word)).toEqual(['baed', 'beuq', 'biz', 'bingz'])
  })
  test('has the words the sources are known to derive', () => {
    const of = word => rows.filter(row => row.word === word).map(row => row.etymon)
    expect(of('gương')).toEqual(['鏡'])
    expect(of('giếng')).toEqual(['井'])
    expect(of('bit')).toEqual(['筆'])
    expect(of('đổi')).toEqual([])
    expect(of('hàm')).not.toContain('頷')
    expect(of('phở')).toEqual([])
    expect(of('rát')).toEqual([])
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
  test('accepts either place of the tone mark, and a typed đ', () => {
    expect(words('khỏe')).toEqual(words('khoẻ'))
    expect(words('khỏe').length).toBeGreaterThan(0)
    expect(words('đuong')).toContain('đường')
    expect(words('mirror鏡')).toContain('gương')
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

describe('order of the etymon table', () => {
  const sorted = (/** @type {string[]} */ list, /** @type {'vi' | 'za'} */ lang) => list.toSorted((a, b) => compareSyllables(a, b, lang))
  test('rhyme first, then tone, then initial', () => {
    expect(sorted(['đống', 'phong', 'chúng', 'trung', 'đông', 'bông', 'long'], 'vi')).toEqual(['phong', 'long', 'bông', 'đông', 'đống', 'trung', 'chúng'])
    expect(sorted(['doengz', 'gak', 'boeng', 'gag', 'doeng', 'bak'], 'za')).toEqual(['bak', 'gak', 'gag', 'boeng', 'doeng', 'doengz'])
    // Zhuang r is a velar fricative.
    expect(sorted(['haemx', 'raemx', 'caemx'], 'za')).toEqual(['caemx', 'raemx', 'haemx'])
  })
  test('one rhyme for two spellings, and nothing for text that is no syllable', () => {
    expect(syllable('kỵ', 'vi')?.rhyme).toBe('ị')
    expect(syllable('giếng', 'vi')?.rhyme).toBe(syllable('tiếng', 'vi')?.rhyme)
    expect(syllable('yên', 'vi')?.rhyme).toBe(syllable('tiên', 'vi')?.rhyme)
    expect(syllable('quyển', 'vi')?.rhyme).toBe(syllable('chuyển', 'vi')?.rhyme)
    expect(syllable('quả', 'vi')?.rhyme).toBe('ỏa')
    expect(syllable('gag', 'za')?.rhyme).toBe('ag')
    expect(syllable('xả lại', 'vi')).toBeNull()
  })
  test('each rhyme with its tone stands in one place', () => {
    const runs = data.entries.map(row => `${row.lang} ${row.rhyme}`).filter((name, i, all) => name !== all[i - 1])
    expect(new Set(runs).size).toBe(runs.length)
    expect(data.entries.find(row => row.word === 'bùng')?.sv).toEqual(['phong'])
    expect(data.entries.find(row => row.word === 'bện')?.sv).toEqual(['biện'])
    expect(data.entries.find(row => row.word === 'thờ' && row.etymon === '示')?.sv).toEqual(['thị'])
  })
})

describe('the card', () => {
  const of = char => etymonsOf(rows, char).map(row => [row.word, row.etymon, !!row.unsettled])
  test('gives the etymon of the word a character writes', () => {
    expect(of('𠻁')).toEqual([['gương', '鏡', false]])
    expect(of('汫')).toEqual([['giếng', '井', false], ['cingj', '井', false]])
  })
  test('stays empty for a character no source derives, the etymon itself included', () => {
    expect(of('鏡')).toEqual([])
    expect(of('一')).toEqual([])
  })
  test('lists rival etymons, each unsettled', () => {
    expect(of('絆')).toEqual([['bán', '販', false], ['bện', '編', true], ['bện', '辮', true]])
  })
  test('gives one word and etymon once, whatever its senses', () => {
    const senses = rows.filter(row => row.word === 'thưa' && row.etymon === '疏')
    expect(senses.length).toBe(2)
    for (const char of new Set(senses.flatMap(row => row.chars))) {
      expect(of(char).filter(([word, etymon]) => word === 'thưa' && etymon === '疏').length, char).toBe(1)
    }
    const row = { lang: 'vi', word: 'a', etymon: '甲', gloss: '', chars: ['乙'], text: '甲' }
    expect(etymonsOf([row, { ...row, unsettled: true }], '乙')).toEqual([{ ...row, unsettled: true }])
  })
  test('is asked for every written character', () => {
    for (const char of new Set(rows.flatMap(row => row.chars))) expect(isHan(char), char).toBe(true)
  })
})
