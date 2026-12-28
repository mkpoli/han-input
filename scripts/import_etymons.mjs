// The Han etymons (本字) that a source names for words written in Chữ Nôm or Sawndip.
//
// English Wiktionary gives the etymon in a word's etymology section and lists the word's characters
// in the same entry. The World Loanword Database (WOLD) dates Vietnamese loans and names their
// source. It lists no characters, so the few words it adds are matched by meaning, by hand.
// 漢字音典 MCPDict supplies the Pinghua reading of each etymon of a Zhuang word, for comparison. Its table
// is by LeiMaau, whose original puts each row at one of five levels.
//
//   bun scripts/import_etymons.mjs --read <dir>   read raw-wiktextract-data.jsonl.gz in <dir> into cache/wikt-etymons.jsonl
//   bun scripts/import_etymons.mjs                write data/etymons.json from the cached files
import { Database } from 'bun:sqlite'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { CACHE, fetchOnce } from './lib.mjs'
import { buildEtymons } from './sources/etymons.mjs'

const REDUCED = join(CACHE, 'wikt-etymons.jsonl')
const OUT = join(import.meta.dirname, '..', 'data', 'etymons.json')
const WOLD_COMMIT = '1df62b9bdc7292b35982aea49b4d5bd1951f6f3e'
const TINGZI_COMMIT = '1be08c3e'
const TINGZI = `https://raw.githubusercontent.com/leimaau/Nanning-Dialect-Manual/${TINGZI_COMMIT}/${encodeURIComponent('南寧亭子平話單字讀音表(總表).tsv')}`
const WOLD = `https://raw.githubusercontent.com/lexibank/wold/${WOLD_COMMIT}/cldf`

if (process.argv[2] === '--read') {
  if (!process.argv[3]) throw new Error('--read needs the folder of the dump')
  const child = spawn('zcat', [join(process.argv[3], 'raw-wiktextract-data.jsonl.gz')], { stdio: ['ignore', 'pipe', 'inherit'] })
  /** @type {string[]} */
  const rows = []
  for await (const line of createInterface({ input: child.stdout })) {
    if (!/"lang_code": "(vi|za)"/.test(line)) continue
    const entry = JSON.parse(line)
    if (!['vi', 'za'].includes(entry.lang_code) || !entry.etymology_text?.includes('Chinese')) continue
    rows.push(JSON.stringify({
      lang: entry.lang_code,
      word: entry.word,
      pos: entry.pos,
      text: entry.etymology_text,
      forms: (entry.forms ?? []).map((/** @type {{ form?: string }} */ form) => form.form ?? ''),
      glosses: (entry.senses ?? []).map((/** @type {{ glosses?: string[] }} */ sense) => sense.glosses?.at(-1) ?? '').filter(Boolean),
    }))
  }
  // zcat closes its output before it exits, so a cut-short dump shows only in the exit code.
  const code = child.exitCode ?? await new Promise(done => child.once('close', done))
  if (code !== 0 || !rows.length) throw new Error(`the dump was not read to its end (zcat ${code})`)
  writeFileSync(REDUCED, `${rows.join('\n')}\n`)
  console.log(`${rows.length} entries with a Chinese etymology`)
  process.exit()
}

const entries = readFileSync(REDUCED, 'utf8').trim().split('\n').map(line => JSON.parse(line))
const [forms, borrowings, meanings] = await Promise.all(['forms.csv', 'borrowings.csv', 'parameters.csv'].map(async name =>
  readFileSync(await fetchOnce(`${WOLD}/${name}`, `wold/${WOLD_COMMIT.slice(0, 7)}-${name}`), 'utf8')))
const variants = readFileSync(join(CACHE, 'unihan', 'Unihan_Variants.txt'), 'utf8')
/** @type {Map<string, string[]>} */
const pinghua = new Map()
const db = new Database(join(CACHE, 'mcpdict/x/assets/databases/mcpdict.db'), { readonly: true })
for (const row of /** @type {{ chars: string, reading: string }[]} */ (db.query('select 字組 as chars, 讀音 as reading from langs where 語言 = ?').all('南寧亭子'))) {
  for (const char of row.chars.split(' ')) pinghua.set(char, [...pinghua.get(char) ?? [], row.reading])
}
/** Characters with a level 1 row, the most common grade. The author reviewed readings of common characters against literature. */
const common = new Set(readFileSync(await fetchOnce(TINGZI, `tingzi-${TINGZI_COMMIT}.tsv`), 'utf8').trim().split('\n').slice(1)
  .map(line => line.trimEnd().split('\t')).filter(cells => cells.at(-1) === '1').map(cells => cells[1]))
const { entries: rows, skipped } = buildEtymons({ entries, forms, borrowings, meanings, variants, pinghua, common })
const source = {
  wiktionary: 'English Wiktionary, wiktextract dump of 2026-11-04, CC BY-SA 4.0',
  wold: `World Loanword Database, lexibank/wold@${WOLD_COMMIT.slice(0, 7)}, CC BY 4.0`,
  nom: 'ChuNomStandardization, characters of the words taken from WOLD alone',
  pinghua: 'LeiMaau, 南寧亭子平話單字讀音表（總表）, 2019, MIT, read in 漢字音典 MCPDict 20261104',
}
writeFileSync(OUT, `{"source":${JSON.stringify(source)},\n"entries":[\n${rows.map(row => JSON.stringify(row)).join(',\n')}\n]}\n`)
for (const lang of /** @type {const} */ (['vi', 'za'])) {
  const list = rows.filter(row => row.lang === lang)
  console.log(lang, { entries: list.length, words: new Set(list.map(row => row.word)).size, characters: new Set(list.flatMap(row => row.chars)).size,
    etymons: new Set(list.map(row => row.etymon)).size, dated: list.filter(row => row.wold).length, unsettled: list.filter(row => row.unsettled).length })
}
if (process.argv.includes('--skipped')) for (const row of skipped) console.log(`${row.lang}\t${row.word}\t${row.text.replaceAll('\n', ' ')}`)
