// The signs made for units of measure, as each proposer wrote them. `data/units.json` holds one list per proposal;
// the views of /units are arrangements of it.

/** @typedef {{ zh: string, en: string }} Label */
/** @typedef {'length' | 'capacity' | 'mass' | 'area' | 'fraction' | 'mechanics' | 'electricity' | 'light' | 'various'} Quantity */
/**
 * A sign and its unit. `readings` are as printed: the original name and the adopted name in the dictionary of 1932,
 * one kana name in the Japanese books; `corrected` is the usual name where that is a misprint, `blotted` marks one unclear kana. `unsure` is a doubt of the source, `unclear` a blurred print. `deduced` marks a value that follows from the rule of its list only.
 * @typedef {{ unit: string, char?: string, ids?: string, variant?: string, name?: string, meaning?: Label,
 *   values?: string[], readings?: string[], corrected?: string, blotted?: boolean, tone?: 'departing' | 'level-or-rising',
 *   unsure?: boolean, unclear?: boolean, deduced?: boolean }} UnitCell
 */
/** @typedef {{ quantity: Quantity, page?: string, cells: UnitCell[] }} UnitRow */
/** `nameLang` is set when the names are printed in simplified characters. */
/** @typedef {{ id: string, title?: Label, when?: Label, mark?: Label, compare?: boolean, nameLang?: 'zh-Hans', variantNote?: Label, rows: UnitRow[] }} UnitList */
/** @typedef {{ id: string, land: 'jp' | 'cn', by: Label, when: Label, source: string, parts: UnitList[] }} Proposer */
/** @typedef {{ id: string, short: string, label: string, url?: string, modern?: boolean }} UnitSource */
/** `joins` names the lists that are shown together. @typedef {{ sources: UnitSource[], elsewhereCount: number, joins: string[][], proposers: Proposer[] }} UnitDataset */

export const QUANTITIES = /** @type {const} */ (['length', 'capacity', 'mass', 'area', 'fraction', 'mechanics', 'electricity', 'light', 'various'])

/** The columns of the side-by-side view. */
export const COMPARED = /** @type {const} */ ({
  length: ['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm'],
  capacity: ['kl', 'hl', 'dal', 'l', 'dl', 'cl', 'ml'],
  mass: ['t', '100 kg', '10 kg', 'kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg'],
  area: ['ha', 'a', 'ca'],
  fraction: [
    '10³³', '10³⁰', '10²⁷', '10²⁴', '10²¹', '10¹⁸', '10¹⁵', '10¹²', '10⁹',
    '10⁶', '10⁵', '10⁴', '10³', '10²', '10', '10⁰',
    '10⁻¹', '10⁻²', '10⁻³', '10⁻⁴', '10⁻⁵', '10⁻⁶', '10⁻⁷', '10⁻⁸', '10⁻⁹', '10⁻¹⁰', '10⁻¹¹', '10⁻¹²',
    '10⁻¹³', '10⁻¹⁴', '10⁻¹⁵', '10⁻¹⁶', '10⁻¹⁷', '10⁻¹⁸', '10⁻¹⁹', '10⁻²⁰', '10⁻²¹', '10⁻²²', '10⁻²³', '10⁻²⁴',
    '10⁻²⁵', '10⁻²⁶', '10⁻²⁷', '10⁻²⁸', '10⁻²⁹', '10⁻³⁰', '10⁻³¹', '10⁻³²', '10⁻³³', '10⁻³⁴', '10⁻³⁵', '10⁻³⁶',
  ],
})

const BASES = /** @type {Partial<Record<Quantity, string>>} */ ({ length: 'm', capacity: 'l', mass: 'g', area: 'a', fraction: '' })
const PREFIXES = /** @type {Record<string, number>} */ ({ M: 6, k: 3, h: 2, da: 1, '': 0, d: -1, c: -2, m: -3, µ: -6 })
const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹'

/** The power of ten of a unit against metre, litre, gram or are; undefined for a unit outside the decimal system. @param {string} unit @param {Quantity} quantity */
export function exponentOf(unit, quantity) {
  const base = BASES[quantity]
  if (base === undefined) return undefined
  if (quantity === 'mass' && unit === 't') return 6
  const [, factor = '', minus, power = '', rest = ''] = unit.match(/^(?:(10+)(?:(⁻)?([⁰¹²³⁴⁵⁶⁷⁸⁹]+))? ?)?(.*)$/u) ?? []
  const prefix = (base ? rest.endsWith(base) : !rest) ? PREFIXES[rest.slice(0, rest.length - base.length)] : undefined
  if (prefix === undefined || !unit) return undefined
  const raised = power ? Number([...power].map(digit => SUPERSCRIPTS.indexOf(digit)).join('')) * (minus ? -1 : 1) : Math.max(factor.length - 1, 0)
  return prefix + raised
}

/** A power of ten as a heading. @param {number} exponent */
export const powerOf = exponent => exponent === 0 ? '1' : exponent === 1 ? '10' : `10${exponent < 0 ? '⁻' : ''}${[...String(Math.abs(exponent))].map(digit => SUPERSCRIPTS[Number(digit)]).join('')}`

/**
 * Exact multipliers between adjacent imperial / US customary units of the same quantity, ordered smaller → larger.
 * `label` is shown above the connector line; `equation` gives the direction-independent screen-reader text.
 * @typedef {{ label: string, equation: string }} UnitStep
 */
const IMPERIAL_STEPS = /** @type {Partial<Record<Quantity, Record<string, UnitStep>>>} */ ({
  length: {
    'inch>foot': { label: '×12', equation: '1 foot = 12 inches' },
    'foot>yard': { label: '×3', equation: '1 yard = 3 feet' },
    'yard>chain': { label: '×22', equation: '1 chain = 22 yards' },
    'chain>mile': { label: '×80', equation: '1 mile = 80 chains' },
    'foot>fathom': { label: '×6', equation: '1 fathom = 6 feet' },
    'fathom>mile': { label: '×880', equation: '1 mile = 880 fathoms' },
    'foot>mile': { label: '×5280', equation: '1 mile = 5280 feet' },
  },
  capacity: {
    'gill>pint': { label: '×4', equation: '1 pint = 4 gills' },
    'pint>quart': { label: '×2', equation: '1 quart = 2 pints' },
    'quart>gallon': { label: '×4', equation: '1 gallon = 4 quarts' },
    'gallon>peck': { label: 'UK ×2', equation: '1 imperial peck = 2 imperial gallons' },
    'peck>bushel': { label: '×4', equation: '1 bushel = 4 pecks' },
    'gallon>bushel': { label: 'UK ×8', equation: '1 imperial bushel = 8 imperial gallons' },
  },
  mass: {
    'ounce>pound': { label: 'avdp ×16', equation: '1 avoirdupois pound = 16 avoirdupois ounces' },
    'pound>hundredweight': { label: 'UK ×112 · US ×100', equation: '1 hundredweight = 112 pounds (UK) or 100 pounds (US)' },
    'hundredweight>ton': { label: '×20', equation: '1 ton = 20 hundredweight' },
    'stone>hundredweight': { label: 'UK ×8', equation: '1 imperial hundredweight = 8 stone' },
    'ounce>stone': { label: 'avdp ×224', equation: '1 stone = 224 avoirdupois ounces' },
  },
})

/**
 * Multiplier between two adjacent imperial units in either ascending or descending order, or undefined when they
 * are not directly linked within one system.
 * @param {string} from @param {string} to @param {Quantity} quantity @returns {UnitStep | undefined}
 */
export function unitStep(from, to, quantity) {
  const table = IMPERIAL_STEPS[quantity]
  if (!table) return undefined
  return table[`${from}>${to}`] ?? table[`${to}>${from}`]
}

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
 * Count live Rare Character Compendium entries tagged `metrology` that are not already represented
 * on `/units` (matching by encoded character, primary IDS, or alternate IDS).
 * @param {UnitDataset} dataset
 * @param {readonly { tags?: readonly string[], mappedChar?: string, ids?: string | null, allIds?: readonly string[] }[]} rccEntries
 */
export function countElsewhereMetrology(dataset, rccEntries) {
  const known = new Set()
  for (const cell of cellsOf(dataset)) {
    if (cell.char) known.add(cell.char)
    if (cell.ids) known.add(cell.ids)
    if (cell.variant) known.add(cell.variant)
  }
  let count = 0
  for (const entry of rccEntries) {
    if (!entry.tags?.includes('metrology')) continue
    const forms = [entry.mappedChar, entry.ids, ...(entry.allIds ?? [])].filter(Boolean)
    if (!forms.some(form => known.has(form))) count += 1
  }
  return count
}

/** What names a list among the lists it is shown with. @param {Proposer} proposer @param {UnitList} part @returns {Label} */
export const tagOf = (proposer, part) => part.mark ?? proposer.when

/** @typedef {{ proposer: Proposer, part: UnitList }} ListOfProposer */
/** A sign and the lists that have it for the unit. `unsure` names those that doubt it. @typedef {{ cell: UnitCell, lists: UnitList[], unsure: UnitList[] }} Form */
/** @typedef {{ quantity: Quantity, lists: ListOfProposer[], cells: { unit: string, forms: Form[] }[] }} JoinedRow */
/** @typedef {{ id: string, lists: ListOfProposer[], rows: JoinedRow[] }} Card */

/** The rows of several lists as one, each unit with every sign the lists give it. @param {ListOfProposer[]} lists @returns {JoinedRow[]} */
export function joinedRows(lists) {
  const quantities = [...new Set(lists.flatMap(({ part }) => part.rows.map(row => row.quantity)))]
  return quantities.map(quantity => {
    const having = lists.filter(({ part }) => part.rows.some(row => row.quantity === quantity))
    /** @type {JoinedRow['cells']} */
    const cells = []
    for (const { part } of having) {
      let at = 0
      for (const cell of part.rows.filter(row => row.quantity === quantity).flatMap(row => row.cells)) {
        const found = cells.findIndex(({ unit }) => unit === cell.unit)
        if (found < 0) cells.splice(at, 0, { unit: cell.unit, forms: [] })
        else at = found
        const { forms } = cells[at++]
        const same = forms.find(form => signOf(form.cell) === signOf(cell))
        if (same) same.lists.push(part)
        else forms.push({ cell, lists: [part], unsure: [] })
        if (cell.unsure) (same ?? forms[forms.length - 1]).unsure.push(part)
      }
    }
    return { quantity, lists: having, cells }
  })
}

/**
 * The decimal rows of a card on common columns, one for each power of ten that the card has, and the rows that have no such order.
 * A row with two units of one power has no order either. A single decimal row has nothing to stand in line with and stays with the others.
 * @param {JoinedRow[]} rows
 */
export function alignedRows(rows) {
  const placed = rows.map(row => ({ row, exponents: row.cells.map(({ unit }) => exponentOf(unit, row.quantity)) }))
  const decimal = placed.filter(({ exponents }) => !exponents.includes(undefined) && new Set(exponents).size === exponents.length)
  if (decimal.length < 2) return { columns: [], aligned: [], others: rows }
  const columns = [...new Set(decimal.flatMap(({ exponents }) => /** @type {number[]} */ (exponents)))].sort((a, b) => b - a)
  return {
    columns,
    aligned: decimal.map(({ row, exponents }) => ({ row, cells: columns.map(column => row.cells[exponents.indexOf(column)]) })),
    others: placed.filter(item => !decimal.includes(item)).map(({ row }) => row),
  }
}

/**
 * The lists in the order of the page. Lists that agree in most signs share a card, and proposers that share a card share a section.
 * @param {UnitDataset} dataset @returns {{ id: string, land: 'jp' | 'cn', proposers: Proposer[], cards: Card[] }[]}
 */
export function sectionsOf(dataset) {
  const all = dataset.proposers.flatMap(proposer => proposer.parts.map(part => ({ proposer, part })))
  const leadOf = new Map(dataset.joins.flatMap(ids => ids.map(id => [id, ids[0]])))
  /** @type {Map<string, ListOfProposer[]>} */
  const cards = new Map()
  for (const list of all) {
    const lead = leadOf.get(list.part.id) ?? list.part.id
    cards.set(lead, [...(cards.get(lead) ?? []), list])
  }
  /** @type {ReturnType<typeof sectionsOf>} */
  const sections = []
  for (const [id, lists] of cards) {
    const card = { id, lists, rows: joinedRows(lists) }
    const { proposer } = lists[0]
    const section = sections.find(item => item.id === proposer.id)
    if (section) {
      section.cards.push(card)
      section.proposers = [...new Set([...section.proposers, ...lists.map(list => list.proposer)])]
    }
    else sections.push({ id: proposer.id, land: proposer.land, proposers: [...new Set(lists.map(list => list.proposer))], cards: [card] })
  }
  return sections
}

/**
 * One row for each card with a sign in the columns of the quantity.
 * @param {UnitDataset} dataset @param {keyof typeof COMPARED} quantity
 */
export function comparedRows(dataset, quantity) {
  const units = /** @type {readonly string[]} */ (COMPARED[quantity])
  return sectionsOf(dataset).flatMap(({ land, cards }) => cards.flatMap(({ id, lists }) => {
    const row = joinedRows(lists.filter(({ part }) => part.compare)).find(item => item.quantity === quantity)
    const columns = units.map(unit => row?.cells.find(cell => cell.unit === unit))
    return row && columns.some(Boolean) ? [{ id, land, lists: row.lists, columns }] : []
  }))
}

/**
 * The signs of the Japanese books with their kana, one row for each sign, unit and printed reading, with the books that have it.
 * @param {UnitDataset} dataset @param {Quantity} quantity
 */
export function kanaRows(dataset, quantity) {
  const books = dataset.proposers.filter(({ land, parts }) => land === 'jp' && parts.some(part => part.rows.some(row => row.cells.some(cell => cell.readings))))
  /** @type {Map<string, { key: string, cell: UnitCell, books: Proposer[] }>} */
  const rows = new Map()
  for (const book of books) for (const cell of book.parts.flatMap(part => part.rows.filter(row => row.quantity === quantity).flatMap(row => row.cells))) {
    if (!cell.readings) continue
    const key = JSON.stringify([signOf(cell), cell.unit, cell.readings[0], cell.corrected, cell.blotted])
    const row = rows.get(key) ?? { key, cell, books: [] }
    row.books.push(book)
    rows.set(key, row)
  }
  const order = /** @type {readonly string[]} */ (COMPARED[/** @type {keyof typeof COMPARED} */ (quantity)] ?? [])
  const place = (/** @type {string} */ unit) => order.includes(unit) ? order.indexOf(unit) : order.length
  return { books, rows: [...rows.values()].sort((a, b) => place(a.cell.unit) - place(b.cell.unit)) }
}
