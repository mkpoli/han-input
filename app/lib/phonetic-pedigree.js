// Pure layered-DAG layout for the 垂絲圖 (pedigree) view on 聲符一覽 (/phonetics).
// Supports both strict trees (e.g. 𣏮 → 剌/辣/利, 剌 → 賴) and multi-parent DAGs
// (e.g. 囗 → 回/韋/圍 with 韋 → 圍).

/** @typedef {import('./phonetic-hierarchy.js').HierarchyGraph} HierarchyGraph */
/** @typedef {import('./phonetic-hierarchy.js').HierarchyEdge} HierarchyEdge */

/** @typedef {{
 *   part: string,
 *   count: number,
 *   layer: number,
 *   x: number,
 *   y: number,
 *   parents: string[],
 *   children: string[],
 * }} PedigreeNode */

/** @typedef {{
 *   from: string,
 *   to: string,
 *   inferred: boolean,
 *   community: boolean,
 *   source?: string,
 *   note?: string,
 *   skip: boolean,
 *   path: string,
 * }} PedigreeEdge */

/** @typedef {{
 *   id: string,
 *   roots: string[],
 *   nodes: PedigreeNode[],
 *   edges: PedigreeEdge[],
 *   width: number,
 *   height: number,
 *   nodeWidth: number,
 *   nodeHeight: number,
 *   totalCount: number,
 *   maxLayer: number,
 *   hasMultiParent: boolean,
 * }} PedigreeFamily */

/** @typedef {{
 *   nodeWidth?: number,
 *   nodeHeight?: number,
 *   gapX?: number,
 *   gapY?: number,
 *   padX?: number,
 *   padY?: number,
 * }} LayoutMetrics */

const DEFAULT_METRICS = {
  nodeWidth: 72,
  nodeHeight: 68,
  gapX: 16,
  gapY: 38,
  padX: 12,
  padY: 12,
}

/** Build weakly connected phonetic families (≥2 nodes) and isolated singletons
 * from the active phonetic groups and the effective hierarchy graph.
 * Ancestors of active phonophores are included (with count 0 if absent from the
 * filtered traditions) so multi-level chains remain rooted.
 * @param {readonly {part:string, count:number}[]} groups
 * @param {HierarchyGraph} hierarchy child -> Map<parent, HierarchyEdge>
 * @param {LayoutMetrics} [metrics]
 * @returns {{families: PedigreeFamily[], singles: {part:string, count:number}[]}} */
export function buildPedigree(groups, hierarchy, metrics = {}) {
  const m = { ...DEFAULT_METRICS, ...metrics }
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const g of groups) counts.set(g.part, g.count)

  // Include active phonophores plus any ancestor chain above them in `hierarchy`.
  /** @type {Set<string>} */
  const universe = new Set(counts.keys())
  const queue = [...universe]
  for (let i = 0; i < queue.length; i++) {
    const child = queue[i]
    const parents = hierarchy.get(child)
    if (!parents) continue
    for (const parent of parents.keys()) {
      if (!universe.has(parent)) {
        universe.add(parent)
        queue.push(parent)
      }
    }
  }

  // Build directed adjacency (parent -> child) and undirected adjacency for connected components.
  /** @type {Map<string, Map<string, HierarchyEdge>>} */
  const parentsOf = new Map()
  /** @type {Map<string, Set<string>>} */
  const childrenOf = new Map()
  /** @type {Map<string, Set<string>>} */
  const undirected = new Map()

  for (const child of universe) {
    const parents = hierarchy.get(child)
    if (!parents) continue
    for (const [parent, edge] of parents) {
      if (!universe.has(parent) || parent === child) continue
      let pMap = parentsOf.get(child)
      if (!pMap) parentsOf.set(child, pMap = new Map())
      pMap.set(parent, edge)
      let cSet = childrenOf.get(parent)
      if (!cSet) childrenOf.set(parent, cSet = new Set())
      cSet.add(child)
      let uA = undirected.get(child)
      if (!uA) undirected.set(child, uA = new Set())
      uA.add(parent)
      let uB = undirected.get(parent)
      if (!uB) undirected.set(parent, uB = new Set())
      uB.add(child)
    }
  }

  /** @type {PedigreeFamily[]} */
  const families = []
  /** @type {Set<string>} */
  const visited = new Set()

  for (const start of undirected.keys()) {
    if (visited.has(start)) continue
    /** @type {string[]} */
    const members = []
    const bfs = [start]
    visited.add(start)
    for (let i = 0; i < bfs.length; i++) {
      const cur = bfs[i]
      members.push(cur)
      for (const next of undirected.get(cur) ?? []) {
        if (!visited.has(next)) {
          visited.add(next)
          bfs.push(next)
        }
      }
    }
    if (members.length < 2) continue
    families.push(layoutFamily(members, counts, parentsOf, childrenOf, m))
  }

  families.sort((a, b) =>
    b.totalCount - a.totalCount
    || b.nodes.length - a.nodes.length
    || (a.roots[0] ?? '').localeCompare(b.roots[0] ?? '', 'zh-Hant')
  )

  const singles = groups.filter(g => !undirected.has(g.part))
  return { families, singles }
}

/** Compute longest-path layers, barycenter/subtree horizontal coordinates, and
 * SVG connector paths for one connected phonetic family.
 * @param {string[]} members
 * @param {Map<string, number>} counts
 * @param {Map<string, Map<string, HierarchyEdge>>} parentsOf
 * @param {Map<string, Set<string>>} childrenOf
 * @param {typeof DEFAULT_METRICS} m
 * @returns {PedigreeFamily} */
function layoutFamily(members, counts, parentsOf, childrenOf, m) {
  const memberSet = new Set(members)
  const countOf = (/** @type {string} */ p) => counts.get(p) ?? 0
  const compareNodes = (/** @type {string} */ a, /** @type {string} */ b) =>
    countOf(b) - countOf(a) || a.localeCompare(b, 'zh-Hant')

  // Longest-path layering via Kahn topological sort (safe even if base data had a cycle).
  /** @type {Map<string, number>} */
  const inDegree = new Map()
  for (const n of members) {
    let deg = 0
    for (const p of parentsOf.get(n)?.keys() ?? []) if (memberSet.has(p)) deg++
    inDegree.set(n, deg)
  }

  /** @type {Map<string, number>} */
  const layerOf = new Map()
  const topo = members.filter(n => (inDegree.get(n) ?? 0) === 0).sort(compareNodes)
  for (const r of topo) layerOf.set(r, 0)

  for (let i = 0; i < topo.length; i++) {
    const u = topo[i]
    const uLayer = layerOf.get(u) ?? 0
    const kids = [...(childrenOf.get(u) ?? [])].filter(c => memberSet.has(c)).sort(compareNodes)
    for (const v of kids) {
      const nextLayer = uLayer + 1
      if ((layerOf.get(v) ?? -1) < nextLayer) layerOf.set(v, nextLayer)
      const rem = (inDegree.get(v) ?? 1) - 1
      inDegree.set(v, rem)
      if (rem === 0) topo.push(v)
    }
  }
  // Fallback for any node stuck in an unexpected base-data cycle.
  for (const n of members) {
    if (!layerOf.has(n)) layerOf.set(n, 0)
  }

  let maxLayer = 0
  for (const l of layerOf.values()) if (l > maxLayer) maxLayer = l

  /** @type {string[][]} */
  const layers = Array.from({ length: maxLayer + 1 }, () => [])
  for (const n of members) layers[layerOf.get(n) ?? 0].push(n)

  // Order layer 0 by count desc; subsequent layers by parent barycenter.
  layers[0].sort(compareNodes)
  /** @type {Map<string, number>} */
  const orderIndex = new Map()
  const recordOrder = (/** @type {number} */ l) => {
    layers[l].forEach((n, idx) => orderIndex.set(n, idx))
  }
  recordOrder(0)

  for (let l = 1; l <= maxLayer; l++) {
    layers[l].sort((a, b) => {
      const ba = barycenter(parentsOf.get(a)?.keys(), orderIndex)
      const bb = barycenter(parentsOf.get(b)?.keys(), orderIndex)
      return ba - bb || compareNodes(a, b)
    })
    recordOrder(l)
  }

  // One upward barycenter pass to align multi-root / upper rows over their children.
  for (let l = maxLayer - 1; l >= 0; l--) {
    layers[l].sort((a, b) => {
      const ba = barycenter(childrenOf.get(a), orderIndex)
      const bb = barycenter(childrenOf.get(b), orderIndex)
      if (Number.isFinite(ba) && Number.isFinite(bb) && ba !== bb) return ba - bb
      return compareNodes(a, b)
    })
    recordOrder(l)
  }

  // Assign x coordinates: use subtree width on primary spanning forest so trees
  // get symmetric 垂絲圖 centering, then resolve any row overlaps cleanly.
  const stepX = m.nodeWidth + m.gapX
  const stepY = m.nodeHeight + m.gapY

  /** @type {Map<string, string[]>} */
  const primaryChildren = new Map()
  /** @type {string[]} */
  const treeRoots = []
  for (const l of layers) {
    for (const n of l) {
      const ps = [...(parentsOf.get(n)?.keys() ?? [])].filter(p => memberSet.has(p))
      if (!ps.length) {
        treeRoots.push(n)
      } else {
        // Pick the deepest parent (ties by orderIndex) as the primary layout parent.
        ps.sort((a, b) => (layerOf.get(b) ?? 0) - (layerOf.get(a) ?? 0) || (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0))
        const primary = ps[0]
        let list = primaryChildren.get(primary)
        if (!list) primaryChildren.set(primary, list = [])
        list.push(n)
      }
    }
  }

  /** @type {Map<string, number>} */
  const xPos = new Map()
  let leafCursor = 0
  /** @param {string} node */
  function placeTree(node) {
    const kids = primaryChildren.get(node) ?? []
    if (!kids.length) {
      xPos.set(node, leafCursor * stepX)
      leafCursor++
      return
    }
    for (const kid of kids) placeTree(kid)
    const first = xPos.get(kids[0]) ?? 0
    const last = xPos.get(kids[kids.length - 1]) ?? 0
    xPos.set(node, (first + last) / 2)
  }
  for (const r of treeRoots) placeTree(r)
  // Place any unplaced nodes (e.g. if base data had a cycle).
  for (const n of members) {
    if (!xPos.has(n)) {
      xPos.set(n, leafCursor * stepX)
      leafCursor++
    }
  }

  // Guarantee minimum horizontal spacing within every layer (preserving order).
  for (let l = 0; l <= maxLayer; l++) {
    const row = layers[l]
    row.sort((a, b) => (xPos.get(a) ?? 0) - (xPos.get(b) ?? 0) || compareNodes(a, b))
    for (let i = 1; i < row.length; i++) {
      const prev = xPos.get(row[i - 1]) ?? 0
      const cur = xPos.get(row[i]) ?? 0
      if (cur < prev + stepX) xPos.set(row[i], prev + stepX)
    }
  }

  // Normalize coordinates so minX === m.padX.
  let minX = Infinity
  let maxX = -Infinity
  for (const x of xPos.values()) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
  }
  if (!Number.isFinite(minX)) minX = 0
  if (!Number.isFinite(maxX)) maxX = 0

  /** @type {Map<string, PedigreeNode>} */
  const nodeMap = new Map()
  /** @type {PedigreeNode[]} */
  const nodes = []
  let totalCount = 0
  let hasMultiParent = false

  for (let l = 0; l <= maxLayer; l++) {
    for (const part of layers[l]) {
      const count = countOf(part)
      totalCount += count
      const parents = [...(parentsOf.get(part)?.keys() ?? [])].filter(p => memberSet.has(p))
      const children = [...(childrenOf.get(part) ?? [])].filter(c => memberSet.has(c))
      if (parents.length > 1) hasMultiParent = true
      const node = {
        part,
        count,
        layer: l,
        x: Math.round((xPos.get(part) ?? 0) - minX + m.padX),
        y: Math.round(l * stepY + m.padY),
        parents,
        children,
      }
      nodeMap.set(part, node)
      nodes.push(node)
    }
  }

  // Build SVG edge paths:
  // - Adjacent-layer edges use traditional orthogonal 垂絲圖 connectors.
  // - Skip-layer edges (multi-level DAG shortcuts like 囗 → 圍) use smooth curved
  //   cubic Bézier paths offset slightly so converging parents enter cleanly.
  /** @type {PedigreeEdge[]} */
  const edges = []
  for (const child of nodes) {
    const pMap = parentsOf.get(child.part)
    if (!pMap) continue
    const incoming = [...pMap.entries()]
      .filter(([p]) => nodeMap.has(p))
      .sort(([a], [b]) => (nodeMap.get(a)?.x ?? 0) - (nodeMap.get(b)?.x ?? 0))
    const nIn = incoming.length
    incoming.forEach(([parentPart, meta], idx) => {
      const parent = nodeMap.get(parentPart)
      if (!parent) return
      const skip = child.layer - parent.layer > 1
      const x1 = parent.x + m.nodeWidth / 2
      const y1 = parent.y + m.nodeHeight
      // Spread multiple incoming arrowheads cleanly along the top edge of the child.
      const spread = nIn > 1 ? (idx - (nIn - 1) / 2) * Math.min(16, m.nodeWidth / (nIn + 1)) : 0
      const x2 = child.x + m.nodeWidth / 2 + spread
      const y2 = child.y
      let path
      if (!skip) {
        const midY = Math.round(y1 + (y2 - y1) * 0.5)
        path = x1 === x2
          ? `M ${x1} ${y1} L ${x2} ${y2}`
          : `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`
      } else {
        // Route skip-layer edges through an unobstructed vertical gutter between intermediate-layer nodes.
        const blockers = nodes.filter(n => n.layer > parent.layer && n.layer < child.layer)
        const gutterX = pickClearGutter(x1, x2, child.x, m.nodeWidth, m.gapX, blockers)
        const topRailY = Math.round(y1 + Math.min(10, m.gapY * 0.28))
        const botRailY = Math.round(y2 - Math.min(12, m.gapY * 0.34))
        const r = 6
        path = roundedPolyline([
          [x1, y1],
          [x1, topRailY],
          [gutterX, topRailY],
          [gutterX, botRailY],
          [x2, botRailY],
          [x2, y2],
        ], r)
      }
      edges.push({
        from: parentPart,
        to: child.part,
        inferred: Boolean(meta.inferred),
        community: Boolean(meta.community),
        source: meta.source,
        note: meta.note,
        skip,
        path,
      })
    })
  }

  const roots = layers[0]
  const width = Math.round((maxX - minX) + m.nodeWidth + m.padX * 2)
  const height = Math.round(maxLayer * stepY + m.nodeHeight + m.padY * 2)
  return {
    id: roots.join('+'),
    roots,
    nodes,
    edges,
    width,
    height,
    nodeWidth: m.nodeWidth,
    nodeHeight: m.nodeHeight,
    totalCount,
    maxLayer,
    hasMultiParent,
  }
}

/** Pick an x coordinate near `x2` (or between `x1` and `x2`) that clears every
 * intermediate-layer node box.
 * @param {number} x1 @param {number} x2 @param {number} childX
 * @param {number} nodeWidth @param {number} gapX @param {PedigreeNode[]} blockers */
function pickClearGutter(x1, x2, childX, nodeWidth, gapX, blockers) {
  const margin = 4
  const isClear = (/** @type {number} */ gx) =>
    blockers.every(n => gx <= n.x - margin || gx >= n.x + nodeWidth + margin)
  const preferredSide = x1 >= x2 ? childX + nodeWidth + gapX / 2 : childX - gapX / 2
  const otherSide = x1 >= x2 ? childX - gapX / 2 : childX + nodeWidth + gapX / 2
  /** @type {number[]} */
  const candidates = [preferredSide, otherSide]
  for (const n of blockers) {
    candidates.push(n.x - gapX / 2, n.x + nodeWidth + gapX / 2)
  }
  const clear = candidates.filter(isClear)
  if (clear.length) {
    clear.sort((a, b) => Math.abs(a - x2) - Math.abs(b - x2) || Math.abs(a - x1) - Math.abs(b - x1))
    return Math.round(clear[0])
  }
  return Math.round(preferredSide)
}

/** Convert an orthogonal point list into an SVG path with rounded corners.
 * @param {[number, number][]} pts @param {number} radius */
function roundedPolyline(pts, radius) {
  /** @type {[number, number][]} */
  const clean = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const prev = clean[clean.length - 1]
    if (pts[i][0] !== prev[0] || pts[i][1] !== prev[1]) clean.push(pts[i])
  }
  if (clean.length < 2) return ''
  let d = `M ${clean[0][0]} ${clean[0][1]}`
  for (let i = 1; i < clean.length - 1; i++) {
    const [x0, y0] = clean[i - 1]
    const [x1, y1] = clean[i]
    const [x2, y2] = clean[i + 1]
    const d1 = Math.hypot(x1 - x0, y1 - y0)
    const d2 = Math.hypot(x2 - x1, y2 - y1)
    const r = Math.min(radius, d1 / 2, d2 / 2)
    if (r < 0.5) {
      d += ` L ${x1} ${y1}`
      continue
    }
    const ax = x1 - ((x1 - x0) / d1) * r
    const ay = y1 - ((y1 - y0) / d1) * r
    const bx = x1 + ((x2 - x1) / d2) * r
    const by = y1 + ((y2 - y1) / d2) * r
    d += ` L ${ax.toFixed(1)} ${ay.toFixed(1)} Q ${x1} ${y1} ${bx.toFixed(1)} ${by.toFixed(1)}`
  }
  const last = clean[clean.length - 1]
  return `${d} L ${last[0]} ${last[1]}`
}

/** @param {Iterable<string> | undefined} neighbors @param {Map<string, number>} orderIndex */
function barycenter(neighbors, orderIndex) {
  if (!neighbors) return Infinity
  let sum = 0
  let count = 0
  for (const n of neighbors) {
    const idx = orderIndex.get(n)
    if (idx !== undefined) {
      sum += idx
      count++
    }
  }
  return count ? sum / count : Infinity
}
