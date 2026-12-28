// The written shapes of each Kangxi radical, from data/radical-forms.json (scripts/build_radical_forms.mjs).
import { KANGXI_RADICALS } from './radicals.js'

/**
 * @typedef {{ char: string, drawings?: { glyph: string, d: string }[], simplified?: boolean, places: string[], sources: string[], pairs: string[][], chars: string[] }} RadicalForm
 * @typedef {{ radical: number, forms: RadicalForm[] }} RadicalFormRow
 */

/** `/radicals?q=forms` is the whole table, `/radicals?q=forms:虫` the rows for 虫. */
const QUERY = 'forms'

/** @param {string} q @returns {string | null} what the table is filtered by, or null when the address is not the table's */
export function parseFormsQuery(q) {
  if (q === QUERY) return ''
  return q.startsWith(`${QUERY}:`) ? q.slice(QUERY.length + 1) : null
}

/** @param {string} filter */
export const formatFormsQuery = filter => filter ? `${QUERY}:${filter}` : QUERY

/** The ordinary character of a radical: 虫 for ⾍. @param {number} radical */
export const radicalChar = radical => KANGXI_RADICALS[radical - 1].normalize('NFKC')

/** How many shapes the table shows, drawings of one code point counted apart. @param {readonly RadicalFormRow[]} rows */
export const countForms = rows => rows.reduce((sum, row) => sum + row.forms.reduce((shapes, form) => shapes + (form.drawings?.length ?? 1), 0), 0)

/**
 * Rows whose number, radical, shapes or examples hold any character of the filter. A character that is
 * a radical or a shape finds its own rows alone, so 虫 does not bring up every row with 虫 as an example.
 * @param {readonly RadicalFormRow[]} rows @param {string} filter
 */
export function filterRadicalForms(rows, filter) {
  const wanted = filter.normalize('NFKC').replace(/\s/gu, '')
  if (!wanted) return [...rows]
  if (/^\d+$/.test(wanted)) return rows.filter(row => row.radical === Number(wanted))
  const found = new Set([...wanted].flatMap(char => {
    const named = rows.filter(row => char === radicalChar(row.radical) || row.forms.some(form => form.char === char))
    return named.length ? named : rows.filter(row => row.forms.some(form => form.chars.includes(char) || form.pairs.some(pair => pair.includes(char))))
  }))
  return rows.filter(row => found.has(row))
}

/** @param {string} source `cjkvi`, or `ucv:275a` for an entry of the UCV list @param {Record<string, { url: string }>} sources */
export function formSource(source, sources) {
  const [id, entry] = source.split(':')
  return entry
    ? { label: `${id.toUpperCase()} ${entry}`, href: `${sources[id].url}#ucv-${entry}` }
    : { label: id.toUpperCase(), href: sources[id].url }
}
