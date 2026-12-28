// The official tables' inputs: the files of one commit of marmooo/kanji-tables, checked against
// official_source.json, and the two Unihan fields that settle a code point.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fetchOnce } from '../lib.mjs'
import { OFFICIAL_SETS } from './charsets-official.mjs'

/** Tables that correct a set already here. */
const CORRECTIONS = ['jp/人名用漢字表_一の表', 'jp/人名用漢字表_二の表', 'cn/通用规范汉字表_一级字', 'cn/通用规范汉字表_二级字', 'cn/通用规范汉字表_三级字']
export const officialFiles = () => [...OFFICIAL_SETS.flatMap(set => set.parts.map(part => part.file)), ...CORRECTIONS]

/** @param {string} commit */
export async function fetchOfficial(commit) {
  /** @type {Map<string, string>} */
  const texts = new Map()
  for (const file of officialFiles()) {
    const path = await fetchOnce(`https://raw.githubusercontent.com/marmooo/kanji-tables/${commit}/${encodeURI(file)}.txt`, `kanji-tables-${commit.slice(0, 8)}-${Buffer.from(file).toString('hex')}.txt`)
    texts.set(file, readFileSync(path, 'utf8'))
  }
  const digest = createHash('sha256')
  for (const [file, text] of texts) digest.update(`${file}\n${text}`)
  return { texts, sha256: digest.digest('hex') }
}

/** @param {string} out the public charsets directory */
export async function readOfficialInputs(out) {
  const lock = JSON.parse(readFileSync(join(out, 'official_source.json'), 'utf8'))
  const { texts, sha256 } = await fetchOfficial(lock.commit)
  if (sha256 !== lock.sha256) throw new Error('kanji-tables changed; review it and update official_source.json')
  const unihan = execFileSync('unzip', ['-p', await fetchOnce('https://www.unicode.org/Public/18.0.0/ucd/Unihan.zip', 'Unihan.zip')], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  /** @type {Set<string>} */
  const jinmeiyo = new Set()
  /** @type {Map<string, string>} */
  const jis0213 = new Map()
  for (const line of unihan.split('\n')) {
    if (!line.startsWith('U+')) continue
    const [cp, field, value] = line.split('\t')
    if (field === 'kJinmeiyoKanji') jinmeiyo.add(String.fromCodePoint(parseInt(cp.slice(2), 16)))
    if (field === 'kJIS0213') {
      const [plane, row, cell] = value.split(',')
      jis0213.set(`${plane}:${row}${cell}`, String.fromCodePoint(parseInt(cp.slice(2), 16)))
    }
  }
  return {
    commit: lock.commit, jinmeiyo, jis0213,
    read: (/** @type {string} */ file) => {
      const text = texts.get(file)
      if (text === undefined) throw new Error(`Unlisted table ${file}`)
      return text
    },
  }
}
