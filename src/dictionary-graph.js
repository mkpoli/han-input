// Pure filtering, neighborhood extraction, and deterministic chronological DAG layout for the
// dictionary quotation graph (`data/dictionary-graph.json`).

/**
 * @typedef {'quotes' | 'base' | 'aligned' | 'derived'} EdgeKind
 * @typedef {'corpus' | 'bibliographic'} EdgeTier
 * @typedef {'early' | 'japan' | 'song-liao-jin' | 'haipian' | 'ming-qing' | 'modern' | 'sawndip'} BookFamily
 * @typedef {'backbone' | 'corpus' | 'haipian' | 'sawndip' | 'all'} GraphView
 *
 * @typedef {{ id: string, title: string, author?: string, year?: number, licence?: string, url: string, note?: string }} GraphSource
 * @typedef {{ id: string, title: string, alt?: string[], year?: number, period: string, family: BookFamily, subfamily?: string, author?: string, entries?: number }} GraphBook
 * @typedef {{ char: string, quote: string, loc?: string }} QuotationSample
 * @typedef {{ citing: string, cited: string, kind: EdgeKind, tier: EdgeTier, count?: number, sourceId: string, page?: string, note?: string, samples?: QuotationSample[] }} GraphEdge
 * @typedef {{ sources: GraphSource[], books: GraphBook[], edges: GraphEdge[] }} DictionaryGraph
 *
 * @typedef {{ book: GraphBook, x: number, y: number, w: number, h: number, col: number, inCount: number, outCount: number }} LayoutNode
 * @typedef {{ edge: GraphEdge, key: string, fromX: number, fromY: number, toX: number, toY: number, path: string, strokeWidth: number }} LayoutEdge
 * @typedef {{ col: number, x: number, w: number, minYear: number | null, maxYear: number | null }} LayoutColumn
 */

export const VIEWS = /** @type {const} */ (['backbone', 'corpus', 'haipian', 'sawndip', 'all'])
export const FAMILIES = /** @type {const} */ (['early', 'japan', 'song-liao-jin', 'haipian', 'ming-qing', 'modern', 'sawndip'])

/** Stable key identifying one directed edge. @param {GraphEdge} edge */
export const edgeKey = edge => `${edge.citing}<-${edge.cited}:${edge.kind}:${edge.tier}`

/** Traditional-to-Simplified character fold covering every CJK title/author pair in the dataset. */
const T2S = {
  併: '并', 倉: '仓', 備: '备', 傳: '传', 儀: '仪', 儂: '侬', 刪: '删', 劉: '刘', 務: '务', 參: '参', 匯: '汇', 吳: '吴', 呂: '吕', 喬: '乔', 國: '国', 圖: '图', 壯: '壮', 塊: '块', 孫: '孙', 學: '学', 寧: '宁',
  嶽: '岳', 廣: '广', 慶: '庆', 張: '张', 強: '强', 彙: '汇', 彥: '彦', 復: '复', 從: '从', 佈: '布', 應: '应', 揚: '扬', 數: '数', 書: '书', 晉: '晋', 會: '会', 東: '东', 棟: '栋', 棲: '栖', 構: '构',
  樂: '乐', 樣: '样', 橋: '桥', 機: '机', 歐: '欧', 欽: '钦', 殘: '残', 湯: '汤', 準: '准', 漢: '汉', 爾: '尔', 獻: '献', 當: '当', 畢: '毕', 祿: '禄', 祕: '秘', 禮: '礼', 穩: '稳',
  稱: '称', 筆: '笔', 箋: '笺', 範: '范', 簡: '简', 統: '统', 經: '经', 編: '编', 緯: '纬', 繫: '系', 續: '续', 羣: '群', 義: '义', 聲: '声', 臺: '台', 蘇: '苏',
  舉: '举', 舊: '旧', 華: '华', 葉: '叶', 蒼: '苍', 蕭: '萧', 蘭: '兰', 眾: '众', 衛: '卫', 補: '补', 訂: '订', 訓: '训', 記: '记', 許: '许', 註: '注', 詁: '诂', 詞: '词', 詠: '咏', 詩: '诗', 訥: '讷', 詳: '详',
  語: '语', 說: '说', 諸: '诸', 讀: '读', 謬: '谬', 證: '证', 譯: '译', 譚: '谭', 貫: '贯', 費: '费', 賀: '贺', 賈: '贾', 贊: '赞', 趙: '赵', 跡: '迹', 車: '车', 軌: '轨', 轍: '辙', 辭: '辞', 農: '农', 選: '选', 遺: '遗',
  鄒: '邹', 鄭: '郑', 釋: '释', 釐: '厘', 鉉: '铉', 錄: '录', 鋟: '锓', 錫: '锡', 鍇: '锴', 鍵: '键', 鏡: '镜', 鐫: '镌', 鑑: '鉴', 長: '长', 開: '开', 閣: '阁',
  陳: '陈', 陸: '陆', 陽: '阳', 靜: '静', 韋: '韦', 韓: '韩', 韻: '韵', 順: '顺', 頡: '颉', 頭: '头', 題: '题',
  顏: '颜', 類: '类', 顧: '顾', 顯: '显', 馬: '马', 駿: '骏', 碼: '码', 鯖: '鲭', 鰲: '鳌', 鳳: '凤', 鵠: '鹄', 黃: '黄', 麽: '么',
  齊: '齐', 齋: '斋', 龍: '龙', 龕: '龛',
}

/** @param {string} text */
const foldScript = text => [...text.toLowerCase()].map(ch => T2S[/** @type {keyof typeof T2S} */ (ch)] ?? ch).join('')

/** @param {GraphBook} book @param {string} needle */
function matchesBook(book, needle) {
  if (!needle) return true
  const q = foldScript(needle)
  if (foldScript(book.title).includes(q) || book.id.toLowerCase().includes(q)) return true
  if (book.author && foldScript(book.author).includes(q)) return true
  if (book.period.toLowerCase().includes(q)) return true
  return (book.alt ?? []).some(name => foldScript(name).includes(q))
}

/**
 * Selects the visible subset of books and edges for a view, search query, tier filter, and optional ego-focus.
 * @param {DictionaryGraph} graph
 * @param {{ view?: GraphView, query?: string, focusId?: string | null, focusOnly?: boolean, tier?: 'all' | EdgeTier }} [options]
 * @returns {{ books: GraphBook[], edges: GraphEdge[] }}
 */
export function filterGraph(graph, options = {}) {
  const view = options.view ?? 'corpus'
  const tier = options.tier ?? 'all'
  const needle = (options.query ?? '').trim()
  const focusId = options.focusId ?? null
  const focusOnly = Boolean(options.focusOnly && focusId)

  const byId = new Map(graph.books.map(book => [book.id, book]))
  let edges = tier === 'all' ? graph.edges : graph.edges.filter(edge => edge.tier === tier)

  /** @type {Set<string>} */
  let keepBooks
  if (view === 'corpus') {
    edges = edges.filter(edge => edge.tier === 'corpus')
    keepBooks = new Set()
    for (const edge of edges) { keepBooks.add(edge.citing); keepBooks.add(edge.cited) }
  } else if (view === 'haipian') {
    const haipianIds = new Set(graph.books.filter(book => book.family === 'haipian').map(book => book.id))
    edges = edges.filter(edge => haipianIds.has(edge.citing) || haipianIds.has(edge.cited))
    keepBooks = new Set(haipianIds)
    for (const edge of edges) { keepBooks.add(edge.citing); keepBooks.add(edge.cited) }
  } else if (view === 'sawndip') {
    const sawndipIds = new Set(graph.books.filter(book => book.family === 'sawndip').map(book => book.id))
    edges = edges.filter(edge => sawndipIds.has(edge.citing) || sawndipIds.has(edge.cited))
    keepBooks = new Set(sawndipIds)
    for (const edge of edges) { keepBooks.add(edge.citing); keepBooks.add(edge.cited) }
  } else if (view === 'backbone') {
    keepBooks = new Set(
      graph.books
        .filter(book => book.family !== 'sawndip' && (book.family !== 'haipian' || book.id === 'hp-pianhai-leibian' || book.id === 'hp-xiangjiao-pianhai'))
        .map(book => book.id),
    )
    edges = edges.filter(edge => keepBooks.has(edge.citing) && keepBooks.has(edge.cited))
    const connected = new Set()
    for (const edge of edges) { connected.add(edge.citing); connected.add(edge.cited) }
    keepBooks = connected
  } else {
    keepBooks = new Set(graph.books.map(book => book.id))
    edges = edges.filter(edge => keepBooks.has(edge.citing) && keepBooks.has(edge.cited))
  }

  if (focusOnly && focusId && keepBooks.has(focusId)) {
    const egoEdges = edges.filter(edge => edge.citing === focusId || edge.cited === focusId)
    const egoBooks = new Set([focusId])
    for (const edge of egoEdges) { egoBooks.add(edge.citing); egoBooks.add(edge.cited) }
    edges = egoEdges
    keepBooks = egoBooks
  }

  if (needle) {
    const direct = new Set([...keepBooks].filter(id => {
      const book = byId.get(id)
      return book ? matchesBook(book, needle) : false
    }))
    const expanded = new Set(direct)
    const filteredEdges = edges.filter(edge => {
      if (direct.has(edge.citing) || direct.has(edge.cited)) {
        expanded.add(edge.citing)
        expanded.add(edge.cited)
        return true
      }
      return false
    })
    keepBooks = expanded
    edges = filteredEdges
  }

  const books = graph.books
    .filter(book => keepBooks.has(book.id))
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id.localeCompare(b.id))

  return { books, edges }
}

/**
 * Picks the narrowest view containing `bookId`, keeping `currentView` when it already includes the book.
 * @param {DictionaryGraph} graph
 * @param {string} bookId
 * @param {GraphView} [currentView]
 * @returns {GraphView}
 */
export function preferredViewForBook(graph, bookId, currentView = 'corpus') {
  if (!bookId) return currentView
  if (filterGraph(graph, { view: currentView }).books.some(book => book.id === bookId)) return currentView
  for (const candidate of /** @type {const} */ (['backbone', 'haipian', 'all'])) {
    if (candidate === currentView) continue
    if (filterGraph(graph, { view: candidate }).books.some(book => book.id === bookId)) return candidate
  }
  return currentView
}

/**
 * Direct upstream (works this book quotes/follows) and downstream (later works that quote/follow it).
 * @param {DictionaryGraph} graph
 * @param {string} bookId
 */
export function bookRelations(graph, bookId) {
  const byId = new Map(graph.books.map(book => [book.id, book]))
  /** @param {GraphEdge} a @param {GraphEdge} b */
  const rankUpstream = (a, b) =>
    (a.tier === 'corpus' ? 0 : 1) - (b.tier === 'corpus' ? 0 : 1)
    || (b.count ?? 0) - (a.count ?? 0)
    || ((byId.get(a.cited)?.year ?? 9999) - (byId.get(b.cited)?.year ?? 9999))
    || a.cited.localeCompare(b.cited)
    || a.kind.localeCompare(b.kind)

  const upstream = graph.edges
    .filter(edge => edge.citing === bookId && byId.has(edge.cited))
    .sort(rankUpstream)
    .map(edge => ({ edge, book: /** @type {GraphBook} */ (byId.get(edge.cited)) }))

  const downstream = graph.edges
    .filter(edge => edge.cited === bookId && byId.has(edge.citing))
    .sort((a, b) =>
      (a.tier === 'corpus' ? 0 : 1) - (b.tier === 'corpus' ? 0 : 1)
      || (b.count ?? 0) - (a.count ?? 0)
      || ((byId.get(a.citing)?.year ?? 9999) - (byId.get(b.citing)?.year ?? 9999))
      || a.citing.localeCompare(b.citing)
      || a.kind.localeCompare(b.kind),
    )
    .map(edge => ({ edge, book: /** @type {GraphBook} */ (byId.get(edge.citing)) }))

  return { upstream, downstream }
}

const NODE_W = 164
const NODE_H = 44
const COL_GAP = 84
const ROW_GAP = 18
const GROUP_GAP = 38
const PAD_X = 20
const PAD_TOP = 38
const PAD_BOTTOM = 20
const PARALLEL_EDGE_OFFSET = 6

/**
 * Assigns a vertical tradition band so distinct lexicographical traditions stay cleanly separated
 * inside shared columns (0: core Chinese, 1: Ming Haipian, 2: Japan & Joseon, 3: Sawndip).
 * @param {GraphBook | undefined} book
 */
function bandOf(book) {
  if (!book) return 0
  if (book.family === 'sawndip') return 3
  if (book.family === 'japan' || book.period === 'Joseon') return 2
  if (book.family === 'haipian') return 1
  return 0
}

/**
 * Assigns chronological left-to-right columns via topological longest-path + chronological alignment
 * + barycenter ordering. Flow runs from older (`cited`) on the left to newer (`citing`) on the right.
 * @param {GraphBook[]} books
 * @param {GraphEdge[]} edges
 * @param {{ nodeHeight?: (book: GraphBook) => number }} [options]
 * @returns {{ nodes: LayoutNode[], edges: LayoutEdge[], columns: LayoutColumn[], width: number, height: number }}
 */
export function layoutGraph(books, edges, options = {}) {
  if (!books.length) return { nodes: [], edges: [], columns: [], width: 0, height: 0 }

  const ids = new Set(books.map(book => book.id))
  const byId = new Map(books.map(book => [book.id, book]))
  /** @type {Map<string, Set<string>>} */
  const parents = new Map(books.map(book => [book.id, new Set()]))
  /** @type {Map<string, Set<string>>} */
  const children = new Map(books.map(book => [book.id, new Set()]))
  /** @type {Map<string, number>} */
  const inCount = new Map(books.map(book => [book.id, 0]))
  /** @type {Map<string, number>} */
  const outCount = new Map(books.map(book => [book.id, 0]))

  for (const edge of edges) {
    if (!ids.has(edge.cited) || !ids.has(edge.citing) || edge.cited === edge.citing) continue
    parents.get(edge.citing)?.add(edge.cited)
    children.get(edge.cited)?.add(edge.citing)
    inCount.set(edge.citing, (inCount.get(edge.citing) ?? 0) + 1)
    outCount.set(edge.cited, (outCount.get(edge.cited) ?? 0) + 1)
  }

  // Kahn's topological sort seeded chronologically so ties remain deterministic.
  /** @type {Map<string, number>} */
  const remaining = new Map(books.map(book => [book.id, parents.get(book.id)?.size ?? 0]))
  const ready = books
    .filter(book => (remaining.get(book.id) ?? 0) === 0)
    .sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || a.id.localeCompare(b.id))
    .map(book => book.id)

  /** @type {string[]} */
  const order = []
  /** @type {Map<string, number>} */
  const colOf = new Map()
  while (ready.length) {
    const id = /** @type {string} */ (ready.shift())
    order.push(id)
    let col = 0
    for (const parent of parents.get(id) ?? []) col = Math.max(col, (colOf.get(parent) ?? 0) + 1)
    colOf.set(id, col)
    const nexts = [...(children.get(id) ?? [])].sort((a, b) => (byId.get(a)?.year ?? 9999) - (byId.get(b)?.year ?? 9999))
    for (const child of nexts) {
      const left = (remaining.get(child) ?? 1) - 1
      remaining.set(child, left)
      if (left === 0) ready.push(child)
    }
  }
  // Defensive fallback if any cycle ever existed in custom data
  for (const book of books) {
    if (!colOf.has(book.id)) {
      colOf.set(book.id, 0)
      order.push(book.id)
    }
  }

  // Chronologically align columns in reverse topological order while strictly preserving col(cited) < col(citing).
  // This keeps later works with few upstream edges (e.g. 五音篇海 1208, 洪武正韻 1375, 龍龕手鏡 997) in their true era
  // instead of pulling them back into Column 0 alongside Han-era lexica.
  const rawMaxCol = Math.max(...colOf.values(), 0)
  const years = books.map(b => b.year).filter(/** @param {number | undefined} y @returns {y is number} */ y => typeof y === 'number')
  if (rawMaxCol >= 2 && years.length >= 2) {
    const minY = Math.min(...years)
    const maxY = Math.max(...years)
    const span = Math.max(1, maxY - minY)
    for (let i = order.length - 1; i >= 0; i--) {
      const id = order[i]
      const bookYear = byId.get(id)?.year
      if (bookYear === undefined) continue
      const lower = colOf.get(id) ?? 0
      const kids = [...(children.get(id) ?? [])]
      const upper = kids.length ? Math.min(...kids.map(k => (colOf.get(k) ?? rawMaxCol) - 1)) : rawMaxCol
      if (upper <= lower) continue
      const target = Math.round(((bookYear - minY) / span) * rawMaxCol)
      colOf.set(id, Math.max(lower, Math.min(upper, target)))
    }
  }

  // Compact any empty columns left by chronological shifts so there are no blank vertical gaps.
  const usedCols = [...new Set(colOf.values())].sort((a, b) => a - b)
  const colRemap = new Map(usedCols.map((c, idx) => [c, idx]))
  for (const [id, c] of colOf) colOf.set(id, colRemap.get(c) ?? 0)

  const maxCol = Math.max(...colOf.values(), 0)
  /** @type {string[][]} */
  const columns = Array.from({ length: maxCol + 1 }, () => [])
  for (const id of order) columns[colOf.get(id) ?? 0].push(id)

  // Initial sort per column: tradition band, then year, then id.
  for (const col of columns) {
    col.sort((a, b) => {
      const ba = byId.get(a), bb = byId.get(b)
      return bandOf(ba) - bandOf(bb) || (ba?.year ?? 9999) - (bb?.year ?? 9999) || (ba?.id ?? '').localeCompare(bb?.id ?? '')
    })
  }

  // Two-pass barycenter sweep (left-to-right then right-to-left) within each tradition band
  // to minimize edge crossings while keeping distinct traditions vertically separated.
  /** @type {Map<string, number>} */
  const rowIndex = new Map()
  const indexRows = () => {
    for (const col of columns) col.forEach((id, i) => rowIndex.set(id, i))
  }
  indexRows()
  for (let pass = 0; pass < 2; pass++) {
    for (let c = 1; c < columns.length; c++) {
      columns[c].sort((a, b) => {
        const ba = byId.get(a), bb = byId.get(b)
        const bandDiff = bandOf(ba) - bandOf(bb)
        if (bandDiff !== 0) return bandDiff
        const avg = (/** @type {string} */ id) => {
          const ps = [...(parents.get(id) ?? [])]
          return ps.length ? ps.reduce((sum, p) => sum + (rowIndex.get(p) ?? 0), 0) / ps.length : rowIndex.get(id) ?? 0
        }
        return avg(a) - avg(b) || ((ba?.year ?? 9999) - (bb?.year ?? 9999))
      })
      indexRows()
    }
    for (let c = columns.length - 2; c >= 0; c--) {
      columns[c].sort((a, b) => {
        const ba = byId.get(a), bb = byId.get(b)
        const bandDiff = bandOf(ba) - bandOf(bb)
        if (bandDiff !== 0) return bandDiff
        const avg = (/** @type {string} */ id) => {
          const cs = [...(children.get(id) ?? [])]
          return cs.length ? cs.reduce((sum, ch) => sum + (rowIndex.get(ch) ?? 0), 0) / cs.length : rowIndex.get(id) ?? 0
        }
        return avg(a) - avg(b) || ((ba?.year ?? 9999) - (bb?.year ?? 9999))
      })
      indexRows()
    }
  }

  /** @param {string} id */
  const heightOf = id => {
    const book = byId.get(id)
    const h = book && options.nodeHeight ? options.nodeHeight(book) : NODE_H
    return Number.isFinite(h) && h > 0 ? h : NODE_H
  }
  /** @param {string} prevId @param {string} nextId */
  const gapBetween = (prevId, nextId) => (bandOf(byId.get(prevId)) !== bandOf(byId.get(nextId)) ? GROUP_GAP : ROW_GAP)

  const colHeights = columns.map(col =>
    col.reduce((sum, id, idx) => sum + heightOf(id) + (idx > 0 ? gapBetween(col[idx - 1], id) : 0), 0),
  )
  const contentHeight = Math.max(...colHeights, NODE_H)
  let width = PAD_X * 2 + (maxCol + 1) * NODE_W + maxCol * COL_GAP
  const height = PAD_TOP + PAD_BOTTOM + contentHeight
  const maxBottom = PAD_TOP + contentHeight

  // Initial vertical placement: center each column vertically in the canvas.
  /** @type {Map<string, number>} */
  const yOf = new Map()
  columns.forEach((col, c) => {
    let cursorY = PAD_TOP + (contentHeight - colHeights[c]) / 2
    col.forEach((id, idx) => {
      if (idx > 0) cursorY += gapBetween(col[idx - 1], id)
      yOf.set(id, cursorY)
      cursorY += heightOf(id)
    })
  })

  // Relax vertical coordinates toward connected neighbors' vertical centers while strictly
  // preserving in-column order, ROW_GAP, and GROUP_GAP between tradition bands.
  /** @param {string[]} col @param {number[]} desired */
  const packColumn = (col, desired) => {
    const n = col.length
    if (!n) return
    const ys = desired.slice()
    ys[0] = Math.max(PAD_TOP, ys[0])
    for (let i = 1; i < n; i++) {
      const minY = ys[i - 1] + heightOf(col[i - 1]) + gapBetween(col[i - 1], col[i])
      if (ys[i] < minY) ys[i] = minY
    }
    const overflow = ys[n - 1] + heightOf(col[n - 1]) - maxBottom
    if (overflow > 0) {
      ys[n - 1] -= overflow
      for (let i = n - 2; i >= 0; i--) {
        const maxY = ys[i + 1] - gapBetween(col[i], col[i + 1]) - heightOf(col[i])
        if (ys[i] > maxY) ys[i] = maxY
      }
      if (ys[0] < PAD_TOP) {
        ys[0] = PAD_TOP
        for (let i = 1; i < n; i++) {
          const minY = ys[i - 1] + heightOf(col[i - 1]) + gapBetween(col[i - 1], col[i])
          if (ys[i] < minY) ys[i] = minY
        }
      }
    }
    for (let i = 0; i < n; i++) yOf.set(col[i], Math.round(ys[i]))
  }

  /** @param {string} id @param {'parents' | 'children'} dir */
  const targetTopFor = (id, dir) => {
    const primary = [...((dir === 'parents' ? parents : children).get(id) ?? [])]
    const fallback = [...((dir === 'parents' ? children : parents).get(id) ?? [])]
    const refs = primary.length ? primary : fallback
    const curY = yOf.get(id) ?? PAD_TOP
    if (!refs.length) return curY
    const avgCenter = refs.reduce((sum, ref) => sum + (yOf.get(ref) ?? PAD_TOP) + heightOf(ref) / 2, 0) / refs.length
    const idealTop = avgCenter - heightOf(id) / 2
    return curY + (idealTop - curY) * 0.65
  }

  for (let pass = 0; pass < 3; pass++) {
    for (let c = 1; c < columns.length; c++) {
      packColumn(columns[c], columns[c].map(id => targetTopFor(id, 'parents')))
    }
    for (let c = columns.length - 2; c >= 0; c--) {
      packColumn(columns[c], columns[c].map(id => targetTopFor(id, 'children')))
    }
  }

  /** @type {Map<string, LayoutNode>} */
  const nodeById = new Map()
  /** @type {Map<string, number>} */
  const nodeRow = new Map()
  /** @type {LayoutNode[]} */
  const nodes = []
  /** @type {LayoutColumn[]} */
  const layoutColumns = []
  columns.forEach((col, c) => {
    const x = PAD_X + c * (NODE_W + COL_GAP)
    const colYears = col
      .map(id => byId.get(id)?.year)
      .filter(/** @param {number | undefined} y @returns {y is number} */ y => typeof y === 'number')
    layoutColumns.push({
      col: c,
      x,
      w: NODE_W,
      minYear: colYears.length ? Math.min(...colYears) : null,
      maxYear: colYears.length ? Math.max(...colYears) : null,
    })
    col.forEach((id, r) => {
      const h = heightOf(id)
      const y = yOf.get(id) ?? PAD_TOP
      const node = {
        book: /** @type {GraphBook} */ (byId.get(id)),
        x,
        y,
        w: NODE_W,
        h,
        col: c,
        inCount: inCount.get(id) ?? 0,
        outCount: outCount.get(id) ?? 0,
      }
      nodeById.set(id, node)
      nodeRow.set(id, r)
      nodes.push(node)
    })
  })

  // Offset parallel edges sharing the same (cited, citing) pair so each relation remains distinct.
  /** @type {Map<string, GraphEdge[]>} */
  const pairGroups = new Map()
  for (const edge of edges) {
    const pairKey = `${edge.cited}->${edge.citing}`
    const group = pairGroups.get(pairKey) ?? []
    group.push(edge)
    pairGroups.set(pairKey, group)
  }

  /** @type {LayoutEdge[]} */
  const layoutEdges = []
  for (const edge of edges) {
    const from = nodeById.get(edge.cited)
    const to = nodeById.get(edge.citing)
    if (!from || !to) continue
    const group = pairGroups.get(`${edge.cited}->${edge.citing}`) ?? [edge]
    const slot = group.indexOf(edge) - (group.length - 1) / 2
    const dy = slot * PARALLEL_EDGE_OFFSET
    let fromX = from.x + from.w
    let fromY = from.y + from.h / 2 + dy
    let toX = to.x
    let toY = to.y + to.h / 2 + dy
    /** @type {string} */
    let path
    if (from.col === to.col) {
      const fromRow = nodeRow.get(edge.cited) ?? 0
      const toRow = nodeRow.get(edge.citing) ?? 0
      const rowDiff = toRow - fromRow
      if (Math.abs(rowDiff) === 1) {
        const dxSlot = slot * PARALLEL_EDGE_OFFSET
        fromX = from.x + from.w / 2 + dxSlot
        toX = to.x + to.w / 2 + dxSlot
        fromY = rowDiff > 0 ? from.y + from.h : from.y
        toY = rowDiff > 0 ? to.y : to.y + to.h
        path = `M ${fromX} ${fromY} L ${toX} ${toY}`
      } else {
        fromX = from.x + from.w
        toX = to.x + to.w
        const bow = Math.min(COL_GAP * 0.78, 22 + Math.max(0, Math.abs(rowDiff) - 1) * 7 + Math.abs(slot) * 6)
        path = `M ${fromX} ${fromY} C ${fromX + bow} ${fromY}, ${toX + bow} ${toY}, ${toX} ${toY}`
        width = Math.max(width, fromX + bow + 14)
      }
    } else if (from.col < to.col) {
      const dx = Math.max(36, Math.abs(toX - fromX) * 0.45)
      path = `M ${fromX} ${fromY} C ${fromX + dx} ${fromY}, ${toX - dx} ${toY}, ${toX} ${toY}`
    } else {
      fromX = from.x + from.w / 2
      fromY = from.y
      toX = to.x + to.w / 2
      toY = to.y
      path = `M ${fromX} ${fromY} C ${fromX} ${fromY - 40}, ${toX} ${toY - 40}, ${toX} ${toY}`
    }
    const strokeWidth = edge.count
      ? Math.min(4.2, 1.3 + Math.log10(edge.count + 1) * 0.72)
      : edge.kind === 'base' ? 2.2 : 1.4
    layoutEdges.push({ edge, key: edgeKey(edge), fromX, fromY, toX, toY, path, strokeWidth })
  }

  return { nodes, edges: layoutEdges, columns: layoutColumns, width, height }
}

/**
 * Computes clamped scroll offsets that center a laid-out node inside the graph scroll viewport.
 * @param {{ x: number, y: number, w: number, h: number }} node
 * @param {{ scale: number, viewportWidth: number, viewportHeight: number, contentWidth: number, contentHeight: number, paddingX?: number, paddingY?: number }} metrics
 * @returns {{ left: number, top: number }}
 */
export function scrollTargetForNode(node, { scale, viewportWidth, viewportHeight, contentWidth, contentHeight, paddingX = 0, paddingY = 0 }) {
  const centerX = paddingX + (node.x + node.w / 2) * scale
  const centerY = paddingY + (node.y + node.h / 2) * scale
  const maxLeft = Math.max(0, contentWidth - viewportWidth)
  const maxTop = Math.max(0, contentHeight - viewportHeight)
  return {
    left: Math.round(Math.min(maxLeft, Math.max(0, centerX - viewportWidth / 2))),
    top: Math.round(Math.min(maxTop, Math.max(0, centerY - viewportHeight / 2))),
  }
}
