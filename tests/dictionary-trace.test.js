import { describe, expect, test } from 'bun:test'
import graphData from '../data/dictionary-graph.json' with { type: 'json' }
import { buildCharacterTrace, charShardKey, CORPUS_SOURCE_BY_BOOK, FEATURED_TRACE_CHARS, findCitations, findShuowenEchoes, glossSegments, glyphAtlasCharUrl, glyphAtlasMediaUrl, isSingleHanQuery, parseRawCuts, parseTraceInput } from '../src/dictionary-trace.js'

const graph = /** @type {import('../src/dictionary-graph.js').DictionaryGraph} */ (graphData)
const bookYears = new Map(graph.books.map(b => [b.id, b.year]))

describe('dictionary-trace pure analysis', () => {
  test('isSingleHanQuery recognizes BMP, Compatibility, and Plane-2/3 Han ideographs and charShardKey matches builder sharding', () => {
    expect(isSingleHanQuery('平')).toBe(true)
    expect(isSingleHanQuery('𠀀')).toBe(true)
    expect(isSingleHanQuery('豈')).toBe(true)
    expect(isSingleHanQuery('\u{323B0}')).toBe(true)
    expect(isSingleHanQuery('kangxi')).toBe(false)
    expect(isSingleHanQuery('平商')).toBe(false)
    expect(isSingleHanQuery('')).toBe(false)
    expect(parseTraceInput('東')).toBe('東')
    expect(parseTraceInput('U+6771')).toBe('東')
    expect(parseTraceInput('u+20000')).toBe('𠀀')
    expect(parseTraceInput('323b0')).toBe('\u{323B0}')
    expect(parseTraceInput('U+2FFFE')).toBe('')
    expect(parseTraceInput('2FFFF')).toBe('')
    expect(parseTraceInput('kangxi')).toBe('')
    expect(charShardKey('平')).toBe('bc')
    expect(charShardKey('𠀀')).toBe('400')
    expect(CORPUS_SOURCE_BY_BOOK.yyp).toBe('hdic')
    expect(CORPUS_SOURCE_BY_BOOK.kangxi).toBe('kanripo')
    expect(FEATURED_TRACE_CHARS.length).toBeGreaterThanOrEqual(18)
    expect(new Set(FEATURED_TRACE_CHARS).size).toBe(FEATURED_TRACE_CHARS.length)
    expect(FEATURED_TRACE_CHARS.every(ch => isSingleHanQuery(ch))).toBe(true)
    expect(FEATURED_TRACE_CHARS).toContain('萬')
    expect(FEATURED_TRACE_CHARS).toContain('扁')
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
    expect(trace.cutBookCount).toBe(0)
  })

  test('parses Glyph Atlas _ga cut tuples, clamps relBox, and includes scan-only books chronologically', () => {
    const headA = '9'.repeat(64)
    const ctxA = 'a'.repeat(64)
    const headB = 'b'.repeat(64)
    const ctxB = 'c'.repeat(64)

    expect(glyphAtlasCharUrl('平')).toBe('https://glyphatlas.org/character/U+5E73')
    expect(glyphAtlasMediaUrl(headA)).toBe(`https://glyphatlas.org/atlas/media/${headA}.webp`)
    expect(glyphAtlasMediaUrl('not-a-hash')).toBe('')

    const parsed = parseRawCuts([
      [headA, ctxA, 'wang3-gugong', [0.5, 0.4, 0.2, 0.1]],
      ['bad', ctxA, 'wang3-gugong'],
      [headB, ctxB, 'zihui-hyl', [-0.2, 0.9, 0.5, 0.5]],
    ])
    expect(parsed.length).toBe(2)
    expect(parsed[0].edition).toBe('唐寫本（故宮博物院）')
    expect(parsed[0].relBox).toEqual([0.5, 0.4, 0.2, 0.1])
    expect(parsed[1].relBox).toEqual([0, 0.9, 0.3, 0.1])

    const trace = buildCharacterTrace('平', {
      shuowen: [['卷5上・亏部', '語平舒也。']],
      _ga: {
        wang3: [[headA, ctxA, 'wang3-gugong', [0.5, 0.4, 0.2, 0.1]]],
        zihui: [
          [headB, ctxB, 'zihui-hyl', [0.4, 0.3, 0.15, 0.12]],
          [headA, ctxA, 'zihui-edo', [0.3, 0.2, 0.14, 0.14]],
        ],
      },
    }, graph)

    expect(trace.cutBookCount).toBe(2)
    expect(trace.totalCuts).toBe(3)
    expect(trace.witnesses.map(w => w.book.id)).toEqual(['shuowen', 'wang3', 'zihui'])
    expect(trace.witnesses[2].entries.length).toBe(0)
    expect(trace.witnesses[2].editionCount).toBe(2)
    expect(trace.witnesses[2].cuts[0].headUrl).toBe(`https://glyphatlas.org/atlas/media/${headB}.webp`)
    expect(trace.witnesses[2].cuts[0].contextUrl).toBe(`https://glyphatlas.org/atlas/media/${ctxB}.webp`)
  })

  test('connects attested and scan-only witnesses with editorial lineage without polluting citation matrix', () => {
    const head = '9'.repeat(64)
    const ctx = 'a'.repeat(64)
    const trace = buildCharacterTrace('東', {
      shuowen: [['卷六上・木部', '動也。從木。官溥說：從日在木中。']],
      guangyun: [['東', '德紅切：春方也說文曰動也']],
      jiyun: [['卷一', '都籠切許慎説文動也']],
      leipian: [['卷十七', '得紅切文一']],
      yunhui: [['卷一', '德紅切說文動也']],
      'hongwu-zhengyun': [['卷一', '都籠切說文動也']],
      kangxi: [['卷十四', '唐韻正韻徳紅切集韻都籠切說文動也']],
      _ga: {
        zihui: [[head, ctx, 'zihui-hyl', [0.4, 0.3, 0.15, 0.12]]],
        zhengzitong: [[head, ctx, 'zzt-nlc', [0.4, 0.3, 0.15, 0.12]]],
      },
    }, graph)

    expect(trace.edges.some(e => e.cited === 'guangyun' && e.citing === 'jiyun' && e.kind === 'base' && e.tier === 'bibliographic')).toBe(true)
    expect(trace.edges.some(e => e.cited === 'jiyun' && e.citing === 'leipian' && e.kind === 'base')).toBe(true)
    expect(trace.edges.some(e => e.cited === 'hongwu-zhengyun' && e.citing === 'zihui' && e.kind === 'base' && e.sourceId === 'zihui-fanli')).toBe(true)
    expect(trace.edges.some(e => e.cited === 'shuowen' && e.citing === 'zihui' && e.kind === 'derived' && e.sourceId === 'zihui-fanli')).toBe(true)
    expect(trace.edges.some(e => e.cited === 'yunhui' && e.citing === 'zihui' && e.kind === 'derived' && e.sourceId === 'zihui-fanli')).toBe(true)
    expect(trace.edges.some(e => e.cited === 'zihui' && e.citing === 'zhengzitong' && e.kind === 'base')).toBe(true)
    expect(trace.edges.some(e => e.cited === 'zhengzitong' && e.citing === 'kangxi' && e.kind === 'base')).toBe(true)
    // Scan-only books joined by lineage appear in the DAG nodes.
    expect(trace.books.some(b => b.id === 'zihui')).toBe(true)
    expect(trace.books.some(b => b.id === 'zhengzitong')).toBe(true)
    // Citation matrix stays strictly scoped to character-attested corpus citations.
    expect(trace.citingIds).not.toContain('leipian')
    expect(trace.citedIds).not.toContain('zihui')
  })
})
