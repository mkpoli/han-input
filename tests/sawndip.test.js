import { describe, expect, test } from 'bun:test'
import words from '../data/sawndip-words.json' with { type: 'json' }
import { findSawndip, joinSawndip, loadSawndip } from '../app/lib/sawndip.js'
import { buildSawndipWords, chineseForm, decodeXml, englishForm, plainDefinition } from '../scripts/sources/sawndip-words.mjs'
import { bothScripts } from '../scripts/sources/han-scripts.mjs'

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
      .toEqual([{ word: 'sik', en: ['tin', 'to tear'], zh: ['錫'], hans: ['锡'], rest: ['to tear'] }])
    const hearts = ['heart (organ)', 'heart (seat of emotions)']
    expect(buildSawndipWords([{ word: 'sim', senses: hearts.map(text => ({ glosses: [text] })) }], [], [{ head: 'heart', za: ['sim'], zh: ['心臟'] }])[0].rest).toEqual(hearts)
  })
  test('undoes the entities of the dump once, so that a reference is left out', () => {
    expect(plainDefinition(decodeXml('# [[狗]] &lt;ref&gt;參考書&lt;/ref&gt;'))).toBe('狗')
    expect(decodeXml('&amp;lt;')).toBe('&lt;')
  })
  test('leaves out a compound written with an apostrophe', () => {
    expect(buildSawndipWords([], [['aeuq', ["# [[bwnh'aeuq]] （見bwnhndong）漚肥", '# 燉']]])[0].zh).toEqual(['燉'])
  })
  test('keeps the English meanings that a Chinese definition is not known to cover', () => {
    const senses = ['used for adult men', 'to cough'].map(text => ({ glosses: [text] }))
    expect(buildSawndipWords([{ word: 'ae', senses }], [['ae', ['# 咳嗽']]])[0].rest).toEqual(['used for adult men', 'to cough'])
    expect(buildSawndipWords([{ word: 'ae', senses }], [['ae', ['# 咳嗽']]], [{ head: 'cough', za: ['ae'], zh: ['咳嗽'] }])[0].rest).toEqual(['used for adult men'])
    expect(buildSawndipWords([{ word: 'fwj', senses: [{ glosses: ['cloud'] }] }], [['fwj', ['# 雲']]])[0].rest).toBeUndefined()
    expect(words.find(row => row.word === 'gauq').rest).toEqual(['to nurse; to care for; to protect'])
  })
  test('keeps nested definitions, and leaves a compound to its own entry', () => {
    expect(buildSawndipWords([], [['aen', ['# {{lb|za|量詞}}', '## 张（桌子，椅子）', '#[[aenvih]] 因为', '#[[aenbik]]', '## 强迫', '# {{zhushi|方|方言词}} [[gaiq]] 块']]]))
      .toEqual([{ word: 'aen', zh: ['張（桌子，椅子）', '（方言詞）gaiq 塊'], hans: ['张（桌子，椅子）', '（方言词）gaiq 块'] }])
  })
})

describe('the two Chinese scripts', () => {
  test('converts by the word, not by the single character', () => {
    for (const [hans, hant] of [['（指毛发）蓬乱的', '（指毛髮）蓬亂的'], ['（动物）发情', '（動物）發情'], ['噙[眼里含着泪]', '噙[眼裡含著淚]'], ['能干；有能力', '能幹；有能力'], ['只（船）', '隻（船）']]) {
      expect(bothScripts(hans)).toEqual({ hant, hans })
    }
  })
  test('leaves a traditional text as its source has it', () => {
    expect(bothScripts('用水灌乾了的田')).toEqual({ hant: '用水灌乾了的田', hans: '用水灌干了的田' })
    expect(bothScripts('明白，懂，了解，聽得懂').hant).toBe('明白，懂，了解，聽得懂')
    expect(bothScripts('游').hant).toBe('游')
  })
  test('writes the particle 着 in the simplified text', () => {
    expect(bothScripts('（正對著某個方向：）向').hans).toBe('（正对着某个方向：）向')
    expect(bothScripts('顯著；著名').hans).toBe('显著；著名')
    expect(bothScripts('名著；土著').hans).toBe('名著；土著')
    expect(bothScripts('大砲；麻痺').hans).toBe('大炮；麻痹')
    expect(bothScripts('头髮；公鬥')).toEqual({ hant: '頭髮；公斗', hans: '头发；公斗' })
  })
  test('lists an item given in both scripts once', () => {
    expect(bothScripts('已經，已经，已')).toEqual({ hant: '已經，已', hans: '已经，已' })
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
  test('finds by IDS directly, with wildcards, and through resolved structure matches', () => {
    const idsMatches = new Map([
      ['⿰土宁', { described: new Set(['坾']), contains: new Set() }],
      ['⿰氵⬚', { described: new Set(), contains: new Set(['淰', '淋']) }],
    ])
    expect(findSawndip(rows, '⿰水林').map(({ row, by }) => `${row.word} ${by}`)).toEqual(['raemx form'])
    expect(findSawndip(rows, '⿰水⬚').map(({ row, by }) => `${row.word} ${by}`)).toEqual(['raemx part'])
    expect(findSawndip(rows, '⿰土宁', new Map(), v => v, idsMatches).map(({ row, by }) => `${row.word} ${by}`)).toEqual(['ndaem form'])
    expect(findSawndip(rows, '⿰氵⬚', new Map(), v => v, idsMatches).map(({ row, by }) => `${row.word} ${by}`)).toEqual(['raemx part'])
  })
  test('finds a meaning by its simplified text', () => {
    const buh = joinSawndip([{ code: 'buh', chars: ['布'] }], [{ word: 'buh', zh: ['衣著'], hans: ['衣着'] }])
    expect(findSawndip(buh, '衣着').map(({ row }) => row.word)).toEqual(['buh'])
  })
  test('stored meanings stay with their own word', () => {
    const zhOf = word => (words.find(row => row.word === word)?.zh ?? []).join()
    expect(zhOf('beix')).not.toMatch(/弟|妹/)
    expect(zhOf('aen')).not.toMatch(/因為|姻緣/)
    expect(zhOf('aen')).toContain('張（桌子，椅子）')
    expect(zhOf('raemx')).toBe('水')
  })
  test('every stored word has a meaning or a character', () => {
    expect(words.length).toBeGreaterThan(900)
    for (const row of words) expect(Boolean(row.en || row.zh || row.forms), row.word).toBe(true)
    expect(words.flatMap(row => row.zh ?? []).filter(text => /[{}|]|==/.test(text))).toEqual([])
  })
})

describe('loading', () => {
  test('asks for the table again after it was missing', async () => {
    const real = globalThis.fetch
    let calls = 0
    globalThis.fetch = /** @type {typeof fetch} */ (/** @type {unknown} */ (async () => (++calls === 1 ? new Response('', { status: 404 }) : new Response('raemx\t淰\n'))))
    try {
      await expect(loadSawndip()).rejects.toThrow()
      expect((await loadSawndip()).some(row => row.word === 'raemx')).toBe(true)
      expect(calls).toBe(2)
    } finally { globalThis.fetch = real }
  })
})
