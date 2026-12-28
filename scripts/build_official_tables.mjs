// Write the official tables alone, from the pinned inputs in official_source.json. The full charset
// build calls the same writer.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import * as OpenCC from 'opencc-js'
import { readOfficialInputs } from './sources/official-inputs.mjs'
import { OFFICIAL_SETS, writeOfficialSets } from './sources/charsets-official.mjs'

const OUT = join(import.meta.dirname, '../app/public/charsets')
const ids = new Set(OFFICIAL_SETS.map(set => set.id))
/** @type {any[]} */
const kept = JSON.parse(readFileSync(join(OUT, 'index.json'), 'utf8')).filter((/** @type {{id: string}} */ row) => !ids.has(row.id))
const added = writeOfficialSets(kept, await readOfficialInputs(OUT), OUT, OpenCC.Converter({ from: 'tw', to: 'cn' }))
writeFileSync(join(OUT, 'index.json'), JSON.stringify(kept, null, 2) + '\n')
console.log(added.map(set => `${set.label} ${set.chars}${set.levels ? ` (${set.levels.map((/** @type {{count: number}} */ level) => level.count).join(' + ')})` : ''}`).join('\n'))
