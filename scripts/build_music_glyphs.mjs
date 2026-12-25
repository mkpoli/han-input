// Run with bun scripts/build_music_glyphs.mjs after changing the unencoded signs of /music or bumping han-compose.
// Stores their serif drawings, so the page needs no composer requests.
import { writeFile } from 'node:fs/promises'
import data from '../data/music.json' with { type: 'json' }
import letters from '../data/music-jianzi.json' with { type: 'json' }
import { composeGlyph } from '../app/lib/compose.js'
import { drawnSequences, withJianziLetters } from '../src/music.js'

/** @type {Record<string, string>} */
const paths = {}
const dataset = withJianziLetters(
  /** @type {import('../src/music.js').MusicDataset} */ (data),
  /** @type {import('../src/music.js').MusicEntry[]} */ (letters),
)
await Promise.all(drawnSequences(dataset.entries).map(async ids => {
  // The composer has no 〥; ɤ has the open top and lower loop of the printed sign.
  const drawing = await composeGlyph(ids.replace('〥', 'ɤ'), { timeoutMs: 120_000 })
  if (!drawing?.d || drawing.cut) throw new Error(`Expected a single path for ${ids}`)
  paths[ids] = drawing.d
}))
const sorted = Object.fromEntries(Object.entries(paths).sort(([a], [b]) => (a < b ? -1 : 1)))
await writeFile(new URL('../app/lib/music-glyphs.json', import.meta.url), JSON.stringify(sorted, null, 2) + '\n')
console.log(`${Object.keys(sorted).length} drawings`)
process.exit()
