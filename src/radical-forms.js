// The written shapes of each Kangxi radical, from data/radical-forms.json (scripts/build_radical_forms.mjs).
import { KANGXI_RADICALS } from './radicals.js'

/**
 * @typedef {{ char: string, drawings?: { glyph: string, d: string }[], simplified?: boolean, sources: string[], pairs: string[][], chars: string[] }} RadicalForm
 * @typedef {{ radical: number, forms: RadicalForm[] }} RadicalFormRow
 */

/** `/radicals?q=forms` is the whole table, `/radicals?q=forms:虫` the rows for 虫. */
const QUERY = 'forms'

/** @param {string} q @returns {string | null} what the table is filtered by, or null when the address is not the table's */
export function parseFormsQuery(q) {
  const trimmed = q.trim()
  if (trimmed === QUERY) return ''
  return trimmed.startsWith(`${QUERY}:`) ? trimmed.slice(QUERY.length + 1).trim() : null
}

/** @param {string} filter */
export const formatFormsQuery = filter => filter.trim() ? `${QUERY}:${filter.trim()}` : QUERY

/** The ordinary character of a radical: 虫 for ⾍. @param {number} radical */
export const radicalChar = radical => KANGXI_RADICALS[radical - 1].normalize('NFKC')

/** How many shapes the table shows, drawings of one code point counted apart. @param {readonly RadicalFormRow[]} rows */
export const countForms = rows => rows.reduce((sum, row) => sum + row.forms.reduce((shapes, form) => shapes + (form.drawings?.length ?? 1), 0), 0)

/**
 * Rows whose number, radical, shapes or examples hold any character of the filter.
 * @param {readonly RadicalFormRow[]} rows @param {string} filter
 */
export function filterRadicalForms(rows, filter) {
  const wanted = filter.normalize('NFKC').replace(/\s/gu, '')
  if (!wanted) return [...rows]
  if (/^\d+$/.test(wanted)) return rows.filter(row => row.radical === Number(wanted))
  const chars = [...wanted]
  const named = rows.filter(row => chars.some(char => char === radicalChar(row.radical) || row.forms.some(form => form.char === char)))
  if (named.length) return named
  return rows.filter(row => row.forms.some(form => chars.some(char => form.chars.includes(char) || form.pairs.some(pair => pair.includes(char)))))
}

/** @param {string} source `cjkvi`, or `ucv:275a` for an entry of the UCV list @param {Record<string, { url: string }>} sources */
export function formSource(source, sources) {
  const [id, entry] = source.split(':')
  return entry
    ? { label: `UCV ${entry}`, href: `${sources[id].url}#ucv-${entry}` }
    : { label: id.toUpperCase(), href: sources[id].url }
}
