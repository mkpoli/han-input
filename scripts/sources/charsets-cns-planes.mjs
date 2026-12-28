// CNS 11643 planes 3 to 10 by 全字庫's own mapping. 字統 lists the planes cell by cell, but folds a
// compatibility ideograph into the ordinary one and keeps positions that 全字庫 has merged since.
import { execFileSync } from 'node:child_process'
import { isHan } from '../../src/fold.js'
import { isPrivateUse } from '../charset-members.mjs'

/** 字統's set of each plane. @type {Record<string, number>} */
export const CNS_PLANES = { t3: 3, t4: 4, t5: 5, t6: 6, t7: 7, t9: 9, ta: 10 }

/** Cells whose page on https://www.cns11643.gov.tw is newer than the mapping file of 2026-08-05,
 * read on 2026-12-29. Unihan's kIRG_TSource gives the first eight the same character. */
export const LIVE_CELLS = new Map([
  ['3-3565', 0x22505], ['3-4B6F', 0x2F888], ['3-4F78', 0x2FA08], ['4-2634', 0x2B73A], ['5-2B33', 0x2669C],
  ['6-6430', 0x2EA07], ['7-2B55', 0x4BCE], ['7-2D55', 0x3862], ['10-255C', 0x204F2], ['10-616A', 0x249E9],
])

/** CNS code (`6-2963`) to code point, private-use ones included. @param {string[]} texts @returns {Map<string, number>} */
export function cnsMapping(texts) {
  return new Map(texts.flatMap(text => text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).map(line => {
    const [cns, hex] = line.split('\t')
    return /** @type {[string, number]} */ ([cns.toUpperCase(), parseInt(hex, 16)])
  })))
}

/** @param {string} zip MapingTables.zip */
export const readCnsMapping = zip => cnsMapping(['BMP', '2', '3', '15'].map(plane =>
  execFileSync('unzip', ['-p', zip, `Unicode/CNS2UNICODE_Unicode ${plane}.txt`], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })))

/** `6-2963` for plane 6, row 9, cell 67, which 字統 writes `0967`. @param {number} plane @param {string} code */
const cellOf = (plane, code) => `${plane}-${[code.slice(0, 2), code.slice(2)].map(part => (Number(part) + 0x20).toString(16).toUpperCase()).join('')}`
/** @param {string} cell */
const codeOf = cell => (cell.split('-')[1].match(/../g) ?? []).map(part => String(parseInt(part, 16) - 0x20).padStart(2, '0')).join('')

/** 字統's rows with the character 全字庫 gives each cell. Where 全字庫 has only a private-use slot,
 * 字統's reading stays; a cell 全字庫 no longer has is left out, and a Han character 字統 lacks is added.
 * @param {[string, string, ...unknown[]][]} rows @param {number} plane @param {Map<string, number>} mapping */
export function planeRows(rows, plane, mapping, live = LIVE_CELLS) {
  const at = (/** @type {string} */ cell) => live.get(cell) ?? mapping.get(cell)
  /** @type {Map<string, [string, string, ...unknown[]]>} */
  const kept = new Map()
  for (const [code, glyph, ...rest] of rows) {
    const point = at(cellOf(plane, code))
    if (point === undefined) continue
    kept.set(code, [code, isPrivateUse(point) ? glyph : String.fromCodePoint(point), ...rest])
  }
  for (const cell of mapping.keys()) {
    const point = at(cell) ?? 0
    if (!cell.startsWith(`${plane}-`) || kept.has(codeOf(cell)) || isPrivateUse(point) || !isHan(String.fromCodePoint(point))) continue
    kept.set(codeOf(cell), [codeOf(cell), String.fromCodePoint(point)])
  }
  return [...kept.values()].sort(([a], [b]) => a < b ? -1 : 1)
}
