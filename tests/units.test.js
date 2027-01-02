import { describe, expect, test } from 'bun:test'
import rawData from '../data/units.json' with { type: 'json' }
import glyphs from '../app/lib/unit-glyphs.json' with { type: 'json' }
import { COMPARED, QUANTITIES, alignedRows, cellsOf, comparedRows, countElsewhereMetrology, drawnSigns, exponentOf, kanaRows, notesOf, powerOf, sectionsOf, signOf, unitStep } from '../src/units.js'

const data = /** @type {import('../src/units.js').UnitDataset} */ (rawData)
const lists = data.proposers.flatMap(({ parts }) => parts)

describe('unit signs', () => {
  test('every proposal names a listed source and every list has its own id', () => {
    const sources = new Set(data.sources.map(({ id }) => id))
    for (const { id, source } of data.proposers) expect(sources.has(source), id).toBe(true)
    expect(sources.size).toBe(data.sources.length)
    expect(new Set(data.proposers.map(({ id }) => id)).size).toBe(data.proposers.length)
    expect(new Set(lists.map(({ id }) => id)).size).toBe(lists.length)
    for (const id of ['cn-1932', 'cn-1932-other', 'cn-7th']) expect(lists.some(list => list.id === id), id).toBe(true)
    for (const id of ['zihui', 'wu']) expect(sources.has(id), id).toBe(true)
    for (const { id, rows } of lists) expect(new Set(rows.map(({ quantity }) => quantity)).size, id).toBe(rows.length)
  })
  test('every cell has one sign and one unit, once in its row', () => {
    for (const { id, rows } of lists) for (const { quantity, cells } of rows) {
      expect(QUANTITIES).toContain(quantity)
      expect(new Set(cells.map(({ unit }) => unit)).size, `${id} ${quantity}`).toBe(cells.length)
      for (const cell of cells) {
        expect(Boolean(cell.char) !== Boolean(cell.ids), `${id} ${cell.unit}`).toBe(true)
        if (cell.char) expect([...cell.char]).toHaveLength(1)
      }
    }
  })
  test('the stored drawings are those of the signs without a code point', () => {
    expect(Object.keys(glyphs).sort()).toEqual(drawnSigns(data))
  })
  test('the side-by-side view has one column for each unit', () => {
    for (const quantity of /** @type {(keyof typeof COMPARED)[]} */ (Object.keys(COMPARED))) {
      const rows = comparedRows(data, quantity)
      expect(rows.length).toBeGreaterThan(1)
      for (const { columns } of rows) expect(columns).toHaveLength(COMPARED[quantity].length)
    }
  })
  test('joined lists keep every sign and the lists that have it', () => {
    for (const ids of data.joins) for (const id of ids) expect(lists.some(list => list.id === id), id).toBe(true)
    const cards = sectionsOf(data).flatMap(section => section.cards)
    expect(cards.flatMap(card => card.lists.map(({ part }) => part.id)).sort()).toEqual(lists.map(({ id }) => id).sort())
    for (const { rows, lists: own } of cards) for (const { part } of own) for (const { quantity, cells } of part.rows) for (const cell of cells) {
      const shown = rows.find(row => row.quantity === quantity)?.cells.find(({ unit }) => unit === cell.unit)
      expect(shown?.forms.filter(form => form.lists.includes(part)).map(form => signOf(form.cell)), `${part.id} ${cell.unit}`).toEqual([signOf(cell)])
    }
  })
  test('joined lists hold plain signs and keep the order of their units', () => {
    const joined = data.joins.flat()
    expect(new Set(joined).size).toBe(joined.length)
    for (const { lists: own, rows } of sectionsOf(data).flatMap(section => section.cards).filter(card => card.lists.length > 1)) for (const { part } of own) for (const { quantity, cells } of part.rows) {
      for (const cell of cells) for (const key of /** @type {const} */ (['name', 'meaning', 'values', 'variant', 'deduced', 'unclear'])) expect(cell[key], `${part.id} ${cell.unit}`).toBeUndefined()
      const units = rows.find(row => row.quantity === quantity)?.cells.map(({ unit }) => unit) ?? []
      expect(units.filter(unit => cells.some(cell => cell.unit === unit))).toEqual(cells.map(({ unit }) => unit))
    }
  })
  test('the side-by-side view has one row for joined lists and names those with the quantity', () => {
    const named = (/** @type {keyof typeof COMPARED} */ quantity) => comparedRows(data, quantity).map(({ lists: own }) => own.map(({ part }) => part.id)).filter(ids => /^(jp|cn-1928-[4i])/.test(ids[0]))
    expect(named('length')).toEqual([['jp-1891', 'jp-1899', 'jp-1924'], ['cn-1928-4', 'cn-1928-ii']])
    expect(named('area')).toEqual([['jp-1899'], ['jp-1933-iwaya'], ['cn-1928-4']])
  })
  test('a section names every proposer of its cards', () => {
    const section = sectionsOf({ ...data, joins: [['cn-1932-other', 'cn-1950']] }).find(({ id }) => id === 'education')
    expect(section?.proposers.map(({ id }) => id)).toEqual(['education', 'physicists'])
  })
  test('a unit has the power of ten of its quantity', () => {
    expect(['km', 'm', 'mm', 'µm', 'Mm', '10 km', '10⁻⁴ m', 'nautical mile', 'fathom'].map(unit => exponentOf(unit, 'length'))).toEqual([3, 0, -3, -6, 6, 4, -4, undefined, undefined])
    expect(['t', '100 kg', '10 kg', 'g', 'mg', '10⁻¹¹ g', 'ton'].map(unit => exponentOf(unit, 'mass'))).toEqual([6, 5, 4, 0, -3, -11, undefined])
    expect(['ha', 'a', 'ca', 'acre', '市分'].map(unit => exponentOf(unit, 'area'))).toEqual([2, 0, -2, undefined, undefined])
    expect(['10⁴', '10', '10⁻¹²'].map(unit => exponentOf(unit, 'fraction'))).toEqual([4, 1, -12])
    expect([exponentOf('watt', 'mechanics'), exponentOf('m', 'fraction'), exponentOf('', 'length')]).toEqual([undefined, undefined, undefined])
    expect([3, 1, 0, -12].map(powerOf)).toEqual(['10³', '10', '1', '10⁻¹²'])
  })

  test('the decimal rows of a card stand in line and leave gaps', () => {
    const { columns, aligned, others } = alignedRows(sectionsOf(data)[0].cards[0].rows)
    expect(columns).toEqual([6, 3, 2, 1, 0, -1, -2, -3, -6])
    expect(others).toEqual([])
    const signs = Object.fromEntries(aligned.map(({ row, cells }) => [row.quantity, cells.map(cell => cell ? signOf(cell.forms[0].cell) : '')]))
    expect(columns.map((_, index) => signs.length[index] + signs.capacity[index] + signs.mass[index])).toContain('粁竏瓩')
    expect(signs.length[0]).toBe('')
    const twice = { ...aligned[2].row, cells: ['100 kg', '10² kg'].map(unit => ({ ...aligned[2].row.cells[0], unit })) }
    expect(alignedRows([aligned[0].row, aligned[1].row, twice]).others).toEqual([twice])
    for (const { cards } of sectionsOf(data)) for (const { rows } of cards) {
      const result = alignedRows(rows)
      expect(result.aligned.flatMap(({ cells }) => cells.filter(Boolean)).length + result.others.flatMap(({ cells }) => cells).length).toBe(rows.flatMap(({ cells }) => cells).length)
    }
  })

  test('the three Japanese lists are one section without conflicting signs', () => {
    const japan = sectionsOf(data).filter(({ land }) => land === 'jp')
    expect(japan.map(({ proposers }) => proposers.map(({ id }) => id))).toEqual([['observatory', 'takebayashi', 'kageyama'], ['iwaya'], ['rare-068e']])
    const [{ rows }] = japan[0].cards
    expect(rows.every(({ cells }) => cells.every(({ forms }) => forms.length === 1))).toBe(true)
    expect(rows.map(({ cells }) => cells.map(({ unit }) => unit))).toEqual([['km', 'hm', 'dam', 'm', 'dm', 'cm', 'mm', 'µm'], ['kl', 'hl', 'dal', 'l', 'dl', 'cl', 'ml'], ['t', 'kg', 'hg', 'dag', 'g', 'dg', 'cg', 'mg'], ['ha', 'a', 'ca']])
    expect(rows[1].cells[0].forms[0].unsure.map(({ id }) => id)).toEqual(['jp-1891'])
  })
  test('lists 2 and 3 of 1928 differ in the hectare only', () => {
    const card = sectionsOf(data).flatMap(section => section.cards).find(({ id }) => id === 'cn-1928-2')
    expect(card?.rows.flatMap(({ cells }) => cells.filter(({ forms }) => forms.length > 1).map(({ unit }) => unit))).toEqual(['ha'])
  })
  test('the kana view joins the books that agree on a sign, in the order of size', () => {
    const { books, rows } = kanaRows(data, 'length')
    const named = (/** @type {string} */ unit) => rows.filter(({ cell }) => cell.unit === unit).map(row => [row.cell.readings?.[0], ...row.books.map(({ id }) => id)])
    expect(books.map(({ id }) => id)).toEqual(['takebayashi', 'kageyama', 'rare-068e'])
    expect(rows[0].cell.unit).toBe('km')
    expect(named('km')).toEqual([['キロメートル', 'takebayashi', 'kageyama']])
    expect(named('hm')).toEqual([['ヘクメートル', 'takebayashi']])
  })
  test('books that print a sign differently have a row each', () => {
    const changed = structuredClone(data)
    const cell = changed.proposers.find(({ id }) => id === 'kageyama')?.parts[0].rows[0].cells[0]
    if (!cell) throw new Error('no cell')
    cell.readings = ['キロメトル']
    expect(kanaRows(changed, 'length').rows.filter(row => row.cell.unit === 'km').map(row => [row.cell.readings?.[0], ...row.books.map(({ id }) => id)])).toEqual([['キロメートル', 'takebayashi'], ['キロメトル', 'kageyama']])
  })
  test('counts live RCC metrology entries not already listed on /units', () => {
    const sample = [
      { tags: ['metrology'], mappedChar: '粁', ids: '⿰米千', allIds: ['⿰米千'] }, // already on /units by char
      { tags: ['metrology'], mappedChar: '', ids: '⿰亞十', allIds: ['⿰亞十'] }, // already on /units by ids
      { tags: ['metrology'], mappedChar: '', ids: '⿰米𠀀', allIds: ['⿰米𠀀'] }, // not on /units
      { tags: ['metrology', 'other'], mappedChar: '𠀀', ids: null, allIds: [] }, // not on /units
      { tags: ['taboo'], mappedChar: '', ids: '⿰米億', allIds: ['⿰米億'] }, // wrong tag
    ]
    expect(countElsewhereMetrology(data, sample)).toBe(2)
  })
  test('misprinted kana are corrected and kept as printed', () => {
    const wrong = cellsOf(data).filter(cell => cell.corrected)
    expect(wrong.map(cell => [cell.unit, cell.readings?.[0], cell.corrected])).toEqual([['hm', 'ヘクメートル', 'ヘクトメートル'], ['hg', 'ヘクトグテム', 'ヘクトグラム'], ['ca', 'センチアートル', 'センチアール']])
  })
  test('the lists of 1928 are numbered from 甲 to 庚', () => {
    const own = data.proposers.find(({ id }) => id === 'xu-wu')?.parts ?? []
    expect(own.map(({ mark }) => mark?.zh).join('')).toBe('甲乙丙丁戊己庚')
    for (const { title, mark } of own) expect(title?.zh.startsWith(`${mark?.zh}、`)).toBe(true)
  })
  test('names the marks and variants a table shows', () => {
    const shown = (/** @type {string} */ id) => { const part = lists.find(list => list.id === id); if (!part) throw new Error(id); return [{ part, cells: part.rows.flatMap(({ cells }) => cells) }] }
    expect(notesOf(shown('cn-1928-b'))).toEqual({ deduced: true, unsure: false, unclear: false, variants: [] })
    expect(notesOf(shown('cn-1935-xu')).unclear).toBe(true)
    expect(notesOf(shown('cn-1908')).variants.map(({ id }) => id)).toEqual(['cn-1908'])
    for (const list of lists) if (list.rows.some(({ cells }) => cells.some(({ variant }) => variant))) expect(list.variantNote, list.id).toBeDefined()
  })
  test('the list of 1908 has its seven signs for each quantity', () => {
    const list = lists.find(({ id }) => id === 'cn-1908')
    expect(list?.rows.map(({ cells }) => cells.length)).toEqual([7, 7, 7])
  })
  test('the lists of 1934 have the signs for area and the milligram', () => {
    const cells = lists.find(({ id }) => id === 'cn-1934')?.rows.flatMap(row => row.cells) ?? []
    const signs = Object.fromEntries(cells.map(cell => [cell.unit, signOf(cell)]))
    expect([signs.ha, signs.a, signs.ca, signs.mg]).toEqual(['𩓩', '𤲾', '𬪿', '𠒭'])
    for (const id of ['cn-1929', 'cn-1933']) expect(lists.find(list => list.id === id)?.rows.flatMap(row => row.cells).find(cell => cell.unit === 'mg')?.char, id).toBe('𠒭')
    const named = lists.find(({ id }) => id === 'cn-1934-system')?.rows.flatMap(row => row.cells) ?? []
    expect(named.filter(cell => cell.meaning).map(({ unit }) => unit)).toEqual(['sthène', 'dyne', 'joule', 'erg', 'watt', 'pièze', 'ohm', 'ampere', 'volt', 'coulomb', 'farad', 'henry', 'calorie'])
  })
  test('the lists of 1935 name gram and centimetre apart and fractions down to 10⁻¹²', () => {
    const cells = (/** @type {string} */ id) => Object.fromEntries((lists.find(list => list.id === id)?.rows ?? []).flatMap(row => row.cells).map(cell => [cell.unit, signOf(cell)]))
    const legal = cells('cn-1935-legal')
    expect([legal.cm, legal.g, legal.dg, legal.cg, legal.mg]).toEqual(['⿰公分', '⿲公彳分', '⿲公彳厘', '⿲公彳毫', '⿲公彳糸'])
    expect(legal.ml).toBeUndefined()
    expect(cells('cn-1935-sound').ml).toBe('𥪳')
    expect(Object.keys(cells('cn-1935-zheng'))).toHaveLength(12)
  })
  test('the table of 1977 gives the adopted name of every retired character', () => {
    const cells = lists.find(({ id }) => id === 'cn-1977')?.rows.flatMap(row => row.cells) ?? []
    expect(cells).toHaveLength(20)
    expect(cells.every(({ char, name }) => char && name)).toBe(true)
    expect(cells.find(({ unit }) => unit === 'kilowatt')?.char).toBe('瓩')
  })
  test('includes Lobscheid sesqui- (R+204A) and the radian character 弳', () => {
    const lobscheid = lists.find(({ id }) => id === 'cn-1866-lobscheid')?.rows.flatMap(row => row.cells) ?? []
    expect(lobscheid.find(({ unit }) => unit === '1.5')?.ids).toBe('⿱⿰五分三')
    const moea = lists.find(({ id }) => id === 'cn-2023-moea')?.rows.flatMap(row => row.cells) ?? []
    expect(moea.find(({ unit }) => unit === 'rad')?.char).toBe('弳')
  })
  test('includes the 1933 Iwaya gazetteer area units with kiloare ⿰亞千 (WS2024 00090)', () => {
    const cells = Object.fromEntries((lists.find(({ id }) => id === 'jp-1933-iwaya')?.rows.flatMap(row => row.cells) ?? []).map(cell => [cell.unit, signOf(cell)]))
    expect(cells).toEqual({ ka: '⿰亞千', ha: '𫡷', a: '亞' })
    expect(exponentOf('ka', 'area')).toBe(3)
  })
  test('includes the 1937 Lu Guanyi Table A decimal prefix signs and Chinese-style prototypes', () => {
    const newSigns = Object.fromEntries((lists.find(({ id }) => id === 'cn-1937-lu')?.rows.flatMap(row => row.cells) ?? []).map(cell => [cell.unit, signOf(cell)]))
    expect(newSigns).toEqual({
      '10⁶': '⿷匚六',
      '10⁴': '⿷匚四',
      '10³': '⿷匚三',
      '10²': '⿷匚二',
      '10': '𰀄',
      '10⁰': '⿱一乚',
      '10⁻¹': '⿸厂一',
      '10⁻²': '⿸厂二',
      '10⁻³': '⿸厂三',
      '10⁻⁶': '⿸厂六',
    })
    const prototypes = Object.fromEntries((lists.find(({ id }) => id === 'cn-1937-lu-zhong')?.rows.flatMap(row => row.cells) ?? []).map(cell => [cell.unit, signOf(cell)]))
    expect(prototypes).toEqual({
      '10⁶': '⿺十六',
      '10⁴': '⿺十四',
      '10³': '⿺十三',
      '10²': '⿺十二',
      '10': '⿺十一',
      '10⁻¹': '⿸十一',
      '10⁻²': '⿸十二',
      '10⁻³': '⿸十三',
      '10⁻⁶': '⿸十六',
    })
    expect(['10⁶', '10⁰'].map(unit => exponentOf(unit, 'fraction'))).toEqual([6, 0])
  })
  test('includes the 1934 bureau multipliers (10³³–10) and 1935 errata fractions (10⁻¹–10⁻³⁶)', () => {
    const cells = Object.fromEntries((lists.find(({ id }) => id === 'cn-1934-fraction')?.rows.flatMap(row => row.cells) ?? []).map(cell => [cell.unit, signOf(cell)]))
    expect(Object.keys(cells)).toHaveLength(51)
    expect([cells['10³³'], cells['10³⁰'], cells['10²⁷'], cells['10²⁴'], cells['10²¹'], cells['10¹⁸'], cells['10¹⁵'], cells['10¹²'], cells['10⁹'], cells['10⁶'], cells['10⁴']]).toEqual([
      '𰂟', '儎', '佂', '僴', '傋', '儴', '⿰亻𠂔', '侅', '倞', '佻', '𮯵',
    ])
    expect([cells['10⁻¹³'], cells['10⁻¹⁵'], cells['10⁻¹⁷'], cells['10⁻²⁴'], cells['10⁻³⁰'], cells['10⁻³⁴'], cells['10⁻³⁶']]).toEqual([
      '⿰⿱十亥分', '⿰𠂔分', '⿰⿱百𠂔分', '⿰間分', '⿰⿱土車分', '⿰⿱十亟分', '⿰⿱千亟分',
    ])
    expect(['10³³', '10⁻³⁶'].map(unit => exponentOf(unit, 'fraction'))).toEqual([33, -36])
  })
  test('the side-by-side view includes multiples and fractions across powers of ten', () => {
    const rows = comparedRows(data, 'fraction')
    expect(rows.map(({ id }) => id)).toEqual(['cn-1934-yun', 'cn-1909', 'cn-5th', 'cn-1934-fraction', 'cn-1935-zheng', 'cn-1937-lu', 'cn-1950'])
    const at = (/** @type {string} */ id, /** @type {string} */ unit) => {
      const col = COMPARED.fraction.indexOf(/** @type {any} */ (unit))
      const cell = rows.find(row => row.id === id)?.columns[col]
      return cell ? signOf(cell.forms[0].cell) : undefined
    }
    expect([
      at('cn-1934-fraction', '10³³'),
      at('cn-1934-fraction', '10¹⁵'),
      at('cn-1934-fraction', '10⁶'),
      at('cn-1934-fraction', '10⁴'),
      at('cn-1937-lu', '10⁶'),
      at('cn-1950', '10⁵'),
      at('cn-1909', '10⁴'),
      at('cn-1937-lu', '10⁰'),
      at('cn-5th', '10⁻¹'),
      at('cn-1937-lu', '10⁻⁶'),
      at('cn-1935-zheng', '10⁻¹⁰'),
      at('cn-1934-fraction', '10⁻²⁴'),
      at('cn-1934-fraction', '10⁻³⁶'),
    ]).toEqual(['𰂟', '⿰亻𠂔', '佻', '𮯵', '⿷匚六', '丰', '⿱乂萬', '⿱一乚', '⿰十分', '⿸厂六', '⿺毛少', '⿰間分', '⿰⿱千亟分'])
    const exponents = COMPARED.fraction.map(unit => exponentOf(unit, 'fraction'))
    expect(exponents.every((value, index) => typeof value === 'number' && (index === 0 || value < /** @type {number} */ (exponents[index - 1])))).toBe(true)
  })
  test('imperial unit pairs expose exact multipliers in ascending or descending order', () => {
    expect([
      unitStep('inch', 'foot', 'length')?.label,
      unitStep('foot', 'yard', 'length')?.label,
      unitStep('yard', 'chain', 'length')?.label,
      unitStep('chain', 'mile', 'length')?.label,
      unitStep('mile', 'nautical mile', 'length'),
    ]).toEqual(['×12', '×3', '×22', '×80', undefined])
    expect([
      unitStep('mile', 'foot', 'length')?.label,
      unitStep('foot', 'inch', 'length')?.label,
      unitStep('mile', 'fathom', 'length')?.label,
      unitStep('fathom', 'foot', 'length')?.label,
    ]).toEqual(['×5280', '×12', '×880', '×6'])
    expect(unitStep('mile', 'foot', 'length')?.equation).toBe('1 mile = 5280 feet')
    expect([
      unitStep('gill', 'pint', 'capacity')?.label,
      unitStep('pint', 'quart', 'capacity')?.label,
      unitStep('quart', 'gallon', 'capacity')?.label,
      unitStep('gallon', 'peck', 'capacity')?.label,
      unitStep('peck', 'bushel', 'capacity')?.label,
      unitStep('bushel', 'gallon', 'capacity')?.label,
      unitStep('l', 'bushel', 'capacity'),
    ]).toEqual(['×4', '×2', '×4', 'UK ×2', '×4', 'UK ×8', undefined])
    expect([
      unitStep('ounce', 'pound', 'mass')?.label,
      unitStep('pound', 'hundredweight', 'mass')?.label,
      unitStep('hundredweight', 'ton', 'mass')?.label,
      unitStep('hundredweight', 'stone', 'mass')?.label,
      unitStep('stone', 'ounce', 'mass')?.label,
      unitStep('pennyweight', 'scruple', 'mass'),
    ]).toEqual(['avdp ×16', 'UK ×112 · US ×100', '×20', 'UK ×8', 'avdp ×224', undefined])
  })
  test('includes decaare ⿰亞十 (#756), Zhang Jixiang 1933 four signs, and Yun Zhen 1934 兆-series (#766)', () => {
    const signs = new Set(cellsOf(data).map(signOf))
    for (const expected of ['⿰亞十', '⿺巴毛', '⿺巴千', '⿰口毛', '⿱分兆', '⿱兆千', '⿱兆兆']) {
      expect(signs.has(expected), expected).toBe(true)
    }
  })
  test('no sign is empty', () => { for (const cell of cellsOf(data)) expect(signOf(cell)).toBeTruthy() })
})
