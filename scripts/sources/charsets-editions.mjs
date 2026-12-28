// Import SHA-256-verified classical dictionary edition headword lists into the
// character-set catalogue under the "Dictionary editions" (字書版本) group, and
// provide pairwise edition comparison (set overlap + local reading-order inversions).
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { membersText } from '../charset-members.mjs'

export const EDITION_GROUP = 'Dictionary editions'
const IDS_RE = /[\u2FF0-\u2FFF\u31EF]/

/** @typedef {{ char: string, locator: string, tier: string, cropId: string }} EditionRow */

/** @param {string} text @returns {boolean} */
export function isEncodedScalar(text) {
  if (!text) return false
  const chars = [...text]
  if (chars.length !== 1) return false
  return !IDS_RE.test(text)
}

/** Parse a reading-order edition headwords TSV (`char\tlocator\ttier\tcrop_id`).
 * @param {string} tsv
 * @returns {EditionRow[]} */
export function parseEditionTsv(tsv) {
  /** @type {EditionRow[]} */
  const rows = []
  const lines = tsv.split(/\r?\n/)
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line || line.startsWith('#')) continue
    if (i === 0 && line.startsWith('char\t')) continue
    const [char = '', locator = '', tier = '', cropId = ''] = line.split('\t')
    rows.push({ char, locator, tier, cropId })
  }
  return rows
}

/** Verify a TSV file's SHA-256 against the manifest entry and parse its rows.
 * @param {string} filePath
 * @param {string} expectedSha256
 * @returns {EditionRow[]} */
export function readVerifiedEditionTsv(filePath, expectedSha256) {
  const bytes = readFileSync(filePath)
  const actual = createHash('sha256').update(bytes).digest('hex')
  if (expectedSha256 && actual !== expectedSha256) {
    throw new Error(`SHA-256 mismatch for ${filePath}: expected ${expectedSha256}, got ${actual}`)
  }
  return parseEditionTsv(bytes.toString('utf8'))
}

/** Compare two parsed edition headword lists: shared/exclusive sets + local order inversions.
 * @param {EditionRow[]} rowsA
 * @param {EditionRow[]} rowsB */
export function compareEditions(rowsA, rowsB) {
  /** @type {Map<string, number>} */
  const countA = new Map()
  /** @type {Map<string, number>} */
  const countB = new Map()
  /** @type {Map<string, number>} */
  const posA = new Map()
  /** @type {Map<string, number>} */
  const posB = new Map()

  rowsA.forEach((r, idx) => {
    if (!r.char) return
    countA.set(r.char, (countA.get(r.char) ?? 0) + 1)
    if (!posA.has(r.char)) posA.set(r.char, idx)
  })
  rowsB.forEach((r, idx) => {
    if (!r.char) return
    countB.set(r.char, (countB.get(r.char) ?? 0) + 1)
    if (!posB.has(r.char)) posB.set(r.char, idx)
  })

  const setA = new Set(countA.keys())
  const setB = new Set(countB.keys())
  const shared = [...setA].filter(ch => setB.has(ch))
  const onlyA = [...setA].filter(ch => !setB.has(ch))
  const onlyB = [...setB].filter(ch => !setA.has(ch))
  const union = setA.size + setB.size - shared.length
  const minSize = Math.min(setA.size, setB.size)

  // Local adjacent order inversions on shared unique-occurrence headwords
  const uniqShared = shared.filter(ch => countA.get(ch) === 1 && countB.get(ch) === 1)
  uniqShared.sort((x, y) => (posA.get(x) ?? 0) - (posA.get(y) ?? 0))
  /** @type {{ a: string, b: string }[]} */
  const localInversions = []
  for (let i = 0; i + 1 < uniqShared.length; i++) {
    const a = uniqShared[i]
    const b = uniqShared[i + 1]
    if ((posB.get(a) ?? 0) > (posB.get(b) ?? 0)) {
      localInversions.push({ a, b })
    }
  }

  return {
    countA: setA.size,
    countB: setB.size,
    sharedCount: shared.length,
    onlyACount: onlyA.length,
    onlyBCount: onlyB.length,
    jaccard: union ? Number((shared.length / union).toFixed(4)) : 0,
    overlap: minSize ? Number((shared.length / minSize).toFixed(4)) : 0,
    containmentAinB: setA.size ? Number((shared.length / setA.size).toFixed(4)) : 0,
    containmentBinA: setB.size ? Number((shared.length / setB.size).toFixed(4)) : 0,
    onlyASample: onlyA.slice(0, 30),
    onlyBSample: onlyB.slice(0, 30),
    localInversionsCount: localInversions.length,
    localInversionsSample: localInversions.slice(0, 20),
  }
}

/** Write per-edition charset files from a verified manifest and append catalogue entries.
 * @param {any[]} catalogue
 * @param {string} manifestPath
 * @param {string} outDir
 * @param {(text: string) => string} [hans]
 * @returns {any[]} */
export function writeEditionSets(catalogue, manifestPath, outDir, hans = s => s) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  if (!Array.isArray(manifest.editions) || !manifest.editions.length) {
    throw new Error(`No editions in manifest: ${manifestPath}`)
  }
  const baseDir = dirname(manifestPath)
  mkdirSync(outDir, { recursive: true })
  /** @type {any[]} */
  const added = []

  for (const ed of manifest.editions) {
    const tsvPath = join(baseDir, ed.file)
    const rows = readVerifiedEditionTsv(tsvPath, ed.sha256)
    /** @type {string[]} */
    const encoded = []
    /** @type {Set<string>} */
    const seenEnc = new Set()
    /** @type {string[]} */
    const unencoded = []
    /** @type {Set<string>} */
    const seenUnenc = new Set()
    /** @type {string[]} */
    const codeLines = []

    for (const row of rows) {
      if (!row.char) continue
      if (isEncodedScalar(row.char)) {
        if (!seenEnc.has(row.char)) {
          seenEnc.add(row.char)
          encoded.push(row.char)
          if (row.locator) codeLines.push(`${row.char}\t${row.locator}`)
        }
      } else if (!seenUnenc.has(row.char)) {
        seenUnenc.add(row.char)
        unencoded.push(row.char)
      }
    }

    const id = `ed_${ed.id.replace(/[^a-z0-9]+/gi, '_')}`
    writeFileSync(join(outDir, `${id}.txt`), membersText(encoded))
    if (codeLines.length) {
      writeFileSync(join(outDir, `${id}.codes.tsv`), codeLines.join('\n') + '\n')
    }
    let records
    if (unencoded.length) {
      const idsFile = `${id}.ids.json`
      writeFileSync(
        join(outDir, idsFile),
        JSON.stringify({
          title: `${ed.work_title}（${ed.label}）IDS headwords`,
          complete: true,
          scope: 'Unencoded dictionary headwords represented by Ideographic Description Sequences.',
          documents: [],
          records: unencoded.map(source => ({ document: 'ids', source, kind: 'ids' })),
        }) + '\n',
      )
      records = { file: `/charsets/${idsFile}`, count: unencoded.length, glyphs: 0 }
    }

    const zhName = `${ed.work_title}（${ed.label}）`
    const entry = {
      id,
      group: EDITION_GROUP,
      workId: ed.work_id,
      editionId: ed.id,
      family: ed.family,
      label: zhName,
      names: { en: `${ed.work_title} (${ed.label})`, zh: zhName, hans: hans(zhName), ja: zhName, ko: zhName },
      chars: encoded.length,
      total: rows.length,
      encoded: encoded.length,
      unencoded: unencoded.length,
      ...(codeLines.length ? { codes: `/charsets/${id}.codes.tsv` } : {}),
      ...(records ? { records, recordsNote: false } : {}),
      source: {
        name: ed.holder || 'Glyph Atlas',
        url: ed.url || `https://glyphatlas.org/zh-Hant/stemma?work=${encodeURIComponent(ed.work_id)}`,
        licence: ed.licence || '',
        sha256: ed.sha256,
      },
      columns: 16,
    }
    catalogue.push(entry)
    added.push(entry)
  }
  return added
}

/** The edition entries already in a charsets directory. Their headword lists come from a manifest
 * outside the repository, through `import_edition_headwords.mjs`, so a rebuild of the other sets
 * carries them over. An entry whose member file is gone stops the build.
 * @param {string} dir @returns {{ id: string, group: string, chars: number }[]} */
export function keepEditions(dir) {
  const index = join(dir, 'index.json')
  if (!existsSync(index)) return []
  /** @type {{ id: string, group: string, chars: number }[]} */
  const editions = JSON.parse(readFileSync(index, 'utf8')).filter((/** @type {{ group: string }} */ row) => row.group === EDITION_GROUP)
  for (const { id, chars } of editions) {
    const found = readFileSync(join(dir, `${id}.txt`), 'utf8').split('\n').filter(Boolean).length
    if (found !== chars) throw new Error(`${id} lists ${chars} characters and holds ${found}`)
  }
  return editions
}
