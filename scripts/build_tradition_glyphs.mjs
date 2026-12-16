// Run with node scripts/build_tradition_glyphs.mjs after changing the examples.
// Use the site's han-compose serif export so the graph needs no remote glyph requests.
import { writeFile } from 'node:fs/promises'
import { composeGlyph } from '../app/lib/compose.js'
import { links } from '../app/lib/tradition-examples.js'

/** @type {Record<string, string>} */
const paths = {}
for (const { form } of links.flatMap(link => link.examples)) {
  if ([...form].length <= 1 || paths[form]) continue
  const drawing = await composeGlyph(form, { timeoutMs: 30000 })
  if (!drawing?.d || drawing.cut) throw new Error(`Expected a single path for ${form}`)
  paths[form] = drawing.d
}
await writeFile(new URL('../app/lib/tradition-glyphs.json', import.meta.url), JSON.stringify(paths, null, 2) + '\n')
