// Run with bun scripts/build_taboo_glyphs.mjs after changing data/taboo.json or bumping han-compose.
// Stores serif drawings of the taboo forms that share a code point with their regular character or have none.
import { writeFile } from 'node:fs/promises'
import data from '../data/taboo.json' with { type: 'json' }
import { composeGlyph } from '../app/lib/compose.js'
import { allTabooForms, drawnFormIds, unencodedIds } from '../src/taboo.js'

// The composer sets ⿸𠃋𠃋 as two parallel strokes and cuts ㇯ unevenly. These forms are drawn from a
// character that differs only by a dot, which is the outline at the given index.
/** @type {Record<string, { from: string, dot: number }>} */
const WITHOUT_DOT = {
  '⿰糹⿱一⿸𠃋𠃋': { from: '⿰糹𢆰', dot: -1 },
  '㇯𢆰丶': { from: '𤣥', dot: 0 },
}

// The composer drops the top-left stroke instead of the final lower-right 乀 on 乘.
/** @type {Record<string, { from: string, stroke: number }>} */
const WITHOUT_STROKE = {
  '㇯乘乀': { from: '乘', stroke: 7 },
}

// The composer has no part for 民 without its last two strokes. GlyphWiki glyphs are free to reuse.
/** @type {Record<string, string>} */
const GLYPHWIKI = { '㇯愍𫠠': 'u22693-g' }

/** @param {string} name */
async function glyphWikiPath(name) {
  const svg = await (await fetch(`https://glyphwiki.org/glyph/${name}.svg`)).text()
  const outlines = [...svg.matchAll(/ d="([^"]+)"/g)].map(match => match[1])
  if (!outlines.length || !svg.includes('viewBox="0 0 200 200"')) throw new Error(`Expected a 200-unit drawing for ${name}`)
  return outlines.join(' ').replace(/-?[\d.]+/g, n => String(Math.round(Number(n) * 5)))
}

/** @param {string} d @param {number} index */
function withoutDot(d, index) {
  const outlines = d.split(/(?=M)/)
  const [dot] = outlines.splice(index, 1)
  const numbers = (dot.match(/-?[\d.]+/g) ?? []).map(Number)
  for (const axis of [0, 1]) {
    const values = numbers.filter((_, i) => i % 2 === axis)
    if (Math.max(...values) - Math.min(...values) > 350) throw new Error('Expected a dot-sized outline')
  }
  return outlines.join('').trim()
}

/** @type {Record<string, string>} */
const paths = {}
const entries = /** @type {import('../src/taboo.js').TabooEntry[]} */ (data.entries)
const wanted = new Set(entries.flatMap(entry => allTabooForms(entry).map(form => drawnFormIds(entry, form))).filter(Boolean))
for (const ids of wanted) {
  if (ids in GLYPHWIKI) {
    paths[ids] = await glyphWikiPath(GLYPHWIKI[ids])
    continue
  }
  const edit = WITHOUT_DOT[ids]
  const drawing = await composeGlyph(edit?.from ?? ids, { timeoutMs: 120_000 })
  if (!drawing?.d || drawing.cut) throw new Error(`Expected a single path for ${ids}`)
  paths[ids] = edit ? withoutDot(drawing.d, edit.dot) : drawing.d
}
// A cut leaves broken strokes, so an unencoded form that needs one keeps its IDS alone.
for (const ids of new Set(entries.map(unencodedIds).filter(Boolean))) {
  const drop = WITHOUT_STROKE[ids]
  if (drop) {
    const drawing = await composeGlyph(drop.from, { timeoutMs: 120_000 })
    if (!drawing?.d) throw new Error(`Expected a drawing for ${ids}`)
    const outlines = drawing.d.split(/(?=M)/)
    outlines.splice(drop.stroke, 1)
    paths[ids] = outlines.join('').trim()
    continue
  }
  const drawing = await composeGlyph(ids, { timeoutMs: 120_000 })
  if (!drawing?.d) throw new Error(`Expected a drawing for ${ids}`)
  if (drawing.cut) console.log(`left undrawn: ${ids}`)
  else paths[ids] = drawing.d
}
const sorted = Object.fromEntries(Object.entries(paths).sort(([a], [b]) => (a < b ? -1 : 1)))
await writeFile(new URL('../app/lib/taboo-glyphs.json', import.meta.url), JSON.stringify(sorted, null, 2) + '\n')
console.log(`${Object.keys(sorted).length} drawings`)
process.exit()
