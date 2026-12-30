// Run with bun scripts/build_abbreviation_glyphs.mjs after bumping han-compose, or to take in new records of the
// Rare Character Compendium; every deploy runs it too. Only forms without a drawing by the present composer are drawn.
// With --check nothing is written, and the script fails when the stored list is older than the records. When the
// compendium does not answer, nothing is written either and the exit code is NO_RECORDS. Stores the list of /abbreviations as rows ready to show, and its serif drawings, so the page
// needs neither the compendium's whole index, nor the composer, nor the fonts of the extension blocks. The drawings of
// the first screen travel with the rows. A form without a drawing here is shown as text.
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { PAGE_SIZE, PART_LIMIT, abbreviationEntries, abbreviationFilters, abbreviationRecord, abbreviationRows, changedEntries, correspondences, drawnForms, filterRows, inExtension, parseSpellings, spellingsIn, targetsOf } from '../app/lib/abbreviations.js'
import { COMPOSER_BASE, clearComposeCache, composeGlyph } from '../app/lib/compose.js'
import { descriptionsOf } from '../app/lib/data.js'
import { loadRccDataset } from '../app/lib/rcc-data.js'
import packageJson from '../package.json' with { type: 'json' }
import { NO_RECORDS } from './deploy.mjs'

const SITE = 'https://han.mkpo.li'
const nativeFetch = globalThis.fetch
// A deploy names the folder of the data it is about to publish: the live site still has the data of the release before.
const DATA = process.env.HAN_INPUT_DATA
if (DATA && !existsSync(join(DATA, 'i'))) throw new Error(`${DATA} holds no descriptions`)
/** @param {string} path */
const siteFile = async path => {
  if (!DATA || !path.startsWith('/data/')) return nativeFetch(SITE + path)
  const file = Bun.file(join(DATA, decodeURIComponent(path.slice('/data/'.length).split('?')[0])))
  return await file.exists() ? new Response(file) : new Response(null, { status: 404 })
}
globalThis.fetch = /** @type {typeof fetch} */ ((input, init) => typeof input === 'string' && input.startsWith('/') ? siteFile(input) : nativeFetch(input, init))

/** The compendium's records, or null when it gives none after four tries. */
async function readRecords() {
  for (const wait of [5, 15, 30, 0]) {
    try { return await loadRccDataset() } catch (error) { console.error(`the Rare Character Compendium gave no records: ${error instanceof Error ? error.message : error}`) }
    if (wait) await new Promise(resolve => setTimeout(resolve, wait * 1000))
  }
  return null
}
const records = await readRecords()
if (!records) process.exit(NO_RECORDS)
const { entries: all, generatedAt } = records
const entries = abbreviationEntries(all).map(abbreviationRecord)
const ROWS = new URL('../app/lib/abbreviation-rows.json', import.meta.url)
const GLYPHS = new URL('../app/lib/abbreviation-glyphs.json', import.meta.url)
const stored = JSON.parse(await readFile(GLYPHS, 'utf8'))
if (process.argv.includes('--check')) {
  const { rows } = JSON.parse(await readFile(ROWS, 'utf8'))
  const present = new Set(entries.map(entry => entry.id))
  const gone = rows.filter((/** @type {import('../app/lib/abbreviations.js').Row} */ row) => !present.has(row.entry.id)).map((/** @type {import('../app/lib/abbreviations.js').Row} */ row) => row.entry.code)
  const old = [...changedEntries(entries, rows).map(entry => entry.code), ...gone]
  const undrawn = drawnForms(rows).filter(form => !Object.hasOwn(stored.paths, form))
  if (old.length) console.error(`the stored abbreviations are older than ${old.length} records: ${old.join(' ')}`)
  if (undrawn.length) console.error(`forms never drawn: ${undrawn.join(' ')}`)
  if (old.length || undrawn.length) console.error('run bun scripts/build_abbreviation_glyphs.mjs')
  else console.log(`the ${rows.length} stored abbreviations match the records`)
  process.exit(old.length || undrawn.length ? 1 : 0)
}
const spellings = parseSpellings(await readFile(new URL('../node_modules/ids-input/data/custom-forms.tsv', import.meta.url), 'utf8'))
const chars = [...new Set(entries.flatMap(entry => targetsOf(entry).map(item => item.char)))]
const descriptions = new Map(await Promise.all(chars.map(async char => /** @type {[string, string[]]} */ ([char, (await descriptionsOf(char)).map(item => item.notation)]))))

/** @type {Record<string, string | null>} */
const paths = {}
const reusable = stored.composer === COMPOSER_BASE && stored.package === packageJson.dependencies['han-compose'] ? stored.paths : {}
const rows = abbreviationRows(entries, descriptions, spellings)
const forms = drawnForms(rows)
// A form without a drawing is tried again, since a failed request leaves the same mark.
for (const form of forms) if (reusable[form]) paths[form] = reusable[form]
let left = forms.filter(form => !Object.hasOwn(paths, form))
// A stalled request fails every form that waits for it, so what failed is tried again with a fresh composer.
for (let round = 0; round < 4 && left.length; round++) {
  clearComposeCache()
  /** @type {string[]} */
  const failed = []
  await Promise.all(left.map(async form => {
    const drawing = await composeGlyph(form, { timeoutMs: 120_000 })
    // Whole units are a 25th of a pixel at the size of a card. A drawing with a cut-out needs more than one path.
    if (drawing?.d && !drawing.cut) paths[form] = drawing.d.replace(/-?\d+\.\d+/gu, n => String(Math.round(Number(n))))
    else failed.push(form)
  }))
  console.log(`round ${round + 1}: ${failed.length} of ${left.length} left`)
  left = failed
}
// The page shows these as text: check the list below before committing.
for (const form of left) paths[form] = null
const sorted = Object.fromEntries(Object.entries(paths).sort(([a], [b]) => (a < b ? -1 : 1)))
await writeFile(GLYPHS,
  JSON.stringify({ composer: COMPOSER_BASE, package: packageJson.dependencies['han-compose'], paths: sorted }, null, 1) + '\n')

// What the page shows when it opens without a query.
const shown = filterRows(rows, abbreviationFilters(''), spellings)
const first = new Set([...drawnForms(shown.slice(0, PAGE_SIZE)), ...correspondences(shown, spellings).parts.slice(0, PART_LIMIT).map(item => item.part)
  .filter(text => [...text].length > 1 || inExtension(text))])
await writeFile(ROWS, JSON.stringify({
  source: 'https://rare.glyphatlas.org', licence: 'CC BY-SA 4.0', date: generatedAt.slice(0, 10),
  spellings: Object.fromEntries(spellingsIn(rows, spellings)),
  paths: Object.fromEntries(Object.entries(sorted).filter(([form]) => first.has(form))),
  rows,
}).replaceAll('{"entry":', '\n{"entry":') + '\n')
console.log(`${Object.values(sorted).filter(Boolean).length} drawings, ${forms.filter(form => !reusable[form]).length - left.length} new; not drawable now: ${left.join(' ') || 'none'}`)
process.exit()
