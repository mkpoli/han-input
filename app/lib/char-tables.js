// Which official tables list a character. The names load once; the membership comes in shards of
// 1,024 code points, so a character costs one small file.

import { charsetUrl } from './charset-url.js'

/** @typedef {{ en: string, zh?: string, hans?: string, ja?: string, ko?: string }} Names */
/** A table holding the character; `level` counts from 1, and 0 is a table without levels.
 * @typedef {{ id: string, group: string, names: Names, level: number, levelNames: Names | null }} CharTable */
/** @typedef {{ shards: number[], sets: { id: string, group: string, names: Names, levels?: Names[] }[] }} TableIndex */

/** @param {string} path */
async function read(path) {
  const response = await fetch(charsetUrl(`tables/${path}`))
  if (!response.ok || (response.headers.get('content-type') ?? '').includes('text/html')) throw new Error('Character tables unavailable')
  return response
}

/** @type {Promise<TableIndex> | null} */
let index = null
const loadIndex = () => index ??= read('index.json').then(response => response.json()).catch(error => { index = null; throw error })

/** @type {Map<number, Promise<Map<string, string>>>} */
const shards = new Map()
/** @param {number} shard */
function loadShard(shard) {
  let pending = shards.get(shard)
  if (!pending) {
    pending = read(`${shard}.tsv`).then(async response => new Map((await response.text()).split('\n').filter(Boolean)
      .map(line => /** @type {[string, string]} */ (line.split('\t'))))).catch(error => { shards.delete(shard); throw error })
    shards.set(shard, pending)
  }
  return pending
}

/** @param {string} char @returns {Promise<CharTable[]>} */
export async function tablesOf(char) {
  if ([...char].length !== 1) return []
  const { shards: present, sets } = await loadIndex()
  const shard = (char.codePointAt(0) ?? 0) >> 10
  if (!present.includes(shard)) return []
  const marks = (await loadShard(shard)).get(char)
  return marks ? marks.split(' ').map(mark => {
    const [at, level] = mark.split('.').map(Number)
    const { id, group, names, levels } = sets[at]
    return { id, group, names, level: level === undefined ? 0 : level + 1, levelNames: level === undefined ? null : levels?.[level] ?? null }
  }) : []
}
