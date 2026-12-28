// Readings of Zhuang words by place beside the phonetics of their characters, for /sawndip.
//
//   bun scripts/import_sawndip_places.mjs    write data/sawndip-places.json
import { Database } from 'bun:sqlite'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CACHE, fetchOnce } from './lib.mjs'
import { PLACES, buildSawndipPlaces, quocNgu } from './sources/sawndip-places.mjs'

const OUT = join(import.meta.dirname, '..', 'data', 'sawndip-places.json')
const ABVD = 'https://raw.githubusercontent.com/lexibank/abvd/007d0c41ef4232cca80151a0a303d6255d952ad9/cldf/forms.csv'

/** @param {string} line one line of a CSV file */
const cells = line => [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(([, quoted, bare]) => quoted?.replaceAll('""', '"') ?? bare ?? '')
const [head, ...lines] = readFileSync(await fetchOnce(ABVD, 'abvd-forms.csv'), 'utf8').split(/\r?\n/)
const names = cells(head)
const [language, parameter, value, form] = ['Language_ID', 'Parameter_ID', 'Value', 'Form'].map(name => names.indexOf(name))
const abvd = lines.map(cells).filter(row => PLACES[row[language]] || ['731', '689'].includes(row[language])).map(row => ({ Language_ID: row[language], Parameter_ID: row[parameter],
  // The column of single forms breaks off at a nasal vowel, which the source marks with a tilde.
  Form: row[value].includes('~') ? row[value].replace(/[,;/]/g, ' ') : row[form] }))

const db = new Database(join(CACHE, 'mcpdict/x/assets/databases/mcpdict.db'), { readonly: true })
const query = db.query('select 讀音 as said from langs where langs match ?1 and 語言 = ?2')
/** @param {string} char @param {string} variety */
const read = (char, variety) => {
  const rows = /** @type {{ said: string }[]} */ (query.all(`字組:"${char}"`, variety))
  return [...new Set(rows.map(row => (variety === '越南' ? quocNgu(row.said) : row.said.replace(/(\d)[a-z]$/, '$1'))))].join('/') || undefined
}
const bouyei = JSON.parse(readFileSync(await fetchOnce('https://zi.tools/api/ma/ma/bouyei.json'), 'utf8'))
const tay = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'tay-nom.json'), 'utf8'))
const senses = buildSawndipPlaces(abvd, read, bouyei.rows, tay.entries)
writeFileSync(OUT, `[\n${senses.map(sense => JSON.stringify(sense)).join(',\n')}\n]\n`)
console.log(`${senses.length} meanings of ${new Set(senses.map(sense => sense.word)).size} words, ${senses.flatMap(sense => sense.lines.flatMap(line => line.by.flatMap(item => item.forms))).length} characters`)
