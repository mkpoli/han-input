// Meanings and Sawndip spellings of Zhuang words, from Wiktionary, for /sawndip.
//
//   bun scripts/import_sawndip_words.mjs --read <dir>   read the English extract and the Chinese dump in <dir> into cache/wikt-sawndip.json
//   bun scripts/import_sawndip_words.mjs                write data/sawndip-words.json from the cached file
//
// Only words that some source writes in Sawndip are kept.
import { spawn } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { CACHE, fetchOnce } from './lib.mjs'
import { buildSawndipWords, decodeXml } from './sources/sawndip-words.mjs'

const REDUCED = join(CACHE, 'wikt-sawndip.json')
const OUT = join(import.meta.dirname, '..', 'data', 'sawndip-words.json')
const ENGLISH = 'raw-wiktextract-data.jsonl.gz'
const CHINESE = 'Chinese/zhwiktionary-20261101-pages-articles.xml.bz2'
const TABLE = 'https://raw.githubusercontent.com/DracoLoong/sawndip-tables/HEAD/Sawndip-table_2026-01-11-2205.txt'

/** @param {string} command @param {string} file @param {(line: string) => void} each */
async function read(command, file, each) {
  const child = spawn(command, [file], { stdio: ['ignore', 'pipe', 'inherit'] })
  const closed = new Promise(done => child.once('close', done))
  for await (const line of createInterface({ input: child.stdout })) each(line)
  if (await closed !== 0) throw new Error(`${file} was not read to its end`)
}

if (process.argv[2] === '--read') {
  const root = process.argv[3]
  if (!root) throw new Error('--read needs the folder of the dumps')
  mkdirSync(CACHE, { recursive: true })
  /** @type {object[]} */
  const english = []
  /** @type {{ head: string, za: string[], zh: string[] }[]} */
  const linked = []
  await read('zcat', join(root, ENGLISH), line => {
    if (!line.includes('"lang_code": "za"')) return
    const entry = JSON.parse(line)
    if (entry.lang_code === 'za') { english.push({ word: entry.word, senses: entry.senses, forms: entry.forms }); return }
    if (entry.lang_code !== 'en') return
    /** @type {Map<string, { za: Set<string>, zh: Set<string> }>} */
    const senses = new Map()
    for (const { lang_code: lang, word, sense = '', tags } of entry.translations ?? []) {
      if (!word || !['za', 'zh', 'cmn'].includes(lang) || (lang !== 'za' && tags?.length)) continue
      const row = senses.get(sense) ?? { za: new Set(), zh: new Set() }
      senses.set(sense, row)
      // The traditional form stands before the simplified one.
      row[lang === 'za' ? 'za' : 'zh'].add(word.split(' /')[0])
    }
    for (const { za, zh } of senses.values()) if (za.size && zh.size) linked.push({ head: entry.word, za: [...za], zh: [...zh] })
  })
  /** @type {[string, string[]][]} */
  const chinese = []
  let title = ''
  /** @type {string[] | null} */
  let section = null
  await read('bzcat', join(root, CHINESE), line => {
    const page = /<title>([^<]+)<\/title>/.exec(line)
    if (page) { title = decodeXml(page[1]); section = null; return }
    const text = decodeXml(line.replace(/^.*<text[^>]*>/, '').replace('</text>', ''))
    if (/^==[^=].*==\s*$/.test(text)) {
      section = /^==\s*(?:壮语|壯語|\{\{=?-?za-?=?\}\})\s*==/.test(text) ? [] : null
      if (section) chinese.push([title, section])
      return
    }
    section?.push(text)
    if (line.includes('</text>')) section = null
  })
  writeFileSync(REDUCED, JSON.stringify({ english, chinese, linked }))
  console.log(`${english.length} English entries, ${chinese.length} Chinese sections, ${linked.length} shared senses`)
  process.exit()
}

const { english, chinese, linked } = JSON.parse(readFileSync(REDUCED, 'utf8'))
const listed = new Set(readFileSync(await fetchOnce(TABLE), 'utf8').split(/\r?\n/)
  .filter(line => line && !line.startsWith('#')).map(line => line.split('\t')[1]))
const words = buildSawndipWords(english, chinese, linked).filter(row => row.forms || listed.has(row.word))
writeFileSync(OUT, `[\n${words.map(row => JSON.stringify(row)).join(',\n')}\n]\n`)
console.log(`${words.length} words, ${words.filter(row => row.zh).length} with a Chinese meaning, ${words.filter(row => row.en).length} with an English one`)
