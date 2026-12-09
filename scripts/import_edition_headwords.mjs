#!/usr/bin/env bun
// Import SHA-256-verified edition headwords into app/public/charsets or run a pairwise edition diff.
//
// Usage:
//   bun scripts/import_edition_headwords.mjs --manifest <path/to/manifest.json> [--out app/public/charsets]
//   bun scripts/import_edition_headwords.mjs --manifest <path/to/manifest.json> --compare <edA> <edB>
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import * as OpenCC from 'opencc-js'
import {
  EDITION_GROUP,
  compareEditions,
  readVerifiedEditionTsv,
  writeEditionSets,
} from './sources/charsets-editions.mjs'

const args = process.argv.slice(2)
/** @param {string} name */
function flag(name) {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : null
}

const manifestArg = flag('--manifest')
if (!manifestArg) {
  console.error('Usage: bun scripts/import_edition_headwords.mjs --manifest <manifest.json> [--out <dir>] [--compare <edA> <edB>]')
  process.exit(1)
}
const manifestPath = resolve(manifestArg)

const compareIdx = args.indexOf('--compare')
if (compareIdx >= 0) {
  const edA = args[compareIdx + 1]
  const edB = args[compareIdx + 2]
  if (!edA || !edB) {
    console.error('--compare requires two edition IDs')
    process.exit(1)
  }
  /** @type {{ editions: Array<{ id: string, file: string, sha256: string }> }} */
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  /** @param {string} id */
  const find = id => manifest.editions.find(e => e.id === id)
  const metaA = find(edA)
  const metaB = find(edB)
  if (!metaA || !metaB) {
    console.error(`Edition not found: ${!metaA ? edA : edB}`)
    process.exit(1)
  }
  const baseDir = dirname(manifestPath)
  const rowsA = readVerifiedEditionTsv(join(baseDir, metaA.file), metaA.sha256)
  const rowsB = readVerifiedEditionTsv(join(baseDir, metaB.file), metaB.sha256)
  console.log(JSON.stringify({ a: edA, b: edB, ...compareEditions(rowsA, rowsB) }, null, 2))
  process.exit(0)
}

const outDir = resolve(flag('--out') ?? join(import.meta.dirname, '../app/public/charsets'))
const indexPath = join(outDir, 'index.json')
/** @type {Array<{ group?: string }>} */
const existing = existsSync(indexPath)
  ? JSON.parse(readFileSync(indexPath, 'utf8')).filter(/** @param {{ group?: string }} entry */ entry => entry.group !== EDITION_GROUP)
  : []

const hans = OpenCC.Converter({ from: 'tw', to: 'cn' })
const added = writeEditionSets(existing, manifestPath, outDir, hans)
writeFileSync(indexPath, JSON.stringify(existing, null, 2) + '\n')
console.log(`Imported ${added.length} edition sets into ${outDir}`)
