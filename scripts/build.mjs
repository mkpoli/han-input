// Builds app/public/data from the pinned sources in cache/.
//   roles.tsv.gz     character, semantic part, phonetic part, evidence, IDS, language, readings, optional local matches
//   <id>-forms.tsv.gz  source form outside the character index, then one reading per column
//   s/<id>.tsv.gz    one method: code, tab, its characters
//   c/<bucket>.gz    every code of every method, by its first two folded characters
//   x/<plane>.gz     every code of every character, by code point: character, method, then one code per column
//   m/<bucket>.gz    meaning words to characters
//   p/<plane>.gz     parts to the characters written with them
//   g/<bucket>.gz    runs of parts to the characters written with them, as sources spell them, then
//                    each character described by one operator over just that run, after its operator
//   i/<plane>.gz     each character's descriptions as the source writes them, and the sources
//   ids-components.json  BabelStone's numbered components: PUA character, description, fragment,
//                        and the CHISE entities each aligns with
//   chars.tsv.gz     character, rank, strokes, radical. The rank is one number, low first:
//                    tier * 1e7 + corpus position * 100 + strokes. The tier is school grade (1-6), Joyo/IICore
//                    (10), Jinmeiyo/Korean education (20), UnihanCore2020 (30), then block (40-60); kana take 5
//                    and hentaigana and Nushu 70. The position is 1 for the commonest character of the
//                    classical-text frequency table and 99999 for one it lacks.
//   methods.json     what the above were made from
import { appendFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { NEST_BUCKETS, charBucket, codeBucket, fold, inScope, isHan, nestBucket, partBucket, pinyinDigits, runBucket, wordBucket } from '../src/fold.js'
import { readUnihan, unihanMethods, rankChars } from './sources/unihan.mjs'
import { FREQUENCY_SOURCE, readFrequency } from './sources/frequency.mjs'
import { IDS_SOURCES, components, nestedRuns, partsOf, readDescriptions, runsOf, wholeRun } from './sources/ids.mjs'
import { indexRoleReadings, roleRows } from './sources/roles.mjs'
import { allMethods } from './sources/index.mjs'
import { meaningWords } from './sources/meaning.mjs'
import { rhymeTable } from './sources/qieyun.mjs'
import { scratch } from './lib.mjs'
import * as OpenCC from 'opencc-js'

const OUT = join(import.meta.dirname, '..', 'app', 'public', 'data')
const SPOOL = scratch('spool')
for (const dir of ['s', 'c', 'x', 'm', 'p', 'n', 'i', 'g']) rmSync(join(OUT, dir), { recursive: true, force: true })
rmSync(SPOOL, { recursive: true, force: true })
for (const dir of ['s', 'c', 'x', 'm', 'p', 'n', 'i', 'g']) mkdirSync(join(OUT, dir), { recursive: true })
for (const dir of ['c', 'x', 'm']) mkdirSync(join(SPOOL, dir), { recursive: true })

const gz = (/** @type {string} */ text) => gzipSync(text, { level: 6 })

/** Rows wait in memory and go to disk in lumps, since the corpus is many million rows. */
class Spool {
  /** @param {string} dir */
  constructor(dir) { this.dir = dir; /** @type {Map<string, string[]>} */ this.rows = new Map(); this.held = 0 }
  /** @param {string} bucket @param {string} row */
  add(bucket, row) {
    let list = this.rows.get(bucket)
    if (!list) this.rows.set(bucket, list = [])
    list.push(row)
    if (++this.held > 2_000_000) this.flush()
  }
  flush() {
    for (const [bucket, list] of this.rows) appendFileSync(join(SPOOL, this.dir, bucket), `${list.join('\n')}\n`)
    this.rows.clear()
    this.held = 0
  }
}
const codes = new Spool('c')
const chars = new Spool('x')

console.log('reading Unihan')
// The frequency table is privately supplied, so a missing copy stops the build before the heavy steps.
const positions = readFrequency()
const fields = await readUnihan()
const methods = [...unihanMethods(fields), ...await allMethods()]

const toHans = OpenCC.Converter({ from: 'hk', to: 'cn' })
/** Kana, Nüshu and Small Seal met in any table, for the ordering file. */
const derived = new Set()
const manifest = []
const ids = new Set()
for (const { id } of methods) {
  if (ids.has(id)) throw new Error(`two methods share the id ${id}`)
  ids.add(id)
}
for (const method of methods) {
  /** @type {Map<string, Set<string>>} */
  const table = new Map()
  for (const [code, char] of method.entries) {
    if (!inScope(char)) continue
    if (!isHan(char)) derived.add(char)
    let set = table.get(code)
    if (!set) table.set(code, set = new Set())
    set.add(char)
  }
  if (!table.size) { console.warn(`  left out ${method.id}: no rows`); continue }
  // The role comparison needs the inverse of the CNS pronunciation table.
  if (method.id === 'cns-zhuyin') {
    const zhuyin = new Map()
    for (const [code, chars] of table) {
      for (const char of chars) zhuyin.set(char, [zhuyin.get(char),code].filter(Boolean).join(' '))
    }
    fields.set(method.id, zhuyin)
  }
  const lines = [...table].map(([code, set]) => [code, [...set].join('')])
  lines.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
  writeFileSync(join(OUT, 's', `${method.id}.tsv.gz`), gz(lines.map(line => line.join('\t')).join('\n')))
  if (method.formReadings) {
    const forms = [...method.formReadings].map(([form, codes]) => [form, ...codes].join('\t'))
    writeFileSync(join(OUT, `${method.id}-forms.tsv.gz`), gz(forms.join('\n')))
  }
  const covered = new Set()
  /** @type {Map<string, string[]>} */
  const perChar = new Map()
  for (const [code, set] of lines) {
    const forms = new Set([fold(code)])
    if (method.tone === 'pinyin') forms.add(pinyinDigits(code))
    for (const form of forms) if (form) codes.add(codeBucket(form), `${form}\t${code}\t${method.id}\t${set}`)
    for (const char of set) {
      covered.add(char)
      let list = perChar.get(char)
      if (!list) perChar.set(char, list = [])
      list.push(code)
    }
  }
  indexRoleReadings(fields, method.id, perChar)
  for (const [char, list] of perChar) chars.add(charBucket(char), `${char}\t${method.id}\t${list.join('\t')}`)
  manifest.push({
    id: method.id, family: method.family, names: { ...method.names, hans: method.names.hans ?? (method.names.zh ? toHans(method.names.zh) : undefined) }, keys: method.keys, about: method.about,
    source: method.source, codes: table.size, chars: covered.size,
  })
  console.log(`  ${method.id}: ${table.size} codes, ${covered.size} characters`)
}
codes.flush()
for (const bucket of readdirSync(join(SPOOL, 'c'))) writeFileSync(join(OUT, 'c', `${bucket}.gz`), gz(readFileSync(join(SPOOL, 'c', bucket), 'utf8').trimEnd()))


for (const [char, gloss] of fields.get('kDefinition') ?? []) chars.add(charBucket(char), `${char}\t:gloss\t${gloss}`)
// Cards get the roles with their existing character shard. Only a role
// search needs the full table, including the display reading.
const descriptions = await readDescriptions()
const ranked = rankChars(fields, positions)
const rank = new Map(ranked.map(([char,n]) => [char,n]))
const pairs = await roleRows(fields, descriptions)
pairs.sort(([a],[b]) => (rank.get(a) ?? Infinity) - (rank.get(b) ?? Infinity))
console.log('component roles', pairs.length)
for (const [char, semantic, phonetic, source, ids,,, match] of pairs) {
  chars.add(charBucket(char), [char, ':roles', semantic, phonetic, source, ids, ...(match ? [match] : [])].join('\t'))
}
writeFileSync(join(OUT, 'roles.tsv.gz'), gz(pairs.map(row => row.join('\t')).join('\n')))
chars.flush()
for (const bucket of readdirSync(join(SPOOL, 'x'))) writeFileSync(join(OUT, 'x', `${bucket}.gz`), gz(readFileSync(join(SPOOL, 'x', bucket), 'utf8').trimEnd()))

console.log('meanings')
const words = await meaningWords(fields)
/** @type {Map<string, string[]>} */
const wordFiles = new Map()
for (const [word, list] of words) {
  const bucket = wordBucket(word)
  if (!wordFiles.has(bucket)) wordFiles.set(bucket, [])
  ;/** @type {string[]} */ (wordFiles.get(bucket)).push(`${word}\t${list.join('')}`)
}
for (const [bucket, rows] of wordFiles) writeFileSync(join(OUT, 'm', `${bucket}.gz`), gz(rows.join('\n')))

console.log('writing')
/** @type {Map<string, string[]>} */
const writingFiles = new Map()
for (const [char, rows] of descriptions) {
  const bucket = charBucket(char)
  if (!writingFiles.has(bucket)) writingFiles.set(bucket, [])
  for (const row of rows) /** @type {string[]} */ (writingFiles.get(bucket)).push(`${char}\t${row.notation}\t${row.regions}\t${row.sources.join(',')}`)
}
for (const [bucket, rows] of writingFiles) writeFileSync(join(OUT, 'i', `${bucket}.gz`), gz(rows.join('\n')))
writeFileSync(join(OUT, 'ids.json'), JSON.stringify({ sources: IDS_SOURCES }))
writeFileSync(join(OUT, 'order.json'), JSON.stringify({ sources: [FREQUENCY_SOURCE] }))
writeFileSync(join(OUT, 'ids-components.json'), JSON.stringify(components()))

console.log('parts')
/** @type {Map<string, string[]>} */
const partFiles = new Map()
/** The nested characters, apart since only grouping by depth reads them: 黑 → 黨儻戃,熏勳. @type {Map<string, string[]>} */
const nestFiles = new Map()
for (const [part, list] of partsOf(descriptions)) {
  const bucket = partBucket(part)
  if (!partFiles.has(bucket)) partFiles.set(bucket, [])
  ;/** @type {string[]} */ (partFiles.get(bucket)).push(`${part}\t${list.map(([char]) => char).join('')}`)
  const nested = nestedRuns(list)
  if (!nested) continue
  const nest = nestBucket(part)
  if (!nestFiles.has(nest)) nestFiles.set(nest, [])
  ;/** @type {string[]} */ (nestFiles.get(nest)).push(`${part}\t${nested}`)
}
for (const [bucket, rows] of partFiles) writeFileSync(join(OUT, 'p', `${bucket}.gz`), gz(rows.join('\n')))
// Every bucket is written, even empty, so the app can tell a missing file from a part with nothing nested.
for (let at = 0; at < NEST_BUCKETS; at++) {
  const bucket = at.toString(16).padStart(3, '0')
  writeFileSync(join(OUT, 'n', `${bucket}.gz`), gz((nestFiles.get(bucket) ?? []).join('\n')))
}

console.log('shapes')
/** @type {Map<string, Set<string>>} */
const shapes = new Map()
/** Characters described by one operator over exactly the run, with that operator. @type {Map<string, Map<string, string>>} */
const wholeShapes = new Map()
for (const [char, rows] of descriptions) {
  for (const { text } of rows) {
    for (const run of runsOf(text, [2, 3])) {
      let chars = shapes.get(run)
      if (!chars) shapes.set(run, chars = new Set())
      chars.add(char)
    }
    const whole = wholeRun(text)
    if (!whole) continue
    let chars = wholeShapes.get(whole.run)
    if (!chars) wholeShapes.set(whole.run, chars = new Map())
    if (!chars.has(char)) chars.set(char, whole.operator)
  }
}
/** @type {Map<string, string[]>} */
const shapeFiles = new Map()
for (const [run, chars] of shapes) {
  const bucket = runBucket(run)
  if (!shapeFiles.has(bucket)) shapeFiles.set(bucket, [])
  const whole = [...(wholeShapes.get(run) ?? [])].map(([char, operator]) => operator + char).join('')
  ;/** @type {string[]} */ (shapeFiles.get(bucket)).push(`${run}\t${[...chars].join('')}${whole ? `\t${whole}` : ''}`)
}
for (const [bucket, rows] of shapeFiles) writeFileSync(join(OUT, 'g', `${bucket}.gz`), gz(rows.join('\n')))
writeFileSync(join(OUT, 'variants.json.gz'), gz(readFileSync(join(import.meta.dirname, '..', 'data', 'variants.json'), 'utf8')))
const hanVariantBlocks = join(import.meta.dirname, '..', 'node_modules', 'han-variants', 'data', 'blocks')
if (existsSync(hanVariantBlocks)) {
  const dest = join(OUT, 'variants')
  rmSync(dest, { recursive: true, force: true })
  cpSync(hanVariantBlocks, dest, { recursive: true })
}
const hanVariantDataDir = join(import.meta.dirname, '..', 'node_modules', 'han-variants', 'data')
if (existsSync(join(hanVariantDataDir, 'components.tsv')) && existsSync(join(hanVariantDataDir, 'layouts.tsv'))) {
  const metaDest = join(OUT, 'variants-meta')
  mkdirSync(metaDest, { recursive: true })
  writeFileSync(join(metaDest, 'components.tsv.gz'), gz(readFileSync(join(hanVariantDataDir, 'components.tsv'), 'utf8')))
  writeFileSync(join(metaDest, 'layouts.tsv.gz'), gz(readFileSync(join(hanVariantDataDir, 'layouts.tsv'), 'utf8')))
}

// Modern kana come among the commonest characters, and hentaigana, Nüshu and Small Seal after every block of Han.
const derivedRows = [...derived].map(char => [char, (/[\u3040-\u30FF]/.test(char) ? 5 : 70) * 1e7, 0, ''])
writeFileSync(join(OUT, 'chars.tsv.gz'), gz([...ranked, ...derivedRows].map(row => row.join('\t')).join('\n')))
writeFileSync(join(OUT, 'rhymes.json.gz'), gz(JSON.stringify(rhymeTable())))
// Two tables of one method keep the same name, so where they come from tells them apart.
const uses = new Map()
for (const { names } of manifest) uses.set(names.en, (uses.get(names.en) ?? 0) + 1)
for (const entry of manifest) {
  if (uses.get(entry.names.en) < 2) continue
  const from = entry.source.name.split(',')[0].replace(/^rime\//, '').replace(/^Unihan.*/, 'Unihan')
  const names = /** @type {Record<string, string | undefined>} */ (entry.names)
  for (const key of Object.keys(names)) if (names[key]) names[key] += ` · ${from}`
}
writeFileSync(join(OUT, 'methods.json'), JSON.stringify(manifest))
rmSync(SPOOL, { recursive: true, force: true })
console.log(`${manifest.length} methods`)
