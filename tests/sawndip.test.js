import { describe, expect, test } from 'bun:test'
import words from '../data/sawndip-words.json' with { type: 'json' }
import { findSawndip, joinSawndip } from '../app/lib/sawndip.js'
import { buildSawndipWords, chineseForm, englishForm, plainDefinition } from '../scripts/sources/sawndip-words.mjs'

const table = [
  { code: 'raemx', chars: ['淰', '淋'] },
  { code: 'suij', chars: ['水'] },
  { code: 'ndaem', chars: ['黑', '坾'] },
  { code: 'ndaemq', chars: ['𪐞'] },
]
const rows = joinSawndip(table, [
  { word: 'raemx', en: ['water'], zh: ['水'], forms: ['淋', '⿰水林'] },
  { word: 'ndaem', en: ['black', 'to plant'], zh: ['黑色的', '栽種'] },
  { word: 'baksae', en: ['a word no source writes'] },
])
const found = (text, parts, simple) => findSawndip(rows, text, parts, simple).map(({ row, by }) => `${row.word} ${by}`)

describe('reading Wiktionary', () => {
  test('turns a Chinese definition line into plain text', () => {
    expect(plainDefinition('# {{lb|za|方言}} [[母親]]')).toBe('（方言）母親')
    expect(plainDefinition('# {{lb|za|dialectal|_|Longzhou}} [[天]]')).toBe('（方言，Longzhou）天')
    expect(plainDefinition('#{{zhushi|方|方言词}} [[cuz]]；[[cuk|叔]] 叔父==壯語==')).toBe('（方言词）cuz；叔 叔父')
  })
  test('reads which word a character writes, with its meaning', () => {
    expect(chineseForm('# {{za-sawndip form of|ndoeng||森林}}')).toEqual({ word: 'ndoeng', gloss: '森林' })
    expect(chineseForm('# {{za-sawndip form of|yaet|t=泄流；瀝}}')).toEqual({ word: 'yaet', gloss: '泄流；瀝' })
    expect(englishForm('Sawndip form of fwed (“wing”)')).toEqual({ word: 'fwed', gloss: 'wing' })
    expect(englishForm('1957–1982 spelling of lozciz')).toBeNull()
  })
  test('keeps Han forms only, and skips lines that only point elsewhere', () => {
    expect(buildSawndipWords(
      [{ word: 'gyong', senses: [{ glosses: ['drum'] }], forms: [{ form: 'aen', tags: ['classifier'] }, { form: '皷', tags: ['Sawndip'] }, { form: '⿰鼓東', tags: ['Sawndip'] }] }],
      [['gyong', ['# （方言词） cienghliengh；amq', '# [[鼓]]']], ['崬', ['# {{za-sawndip form of|ndoeng||森林}}']]],
    )).toEqual([
      { word: 'gyong', en: ['drum'], zh: ['鼓'], forms: ['皷', '⿰鼓東'] },
      { word: 'ndoeng', forms: ['崬'], notes: { 崬: { en: '', zh: '森林' } } },
    ])
  })
  test('uses a shared translation only where the Chinese edition has no definition', () => {
    expect(buildSawndipWords([], [['raemx', ['# [[水]]']]], [{ head: 'river', za: ['dah'], zh: ['河', '江'] }, { head: 'water', za: ['raemx'], zh: ['水', '水分'] }]))
      .toEqual([{ word: 'dah', zh: ['河，江'] }, { word: 'raemx', zh: ['水'] }])
  })
  test('leaves out a translation that is wider than the word', () => {
    const [beix] = buildSawndipWords([{ word: 'beix', senses: [{ glosses: ['older sibling'] }] }], [],
      [{ head: 'brother', za: ['beix', 'nuengx'], zh: ['哥哥', '弟弟'] }])
    expect(beix).toEqual({ word: 'beix', en: ['older sibling'] })
  })
  test('keeps the English meanings that a translation does not cover', () => {
    expect(buildSawndipWords([{ word: 'sik', senses: [{ glosses: ['tin'] }, { glosses: ['to tear'] }] }], [], [{ head: 'tin', za: ['sik'], zh: ['錫'] }]))
      .toEqual([{ word: 'sik', en: ['tin', 'to tear'], zh: ['錫'], rest: ['to tear'] }])
    const hearts = ['heart (organ)', 'heart (seat of emotions)']
    expect(buildSawndipWords([{ word: 'sim', senses: hearts.map(text => ({ glosses: [text] })) }], [], [{ head: 'heart', za: ['sim'], zh: ['心臟'] }])[0].rest).toEqual(hearts)
  })
  test('keeps nested definitions, and leaves a compound to its own entry', () => {
    expect(buildSawndipWords([], [['aen', ['# {{lb|za|量詞}}', '## 张（桌子，椅子）', '#[[aenvih]] 因为', '#[[aenbik]]', '## 强迫', '# {{zhushi|方|方言词}} [[gaiq]] 块']]]))
      .toEqual([{ word: 'aen', zh: ['张（桌子，椅子）', '（方言词）gaiq 块'] }])
  })
})

describe('the dictionary', () => {
  test('joins both sources, drawn forms last, and leaves out a word without characters', () => {
    expect(rows.map(row => row.word)).toEqual(['ndaem', 'ndaemq', 'raemx', 'suij'])
    expect(rows[2].forms).toEqual([
      { form: '淰', sources: ['table'] }, { form: '淋', sources: ['table', 'wiktionary'] }, { form: '⿰水林', sources: ['wiktionary'] },
    ])
  })
  test('finds by spelling, meaning, character and component', () => {
    expect(found('ndaem')).toEqual(['ndaem form', 'ndaemq form'])
    expect(found('水')).toEqual(['raemx meaning', 'suij form'])
    expect(found('black')).toEqual(['ndaem meaning'])
    expect(found('宁', new Map([['宁', new Set(['坾'])]]))).toEqual(['ndaem part'])
    expect(found('种', new Map(), text => text.replaceAll('種', '种'))).toEqual(['ndaem meaning'])
  })
  test('stored meanings stay with their own word', () => {
    const zhOf = word => (words.find(row => row.word === word)?.zh ?? []).join()
    expect(zhOf('beix')).not.toMatch(/弟|妹/)
    expect(zhOf('aen')).not.toMatch(/因为|姻缘/)
    expect(zhOf('aen')).toContain('张（桌子，椅子）')
    expect(zhOf('raemx')).toBe('水')
  })
  test('every stored word has a meaning or a character', () => {
    expect(words.length).toBeGreaterThan(900)
    for (const row of words) expect(Boolean(row.en || row.zh || row.forms), row.word).toBe(true)
    expect(words.flatMap(row => row.zh ?? []).filter(text => /[{}|]|==/.test(text))).toEqual([])
  })
})
