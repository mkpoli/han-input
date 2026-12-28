// bun scripts/import_irg_n2645.mjs [--a file.csv] [--b file.csv] [--c file.csv] [--g file.csv]
// Writes data/music-jianzi.json, the 減字譜 fingering letters of /music, from the IRG N2645 appendix tables in
// scripts/sources/irg-n2645. A file given for an appendix replaces the stored table.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { buildJianziEntries } from '../src/jianzi-n2645.js'

const TABLES = join(import.meta.dirname, 'sources/irg-n2645')
const DATA = join(import.meta.dirname, '../data/music-jianzi.json')

const { values } = parseArgs({ options: { a: { type: 'string' }, b: { type: 'string' }, c: { type: 'string' }, g: { type: 'string' } } })
/** @param {'a' | 'b' | 'c' | 'g'} key */
const stored = key => join(TABLES, `app-${key}.csv`)
/** @param {'a' | 'b' | 'c' | 'g'} key */
const table = key => readFileSync(values[key] ?? stored(key), 'utf8').replace(/\r\n/gu, '\n')

const tables = { a: table('a'), b: table('b'), c: table('c'), g: table('g') }
const { groups } = JSON.parse(readFileSync(join(TABLES, 'descriptions.json'), 'utf8'))
const built = buildJianziEntries(tables, groups)

writeFileSync(DATA, `[\n${built.map(entry => `  ${JSON.stringify(entry)}`).join(',\n')}\n]\n`)
for (const key of /** @type {const} */ (['a', 'b', 'c', 'g'])) {
  if (values[key]) writeFileSync(stored(key), tables[key])
}

console.log(`${built.length} fingering letters, ${built.filter(entry => !entry.roleZh).length} without a description`)
