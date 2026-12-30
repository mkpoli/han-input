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

/** @typedef {{ row: CharTable, labels: Names }} CompactTableTag */

/** @type {Record<number, Names>} */
const GTG_LEVEL_LABELS = {
  1: { en: 'CN L1', zh: '通規一', hans: '通规一', ja: '通規一', ko: '통규1' },
  2: { en: 'CN L2', zh: '通規二', hans: '通规二', ja: '通規二', ko: '통규2' },
  3: { en: 'CN L3', zh: '通規三', hans: '通规三', ja: '通規三', ko: '통규3' },
  4: { en: 'CN Var', zh: '通規附', hans: '通规附', ja: '通規附', ko: '통규부' },
}

/** @type {Record<string, Names>} */
const TABLE_TAG_LABELS = {
  g_tg: { en: 'CN Std', zh: '通規', hans: '通规', ja: '通規', ko: '통규' },
  g_cy: { en: 'CN Common', zh: '陸常用', hans: '陆常用', ja: '中常用', ko: '중상용' },
  g_ty: { en: 'CN Gen', zh: '陸通用', hans: '陆通用', ja: '中通用', ko: '중통용' },
  t_a: { en: 'TW Common', zh: '臺常用', hans: '台常用', ja: '台常用', ko: '대상용' },
  t_b: { en: 'TW Sec', zh: '臺次常', hans: '台次常', ja: '台次常', ko: '대차상' },
  t_c: { en: 'TW Rare', zh: '臺罕用', hans: '台罕用', ja: '台罕用', ko: '대한용' },
  t_xz: { en: 'TW Added', zh: '臺新增', hans: '台新增', ja: '台新增', ko: '대신증' },
  h_cy: { en: 'HK Common', zh: '港常用', hans: '港常用', ja: '港常用', ko: '홍상용' },
  j_jy: { en: 'JP Jōyō', zh: '日常用', hans: '日常用', ja: '常用', ko: '일상용' },
  j_jm: { en: 'JP Jinmei', zh: '日人名', hans: '日人名', ja: '人名用', ko: '일인명' },
  j_hg: { en: 'JP Hyōgai', zh: '日表外', hans: '日表外', ja: '表外', ko: '일표외' },
  k_gy: { en: 'KR Edu', zh: '韓基礎', hans: '韩基础', ja: '韓基礎', ko: '교육용' },
  k_im: { en: 'KR Name', zh: '韓人名', hans: '韩人名', ja: '韓人名', ko: '인명용' },
  k_jm: { en: 'KR Name', zh: '韓人名', hans: '韩人名', ja: '韓人名', ko: '인명용' },
  s_hl: { en: 'SG Pri', zh: '新小學', hans: '新小学', ja: '新小学', ko: '싱초등' },
  cjk_808: { en: 'CJK 808', zh: 'CJK808', hans: 'CJK808', ja: 'CJK808', ko: 'CJK808' },
}

/** Priority order per region so a character gets at most one compact tag per region. */
const REGION_TAG_PRIORITY = [
  ['g_tg', 'g_cy', 'g_ty'],
  ['t_a', 't_b', 't_c', 't_xz'],
  ['h_cy'],
  ['j_jy', 'j_jm', 'j_hg'],
  ['k_gy', 'k_im', 'k_jm'],
  ['s_hl'],
  ['cjk_808'],
]

/** Pick compact one-line charset tags (at most one representative key table per region).
 * @param {CharTable[]} rows @returns {CompactTableTag[]} */
export function compactTableTags(rows) {
  if (!rows.length) return []
  const byId = new Map(rows.map(row => [row.id, row]))
  /** @type {CompactTableTag[]} */
  const tags = []
  for (const ids of REGION_TAG_PRIORITY) {
    const id = ids.find(candidate => byId.has(candidate))
    if (!id) continue
    const row = /** @type {CharTable} */ (byId.get(id))
    const labels = id === 'g_tg' ? (GTG_LEVEL_LABELS[row.level] ?? TABLE_TAG_LABELS.g_tg) : TABLE_TAG_LABELS[id]
    if (labels) tags.push({ row, labels })
  }
  return tags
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
