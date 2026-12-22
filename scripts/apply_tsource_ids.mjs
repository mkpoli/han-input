// Populate 字統 (zi.tools) IDS on proposal records carrying Taiwan T-source codes (TC-/TD-/TE-).
// Uses the same pinned zi.tools/api/ma/ma/<plane>.json tables that build_charsets.mjs fetches,
// replacing han2ids guesses where a T-source entry exists on 字統.
//
//   HAN_INPUT_CACHE=~/projects/Philology/han-input/cache bun scripts/apply_tsource_ids.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { fetchOnce, sha256 } from './lib.mjs'
import { applyTSourceIdsToRecords, indexZitongPlane, isIdsString, parseTSourceCode, pickBabelStoneIds } from './tsource-ids.mjs'

const ROOT = join(import.meta.dirname, '..')
const CHARSETS = join(ROOT, 'app/public/charsets')
const IDS_DATA = join(ROOT, 'node_modules/ids-input/data')
const ZITONG_BASE = 'https://zi.tools/api/ma/ma/'

/** @param {string} path */
function readGzipLines(path) {
  return gunzipSync(readFileSync(path)).toString('utf8').split('\n')
}

function loadEncodedIds() {
  /** @type {Map<string, string>} */
  const zitools = new Map()
  for (const line of readGzipLines(join(IDS_DATA, 'yi-bai-ids.tsv.gz'))) {
    if (!line || line.startsWith('#')) continue
    const [ch, ids] = line.split('\t')
    if (ch && ids && isIdsString(ids) && !zitools.has(ch)) zitools.set(ch, ids)
  }
  /** @type {Map<string, string>} */
  const babelstone = new Map()
  for (const line of readGzipLines(join(IDS_DATA, 'babelstone-ids.tsv.gz'))) {
    if (!line || line.startsWith('#')) continue
    const [ch, cell] = line.split('\t')
    if (!ch || !cell || babelstone.has(ch)) continue
    const picked = pickBabelStoneIds(cell, 'T')
    if (picked) babelstone.set(ch, picked)
  }
  return { zitools, babelstone }
}

const lockPath = join(CHARSETS, 'sources.json')
const locked = new Map(
  (existsSync(lockPath) ? JSON.parse(readFileSync(lockPath, 'utf8')).inputs ?? [] : [])
    .map((/** @type {{ url: string, sha256: string }} */ item) => [item.url, item.sha256]),
)

const recordFiles = readdirSync(CHARSETS).filter(name => name.endsWith('_records.json')).sort()
/** @type {Set<string>} */
const neededPlanes = new Set()
/** @type {{ file: string, path: string, raw: string, data: any }[]} */
const loaded = []

for (const file of recordFiles) {
  const path = join(CHARSETS, file)
  const raw = readFileSync(path, 'utf8')
  const data = JSON.parse(raw)
  let hasTSource = false
  for (const record of data.records ?? []) {
    const parsed = parseTSourceCode(record.source)
    if (parsed) {
      neededPlanes.add(parsed.plane)
      hasTSource = true
    }
  }
  if (hasTSource) loaded.push({ file, path, raw, data })
}

/** @type {Map<string, Map<string, string>>} */
const planes = new Map()
for (const plane of [...neededPlanes].sort()) {
  const url = `${ZITONG_BASE}${plane}.json`
  const cached = await fetchOnce(url)
  const expected = locked.get(url)
  if (expected && sha256(cached) !== expected) throw new Error(`Source digest changed: ${url}`)
  const payload = JSON.parse(readFileSync(cached, 'utf8'))
  planes.set(plane, indexZitongPlane(payload))
  console.log(`loaded ${plane}.json: ${planes.get(plane)?.size} rows`)
}

const encodedIds = loadEncodedIds()
for (const { file, path, raw, data } of loaded) {
  const stats = applyTSourceIdsToRecords(data.records, planes, encodedIds)
  if (!stats.matched) continue
  const compact = !raw.trimEnd().includes('\n')
  const out = compact ? `${JSON.stringify(data)}\n` : `${JSON.stringify(data, null, 2)}\n`
  writeFileSync(path, out)
  console.log(`${file}: matched=${stats.matched}, replacedGuess=${stats.replacedGuess}, keptGuess=${stats.keptGuess}`)
}
