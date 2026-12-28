// Writes data/gukja.json: the Korean characters for sounds in the open IDS data, with their readings.
// Only the rows of Korean Wikipedia's list are taken.
import { writeFileSync } from 'node:fs'
import { readDialectInputs } from './sources/dialect-inputs.mjs'
import { openIdsRows } from './sources/charsets-dialect.mjs'

// Code points of Extension J (Unicode 18.0), which the pinned data does not give yet.
/** @type {Record<string, string>} */
const NEWER = { '⿱古乙': '𲏔', '⿱未乙': '𲏕', '⿱夫乙': '𲏋', '⿱介乙': '𲏎', '⿱右乙': '𲏖', '⿱句乙': '𲏙', '⿱少乙': '𲏍', '⿱代乙': '𲏚', '⿱叱乙': '𲏗' }

const { openIds } = await readDialectInputs(new URL('../app/public/charsets', import.meta.url).pathname)
const [head, ...lines] = openIds.trimEnd().split('\n')
const listed = [head, ...lines.filter(line => line.includes('ko-wp-gukja'))].join('\n')
const rows = /** @type {const} */ (['korean', 'gugyeol']).flatMap(group => openIdsRows(listed, group).map(row => {
  const char = row.char || NEWER[row.ids ?? '']
  return { ...(char && { char }), ids: row.ids, reading: row.readings[0]?.[1] ?? '', ...(group === 'gugyeol' && { gugyeol: true }) }
}))
writeFileSync(new URL('../data/gukja.json', import.meta.url), '[\n' + rows.map(row => JSON.stringify(row)).join(',\n') + '\n]\n')
console.log(rows.length)
