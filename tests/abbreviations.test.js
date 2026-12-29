import { describe, expect, test } from 'bun:test'
import glyphs from '../app/lib/abbreviation-glyphs.json' with { type: 'json' }
import { COMPOSER_BASE } from '../app/lib/compose.js'
import packageJson from '../package.json' with { type: 'json' }
import {
  abbreviationFilters, abbreviationQuery, abbreviationRows, alignIds, bestAlignment, categoriesOf, correspondences, drawnForms,
  filterRows, parseIds, parseSpellings, regionsOf, writeIds,
} from '../app/lib/abbreviations.js'

// The row ids-input gives for BabelStone {49}, cut to the columns the reader uses.
const FORMS = [
  '# Forms no code point names.',
  'id\tentity\tchar\tbabelstone\tchise\tzi_tools\texpression\tsubtractions\tcharacter\tdescription\tstatus\tuses\tused_in\tequivalents\tof',
  'X-00049\t&X-00049;\tU+F0031\t{49}\t&CDP-8968;\t\t\t\t\tleft of 帅\tconfirmed\t33\t帅师\tzi-tools:リ:confirmed:5 | babelstone:⿰丶丿:confirmed:2 | chise:刂:candidate:1\t',
  'X-00050\t&X-00050;\t\t{50}\t\t\t\t\t\t\tcandidate\t1\t\tzi-tools:丷:confirmed:1\t',
].join('\n')
const spellings = parseSpellings(FORMS)

/** @param {number} id @param {string} ids @param {string[]} tags @param {{ char: string, kind: string }[]} relations */
const entry = (id, ids, tags, relations) => /** @type {import('../app/lib/rcc-data.js').RccEntry} */ ({
  id, code: `R+${id.toString(16).toUpperCase().padStart(4, '0')}`, ids, allIds: [ids], layout: null, coverKey: null,
  status: null, description: null, radical: null, strokes: null, firstYear: null, sightings: 0, encodings: [],
  mappedChar: '', readings: [], meanings: [], tags, relations: relations.map(item => ({ ...item, evidence: '' })),
})

describe('descriptions', () => {
  test('parse and write back', () => {
    expect(writeIds(/** @type {any} */ (parseIds('⿰{49}⿳𫜹冖巾')))).toBe('⿰{49}⿳𫜹冖巾')
    expect(parseIds('⿰&CDP-8968;帚')).toEqual({ op: '⿰', parts: ['&CDP-8968;', '帚'] })
    expect(parseIds('⿰木')).toBeNull()
    expect(parseIds('⿰木木木')).toBeNull()
  })
})

describe('spellings', () => {
  test('confirmed spellings name the form; candidates and unconfirmed forms do not', () => {
    for (const name of ['{49}', '&CDP-8968;', 'リ', '⿰丶丿', '&X-00049;', '\u{F0031}']) expect(spellings.get(name)).toBe('X-00049')
    expect(spellings.has('刂')).toBe(false)
    expect(spellings.has('丷')).toBe(false)
  })
})

describe('alignment', () => {
  test('the parts that differ under a shared layout', () => {
    expect(alignIds('⿰马介', '⿰马佥', spellings)).toMatchObject({ kind: 'component', pairs: [{ abbr: '介', full: '佥' }] })
    expect(alignIds('⿸广⿱艹幺', '⿸广⿱𣏟幺', spellings)?.pairs).toEqual([{ abbr: '艹', full: '𣏟' }])
  })
  test('spellings of one form are the same part', () => {
    expect(alignIds('⿰リ帚', '⿰{49}帚', spellings)?.kind).toBe('same')
    expect(alignIds('⿰リ帚', '⿰⿰丶丿帚', spellings)?.kind).toBe('same')
    expect(alignIds('⿰リ帚', '⿰{49}𫜹', spellings)?.pairs).toEqual([{ abbr: '帚', full: '𫜹' }])
  })
  test('a form sharing no part is abbreviated whole', () => {
    expect(alignIds('⿸厂丶', '⿸厤止', spellings)).toMatchObject({ kind: 'whole', pairs: [{ abbr: '⿸厂丶', full: '⿸厤止' }] })
    expect(alignIds('⿰リ卞', '⿲辛刂辛', spellings)?.kind).toBe('whole')
  })
  test('the closest description wins, a readable one over an entity', () => {
    expect(bestAlignment(['⿸厂元'], ['⿸厂&CDP-8BC4;', '⿸厂⿱白小'], spellings)?.fullIds).toBe('⿸厂⿱白小')
    expect(bestAlignment(['⿰原页'], ['⿸原心'], spellings)?.kind).toBe('whole')
    expect(bestAlignment(['⿰马介'], [], spellings)).toBeNull()
    expect(bestAlignment(['⿰马介'], ['⿰马&CDP-0001;', '⿰马⿱人一'], spellings)?.fullIds).toBe('⿰马⿱人一')
    expect(bestAlignment(['⿰リ帚'], ['⿰{49}帚', '⿰{49}𫜹'], spellings)).toBeNull()
  })
})

describe('rows', () => {
  const entries = [
    entry(1, '⿰马介', ['simplified-cn', 'han'], [{ char: '验', kind: 'variant' }]),
    entry(2, '⿰リ帚', ['abbreviation', '大陸'], [{ char: '归', kind: 'variant' }]),
    entry(3, '⿸厂丶', ['abbreviation'], [{ char: '歷', kind: 'variant' }, { char: '厂', kind: 'homograph' }]),
    entry(4, '⿰马念', ['simplified-cn'], [{ char: '验', kind: 'variant' }]),
    entry(5, '⿰木木', ['nom'], [{ char: '林', kind: 'variant' }]),
    entry(6, '⿱一介', ['ryakuji', '日本'], [{ char: '?', kind: 'simplified' }, { char: '⿰齒夬', kind: 'variant' }, { char: '?', kind: 'variant' }]),
  ]
  const descriptions = new Map([['验', ['⿰马佥']], ['归', ['⿰{49}𫜹']], ['歷', ['⿸厤止']]])
  const rows = abbreviationRows(entries, descriptions, spellings)

  test('abbreviations only, with the characters they stand for', () => {
    expect(rows.map(row => row.entry.id)).toEqual([1, 2, 3, 4, 6])
    expect(rows[2].targets.map(item => item.char)).toEqual(['歷'])
    expect(rows[4].targets.map(item => item.char)).toEqual(['?'])
    expect(rows[4].targets[0].alignment).toBeNull()
  })
  test('regions named or implied, in the compendium order', () => {
    expect(regionsOf(['ryakuji', '日本', '大陸'])).toEqual(['jp', 'cn'])
    expect(regionsOf(['yakja'])).toEqual(['kr'])
    expect(rows.map(row => row.regions)).toEqual([['cn'], ['cn'], [], ['cn'], ['jp']])
  })
  test('a part matches the abbreviation and either side of a correspondence', () => {
    const ids = (/** @type {string} */ q) => filterRows(rows, abbreviationFilters(q), spellings).map(row => row.entry.id)
    expect(ids('リ')).toEqual([2])
    expect(ids('{49}')).toEqual([2])
    expect(ids('佥')).toEqual([])
    expect(ids('佥 category:simplified')).toEqual([1, 4])
    expect(ids('马 kind:whole')).toEqual([])
    expect(ids('kind:whole')).toEqual([3])
    expect(ids('region:none')).toEqual([3])
    expect(ids('region:日本')).toEqual([6])
  })
  test('the forms to draw: descriptions and characters beyond the basic plane', () => {
    const encoded = { ...entry(8, '⿰土𱐩', ['simplified-cn'], [{ char: '𡍮', kind: 'variant' }]), mappedChar: '𫭟' }
    expect(drawnForms(abbreviationRows([...entries, encoded], descriptions, spellings)))
      .toEqual(['⿰马介', '⿰リ帚', '𫜹', '⿸厂丶', '⿰马念', '⿱一介', '𫭟', '𡍮'])
  })
  test('simplified characters are a category of their own, off by default', () => {
    const ids = (/** @type {string} */ q) => filterRows(rows, abbreviationFilters(q), spellings).map(row => row.entry.id)
    expect(ids('')).toEqual([2, 3, 6])
    expect(ids('category:simplified')).toEqual([1, 4])
    expect(ids('category:all')).toEqual([1, 2, 3, 4, 6])
    expect(ids('region:cn')).toEqual([2])
    expect(ids('region:cn category:all')).toEqual([1, 2, 4])
    expect(categoriesOf(['simplified-cn-2', '大陸'])).toEqual(['simplified'])
    expect(categoriesOf(['yakja'])).toEqual(['abbreviation'])
    expect(categoriesOf(['大陸'])).toEqual([])
  })
  test('Singapore and Malaysia have simplified characters and a region of their own', () => {
    expect(categoriesOf(['simplified-sg', '新加坡'])).toEqual(['simplified'])
    expect(categoriesOf(['abbreviation', 'simplified-sg'])).toEqual(['abbreviation', 'simplified'])
    expect(regionsOf(['simplified-sg', '馬來西亞'])).toEqual(['my'])
  })
  test('a proposed form is neither, unless a scheme or a regional use has it', () => {
    expect(categoriesOf(['abbreviation', '擬造字', '大陸'])).toEqual(['invented'])
    expect(categoriesOf(['abbreviation', 'simplified-cn-2', '擬造字'])).toEqual(['simplified'])
    expect(categoriesOf(['ryakuji', '擬造字'])).toEqual(['abbreviation'])
    const made = abbreviationRows([entry(8, '⿰饣卤', ['abbreviation', '擬造字'], [])], new Map(), spellings)
    for (const [q, n] of /** @type {[string, number][]} */ ([['', 0], ['category:simplified', 0], ['category:invented', 1], ['category:all', 1]])) expect(filterRows(made, abbreviationFilters(q), spellings), q).toHaveLength(n)
  })
  test('a form taken over from the abbreviations belongs to both categories', () => {
    expect(categoriesOf(['simplified-cn', 'abbreviation'])).toEqual(['abbreviation', 'simplified'])
    expect(categoriesOf(['ryakuji', 'simplified-cn'])).toEqual(['abbreviation', 'simplified'])
    const both = abbreviationRows([entry(7, '广', ['simplified-cn', 'ryakuji'], [])], new Map(), spellings)
    for (const q of ['', 'category:simplified', 'category:all']) expect(filterRows(both, abbreviationFilters(q), spellings)).toHaveLength(1)
  })
  test('the abbreviated parts and what one stands for', () => {
    const { parts, full } = correspondences(rows, spellings, '介')
    expect(parts.map(item => item.part).sort()).toEqual(['介', '帚', '念'].sort())
    expect(parts.every(item => item.count === 1)).toBe(true)
    expect(full).toEqual([{ part: '佥', count: 1 }])
  })
})

describe('query', () => {
  test('round trip', () => {
    expect(abbreviationFilters('リ region:kr kind:component')).toEqual({ part: 'リ', category: 'abbreviation', region: 'kr', kind: 'component' })
    expect(abbreviationQuery({ part: 'リ', category: 'abbreviation', region: 'kr', kind: 'component' })).toBe('リ region:kr kind:component')
    expect(abbreviationQuery(abbreviationFilters('リ category:simplified region:cn'))).toBe('リ category:simplified region:cn')
    expect(abbreviationQuery(abbreviationFilters('category:all'))).toBe('category:all')
    expect(abbreviationFilters('category:x region:mars kind:x')).toEqual({ part: '', category: 'abbreviation', region: '', kind: 'all' })
  })
})

describe('stored drawings', () => {
  // A new han-compose or composer export draws differently: run bun scripts/build_abbreviation_glyphs.mjs with the bump.
  test('come from the composer in use', () => {
    expect({ composer: glyphs.composer, package: glyphs.package }).toEqual({ composer: COMPOSER_BASE, package: packageJson.dependencies['han-compose'] })
  })
  test('are paths, or null where no drawing exists', () => {
    const paths = Object.values(glyphs.paths)
    expect(paths.length).toBeGreaterThan(300)
    for (const path of paths) if (path !== null) expect(path).toMatch(/^M[-\d]/)
    expect(paths.filter(path => path === null).length).toBeLessThan(10)
  })
})
