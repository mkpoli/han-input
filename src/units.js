// The signs made for units of measure, as each proposer wrote them. `data/units.json` holds one list per proposal;
// the views of /units are arrangements of it.

/** @typedef {{ zh: string, en: string }} Label */
/** @typedef {'length' | 'capacity' | 'mass' | 'area' | 'fraction' | 'mechanics' | 'electricity' | 'light' | 'various'} Quantity */
/**
 * A sign and its unit. `readings` are as printed: the original name and the adopted name in the dictionary of 1932,
 * one kana name in the Japanese books. `unsure` is a doubt of the source, `unclear` a blurred print. `deduced` marks a value that follows from the rule of its list only.
 * @typedef {{ unit: string, char?: string, ids?: string, variant?: string, name?: string, meaning?: Label,
 *   values?: string[], readings?: string[], readingNote?: 'sic' | 'blotted', tone?: 'departing' | 'level-or-rising',
 *   unsure?: boolean, unclear?: boolean, deduced?: boolean }} UnitCell
 */
/** @typedef {{ quantity: Quantity, page?: string, cells: UnitCell[] }} UnitRow */
/** `nameLang` is set when the names are printed in simplified characters. */
/** @typedef {{ id: string, title?: Label, when?: Label, mark?: Label, compare?: boolean, nameLang?: 'zh-Hans', variantNote?: Label, rows: UnitRow[] }} UnitList */
/** @typedef {{ id: string, land: 'jp' | 'cn', by: Label, when: Label, source: string, parts: UnitList[] }} Proposer */
/** @typedef {{ id: string, short: string, label: string, url?: string, modern?: boolean }} UnitSource */
/** @typedef {{ sources: UnitSource[], elsewhereCount: number, proposers: Proposer[] }} UnitDataset */

export const QUANTITIES = /** @type {const} */ (['length', 'capacity', 'mass', 'area', 'fraction', 'mechanics', 'electricity', 'light', 'various'])

/** The columns of the side-by-side view. */
export const COMPARED = /** @type {const} */ ({
  length: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'],
  capacity: ['kl', 'hl', 'dal', 'l', 'dl', 'cl', 'ml'],
  mass: ['t', '100 kg', '10 kg', 'kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg'],
  area: ['ha', 'a', 'ca'],
})

/** The marks and small signs that need a word of explanation below a table. @param {{ part: UnitList, cells: (UnitCell | undefined)[] }[]} shown */
export const notesOf = shown => ({
  deduced: shown.some(({ cells }) => cells.some(cell => cell?.deduced)),
  unsure: shown.some(({ cells }) => cells.some(cell => cell?.unsure)),
  unclear: shown.some(({ cells }) => cells.some(cell => cell?.unclear)),
  variants: shown.flatMap(({ part, cells }) => part.variantNote && cells.some(cell => cell?.variant) ? [part] : []),
})

/** @param {UnitCell} cell */
export const signOf = cell => /** @type {string} */ (cell.char ?? cell.ids)

/** @param {UnitDataset} dataset @returns {UnitCell[]} */
export const cellsOf = dataset => dataset.proposers.flatMap(({ parts }) => parts.flatMap(({ rows }) => rows.flatMap(({ cells }) => cells)))

/** The structures without a code point, which are shown as drawings. @param {UnitDataset} dataset */
export const drawnSigns = dataset =>
  [...new Set(cellsOf(dataset).flatMap(({ ids, variant = '' }) => [ids ?? '', [...variant].length > 1 ? variant : '']).filter(Boolean))].sort()

/**
 * One row for each proposal with a sign in the columns of the quantity.
 * @param {UnitDataset} dataset @param {keyof typeof COMPARED} quantity
 */
export function comparedRows(dataset, quantity) {
  const units = /** @type {readonly string[]} */ (COMPARED[quantity])
  return dataset.proposers.flatMap(proposer => proposer.parts.filter(part => part.compare).flatMap(part => {
    const cells = part.rows.filter(row => row.quantity === quantity).flatMap(row => row.cells)
    const columns = units.map(unit => cells.find(cell => cell.unit === unit))
    return columns.some(Boolean) ? [{ proposer, part, columns }] : []
  }))
}

/**
 * The signs of the Japanese books, one row for each sign and unit, with the kana of each book.
 * @param {UnitDataset} dataset @param {Quantity} quantity
 */
export function kanaRows(dataset, quantity) {
  const books = dataset.proposers.filter(({ land, parts }) => land === 'jp' && parts.some(part => part.rows.some(row => row.cells.some(cell => cell.readings))))
  /** @type {Map<string, { cell: UnitCell, kana: (UnitCell | undefined)[] }>} */
  const rows = new Map()
  books.forEach((book, at) => {
    for (const cell of book.parts.flatMap(part => part.rows.filter(row => row.quantity === quantity).flatMap(row => row.cells))) {
      const key = `${signOf(cell)} ${cell.unit}`
      const row = rows.get(key) ?? { cell, kana: books.map(() => undefined) }
      row.kana[at] = cell
      rows.set(key, row)
    }
  })
  const order = /** @type {readonly string[]} */ (COMPARED[/** @type {keyof typeof COMPARED} */ (quantity)] ?? [])
  const place = (/** @type {string} */ unit) => order.includes(unit) ? order.indexOf(unit) : order.length
  return { books, rows: [...rows.values()].sort((a, b) => place(a.cell.unit) - place(b.cell.unit)) }
}
