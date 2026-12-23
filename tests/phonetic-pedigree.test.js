import { describe, expect, test } from 'bun:test'
import { buildPedigree } from '../app/lib/phonetic-pedigree.js'

/** @param {[string, string, {inferred?:boolean, community?:boolean}?][]} pairs */
function graph(pairs) {
  /** @type {import('../app/lib/phonetic-hierarchy.js').HierarchyGraph} */
  const map = new Map()
  for (const [child, parent, opts] of pairs) {
    let targets = map.get(child)
    if (!targets) map.set(child, targets = new Map())
    targets.set(parent, {
      inferred: opts?.inferred ?? false,
      sourceId: opts?.community ? 'community' : child,
      community: opts?.community,
    })
  }
  return map
}

describe('buildPedigree', () => {
  test('lays out a multi-level tree (𣏮 → 剌/辣/利, 剌 → 賴) in 3 layers with symmetric centering', () => {
    const groups = [
      { part: '剌', count: 12 },
      { part: '辣', count: 5 },
      { part: '利', count: 8 },
      { part: '賴', count: 6 },
      { part: '獨', count: 3 },
    ]
    // 𣏮 has count 0 in the filtered tradition, yet is included as the root ancestor.
    const edges = graph([
      ['剌', '𣏮'],
      ['辣', '𣏮'],
      ['利', '𣏮'],
      ['賴', '剌'],
    ])
    const { families, singles } = buildPedigree(groups, edges)
    expect(singles).toEqual([{ part: '獨', count: 3 }])
    expect(families).toHaveLength(1)

    const fam = families[0]
    expect(fam.roots).toEqual(['𣏮'])
    expect(fam.maxLayer).toBe(2)
    expect(fam.hasMultiParent).toBe(false)
    expect(fam.totalCount).toBe(31)

    const byPart = new Map(fam.nodes.map(n => [n.part, n]))
    expect(byPart.get('𣏮')?.layer).toBe(0)
    expect(byPart.get('𣏮')?.count).toBe(0)
    expect(byPart.get('剌')?.layer).toBe(1)
    expect(byPart.get('辣')?.layer).toBe(1)
    expect(byPart.get('利')?.layer).toBe(1)
    expect(byPart.get('賴')?.layer).toBe(2)
    // 賴 sits directly beneath its parent 剌.
    expect(byPart.get('賴')?.x).toBe(byPart.get('剌')?.x)
    expect(fam.edges.every(e => !e.skip)).toBe(true)
  })

  test('lays out a converging multi-parent DAG (囗 → 回/韋/圍 and 韋 → 圍) with skip-layer curve', () => {
    const groups = [
      { part: '囗', count: 4 },
      { part: '回', count: 6 },
      { part: '韋', count: 15 },
      { part: '圍', count: 9 },
    ]
    const edges = graph([
      ['回', '囗'],
      ['韋', '囗'],
      ['圍', '囗', { community: true }],
      ['圍', '韋'],
    ])
    const { families, singles } = buildPedigree(groups, edges)
    expect(singles).toEqual([])
    expect(families).toHaveLength(1)

    const fam = families[0]
    expect(fam.roots).toEqual(['囗'])
    expect(fam.maxLayer).toBe(2)
    expect(fam.hasMultiParent).toBe(true)

    const byPart = new Map(fam.nodes.map(n => [n.part, n]))
    expect(byPart.get('囗')?.layer).toBe(0)
    expect(byPart.get('回')?.layer).toBe(1)
    expect(byPart.get('韋')?.layer).toBe(1)
    // Longest-path places 圍 at layer 2 (below both 囗 and 韋).
    expect(byPart.get('圍')?.layer).toBe(2)
    expect(byPart.get('圍')?.parents.sort()).toEqual(['囗', '韋'])

    const skipEdge = fam.edges.find(e => e.from === '囗' && e.to === '圍')
    const directEdge = fam.edges.find(e => e.from === '韋' && e.to === '圍')
    expect(skipEdge?.skip).toBe(true)
    expect(skipEdge?.community).toBe(true)
    expect(skipEdge?.path.includes(' Q ')).toBe(true)
    expect(directEdge?.skip).toBe(false)
  })

  test('keeps nodes in the same layer non-overlapping and sorts families by totalCount', () => {
    const groups = [
      { part: '甲', count: 2 },
      { part: '乙', count: 3 },
      { part: '丙', count: 20 },
      { part: '丁', count: 10 },
      { part: '戊', count: 5 },
    ]
    const edges = graph([
      ['乙', '甲'],
      ['丁', '丙'],
      ['戊', '丙'],
    ])
    const { families } = buildPedigree(groups, edges, { nodeWidth: 72, gapX: 16 })
    expect(families.map(f => f.roots[0])).toEqual(['丙', '甲'])
    const row1 = families[0].nodes.filter(n => n.layer === 1).sort((a, b) => a.x - b.x)
    expect(row1[1].x - row1[0].x).toBeGreaterThanOrEqual(72 + 16)
  })
})
