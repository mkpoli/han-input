// Pure per-character cross-dictionary quotation analysis: inline citation spans,
// verbatim Shuowen Jiezi (100 CE) phrase echoes, and per-character DAG/matrix assembly.

/**
 * @typedef {import('./dictionary-graph.js').DictionaryGraph} DictionaryGraph
 * @typedef {import('./dictionary-graph.js').GraphBook} GraphBook
 * @typedef {import('./dictionary-graph.js').GraphEdge} GraphEdge
 *
 * @typedef {[string, string] | [string, string, string]} RawCharEntry
 * @typedef {[number, number, number, number]} RelBox
 * @typedef {[string, string, string] | [string, string, string, RelBox]} RawGlyphCut
 * @typedef {Record<string, RawCharEntry[] | Record<string, RawGlyphCut[]>>} RawCharPayload
 * @typedef {{ headUrl: string, contextUrl: string, editionCode: string, edition: string, relBox: RelBox | null }} GlyphCut
 * @typedef {{ start: number, end: number, target: string, raw: string }} CitationSpan
 * @typedef {{ start: number, end: number, phrase: string }} EchoSpan
 * @typedef {{ text: string, kind: 'plain' | 'cite' | 'echo', target?: string }} GlossSegment
 * @typedef {{ loc: string, text: string, alignTarget?: string, alignLabel?: string, cites: CitationSpan[], echoes: EchoSpan[] }} TraceEntry
 * @typedef {{ book: GraphBook, entries: TraceEntry[], cuts: GlyphCut[], editionCount: number }} TraceWitness
 * @typedef {{
 *   char: string,
 *   code: string,
 *   books: GraphBook[],
 *   attestedIds: Set<string>,
 *   edges: GraphEdge[],
 *   witnesses: TraceWitness[],
 *   citingIds: string[],
 *   citedIds: string[],
 *   shuowenCore: string,
 *   echoBookCount: number,
 *   cutBookCount: number,
 *   totalCuts: number,
 *   totalEntries: number,
 * }} CharacterTrace
 */

export const GLYPH_ATLAS_ORIGIN = 'https://glyphatlas.org'
export const GLYPH_ATLAS_MEDIA_BASE = `${GLYPH_ATLAS_ORIGIN}/atlas/media/`

/** Human-readable edition labels for compact Glyph Atlas edition codes stored in per-char shards. @type {Record<string, string>} */
export const GLYPH_ATLAS_EDITIONS = {
  'wang3-gugong': '唐寫本（故宮博物院）',
  'ganlu-ndl': '刻本（國立國會圖書館）',
  'lk-song': '宋刻本（中國國圖）',
  'lk-koten': '續古逸叢書影宋本（NDL）',
  'lk-goryeo': '高麗本（國立國會圖書館）',
  'gy-song': '宋刊本（國立國會圖書館）',
  'gy-jusong': '宋乾道五年鉅宋刻本（上圖）',
  'gy-naj': '宋乾道五年刻本（內閣文庫）',
  'gy-ioc': '澤存堂本（東大東文研）',
  'gy-photo': '澤存堂本（韻典網）',
  'yp-yuan': '元延祐二年圓沙書院刊本',
  'yp-ming': '明宣德六年清江書堂刊本',
  'jy-song': '宋刻本（中國國圖）',
  'jy-tyg': '清影宋抄本（天一閣）',
  'jy-qing': '清康熙揚州使院刊本（臺北國圖）',
  'jy-wul': '清康熙揚州使院刊本（早大）',
  'lp-zhsy': '汲古閣影宋抄本（中國國圖）',
  'lp-qing': '清康熙揚州詩局刊本（天津圖）',
  'lp-gx': '清光緒川東官舍刻本（國圖）',
  'yp-jin': '金刻本（中國國圖）',
  'wyjy-jin': '金崇慶元年荊珍刻本（1212）',
  'wyjy-yuan': '元前至元琴臺張仁刊本',
  'wyjy-ming': '明成化金臺大隆福寺刊本',
  'yh-zhsy': '元刻本（中國國圖）',
  'yh-ncl': '明覆元刊本（臺北國圖）',
  'hongwu-c': '明刻影印本',
  'zihui-hyl': '明萬曆刊本（哈佛燕京）',
  'zihui-naj': '明刊清印本（內閣文庫）',
  'zihui-edo': '天明七年和刻本（內閣文庫）',
  'zzt-nlc': '清畏堂康熙刻本（中國國圖）',
  'zzt-hyl': '清畏堂康熙刻本（哈佛燕京）',
  'zzt-naj': '清白鹿書院刊本（內閣文庫）',
  'zihuibu-hyl': '清康熙五年刊本（哈佛燕京）',
  'kx-wul': '清道光五雲堂重刊本（早大）',
  'kx-nlk': '清刻四十冊本（韓國國圖）',
  'kx-nlk2': '清刻附篆文本（韓國國圖）',
}

const MEDIA_SHA_RE = /^[0-9a-f]{64}$/

/** @param {string} sha */
export function glyphAtlasMediaUrl(sha) {
  return MEDIA_SHA_RE.test(sha) ? `${GLYPH_ATLAS_MEDIA_BASE}${sha}.webp` : ''
}

/** @param {string} char */
export function glyphAtlasCharUrl(char) {
  const cp = char.codePointAt(0)
  return cp === undefined ? GLYPH_ATLAS_ORIGIN : `${GLYPH_ATLAS_ORIGIN}/character/U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
}

/**
 * Parse raw `_ga` cut tuples for one book into normalized `GlyphCut` descriptors.
 * @param {RawGlyphCut[] | undefined} list
 * @returns {GlyphCut[]}
 */
export function parseRawCuts(list) {
  if (!Array.isArray(list)) return []
  /** @type {GlyphCut[]} */
  const out = []
  for (const item of list) {
    if (!Array.isArray(item) || item.length < 3) continue
    const [headSha, ctxSha, edCode, rawBox] = item
    const headUrl = typeof headSha === 'string' ? glyphAtlasMediaUrl(headSha) : ''
    if (!headUrl) continue
    const contextUrl = typeof ctxSha === 'string' ? glyphAtlasMediaUrl(ctxSha) : ''
    /** @type {RelBox | null} */
    let relBox = null
    if (contextUrl && Array.isArray(rawBox) && rawBox.length === 4 && rawBox.every(n => typeof n === 'number' && Number.isFinite(n))) {
      const [bx, by, bw, bh] = rawBox
      if (bw > 0 && bh > 0) {
        const x1 = Math.max(0, Math.min(1, bx))
        const y1 = Math.max(0, Math.min(1, by))
        const x2 = Math.max(0, Math.min(1, bx + bw))
        const y2 = Math.max(0, Math.min(1, by + bh))
        const rx = Math.round(x1 * 10000) / 10000
        const ry = Math.round(y1 * 10000) / 10000
        const rw = Math.round((x2 - x1) * 10000) / 10000
        const rh = Math.round((y2 - y1) * 10000) / 10000
        if (rw > 0 && rh > 0) relBox = [rx, ry, rw, rh]
      }
    }
    const code = typeof edCode === 'string' ? edCode : ''
    out.push({
      headUrl,
      contextUrl,
      editionCode: code,
      edition: GLYPH_ATLAS_EDITIONS[code] ?? code,
      relBox,
    })
  }
  return out
}

/** @type {Record<string, string>} */
const CITED_TITLE_TO_ID = {
  說文: 'shuowen', 説文: 'shuowen', 说文: 'shuowen', 說文解字: 'shuowen', 説文解字: 'shuowen',
  爾雅: 'erya', 尔雅: 'erya', 尓雅: 'erya',
  方言: 'fangyan',
  釋名: 'shiming', 释名: 'shiming',
  廣雅: 'guangya', 广雅: 'guangya', 博雅: 'guangya',
  蒼頡篇: 'cangjiepian', 倉頡篇: 'cangjiepian', 苍颉篇: 'cangjiepian',
  三蒼: 'sancang', 三倉: 'sancang', 三仓: 'sancang',
  埤蒼: 'picang', 埤倉: 'picang', 埤仓: 'picang',
  聲類: 'shenglei', 声类: 'shenglei',
  字林: 'zilin',
  字書: 'zishu', 字书: 'zishu',
  玉篇: 'yupian-tradition',
  切韻: 'qieyun', 切韵: 'qieyun',
  唐韻: 'tangyun', 唐韵: 'tangyun',
  廣韻: 'guangyun', 广韵: 'guangyun',
  韻: 'guangyun',
  集韻: 'jiyun', 集韵: 'jiyun',
  類篇: 'leipian', 类篇: 'leipian',
  干祿字書: 'ganlu', 干禄字書: 'ganlu',
  龍龕: 'longkan', 龙龛: 'longkan', 龍龕手鏡: 'longkan', 龍龕手鑑: 'longkan',
  五音集韻: 'wuyin-jixun',
  五音篇海: 'wuyin-pianhai', 四聲篇海: 'wuyin-pianhai', 篇海: 'wuyin-pianhai',
  韻會: 'yunhui', 韻㑹: 'yunhui', 古今韻會: 'yunhui', 古今韻㑹: 'yunhui', 古今韻會舉要: 'yunhui',
  洪武正韻: 'hongwu-zhengyun', 正韻: 'hongwu-zhengyun',
  海篇: 'haipian-tradition',
  篇海類編: 'hp-pianhai-leibian',
  字彙補: 'zihuibu', 字彚補: 'zihuibu', 字彙𥙷: 'zihuibu', 字彚𥙷: 'zihuibu',
  字彙: 'zihui', 字彚: 'zihui',
  正字通: 'zhengzitong',
}

/** Exact corpus source ID for each of the 16 open classical dictionary corpora. @type {Record<string, string>} */
export const CORPUS_SOURCE_BY_BOOK = {
  shuowen: 'qingque',
  yyp: 'hdic',
  wang3: 'tshet-uinh',
  ktb: 'hdic',
  tsj: 'hdic',
  longkan: 'qingque',
  guangyun: 'tshet-uinh',
  syp: 'hdic',
  krm: 'krm',
  'xinxiu-yupian': 'qingque',
  jiyun: 'kanripo',
  leipian: 'kanripo',
  'wuyin-jixun': 'kanripo',
  yunhui: 'kanripo',
  'hongwu-zhengyun': 'kanripo',
  kangxi: 'kanripo',
}

const BRACKETED_BOOKS = new Set(['shuowen', 'yyp', 'longkan', 'syp', 'xinxiu-yupian'])

const UNPUNCT_TERMS = Object.keys(CITED_TITLE_TO_ID)
  .filter(k => [...k].length >= 2)
  .sort((a, b) => [...b].length - [...a].length)

/** @param {string} term */
const escRe = term => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** @param {string} term */
const termPat = term => (term === '切韻' || term === '切韵' ? `${escRe(term)}(?![會㑹会補补𥙷圖图指畧略])` : escRe(term))

const BOOK_BRACKET_RE = /《([^《》]{1,18})》/gu
const UNPUNCT_RE = new RegExp(UNPUNCT_TERMS.map(termPat).join('|'), 'gu')
const EXPLICIT_UNPUNCT_RE = new RegExp(`(${UNPUNCT_TERMS.map(termPat).join('|')})[：:曰云]`, 'gu')
const CJK_CHAR_RE = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{2ee5f}\u{2f800}-\u{2fa1f}\u{30000}-\u{3347f}]/u
const SINGLE_HAN_RE = /^[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u{20000}-\u{2ee5f}\u{2f800}-\u{2fa1f}\u{30000}-\u{3347f}]$/u
const CODEPOINT_RE = /^(?:u\+)?([0-9a-f]{4,5})$/i
const ECHO_PUNCT_RE = /[，。、；：「」『』（）\s]/u

/** Featured characters with verified multi-edition Glyph Atlas scans and deep classical corpus coverage (100–1716 CE). */
export const FEATURED_TRACE_CHARS = /** @type {const} */ ([
  '平', '商', '器', '密', '厚', '厲', '厭',
  '扁', '湛', '陶', '萬', '書',
  '東', '江', '企', '龍', '口', '一',
])

/** True when a route query string names a single CJK ideograph to trace. @param {string} q */
export const isSingleHanQuery = q => SINGLE_HAN_RE.test((q ?? '').trim())

/**
 * Parse a user trace input containing either a Han character or a Unicode code point (`U+6771`, `20000`).
 * @param {string} input
 * @returns {string} single Han character, or empty string if invalid
 */
export function parseTraceInput(input) {
  const trimmed = (input ?? '').trim()
  if (!trimmed) return ''
  const cpMatch = trimmed.match(CODEPOINT_RE)
  if (cpMatch) {
    const code = Number.parseInt(cpMatch[1], 16)
    if (code <= 0x10FFFF) {
      const ch = String.fromCodePoint(code)
      if (SINGLE_HAN_RE.test(ch)) return ch
    }
  }
  const first = [...trimmed][0] ?? ''
  return SINGLE_HAN_RE.test(first) ? first : ''
}

/** Gzip shard key (`hex(codepoint >> 7)`) shared with `scripts/build_dictionary_graph.py`. @param {string} char */
export function charShardKey(char) {
  const cp = char.codePointAt(0)
  return cp === undefined ? '' : (cp >> 7).toString(16)
}

/**
 * Convert UTF-16 code-unit index in `str` to Unicode code-point index so Plane-2+ characters align cleanly.
 * @param {string} str
 * @returns {number[]} map from UTF-16 index to code-point index (length = str.length + 1)
 */
function buildCodeUnitToCpMap(str) {
  const map = new Array(str.length + 1).fill(0)
  let cp = 0
  for (let i = 0; i < str.length; ) {
    const code = str.codePointAt(i) ?? 0
    const step = code > 0xFFFF ? 2 : 1
    map[i] = cp
    if (step === 2) map[i + 1] = cp
    i += step
    cp += 1
  }
  map[str.length] = cp
  return map
}

/**
 * Find explicit cited-dictionary spans in one gloss using code-point coordinates.
 * @param {string} bookId
 * @param {string} text
 * @param {Map<string, number | undefined>} bookYears
 * @returns {CitationSpan[]}
 */
export function findCitations(bookId, text, bookYears) {
  const citingYear = bookYears.get(bookId)
  const cu2cp = buildCodeUnitToCpMap(text)
  /** @type {CitationSpan[]} */
  const spans = []

  /** @param {string} raw @param {number} cuStart @param {number} cuEnd @param {string} display */
  const accept = (raw, cuStart, cuEnd, display) => {
    const target = CITED_TITLE_TO_ID[raw.trim()]
    if (!target || target === bookId) return
    const citedYear = bookYears.get(target)
    if (citingYear !== undefined && citedYear !== undefined && citedYear >= citingYear) return
    const start = cu2cp[cuStart]
    const end = cu2cp[cuEnd]
    if (spans.some(s => !(end <= s.start || start >= s.end))) return
    spans.push({ start, end, target, raw: display })
  }

  if (BRACKETED_BOOKS.has(bookId)) {
    for (const m of text.matchAll(BOOK_BRACKET_RE)) {
      if (m.index !== undefined) accept(m[1], m.index, m.index + m[0].length, m[0])
    }
    for (const m of text.matchAll(EXPLICIT_UNPUNCT_RE)) {
      if (m.index !== undefined) accept(m[1], m.index, m.index + m[1].length, m[1])
    }
  } else {
    for (const m of text.matchAll(UNPUNCT_RE)) {
      if (m.index !== undefined) accept(m[0], m.index, m.index + m[0].length, m[0])
    }
  }

  spans.sort((a, b) => a.start - b.start)
  return spans
}

const MAX_ECHO_SCAN_CPS = 1200

/**
 * Detect verbatim phrases (>= 4 CJK characters) shared with Shuowen Jiezi (100 CE) in code-point coordinates.
 * Normalizes punctuation on both sides while preserving exact offsets in the original text.
 * @param {string} text
 * @param {string} shuowenCore
 * @returns {EchoSpan[]}
 */
export function findShuowenEchoes(text, shuowenCore) {
  if (!shuowenCore) return []
  const swCps = [...shuowenCore].filter(ch => !ECHO_PUNCT_RE.test(ch))
  if (swCps.length < 4) return []

  const origCps = [...text].slice(0, MAX_ECHO_SCAN_CPS)
  /** @type {string[]} */
  const normCps = []
  /** @type {number[]} */
  const normToOrig = []
  for (let idx = 0; idx < origCps.length; idx++) {
    if (!ECHO_PUNCT_RE.test(origCps[idx])) {
      normCps.push(origCps[idx])
      normToOrig.push(idx)
    }
  }
  const used = new Array(normCps.length).fill(false)
  /** @type {EchoSpan[]} */
  const echoes = []
  const maxLen = Math.min(18, swCps.length)

  for (let len = maxLen; len >= 4; len--) {
    for (let i = 0; i <= swCps.length - len; i++) {
      const subCps = swCps.slice(i, i + len)
      let cjkCount = 0
      for (const ch of subCps) if (CJK_CHAR_RE.test(ch)) cjkCount++
      if (cjkCount < 4) continue
      for (let p = 0; p <= normCps.length - len; p++) {
        let match = true
        for (let k = 0; k < len; k++) {
          if (used[p + k] || normCps[p + k] !== subCps[k]) { match = false; break }
        }
        if (match) {
          for (let k = 0; k < len; k++) used[p + k] = true
          const origStart = normToOrig[p]
          const origEnd = normToOrig[p + len - 1] + 1
          echoes.push({ start: origStart, end: origEnd, phrase: origCps.slice(origStart, origEnd).join('') })
        }
      }
    }
  }

  echoes.sort((a, b) => a.start - b.start)
  return echoes
}

/**
 * Partition a gloss into ordered non-overlapping plain / citation / Shuowen-echo segments.
 * Citations take precedence over overlapping echo spans.
 * @param {string} text
 * @param {CitationSpan[]} cites
 * @param {EchoSpan[]} echoes
 * @returns {GlossSegment[]}
 */
export function glossSegments(text, cites, echoes) {
  const cps = [...text]
  /** @type {{ start: number, end: number, kind: 'cite' | 'echo', target?: string }[]} */
  const marks = cites.map(c => ({ start: c.start, end: c.end, kind: 'cite', target: c.target }))
  for (const e of echoes) {
    if (!marks.some(m => !(e.end <= m.start || e.start >= m.end))) {
      marks.push({ start: e.start, end: e.end, kind: 'echo' })
    }
  }
  marks.sort((a, b) => a.start - b.start)

  /** @type {GlossSegment[]} */
  const segments = []
  let pos = 0
  for (const m of marks) {
    if (m.start < pos) continue
    if (m.start > pos) segments.push({ text: cps.slice(pos, m.start).join(''), kind: 'plain' })
    segments.push({ text: cps.slice(m.start, m.end).join(''), kind: m.kind, target: m.target })
    pos = m.end
  }
  if (pos < cps.length) segments.push({ text: cps.slice(pos).join(''), kind: 'plain' })
  return segments
}

/**
 * Assemble the complete per-character cross-dictionary trace from raw shard entries + graph metadata.
 * @param {string} char
 * @param {RawCharPayload} rawByBook
 * @param {DictionaryGraph} graph
 * @returns {CharacterTrace}
 */
export function buildCharacterTrace(char, rawByBook, graph) {
  const bookById = new Map(graph.books.map(b => [b.id, b]))
  const bookYears = new Map(graph.books.map(b => [b.id, b.year]))

  const rawGa = rawByBook._ga && !Array.isArray(rawByBook._ga) ? rawByBook._ga : null
  const swRaw = rawByBook.shuowen
  const swEntries = Array.isArray(swRaw) ? swRaw : []
  const swCore = swEntries.length
    ? (swEntries[0][1] ?? '').split('〔')[0].replace(/[，。、；：「」『』（）\s]/g, '')
    : ''

  /** @type {Set<string>} */
  const attestedIds = new Set()
  /** @type {Set<string>} */
  const involvedIds = new Set()
  /** @type {GraphEdge[]} */
  const edges = []
  /** @type {Set<string>} */
  const edgeSeen = new Set()
  /** @type {TraceWitness[]} */
  const witnesses = []
  let totalEntries = 0
  let totalCuts = 0

  const orderedBooks = [...graph.books].sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id.localeCompare(b.id))
  for (const book of orderedBooks) {
    const maybeList = rawByBook[book.id]
    const rawList = Array.isArray(maybeList) ? maybeList : []
    const cuts = parseRawCuts(rawGa?.[book.id])
    if (!rawList.length && !cuts.length) continue
    attestedIds.add(book.id)
    if (rawList.length) involvedIds.add(book.id)
    /** @type {TraceEntry[]} */
    const entries = []

    for (const raw of rawList) {
      const [loc, text, alignRaw] = raw
      const cites = findCitations(book.id, text, bookYears)
      const echoes = book.id === 'shuowen' ? [] : findShuowenEchoes(text, swCore)
      /** @type {TraceEntry} */
      const entry = { loc, text, cites, echoes }

      if (alignRaw && alignRaw.includes(':')) {
        const idx = alignRaw.indexOf(':')
        const alignTarget = alignRaw.slice(0, idx)
        const alignLabel = alignRaw.slice(idx + 1)
        if (bookById.has(alignTarget)) {
          entry.alignTarget = alignTarget
          entry.alignLabel = alignLabel
          const yA = bookYears.get(book.id) ?? 9999
          const yB = bookYears.get(alignTarget) ?? 9999
          const [cited, citing] = yA < yB ? [book.id, alignTarget] : [alignTarget, book.id]
          const k = `${citing}<-${cited}:aligned`
          if (!edgeSeen.has(k)) {
            edgeSeen.add(k)
            edges.push({ citing, cited, kind: 'aligned', tier: 'corpus', sourceId: 'hdic', note: alignLabel })
            involvedIds.add(alignTarget)
          }
        }
      }

      for (const c of cites) {
        if (!bookById.has(c.target)) continue
        const k = `${book.id}<-${c.target}:quotes`
        if (!edgeSeen.has(k)) {
          edgeSeen.add(k)
          edges.push({
            citing: book.id,
            cited: c.target,
            kind: 'quotes',
            tier: 'corpus',
            sourceId: CORPUS_SOURCE_BY_BOOK[book.id] ?? 'kanripo',
            note: c.raw,
          })
          involvedIds.add(c.target)
        }
      }

      entries.push(entry)
      totalEntries += 1
    }

    totalCuts += cuts.length
    const editionCount = new Set(cuts.map(c => c.editionCode).filter(Boolean)).size
    witnesses.push({ book, entries, cuts, editionCount })
  }

  // Connect attested books (including scan-only witnesses) with attested book-level editorial
  // lineage (`base` / `derived`) from the master graph, without duplicating direct corpus edges.
  const pairSeen = new Set(edges.map(e => `${e.citing}<-${e.cited}`))
  const candidateIds = new Set([...involvedIds, ...attestedIds])
  for (const ge of graph.edges) {
    if (ge.kind !== 'base' && ge.kind !== 'derived') continue
    if (!candidateIds.has(ge.cited) || !candidateIds.has(ge.citing)) continue
    const pairKey = `${ge.citing}<-${ge.cited}`
    if (pairSeen.has(pairKey)) continue
    const k = `${pairKey}:${ge.kind}`
    if (edgeSeen.has(k)) continue
    edgeSeen.add(k)
    pairSeen.add(pairKey)
    edges.push({
      citing: ge.citing,
      cited: ge.cited,
      kind: ge.kind,
      tier: 'bibliographic',
      sourceId: ge.sourceId,
      note: ge.note,
    })
    involvedIds.add(ge.cited)
    involvedIds.add(ge.citing)
  }

  const books = [...involvedIds]
    .map(id => bookById.get(id))
    .filter(/** @returns {b is GraphBook} */ b => Boolean(b))
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id.localeCompare(b.id))

  // Citation matrix tracks character-attested corpus edges (`quotes` / `aligned`), keeping
  // bibliographic editorial lineage separate from character-level quotation claims.
  const corpusEdges = edges.filter(e => e.tier === 'corpus')
  const citingIds = [...new Set(corpusEdges.map(e => e.citing))]
    .sort((a, b) => (bookYears.get(a) ?? 9999) - (bookYears.get(b) ?? 9999) || a.localeCompare(b))
  const citedIds = [...new Set(corpusEdges.map(e => e.cited))]
    .sort((a, b) => (bookYears.get(a) ?? 9999) - (bookYears.get(b) ?? 9999) || a.localeCompare(b))

  const echoBookCount = witnesses.filter(w => w.book.id !== 'shuowen' && w.entries.some(e => e.echoes.length > 0)).length
  const cutBookCount = witnesses.filter(w => w.cuts.length > 0).length
  const cp = char.codePointAt(0) ?? 0

  return {
    char,
    code: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
    books,
    attestedIds,
    edges,
    witnesses,
    citingIds,
    citedIds,
    shuowenCore: swCore,
    echoBookCount,
    cutBookCount,
    totalCuts,
    totalEntries,
  }
}
