// Run with bun scripts/build_abbreviation_glyphs.mjs after bumping han-compose, or to take in new records of the
// Rare Character Compendium. Stores the serif drawings of /abbreviations, so the page needs neither the composer nor
// the fonts of the extension blocks. A record without a drawing here is composed in the browser.
import { readFile, writeFile } from 'node:fs/promises'
import { abbreviationEntries, abbreviationRows, drawnForms, parseSpellings, targetsOf } from '../app/lib/abbreviations.js'
import { COMPOSER_BASE, clearComposeCache, composeGlyph } from '../app/lib/compose.js'
import { descriptionsOf } from '../app/lib/data.js'
import { loadRccDataset } from '../app/lib/rcc-data.js'
import packageJson from '../package.json' with { type: 'json' }

const SITE = 'https://han.mkpo.li'
const nativeFetch = globalThis.fetch
globalThis.fetch = /** @type {typeof fetch} */ ((input, init) => nativeFetch(typeof input === 'string' && input.startsWith('/') ? SITE + input : input, init))

const { entries } = await loadRccDataset()
const spellings = parseSpellings(await readFile(new URL('../node_modules/ids-input/data/custom-forms.tsv', import.meta.url), 'utf8'))
const chars = [...new Set(abbreviationEntries(entries).flatMap(entry => targetsOf(entry).map(item => item.char)))]
const descriptions = new Map(await Promise.all(chars.map(async char => /** @type {[string, string[]]} */ ([char, (await descriptionsOf(char)).map(item => item.notation)]))))

/** @type {Record<string, string | null>} */
const paths = {}
/** @type {string[]} Drawings with a cut-out need more than one path, so the browser composes them. */
const masked = []
let left = drawnForms(abbreviationRows(entries, descriptions, spellings))
// A stalled request fails every form that waits for it, so what failed is tried again with a fresh composer.
for (let round = 0; round < 4 && left.length; round++) {
  clearComposeCache()
  /** @type {string[]} */
  const failed = []
  await Promise.all(left.map(async form => {
    const drawing = await composeGlyph(form, { timeoutMs: 120_000 })
    // Whole units are a 25th of a pixel at the size of a card.
    if (drawing?.cut) masked.push(form)
    else if (drawing?.d) paths[form] = drawing.d.replace(/-?\d+\.\d+/gu, n => String(Math.round(Number(n))))
    else failed.push(form)
  }))
  console.log(`round ${round + 1}: ${failed.length} of ${left.length} left`)
  left = failed
}
// The page shows these as text, without asking the composer again: check the list below before committing.
for (const form of left) paths[form] = null
const sorted = Object.fromEntries(Object.entries(paths).sort(([a], [b]) => (a < b ? -1 : 1)))
await writeFile(new URL('../app/lib/abbreviation-glyphs.json', import.meta.url),
  JSON.stringify({ composer: COMPOSER_BASE, package: packageJson.dependencies['han-compose'], paths: sorted }, null, 1) + '\n')
console.log(`${Object.keys(sorted).length - left.length} drawings; not drawable: ${left.join(' ') || 'none'}; left to the browser: ${masked.join(' ') || 'none'}`)
process.exit()
