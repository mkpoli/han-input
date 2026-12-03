import { describe, expect, test } from 'bun:test'
import graphData from '../data/dictionary-graph.json' with { type: 'json' }
import { buildCharacterTrace, charShardKey, CORPUS_SOURCE_BY_BOOK, findCitations, findShuowenEchoes, glossSegments, isSingleHanQuery } from '../src/dictionary-trace.js'

const graph = /** @type {import('../src/dictionary-graph.js').DictionaryGraph} */ (graphData)
const bookYears = new Map(graph.books.map(b => [b.id, b.year]))

describe('dictionary-trace pure analysis', () => {
  test('isSingleHanQuery recognizes BMP, Compatibility, and Plane-2/3 Han ideographs and charShardKey matches builder sharding', () => {
    expect(isSingleHanQuery('平')).toBe(true)
    expect(isSingleHanQuery('𠀀')).toBe(true)
    expect(isSingleHanQuery('豈')).toBe(true)
    expect(isSingleHanQuery('kangxi')).toBe(false)
    expect(isSingleHanQuery('平商')).toBe(false)
    expect(isSingleHanQuery('')).toBe(false)
    expect(charShardKey('平')).toBe('bc')
    expect(charShardKey('𠀀')).toBe('400')
    expect(CORPUS_SOURCE_BY_BOOK.yyp).toBe('hdic')
    expect(CORPUS_SOURCE_BY_BOOK.kangxi).toBe('kanripo')
  })

  test('findCitations uses code-point offsets safely across Plane-2 characters, blocks fanqie boundaries, and uses bracketed matching for Shuowen', () => {
    const text = '𠀀皮兵反。《說文》：語平舒也。'
    const spans = findCitations('yyp', text, bookYears)
    expect(spans.length).toBe(1)
    expect(spans[0].target).toBe('shuowen')
    expect([...text].slice(spans[0].start, spans[0].end).join('')).toBe('《說文》')

    const kx = '子余切韻會馬韻且引說文義同'
    const kxSpans = findCitations('kangxi', kx, bookYears)
    expect(kxSpans.some(s => s.target === 'qieyun')).toBe(false)
    expect(kxSpans.some(s => s.target === 'yunhui')).toBe(true)
    expect(kxSpans.some(s => s.target === 'shuowen')).toBe(true)

    expect(findCitations('shuowen', '皆氊緂之屬，蓋方言也。', bookYears).length).toBe(0)
    expect(findCitations('shuowen', '《方言》云：無齒杷。', bookYears).some(s => s.target === 'fangyan')).toBe(true)
  })

  test('findShuowenEchoes normalizes punctuation on both sides and preserves original code-point offsets', () => {
    const text = '皮兵反。《說文》：語平、舒也。'
    const cites = findCitations('yyp', text, bookYears)
    const echoes = findShuowenEchoes(text, '語平舒也从亏从八')
    expect(echoes.length).toBe(1)
    expect(echoes[0].phrase).toBe('語平、舒也')

    const segs = glossSegments(text, cites, echoes)
    expect(segs.map(s => s.kind)).toEqual(['plain', 'cite', 'plain', 'echo', 'plain'])
    expect(segs.map(s => s.text).join('')).toBe(text)
  })

  test('buildCharacterTrace assembles chronological witnesses, alignment links, and citation matrix axes', () => {
    const trace = buildCharacterTrace('平', {
      shuowen: [['卷5上・亏部', '語平舒也。从亏、从八。〔大徐反切：符兵切〕']],
      yyp: [['Y09201010-1', '皮兵反。《尓雅》：平易曰也。《說文》：語平舒也。', 'syp:SYID a088a083']],
      syp: [['a088a083', '扶兵切。和也。']],
      kangxi: [['卷三', '唐韻符兵切集韻韻㑹蒲兵切說文語平舒也']],
    }, graph)

    expect(trace.code).toBe('U+5E73')
    expect(trace.witnesses.map(w => w.book.id)).toEqual(['shuowen', 'yyp', 'syp', 'kangxi'])
    expect(trace.echoBookCount).toBe(2)
    expect(trace.edges.some(e => e.citing === 'syp' && e.cited === 'yyp' && e.kind === 'aligned')).toBe(true)
    expect(trace.edges.some(e => e.citing === 'kangxi' && e.cited === 'yunhui' && e.kind === 'quotes')).toBe(true)
    expect(trace.citedIds).toContain('shuowen')
    expect(trace.citingIds).toContain('kangxi')
  })
})
