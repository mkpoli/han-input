// A query is one or more clues, split on spaces. Each clue names a set of characters; several clues
// leave the characters in all of them.
import { hanIn, inScope, isHan, isRareKana } from '../../src/fold.js'
import { isPuaChar, loadPua, loadPuaCodes, puaSlot, readingsOf, slotsOfCode } from '../../src/pua.js'
import { NOTATIONS, convertArithmetic, isArithmetic } from '../../src/arithmetic.js'
import { descriptionsOf, findCodes, findMeaning, findPart, findReadings, findRun, loadChars, loadHanVariants, loadVariants, readRun } from './data.js'
import { fuzzyComponents, characterVariants, mergeHanVariants, spellings } from '../../src/variants.js'
import { isIdsSequence, parseRccCode } from './rcc.js'
import { crossPairs, elementsOf, leavesOf, recombinations } from '../../src/recombine.js'

/**
 * @typedef {{ kind: 'code' | 'scoped' | 'strokes' | 'point' | 'rcc' | 'pua' | 'ids' | 'arithmetic' | 'text' | 'part', text: string, method?: string, code?: string, value?: number, char?: string, chars?: string[] }} Clue
 * @typedef {{ text: string, chars: string[], exact: boolean }} Shape
 * @typedef {{ char: string, relation: string, source: string, group?: string }} VariantRow
 * @typedef {{ clue: Clue, hits: import('./data.js').CodeHit[], readings: import('./data.js').ReadingHit[], meaning: string[], parts: string[], partVariants: Shape[], similarParts: Shape[], shapes: Shape[], variants: VariantRow[], pua: import('../../src/pua.js').PuaReading[], described: string[], contains: string[], chars: string[] }} Answer
 * @typedef {{ char: string, ids: string }} Recombined
 * @typedef {{ elements: string[], recombined: Recombined[], contained: Recombined[] }} Recombination
 * @typedef {{ level: number, chars: string[], notes: Map<string, string> }} PartLevel
 */

/** @param {string} term @param {boolean} alone @returns {Clue} */
export function readClue(term, alone) {
  const point = term.match(/^[uU]\+?([0-9a-fA-F]{4,6})$/)
  if (point) {
    const slot = puaSlot(point[1])
    return slot ? { kind: 'pua', text: term, char: slot } : { kind: 'point', text: term, value: parseInt(point[1], 16) }
  }
  const rcc = parseRccCode(term)
  if (rcc !== null) return { kind: 'rcc', text: term, value: rcc }
  // A private-use character, or a scheme's name for one, is read in every scheme that has the slot.
  if (isPuaChar(term)) return { kind: 'pua', text: term, char: term }
  if (/^CB\d{5}$/i.test(term)) return { kind: 'pua', text: term, code: term.toUpperCase() }
  const strokes = term.match(/^(\d{1,2})[畫画劃划]$/)
  if (strokes) return { kind: 'strokes', text: term, value: Number(strokes[1]) }
  // A description: ⿰氵青, or ⿰氵⬚ with a part left open.
  if (isIdsSequence(term)) return { kind: 'ids', text: term }
  if (isArithmetic(term)) return { kind: 'arithmetic', text: term }
  const scoped = term.match(/^([a-z][\w-]*):(.+)$/)
  if (scoped) return { kind: 'scoped', text: term, method: scoped[1], code: scoped[2] }
  if (isHan(term)) return { kind: alone ? 'text' : 'part', text: term }
  if (isRareKana(term) || (alone && inScope(term))) return { kind: 'text', text: term }
  if (hanIn(term).length === [...term].length) return { kind: 'text', text: term }
  return { kind: 'code', text: term }
}

/** @param {string} query @returns {Clue[]} */
export function readQuery(query) {
  const terms = query.trim().split(/\s+/).filter(Boolean)
  return terms.map(term => readClue(term, terms.length === 1))
}

/** @param {Clue} clue @returns {Answer} */
function emptyAnswer(clue) {
  return { clue, hits: [], readings: [], meaning: [], parts: [], partVariants: [], similarParts: [], shapes: [], variants: [], pua: [], described: [], contains: [], chars: [] }
}

/**
 * Synchronous first answer when the query already names concrete characters (such as a single Han
 * character or Unicode code point), so the page can paint immediately before any network fetch.
 * @param {Clue} clue @returns {Answer | null}
 */
export function initialAnswer(clue) {
  if (clue.kind === 'point') {
    const out = emptyAnswer(clue)
    if (clue.value !== undefined && clue.value <= 0x10FFFF) out.chars = [String.fromCodePoint(clue.value)]
    return out
  }
  if (clue.kind === 'text') {
    const out = emptyAnswer(clue)
    out.chars = [...clue.text].filter(inScope)
    return out.chars.length ? out : null
  }
  return null
}

/** @param {Answer} found @param {Map<string, import('./data.js').CharRow> | null} rows @returns {Answer} */
function snapshotAnswer(found, rows) {
  const rank = rows ? (/** @type {string} */ char) => rows.get(char)?.rank ?? 1e10 : null
  /** @param {string[]} list */
  const order = list => (rank && list.length > 1 ? [...list].sort((a, b) => rank(a) - rank(b)) : [...list])
  return {
    ...found,
    hits: found.hits.map(hit => ({ ...hit, chars: order(hit.chars) })),
    readings: found.readings.map(hit => ({ ...hit, chars: order(hit.chars) })),
    meaning: [...found.meaning],
    parts: [...found.parts],
    partVariants: found.partVariants.map(shape => ({ ...shape, chars: order(shape.chars) })),
    similarParts: found.similarParts.map(shape => ({ ...shape, chars: order(shape.chars) })),
    shapes: found.shapes.map(shape => ({ ...shape, chars: order(shape.chars) })),
    variants: [...found.variants],
    pua: [...found.pua],
    described: [...found.described],
    contains: [...found.contains],
    chars: [...found.chars],
  }
}

/**
 * Look up one clue, running independent data fetches in parallel and calling `onUpdate` as each
 * group settles so the page can render progressively instead of waiting for the slowest bucket.
 * @param {Clue} clue @param {(partial: Answer) => void} [onUpdate] @returns {Promise<Answer>}
 */
export async function answerProgressive(clue, onUpdate) {
  const out = emptyAnswer(clue)
  /** @type {Map<string, import('./data.js').CharRow> | null} */
  let rows = null
  let settled = false
  const emit = () => { if (!settled && onUpdate) onUpdate(snapshotAnswer(out, rows)) }

  const charsPromise = loadChars().then(loaded => {
    rows = loaded
    if (out.hits.length || out.readings.length || out.shapes.length || out.partVariants.length || out.similarParts.length) emit()
    return loaded
  })

  try {
    await Promise.all([lookUp(clue, out, emit, charsPromise), charsPromise])
  } finally {
    settled = true
  }
  return snapshotAnswer(out, rows)
}

/** @param {Clue} clue @returns {Promise<Answer>} */
export async function answer(clue) {
  return answerProgressive(clue)
}

/**
 * @param {Clue} clue
 * @param {Answer} out
 * @param {() => void} emit
 * @param {Promise<Map<string, import('./data.js').CharRow>>} charsPromise
 */
async function lookUp(clue, out, emit, charsPromise) {
  if (clue.kind === 'point') {
    if (clue.value !== undefined && clue.value <= 0x10FFFF) out.chars = [String.fromCodePoint(clue.value)]
    emit()
    return
  }
  if (clue.kind === 'rcc') return
  if (clue.kind === 'ids') {
    const { findByDescription } = await import('./ids.js')
    const found = await findByDescription(clue.text)
    out.described = found.described
    out.contains = found.contains
    out.chars = [...found.described, ...found.contains]
    emit()
    return
  }
  if (clue.kind === 'pua') {
    out.pua = await puaReadings(clue.char ? [clue.char] : [], clue.code ?? '')
    // A slot no scheme reads is still a code point, shown as it is.
    out.chars = out.pua.length ? puaChars(out.pua) : clue.char ? [clue.char] : []
    emit()
    return
  }
  if (clue.kind === 'arithmetic') {
    const formulas = NOTATIONS.map(notation => convertArithmetic(clue.text, notation)).filter(formula => formula.ids && formula.parts.length)
    if (!formulas.length) return
    const formula = formulas.sort((a, b) => b.parts.length - a.parts.length)[0]
    const parts = formula.parts
    const runs = []
    if (parts.length >= 2 && parts.length <= 3) runs.push(parts.join(''))
    else for (const length of [2, 3]) for (let at = 0; at + length <= parts.length; at++) runs.push(parts.slice(at, at + length).join(''))
    const runSets = (await Promise.all([...new Set(runs)].map(run => findRun(run)))).map(list => new Set(list))
    let chars = runSets.length ? [...(runSets[0] ?? [])].filter(char => runSets.every(set => set.has(char))) : []
    const unique = [...new Set(parts)]
    if (!chars.length) {
      const partSets = (await Promise.all(unique.map(part => findPart(part)))).map(list => new Set(list))
      chars = partSets.length ? [...(partSets[0] ?? [])].filter(char => partSets.every(set => set.has(char))) : []
    }
    if (!chars.length && parts.length === 1 && isHan(parts[0])) chars = [parts[0]]
    out.shapes = chars.length ? [{ text: parts.join(''), chars, exact: true }] : []
    out.chars = chars
    emit()
    return
  }
  if (clue.kind === 'strokes') {
    const rows = await charsPromise
    out.chars = [...rows].filter(([, row]) => row.strokes === clue.value).map(([char]) => char)
    emit()
    return
  }
  if (clue.kind === 'part') {
    // A character also names what is filed under it, as 安 does あ and 一 does its Nüshu. Sources
    // spell a part in more than one way, so the other spellings count here too.
    const updatePartChars = () => {
      out.chars = [...new Set([...out.parts, ...out.partVariants.flatMap(group => group.chars), ...out.hits.flatMap(hit => hit.chars)])]
    }
    const partsPromise = findPart(clue.text).then(parts => {
      out.parts = parts
      updatePartChars()
      emit()
      return parts
    })
    const hitsPromise = findCodes(clue.text).then(hits => {
      out.hits = hits.filter(hit => hit.exact)
      updatePartChars()
      emit()
    })
    const variantsPromise = loadVariants()
    const hanVariantsPromise = Promise.all([variantsPromise, loadHanVariants(clue.text)]).then(([variants, hanLinks]) => {
      out.variants = mergeHanVariants(characterVariants(clue.text, variants), hanLinks)
      emit()
    })
    const groupsPromise = Promise.all([partsPromise, variantsPromise]).then(async ([parts, variants]) => {
      const groups = await partGroups(clue.text, parts, variants)
      out.partVariants = groups.parts
      out.similarParts = groups.similar
      updatePartChars()
      emit()
    })
    await Promise.all([partsPromise, hitsPromise, hanVariantsPromise, groupsPromise])
    return
  }
  if (clue.kind === 'scoped') {
    out.hits = (await findCodes(clue.code ?? '')).filter(hit => hit.method === clue.method)
    out.chars = [...new Set(out.hits.flatMap(hit => hit.chars))]
    emit()
    return
  }
  if (clue.kind === 'text') {
    const chars = [...clue.text]
    out.chars = chars.filter(inScope)
    if (out.chars.length) emit()

    const hitsPromise = findCodes(clue.text).then(hits => {
      out.hits = hits
      if (hits.length) emit()
    })
    const meaningPromise = findMeaning(clue.text).then(meaning => {
      out.meaning = meaning
      if (meaning.length) emit()
    })
    /** @type {Promise<void>[]} */
    const tasks = [hitsPromise, meaningPromise]
    if (chars.length === 1) {
      const partsPromise = findPart(clue.text).then(parts => {
        out.parts = parts
        if (parts.length) emit()
        return parts
      })
      const variantsPromise = loadVariants()
      const hanVariantsPromise = Promise.all([variantsPromise, loadHanVariants(clue.text)]).then(([variants, hanLinks]) => {
        out.variants = mergeHanVariants(characterVariants(clue.text, variants), hanLinks)
        if (out.variants.length) emit()
      })
      const groupsPromise = Promise.all([partsPromise, variantsPromise]).then(async ([parts, variants]) => {
        const groups = await partGroups(clue.text, parts, variants)
        out.partVariants = groups.parts
        out.similarParts = groups.similar
        if (groups.parts.length || groups.similar.length) emit()
      })
      tasks.push(partsPromise.then(() => {}), hanVariantsPromise, groupsPromise)
    } else if (chars.length <= 3 && chars.every(isHan)) {
      // Two or three parts in a row are also a way of writing a character; the run is shown beside
      // any code of the same spelling, since a method may use Han characters as its codes.
      tasks.push(loadVariants().then(async variants => {
        out.shapes = await shapesOf(clue.text, variants)
        if (out.shapes.length) emit()
      }))
    }
    await Promise.all(tasks)
    return
  }
  // Hex in a private-use area may be a code point, and a CNS code names a CNS slot; either is also
  // tried as a code, since methods use letters and digits.
  const slot = puaSlot(clue.text)
  const schemeCode = /^\d{1,2}-[0-9A-Fa-f]{4}$/.test(clue.text) ? clue.text : ''
  const updateCodeChars = () => {
    out.chars = [...new Set([...out.hits.flatMap(hit => hit.chars), ...out.meaning, ...out.readings.flatMap(hit => hit.chars), ...puaChars(out.pua)])]
  }
  await Promise.all([
    findCodes(clue.text).then(hits => {
      out.hits = hits
      updateCodeChars()
      if (hits.length) emit()
    }),
    findMeaning(clue.text).then(meaning => {
      out.meaning = meaning
      updateCodeChars()
      if (meaning.length) emit()
    }),
    findReadings(clue.text).then(readings => {
      out.readings = readings
      updateCodeChars()
      if (readings.length) emit()
    }),
    (slot || schemeCode ? puaReadings(slot ? [slot] : [], schemeCode) : Promise.resolve([])).then(pua => {
      out.pua = pua
      updateCodeChars()
      if (pua.length) emit()
    }),
  ])
}

/** Every scheme's reading of the given slots and of the slots a scheme code names. @param {string[]} slots @param {string} code */
async function puaReadings(slots, code) {
  const [pua, codes] = await Promise.all([loadPua(), loadPuaCodes()])
  const all = [...new Set([...slots, ...(code ? slotsOfCode(codes, code).map(hit => hit.slot) : [])])]
  return all.flatMap(slot => readingsOf(pua, codes, slot))
}

/**
 * The characters private-use readings name: a Unicode character, or the slot itself where the site's
 * font draws the scheme's glyph there (a CNS row).
 * @param {import('../../src/pua.js').PuaReading[]} readings
 */
const puaChars = readings => [...new Set(readings.flatMap(reading => reading.char ? [reading.char] : reading.font ? [reading.slot] : []))]

/** Characters an answer contributes to an intersection. @param {Answer} item */
export function answerChars(item) {
  const chars = item.chars
  return chars.length ? chars : [...item.hits.flatMap(hit => hit.chars), ...item.parts, ...item.meaning]
}

/** The characters every answer names, commonest first. @param {Answer[]} answers */
export async function intersect(answers) {
  const rows = await loadChars()
  const sets = answers.map(item => new Set(answerChars(item)))
  const [first, ...rest] = sets
  const kept = [...(first ?? [])].filter(char => rest.every(set => set.has(char)))
  return kept.sort((a, b) => (rows.get(a)?.rank ?? 1e10) - (rows.get(b)?.rank ?? 1e10))
}

/** How much of a method group a page shows: its first codes, each with its first characters. */
export const GROUP_HITS = 8
export const GROUP_CHARS = 24

/**
 * @typedef {{ method: string, hits: import('./data.js').CodeHit[], literal: boolean, exact: boolean, total: number }} MethodGroup
 */

/** Hits put in reading order: whole codes first, then those a query only begins. @param {import('./data.js').CodeHit[]} hits @returns {MethodGroup[]} */
export function groupHits(hits) {
  /** @type {Map<string, import('./data.js').CodeHit[]>} */
  const byMethod = new Map()
  for (const hit of hits) {
    const list = byMethod.get(hit.method)
    if (list) list.push(hit)
    else byMethod.set(hit.method, [hit])
  }
  return [...byMethod].map(([method, list]) => {
    list.sort((a, b) => Number(b.literal) - Number(a.literal) || Number(b.exact) - Number(a.exact) || a.code.length - b.code.length)
    return { method, hits: list, literal: list.some(hit => hit.literal), exact: list.some(hit => hit.exact), total: list.reduce((sum, hit) => sum + hit.chars.length, 0) }
  }).sort((a, b) => Number(b.literal) - Number(a.literal) || Number(b.exact) - Number(a.exact) || a.total - b.total)
}

/** The tiles a group draws, counting only the codes and characters its section shows. @param {MethodGroup} group */
function groupTiles(group) {
  return group.hits.slice(0, GROUP_HITS).reduce((sum, hit) => sum + Math.min(GROUP_CHARS, hit.chars.length), 0)
}

/** A clue read as a code reaches every method that shares it; a common reading brings a hundred.
 * Pages hold whole groups up to a tile budget, so no page lays out the whole result grid at once.
 * @param {MethodGroup[]} groups @param {number} [budget] @returns {MethodGroup[][]} */
export function groupPages(groups, budget = 240) {
  /** @type {MethodGroup[][]} */
  const pages = []
  let page = []
  let tiles = 0
  for (const group of groups) {
    const size = groupTiles(group)
    if (page.length && tiles + size > budget) {
      pages.push(page)
      page = []
      tiles = 0
    }
    page.push(group)
    tiles += size
  }
  if (page.length) pages.push(page)
  return pages
}

/** The other spellings of a part, then the parts that only resemble it. @param {string} part @param {string[]} exact @param {import('../../src/variants.js').Variants} variants */
async function partGroups(part, exact, variants) {
  const partRows = [...(variants.component[part] ?? [])].sort((a, b) => (a.component.codePointAt(0) ?? 0) - (b.component.codePointAt(0) ?? 0))
  const similarRows = [...fuzzyComponents(part, variants)].sort((a, b) => (a.component.codePointAt(0) ?? 0) - (b.component.codePointAt(0) ?? 0))
  const uniqueComponents = [...new Set([...partRows, ...similarRows].map(row => row.component))]
  const fetched = new Map(await Promise.all(uniqueComponents.map(async component => /** @type {const} */ ([component, await findPart(component)]))))
  const seen = new Set(exact)
  /** @param {import('../../src/variants.js').ComponentVariant[]} rows @returns {Shape[]} */
  const collect = rows => {
    /** @type {Shape[]} */
    const out = []
    for (const row of rows) {
      const chars = (fetched.get(row.component) ?? []).filter(char => !seen.has(char))
      if (!chars.length) continue
      for (const char of chars) seen.add(char)
      out.push({ text: row.component, chars, exact: false })
    }
    return out
  }
  return { parts: collect(partRows), similar: collect(similarRows) }
}

/** The characters sources write with a run of parts, one group per spelling. @param {string} text @param {import('../../src/variants.js').Variants} variants */
async function shapesOf(text, variants) {
  const runs = [...new Set(spellings([...text], variants).map(spelling => spelling.join('')))]
  const found = await Promise.all(runs.map(run => findRun(run)))
  return runs.flatMap((run, at) => found[at].length ? [{ text: run, chars: found[at], exact: run === text }] : [])
}

/**
 * The recombination of a clue of two or three Han characters, or null for any other clue. It takes
 * several rounds of fetches, so the page asks for it after the rest of the answer is shown.
 * @param {Clue} clue @param {Set<string>} shown characters other sections give
 * @returns {Promise<Recombination | null>}
 */
export async function recombineClue(clue, shown) {
  const chars = [...clue.text]
  if (clue.kind !== 'text' || chars.length < 2 || chars.length > 3 || !chars.every(isHan)) return null
  const [variants, rows] = await Promise.all([loadVariants(), loadChars()])
  const found = await recombine(chars, variants, shown)
  const rank = (/** @type {string} */ char) => rows.get(char)?.rank ?? 1e10
  for (const list of [found.recombined, found.contained]) list.sort((a, b) => rank(a.char) - rank(b.char))
  return found
}

/** The most parts typed one after another that are looked for together. */
const RUN_PARTS = 16

/**
 * The parts a query lists, in one run: 竹口口口人小丶, or 竹 口口口 人 小丶. Null when it has fewer than two, or
 * anything else beside them.
 * @param {Clue[]} clues @returns {string | null}
 */
export function partRun(clues) {
  const parts = clues.flatMap(clue => [...clue.text])
  return parts.length >= 2 && parts.length <= RUN_PARTS && parts.every(isPart) ? parts.join('') : null
}

/** An ideograph, a radical or a stroke. @param {string} char */
const isPart = char => isHan(char) || /^[\u2E80-\u2FD5\u31C0-\u31E5]$/u.test(char)

/**
 * The characters that hold every part of a run, each opened as far as it goes: 𥶟 (⿳𥫗品𠇍) for 竹口口口人小丶.
 * The descriptions are a download of their own, so the page asks for it after the rest of the answer is shown.
 * @param {string} run @param {{ signal?: AbortSignal }} [options] @returns {Promise<string[]>}
 */
export async function holdingRun(run, options) {
  const { findByDescription } = await import('./ids.js')
  return (await findByDescription(run, options)).contains
}

/** Above this many elements, triples are not tried: twelve elements would make 1,320 of them. */
const TRIPLE_ELEMENTS = 6

/**
 * The query's parts put back together across its characters: 舟扎 gives 舟, 扌 and 乚. `recombined`
 * holds the characters written as one operator, any operator, over two or three of them (⿰扌舟);
 * `contained` those that hold two of them from different characters within two levels (搬, ⿰扌般).
 * Each run is also tried under the other spellings of its parts.
 * @param {string[]} chars @param {import('../../src/variants.js').Variants} variants @param {Set<string>} shown characters other sections give
 * @returns {Promise<Recombination>}
 */
async function recombine(chars, variants, shown) {
  const notations = await Promise.all(chars.map(async char => (await descriptionsOf(char)).map(row => row.notation)))
  const { elements, written } = elementsOf(chars, notations)
  const tuples = [
    ...recombinations(elements, written, chars, 2).flatMap(pair => spellings(pair, variants, 4)),
    ...(elements.length <= TRIPLE_ELEMENTS ? recombinations(elements, written, chars, 3) : []),
  ]
  const runs = [...new Set(tuples.map(tuple => tuple.join('')))]
  // A single stroke such as 乚 sits inside 几, 匕 and much else, so it counts only in a whole recombination.
  const rows = await loadChars()
  const pairs = crossPairs(elements.filter(({ text }) => !/[\u31C0-\u31EF]/u.test(text) && (rows.get(text)?.strokes ?? 2) > 1))
  const [found, holders] = await Promise.all([
    Promise.all(runs.map(run => readRun(run))),
    Promise.all([...new Set(pairs.flat())].map(async part => /** @type {const} */ ([part, new Set(await findPart(part))]))).then(rows => new Map(rows)),
  ])
  /** @type {Map<string, string>} */
  const recombined = new Map()
  runs.forEach((run, at) => {
    for (const { char, operator } of found[at].whole) if (!chars.includes(char) && !recombined.has(char)) recombined.set(char, operator + run)
  })
  /** @type {Set<string>} */
  const candidates = new Set()
  for (const [a, b] of pairs) {
    const withB = holders.get(b) ?? new Set()
    for (const char of holders.get(a) ?? []) {
      if (withB.has(char) && !chars.includes(char) && !recombined.has(char) && !shown.has(char)) candidates.add(char)
    }
  }
  // A part counts within two levels, as 舟 in 搬 (⿰扌般, 般 ⿰舟殳).
  /** @type {Map<string, Promise<string[]>>} */
  const notationCache = new Map()
  /** @param {string} char */
  const notationsOf = char => {
    let known = notationCache.get(char)
    if (!known) notationCache.set(char, known = descriptionsOf(char).then(rows => rows.map(row => row.notation)))
    return known
  }
  const contained = (await Promise.all([...candidates].map(async char => {
    const notations = await notationsOf(char)
    const own = [...new Set(notations.flatMap(leavesOf))]
    const near = new Set([...own, ...(await Promise.all(own.map(notationsOf))).flat().flatMap(leavesOf)])
    return pairs.some(([a, b]) => near.has(a) && near.has(b)) ? [{ char, ids: notations[0] ?? '' }] : []
  }))).flat()
  return {
    elements: elements.map(element => element.text),
    recombined: [...recombined].map(([char, ids]) => ({ char, ids })),
    contained,
  }
}

/** The characters a reading names, those named by the most varieties first. @param {import('./data.js').ReadingHit[]} hits */
export function tallyReadings(hits) {
  /** @type {Map<string, number>} */
  const tally = new Map()
  for (const hit of hits) for (const char of hit.chars) tally.set(char, (tally.get(char) ?? 0) + 1)
  return [...tally].sort((a, b) => b[1] - a[1])
}

/**
 * The characters holding a part, grouped by how deep the part sits: 黨 holds 黑 directly, 儻 through
 * 黨. Each nested character is noted with the parts between it and the query, from its own part down:
 * 爋 gives 勳›熏.
 * @param {string[]} chars @param {Map<string, string>} via @returns {PartLevel[]} */
export function partLevels(chars, via) {
  /** @type {Map<number, PartLevel>} */
  const levels = new Map()
  for (const char of chars) {
    /** @type {string[]} */
    const chain = []
    for (let step = via.get(char); step && chain.length < via.size && !chain.includes(step); step = via.get(step)) chain.push(step)
    const level = chain.length + 1
    let group = levels.get(level)
    if (!group) levels.set(level, group = { level, chars: [], notes: new Map() })
    group.chars.push(char)
    if (chain.length) group.notes.set(char, chain.join('›'))
  }
  return [...levels.values()].sort((a, b) => a.level - b.level)
}
