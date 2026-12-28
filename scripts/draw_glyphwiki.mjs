// Draws GlyphWiki glyphs from their stroke data. Reads { names, glyphs } from stdin and prints name → SVG path
// in a 1000-unit box. scripts/build_variation_sequences.py calls it for glyphs Jigmo does not have.
import { Kage, Polygons } from '@kurgm/kage-engine'

const { names, glyphs } = await Bun.stdin.json()
const kage = new Kage()
for (const [name, strokes] of Object.entries(glyphs)) kage.kBuhin.push(name, strokes)
/** @type {Record<string, string>} */
const paths = {}
for (const name of names) {
  const polygons = new Polygons()
  kage.makeGlyph(polygons, name)
  paths[name] = polygons.array.map(polygon => `M${polygon.array.map(point => `${Math.round(point.x * 5)} ${Math.round(point.y * 5)}`).join('L')}Z`).join('')
}
console.log(JSON.stringify(paths))
