// Scans that Glyph Atlas took away while the dictionary pages here still show them. Each of its publishes
// adds a line for every image it withdraws (`scripts/atlas3/withdrawn_images.py` there):
//   v3/withdrawn-images/images.jsonl.gz  {"key", "book", "at", "publish", "shown_by": ["han-input"] | null}
// An image can come back to its address, so a line only says which addresses to ask; a 404 decides.
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { glyphAtlasMediaUrl } from '../src/dictionary-trace.js'

/** @typedef {import('../src/dictionary-trace.js').RawCharPayload} RawCharPayload */
/** @typedef {import('../src/dictionary-trace.js').RawGlyphCut} RawGlyphCut */
/** @typedef {{ scans: number, contexts: number, bare: number }} Dropped */

const LIST = 'r2:glyph-atlas/v3/withdrawn-images/images.jsonl.gz'
const KEY = /^[0-9a-f]{64}$/
const ASKED_AT_ONCE = 24

/** The keys named in the list, which may arrive packed or already unpacked. @param {Uint8Array} raw */
export function withdrawnKeys(raw) {
  const text = Buffer.from(raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw) : raw).toString('utf8')
  /** @type {Set<string>} */
  const keys = new Set()
  for (const line of text.split('\n')) {
    if (!line.trim()) continue
    const { key } = JSON.parse(line)
    if (typeof key !== 'string' || !KEY.test(key)) throw new Error('a line names no image key')
    keys.add(key)
  }
  return keys
}

/** Reads the list from the Glyph Atlas bucket; rclone answers a file that does not exist with nothing. */
export function readWithdrawn() {
  const { status, stdout, stderr, error } = spawnSync('rclone', ['cat', LIST], { maxBuffer: 1 << 30 })
  if (error) throw error
  if (status !== 0) throw new Error(`rclone cat failed: ${stderr.toString().trim().slice(0, 300)}`)
  return withdrawnKeys(stdout)
}

/**
 * The keys whose address answers 404. Any other answer, or none, leaves the image in place.
 * @param {string[]} keys @param {typeof fetch} [read]
 */
export async function goneImages(keys, read = fetch) {
  /** @type {Set<string>} */
  const gone = new Set()
  const queue = [...keys]
  await Promise.all(Array.from({ length: Math.min(ASKED_AT_ONCE, queue.length) }, async () => {
    for (let key = queue.pop(); key; key = queue.pop()) {
      const response = await read(glyphAtlasMediaUrl(key), { method: 'HEAD', signal: AbortSignal.timeout(20_000) }).catch(() => null)
      if (response?.status === 404) gone.add(key)
    }
  }))
  return gone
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
 * as a new file, since the staged one shares its contents with the cache.
 * @param {string} dataDir @param {Set<string>} withdrawn @param {typeof fetch} [read]
 * @returns {Promise<Dropped & { asked: number }>}
 */
export async function dropWithdrawn(dataDir, withdrawn, read = fetch) {
  const dropped = { scans: 0, contexts: 0, bare: 0 }
  const dir = join(dataDir, 'q')
  if (!withdrawn.size || !existsSync(dir)) return { ...dropped, asked: 0 }
  /** @type {Map<string, string[]>} */
  const shown = new Map()
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.gz')) continue
    const text = gunzipSync(readFileSync(join(dir, name))).toString('utf8')
    const keys = [...new Set(text.match(/\b[0-9a-f]{64}\b/g))].filter(key => withdrawn.has(key))
    if (keys.length) shown.set(name, keys)
  }
  const asked = [...new Set([...shown.values()].flat())]
  const gone = await goneImages(asked, read)
  for (const [name, keys] of shown) {
    if (!keys.some(key => gone.has(key))) continue
    const file = join(dir, name)
    const shard = JSON.parse(gunzipSync(readFileSync(file)).toString('utf8'))
    if (!dropImages(shard, gone, dropped)) continue
    rmSync(file)
    writeFileSync(file, gzipSync(JSON.stringify(shard), { level: 9 }))
  }
  return { ...dropped, asked: asked.length }
}
