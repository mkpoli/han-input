// The Glyph Atlas images this site shows from their addresses there, handed over with every release.
// Glyph Atlas reads the list before it removes an image (`scripts/atlas3/outside_uses.py` there):
//   /data/build.json                 {"commit": …, "atlas_images": {"path": …, "sha256": …, "count": …, "since": …}}
//   /data/atlas-images-<hash>.txt.gz one 64-digit image key a line
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { parseRawCuts } from '../src/dictionary-trace.js'

// `since` is when this list replaced another. Cached pages of the release before show its images for up
// to 25 hours more (`cache-control` of `/data/*` in `worker/index.js`), so an image may go only after that.

/** @typedef {{ path: string, sha256: string, count: number }} AtlasImages */

const ADDRESS = /\/atlas\/media\/([0-9a-f]{64})\.webp/g
const TEXT = /\.(?:html|js|mjs|css|json|tsv|txt|svg|xml|webmanifest)(?:\.gz)?$/
const SHARD = /(?:^|\/)q\/[^/]+\.gz$/

/** Adds every image address written out in `text`. @param {string} text @param {Set<string>} keys */
function addAddresses(text, keys) {
  for (const [, key] of text.matchAll(ADDRESS)) keys.add(key)
}

/**
 * Adds the character and context images of every cut in a dictionary shard, read as the page reads them.
 * @param {Record<string, import('../src/dictionary-trace.js').RawCharPayload>} shard @param {Set<string>} keys
 */
function addCuts(shard, keys) {
  for (const { _ga: books } of Object.values(shard)) {
    if (!books || Array.isArray(books)) continue
    for (const cuts of Object.values(books)) {
      for (const cut of parseRawCuts(cuts)) {
        addAddresses(cut.headUrl, keys)
        addAddresses(cut.contextUrl, keys)
      }
    }
  }
}

/**
 * Every Glyph Atlas image key the files under these directories show, sorted: the cuts of the
 * dictionary shards in `q/`, and each address written out in any other text file.
 * @param {string[]} roots
 */
export function atlasImageKeys(roots) {
  /** @type {Set<string>} */
  const keys = new Set()
  for (const root of roots) {
    for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      const file = join(entry.parentPath, entry.name)
      const shard = SHARD.test(file)
      if (!shard && !TEXT.test(entry.name)) continue
      const raw = readFileSync(file)
      const text = (entry.name.endsWith('.gz') ? gunzipSync(raw) : raw).toString('utf8')
      if (shard) addCuts(JSON.parse(text), keys)
      addAddresses(text, keys)
    }
  }
  return [...keys].sort()
}

/**
 * The list as it is served, and its entry in the release mark. The name carries the hash, so no
 * cache can answer with the list of another release.
 * @param {string[]} keys
 * @returns {{ body: Uint8Array, mark: AtlasImages }}
 */
export function atlasImageList(keys) {
  if (!keys.length) throw new Error('the list of Glyph Atlas images is empty')
  const body = gzipSync(`${keys.join('\n')}\n`, { level: 9 })
  const sha256 = createHash('sha256').update(body).digest('hex')
  return { body, mark: { path: `atlas-images-${sha256.slice(0, 16)}.txt.gz`, sha256, count: keys.length } }
}

/**
 * What is wrong with the list a site serves, or null when it is the one its mark names.
 * @param {{ headers: Headers, bytes: Uint8Array }} served @param {AtlasImages} mark
 */
export function servedListProblem({ headers, bytes }, mark) {
  const encoding = headers.get('content-encoding')
  if (encoding) return `${mark.path} is served with Content-Encoding ${encoding}`
  if (createHash('sha256').update(bytes).digest('hex') !== mark.sha256) return `${mark.path} is served with other contents`
  return null
}

/**
 * When the site began to show exactly this list: the time its live mark gives when the mark names the
 * same list and still serves it, and now otherwise. A deploy that stopped halfway has withdrawn the list
 * and may have shown other data, so the time starts anew.
 * @param {string} base the site's `/data/` address @param {AtlasImages} mark
 * @param {{ now?: Date, read?: typeof fetch }} [options]
 */
export async function firstShown(base, mark, { now = new Date(), read = fetch } = {}) {
  const live = await read(`${base}build.json?${now.getTime()}`).then(response => response.ok ? response.json() : null).catch(() => null)
  const shown = live?.atlas_images
  if (shown?.sha256 !== mark.sha256 || !(Date.parse(shown.since) <= now.getTime())) return now.toISOString()
  const list = await read(`${base}${mark.path}`, { method: 'HEAD' }).catch(() => null)
  return list?.ok ? shown.since : now.toISOString()
}
