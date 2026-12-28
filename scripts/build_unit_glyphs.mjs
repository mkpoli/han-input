// Run with bun scripts/build_unit_glyphs.mjs after changing the unencoded signs of /units or bumping han-compose.
// Stores their serif drawings, so the page needs no composer requests.
import { writeFile } from 'node:fs/promises'
import data from '../data/units.json' with { type: 'json' }
import { composeGlyph } from '../app/lib/compose.js'
import { drawnSigns } from '../src/units.js'

/** @type {Record<string, string>} */
const paths = {}
for (const ids of drawnSigns(/** @type {import('../src/units.js').UnitDataset} */ (data))) {
  const drawing = await composeGlyph(ids, { timeoutMs: 120_000 })
  if (!drawing?.d || drawing.cut) throw new Error(`Expected a single path for ${ids}`)
  paths[ids] = drawing.d
}
await writeFile(new URL('../app/lib/unit-glyphs.json', import.meta.url), JSON.stringify(paths, null, 2) + '\n')
console.log(`${Object.keys(paths).length} drawings`)
process.exit()
