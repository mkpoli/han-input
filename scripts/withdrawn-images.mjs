// Scans that Glyph Atlas took away while the dictionary pages here still show them. Each of its publishes
// adds a line for every image it withdraws (`scripts/atlas3/withdrawn_images.py` there):
//   v3/withdrawn-images/images.jsonl.gz  {"key", "book", "at", "publish", "shown_by": ["han-input"] | null}
// An image can come back, so a line only says which images to look up. The image map there decides; the
// address itself may go on answering from a cache long after the image is withdrawn:
//   v3/media/<first 3 digits of the key>.json.gz  {"keys": {"<other 61 digits>": …}, …}
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

/** @typedef {import('../src/dictionary-trace.js').RawCharPayload} RawCharPayload */
/** @typedef {import('../src/dictionary-trace.js').RawGlyphCut} RawGlyphCut */
/** @typedef {{ scans: number, contexts: number, bare: number }} Dropped */

const BUCKET = 'r2:glyph-atlas'
const LIST = `${BUCKET}/v3/withdrawn-images/images.jsonl.gz`
const MAPS = 'v3/media'
/** All 4,096 maps take about six minutes. */
const COPY_MAX_MS = 15 * 60_000
const KEY = /^[0-9a-f]{64}$/

/** @param {Uint8Array} raw a file that may arrive packed or already unpacked */
const textOf = raw => Buffer.from(raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw).toString('utf8')

/** The keys named in the list. @param {Uint8Array} raw */
export function withdrawnKeys(raw) {
  /** @type {Set<string>} */
  const keys = new Set()
  for (const line of textOf(raw).split('\n')) {
    if (!line.trim()) continue
    const { key } = JSON.parse(line)
    if (typeof key !== 'string' || !KEY.test(key)) throw new Error('a line names no image key')
    keys.add(key)
  }
  return keys
}

/** Reads the list from the Glyph Atlas bucket; rclone answers a file that does not exist with nothing. */
export function readWithdrawn() {
  const { status, stdout, stderr, error } = spawnSync('rclone', ['cat', LIST], { maxBuffer: 1 << 30, timeout: 5 * 60_000 })
  if (error) throw error
  if (status !== 0) throw new Error(`rclone cat failed: ${stderr.toString().trim().slice(0, 300)}`)
  return withdrawnKeys(stdout)
}

/** Copies the image maps of these prefixes into `dir`; one that did not arrive counts as unknown. @param {string[]} prefixes @param {string} dir */
function copyMaps(prefixes, dir) {
  const names = join(dir, 'names')
  writeFileSync(names, prefixes.map(prefix => `${prefix}.json.gz\n`).join(''))
  spawnSync('rclone', ['copy', `${BUCKET}/${MAPS}`, dir, '--files-from-raw', names, '--no-traverse', '--transfers', '32', '--checkers', '32', '--quiet'], { stdio: 'inherit', timeout: COPY_MAX_MS })
}

/**
 * The keys that the image maps no longer hold, and how many could not be looked up because their map is
 * missing, damaged or empty. Those images stay in place.
 * @param {string[]} keys @param {(prefixes: string[], dir: string) => void} [copy]
 */
export function goneImages(keys, copy = copyMaps) {
  /** @type {Set<string>} */
  const gone = new Set()
  let unknown = 0
  if (!keys.length) return { gone, unknown }
  /** @type {Map<string, string[]>} */
  const byPrefix = new Map()
  for (const key of keys) {
    const prefix = key.slice(0, 3), group = byPrefix.get(prefix)
    if (group) group.push(key)
    else byPrefix.set(prefix, [key])
  }
  const dir = mkdtempSync(join(tmpdir(), 'han-input-atlas-maps-'))
  try {
    copy([...byPrefix.keys()], dir)
    for (const [prefix, group] of byPrefix) {
      /** @type {Record<string, unknown> | null} */
      let mapped = null
      try { mapped = JSON.parse(textOf(readFileSync(join(dir, `${prefix}.json.gz`)))).keys } catch { /* counted below */ }
      if (!mapped || typeof mapped !== 'object' || Array.isArray(mapped) || !Object.keys(mapped).length) { unknown += group.length; continue }
      for (const key of group) if (!Object.hasOwn(mapped, key.slice(3))) gone.add(key)
    }
  } finally { rmSync(dir, { recursive: true, force: true }) }
  return { gone, unknown }
}

/**
 * Takes images out of one shard. A cut without its character image goes; one that only lost its
 * context keeps the character. `bare` counts the books left without any scan of a character.
 * @param {Record<string, RawCharPayload>} shard @param {Set<string>} gone @param {Dropped} dropped
 * @returns {boolean} whether the shard changed
 */
export function dropImages(shard, gone, dropped) {
  let changed = false
  for (const entry of Object.values(shard)) {
    const books = entry._ga
    if (!books || Array.isArray(books)) continue
    for (const [book, cuts] of Object.entries(books)) {
      if (!cuts.some(([head, context]) => gone.has(head) || gone.has(context))) continue
      changed = true
      /** @type {RawGlyphCut[]} */
      const kept = []
      for (const cut of cuts) {
        if (gone.has(cut[0])) { dropped.scans++; continue }
        if (gone.has(cut[1])) { dropped.contexts++; kept.push([cut[0], '', cut[2]]) } else kept.push(cut)
      }
      if (kept.length) books[book] = kept
      else { dropped.bare++; delete books[book] }
    }
    if (!Object.keys(books).length) delete entry._ga
  }
  return changed
}

/**
 * Takes withdrawn images out of the dictionary shards staged under `dataDir`. A changed shard is written
 * as a new file and moved into place: the staged one shares its contents with the cache, and a shard that
 * went missing here would be deleted from the live site.
 * @param {string} dataDir @param {Set<string>} withdrawn @param {typeof goneImages} [lookUp]
 * @returns {Dropped & { named: number, unknown: number }}
 */
export function dropWithdrawn(dataDir, withdrawn, lookUp = goneImages) {
  const dropped = { scans: 0, contexts: 0, bare: 0 }
  const dir = join(dataDir, 'q')
  if (!withdrawn.size || !existsSync(dir)) return { ...dropped, named: 0, unknown: 0 }
  /** @type {Map<string, string[]>} */
  const shown = new Map()
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.gz')) continue
    const text = gunzipSync(readFileSync(join(dir, name))).toString('utf8')
    const keys = [...new Set(text.match(/\b[0-9a-f]{64}\b/g))].filter(key => withdrawn.has(key))
    if (keys.length) shown.set(name, keys)
  }
  const named = [...new Set([...shown.values()].flat())]
  const { gone, unknown } = lookUp(named)
  for (const [name, keys] of shown) {
    if (!keys.some(key => gone.has(key))) continue
    const file = join(dir, name)
    const shard = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'))
    if (!dropImages(shard, gone, dropped)) continue
    writeFileSync(`${file}.new`, gzipSync(JSON.stringify(shard), { level: 9 }))
    renameSync(`${file}.new`, file)
  }
  return { ...dropped, named: named.length, unknown }
}
