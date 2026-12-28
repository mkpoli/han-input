// Run with bun scripts/build_page_glyphs.mjs after changing the unencoded signs of /units or /peoples or bumping
// han-compose; `unit` or `people` as an argument draws one page only. Stores their serif drawings, so the pages need
// no composer requests.
import { writeFile } from 'node:fs/promises'
import peoples from '../data/peoples.json' with { type: 'json' }
import units from '../data/units.json' with { type: 'json' }
import { composeGlyph } from '../app/lib/compose.js'
import { drawnSigns as peopleSigns } from '../src/peoples.js'
import { drawnSigns as unitSigns } from '../src/units.js'

const pages = {
  unit: unitSigns(/** @type {import('../src/units.js').UnitDataset} */ (units)),
  people: peopleSigns(/** @type {import('../src/peoples.js').PeopleDataset} */ (/** @type {unknown} */ (peoples))),
}
const only = process.argv[2]
for (const [name, signs] of Object.entries(pages)) {
  if (only && only !== name) continue
  /** @type {Record<string, string>} */
  const paths = {}
  for (const ids of signs) {
    const drawing = await composeGlyph(ids, { timeoutMs: 120_000 })
    if (!drawing?.d || drawing.cut) throw new Error(`Expected a single path for ${ids}`)
    paths[ids] = drawing.d
  }
  await writeFile(new URL(`../app/lib/${name}-glyphs.json`, import.meta.url), JSON.stringify(paths, null, 2) + '\n')
  console.log(`${name}: ${signs.length} drawings`)
}
process.exit()
