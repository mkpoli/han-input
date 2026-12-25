import { describe, expect, test } from 'bun:test'
import data from '../data/taboo.json' with { type: 'json' }
import { citationParts } from '../src/taboo-citation.js'

const text = part => part.work + part.locus + part.body.map(line => line.text).join('')
const bare = s => s.replace(/[；。，：又\s]/g, '')

describe('citation layout', () => {
  test('keeps every word of every taboo citation', () => {
    for (const { id, citation } of data.entries) expect([id, bare(citationParts(citation).map(text).join(''))]).toEqual([id, bare(citation)])
  })

  test('separates the work, its page and what it says', () => {
    expect(citationParts('王建《史諱辭典》（2011）凡例：「避趙桓嫌名，『丸』缺筆寫作『九』。」')).toEqual([
      { work: '王建《史諱辭典》（2011）', locus: '凡例', body: [{ quote: true, text: '「避趙桓嫌名，『丸』缺筆寫作『九』。」' }] },
    ])
    expect(citationParts('清光緒朝諭旨（《中國避諱學史》引）：「將御名上一字仍舊書寫。」')[0].work).toBe('清光緒朝諭旨')
  })

  test('starts a new block at each source and keeps remarks with their source', () => {
    const parts = citationParts('卞仁海《漢字與避諱》（2015）p. 55；又張惟驤《歷代諱字譜》（自序1928）卷上葉27上「炅」：「宋太宗名炅，缺筆作〔㇯炅乀〕」。書影取自卷下葉32上。')
    expect(parts.map(p => p.work)).toEqual(['卞仁海《漢字與避諱》（2015）', '張惟驤《歷代諱字譜》（自序1928）'])
    expect(parts[1].body).toEqual([{ quote: true, text: '「宋太宗名炅，缺筆作〔㇯炅乀〕」' }, { quote: false, text: '書影取自卷下葉32上。' }])
  })

  test('leaves a quoted word inside its sentence', () => {
    expect(citationParts('甲《乙》（2015）p. 1：「竟」亦缺末筆。')[0].body).toEqual([{ quote: false, text: '「竟」亦缺末筆。' }])
  })

  test('an author named after a quoted sentence opens a new source', () => {
    const works = id => citationParts(data.entries.find(e => e.id === id).citation).map(p => p.work)
    expect(works('qing-hong-strong')).toEqual(['張惟驤《歷代諱字譜》（自序1928）', '黃一農《清代避諱研究：e考據的學術實踐》（2024）', '《京都大學人文科學研究所所藏石刻拓本資料》'])
    expect(works('song-shu')).toHaveLength(2)
  })
})
