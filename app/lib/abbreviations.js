// 略字: the Rare Character Compendium's abbreviated forms, each beside the character it is
// related to, filed by the parts it is written with. Where the abbreviation and a description of
// that character share their layout, the parts that differ are read off as a correspondence
// (リ for 𠂤); that pairing is derived here and is not a claim of the compendium.

import { glyphSequence } from './compose.js'

/** Rows on one page of the list, and the parts offered before more are asked for. */
export const PAGE_SIZE = 60
export const PART_LIMIT = 24

/** The compendium's 略字・簡化字 category and its subcategories. */
export const ABBREVIATION_TAGS = /** @type {const} */ (['abbreviation', 'shinjitai', 'shinjitai-extended', 'simplified-cn', 'simplified-cn-2', 'simplified-sg', 'yakja', 'ryakuji'])

/** The subcategories of the simplified characters of a scheme: mainland China, Singapore and Malaysia. */
const SIMPLIFIED_TAGS = new Set(['simplified-cn', 'simplified-cn-2', 'simplified-sg'])
/** The compendium's tag of a form somebody proposed, in no scheme and no attested use. */
const INVENTED_TAG = '擬造字'

/** The categories of the page. @typedef {'abbreviation' | 'simplified' | 'invented'} Category */

/** The compendium's region tags in its own order, by the id the page's query uses, and the
 * subcategories that imply one (unencoded-db migrations/0026_typed_tags.sql). */
export const REGIONS = /** @type {const} */ ([['jp', '日本'], ['vn', '越南'], ['cn', '大陸'], ['kr', '韓國'], ['tw', '臺灣'], ['sg', '新加坡'], ['my', '馬來西亞']])
const REGION_OF_TAG = new Map(/** @type {[string, string][]} */ (REGIONS.map(([id, tag]) => [tag, id])))
const IMPLIED_REGION = /** @type {Record<string, string>} */ ({
  shinjitai: 'jp', 'shinjitai-extended': 'jp', ryakuji: 'jp',
  'simplified-cn': 'cn', 'simplified-cn-2': 'cn',
  yakja: 'kr',
})
/** The region key of a record that names none. */
export const NO_REGION = 'none'

/** Relations whose other character is the form an abbreviation stands for. */
const TARGET_KINDS = new Set(['simplified', 'variant'])

const TERNARY = new Set(['⿲', '⿳'])
const UNARY = new Set(['⿾', '⿿'])
const OPERATOR = /^[\u2FF0-\u2FFF\u31EF]$/u
const VARIATION = /^[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]$/u
const VARIATION_ANY = /[\uFE00-\uFE0F\u{E0100}-\u{E01EF}]/gu

/** @typedef {string | { op: string, parts: Node[] }} Node */
/** @typedef {{ abbr: string, full: string }} Pair */
/** @typedef {{ kind: 'component' | 'whole' | 'same', pairs: Pair[], abbrIds: string, fullIds: string }} Alignment */
/** @typedef {{ char: string, kind: string, evidence: string, alignment: Alignment | null }} Target */
/** @typedef {Pick<import('./rcc-data.js').RccEntry, 'id' | 'code' | 'ids' | 'allIds' | 'mappedChar' | 'description' | 'tags' | 'relations'>} AbbreviationEntry */
/** @typedef {{ entry: AbbreviationEntry, categories: Category[], regions: string[], targets: Target[] }} Row */
/** @typedef {Map<string, string>} Spellings a spelling of a numbered or unencoded form, to the form's id */

/** Split a description into parts: operators, `{n}`, `&…;` entities and characters with their selectors. @param {string} ids */
function tokens(ids) {
  /** @type {string[]} */
  const out = []
  const chars = [...ids.replace(/\s+/gu, '')]
  for (let at = 0; at < chars.length; at++) {
    const char = chars[at]
    const close = char === '{' ? '}' : char === '&' ? ';' : ''
    if (close) {
      const end = chars.indexOf(close, at + 1)
      if (end < 0) return null
      out.push(chars.slice(at, end + 1).join(''))
      at = end
    } else if (VARIATION.test(char) && out.length) out[out.length - 1] += char
    else out.push(char)
  }
  return out
}

/** Parse a description into a tree; null when it is not one well-formed description. @param {string} ids @returns {Node | null} */
export function parseIds(ids) {
  const list = tokens(ids)
  if (!list?.length) return null
  let at = 0
  /** @returns {Node | null} */
  const node = () => {
    const token = list[at++]
    if (token === undefined) return null
    if (!OPERATOR.test(token)) return token
    const arity = TERNARY.has(token) ? 3 : UNARY.has(token) ? 1 : 2
    /** @type {Node[]} */
    const parts = []
    for (let n = 0; n < arity; n++) {
      const part = node()
      if (part === null) return null
      parts.push(part)
    }
    return { op: token, parts }
  }
  const tree = node()
  return tree !== null && at === list.length ? tree : null
}

/** @param {Node} node @returns {string} */
export const writeIds = node => typeof node === 'string' ? node : node.op + node.parts.map(writeIds).join('')

/** The key two spellings of one part share. @param {Node} node @param {Spellings} spellings @returns {string} */
function key(node, spellings) {
  const text = writeIds(node)
  const id = spellings.get(text)
  if (id) return id
  return typeof node === 'string' ? text : node.op + node.parts.map(part => `(${key(part, spellings)})`).join('')
}

/** Parts in a tree; a numbered component or an entity, which no font writes alone, weighs three.
 * @param {Node} node @returns {number} */
const size = node => typeof node === 'string' ? (/^[{&]/u.test(node) ? 3 : 1) : node.parts.reduce((sum, part) => sum + size(part), 0)

/**
 * The parts in which an abbreviation differs from a description of its full form, where the two
 * share an operator at every level above them; a difference at the top makes the whole form one part.
 * @param {string} abbrIds @param {string} fullIds @param {Spellings} spellings @returns {Alignment | null}
 */
export function alignIds(abbrIds, fullIds, spellings) {
  const abbr = parseIds(abbrIds)
  const full = parseIds(fullIds)
  if (!abbr || !full) return null
  /** @type {Pair[]} */
  const pairs = []
  let shared = 0
  /** @param {Node} a @param {Node} b */
  const walk = (a, b) => {
    if (key(a, spellings) === key(b, spellings)) return void shared++
    if (typeof a !== 'string' && typeof b !== 'string' && a.op === b.op && a.parts.length === b.parts.length && !spellings.has(writeIds(a)) && !spellings.has(writeIds(b))) {
      a.parts.forEach((part, at) => walk(part, b.parts[at]))
    } else pairs.push({ abbr: writeIds(a), full: writeIds(b) })
  }
  walk(abbr, full)
  // Forms that keep only the layout and no part are abbreviated as a whole.
  if (pairs.length && !shared) return { kind: 'whole', pairs: [{ abbr: writeIds(abbr), full: writeIds(full) }], abbrIds: writeIds(abbr), fullIds: writeIds(full) }
  return { kind: pairs.length ? 'component' : 'same', pairs, abbrIds: writeIds(abbr), fullIds: writeIds(full) }
}

/** @param {Alignment} item */
const unreadable = item => /[{&]/u.test(item.fullIds)
/** @param {Alignment} item */
const cost = item => item.kind === 'whole' ? Infinity : item.pairs.reduce((sum, pair) => sum + size(/** @type {Node} */ (parseIds(pair.full))), 0)

/** The closest alignment among every pair of descriptions; none when a description of the
 * character spells the abbreviation exactly. @param {string[]} abbrIds @param {string[]} fullIds @param {Spellings} spellings */
export function bestAlignment(abbrIds, fullIds, spellings) {
  /** @type {Alignment | null} */
  let best = null
  for (const a of abbrIds) {
    for (const b of fullIds) {
      const item = alignIds(a, b, spellings)
      if (item?.kind === 'same') return null
      if (item && (!best || cost(item) < cost(best) || (cost(item) === cost(best) && unreadable(best) && !unreadable(item)))) best = item
    }
  }
  return best
}

/** Read `custom-forms.tsv` from ids-input: every confirmed spelling of a numbered or unencoded form.
 * A spelling two forms claim names neither. @param {string} body @returns {Spellings} */
export function parseSpellings(body) {
  /** @type {Map<string, Set<string>>} */
  const seen = new Map()
  const lines = body.split('\n').filter(line => line && !line.startsWith('#'))
  const head = lines.shift()?.split('\t') ?? []
  const col = (/** @type {string} */ name) => head.indexOf(name)
  const [id, entity, char, babelstone, chise, zitools, status, equivalents] = ['id', 'entity', 'char', 'babelstone', 'chise', 'zi_tools', 'status', 'equivalents'].map(col)
  for (const line of lines) {
    const cells = line.split('\t')
    if (cells[status] !== 'confirmed' || !cells[id]) continue
    const names = [cells[entity], cells[babelstone], cells[chise], cells[zitools]]
    const scalar = /^U\+([0-9A-F]{4,6})$/i.exec(cells[char] ?? '')
    if (scalar) names.push(String.fromCodePoint(Number.parseInt(scalar[1], 16)))
    for (const item of (cells[equivalents] ?? '').split('|')) {
      const [, spelling, state] = item.trim().split(':')
      if (spelling && state === 'confirmed') names.push(spelling)
    }
    for (const name of names) {
      if (!name) continue
      const set = seen.get(name) ?? new Set()
      set.add(cells[id])
      seen.set(name, set)
    }
  }
  /** @type {Spellings} */
  const out = new Map()
  for (const [name, ids] of seen) if (ids.size === 1) out.set(name, [...ids][0])
  return out
}

/** The regions a record's tags name or imply, in the compendium's order. @param {string[]} tags @returns {string[]} */
export function regionsOf(tags) {
  const set = new Set(tags.flatMap(tag => REGION_OF_TAG.get(tag) ?? IMPLIED_REGION[tag] ?? []))
  return REGIONS.map(([id]) => id).filter(id => set.has(id))
}

/** The records filed under 略字・簡化字. @template {{ tags: string[] }} T @param {T[]} entries @returns {T[]} */
export function abbreviationEntries(entries) {
  return entries.filter(entry => entry.tags.some(tag => ABBREVIATION_TAGS.includes(/** @type {any} */ (tag))))
}

/** The parts of a record this page uses, in one shape for the stored copy and the live one. @param {import('./rcc-data.js').RccEntry} entry @returns {AbbreviationEntry} */
export const abbreviationRecord = ({ id, code, ids, allIds, mappedChar, description, tags, relations }) => ({
  id, code, ids, allIds, mappedChar, description,
  tags: tags.filter(tag => ABBREVIATION_TAGS.includes(/** @type {any} */ (tag)) || REGION_OF_TAG.has(tag) || tag === INVENTED_TAG),
  relations: relations.filter(item => TARGET_KINDS.has(item.kind)),
})

/** The page's categories a record belongs to. A form the simplified characters took over from the abbreviations is filed under
 * both, and belongs to both. A proposed form is no abbreviation in use, so it stands apart from both unless a scheme has it.
 * @param {string[]} tags @returns {Category[]} */
export function categoriesOf(tags) {
  const filed = tags.filter(tag => ABBREVIATION_TAGS.includes(/** @type {any} */ (tag)))
  const invented = tags.includes(INVENTED_TAG)
  /** @type {Category[]} */
  const out = []
  if (filed.some(tag => !SIMPLIFIED_TAGS.has(tag) && !(invented && tag === 'abbreviation'))) out.push('abbreviation')
  if (filed.some(tag => SIMPLIFIED_TAGS.has(tag))) out.push('simplified')
  if (invented && !out.length) out.push('invented')
  return out
}

/** The characters a record stands for, once each: a relation to a description or a record code is left out.
 * @param {AbbreviationEntry} entry */
export function targetsOf(entry) {
  const kept = entry.relations.filter(item => TARGET_KINDS.has(item.kind) && item.char !== entry.mappedChar && [...item.char.replace(VARIATION_ANY, '')].length === 1)
  return kept.filter((item, at) => kept.findIndex(other => other.char === item.char) === at)
}

/**
 * One row per abbreviation, with each character it stands for aligned against that character's descriptions.
 * @param {AbbreviationEntry[]} entries @param {Map<string, string[]>} descriptions @param {Spellings} spellings @returns {Row[]}
 */
export function abbreviationRows(entries, descriptions, spellings) {
  return abbreviationEntries(entries).map(entry => ({
    entry,
    categories: categoriesOf(entry.tags),
    regions: regionsOf(entry.tags),
    targets: targetsOf(entry).map(item => ({ ...item, alignment: bestAlignment(entry.allIds, descriptions.get(item.char) ?? [], spellings) })),
  }))
}

/** The records whose stored row is missing or was made from an earlier state of the record.
 * @param {AbbreviationEntry[]} entries @param {Row[]} rows */
export function changedEntries(entries, rows) {
  const before = new Map(rows.map(row => [row.entry.id, JSON.stringify(row.entry)]))
  return entries.filter(entry => JSON.stringify(entry) !== before.get(entry.id))
}

/** The spellings that can match a part of these rows: every name of each form written in them. A spelling left out names
 * a form no row holds. @param {Row[]} rows @param {Spellings} spellings @returns {Spellings} */
export function spellingsIn(rows, spellings) {
  /** @type {Set<string>} */
  const ids = new Set()
  /** @param {Node} node */
  const walk = node => {
    const id = spellings.get(writeIds(node))
    if (id) ids.add(id)
    if (typeof node !== 'string') node.parts.forEach(walk)
  }
  for (const { entry, targets } of rows) {
    const texts = [...entry.allIds, ...targets.flatMap(({ alignment }) => alignment ? [alignment.abbrIds, alignment.fullIds, ...alignment.pairs.flatMap(pair => [pair.abbr, pair.full])] : [])]
    for (const text of texts) walk(parseIds(text) ?? text)
  }
  return new Map([...spellings].filter(([, id]) => ids.has(id)))
}

/** Whether a character lies in the supplementary ideographic planes, where a system seldom has it and the site's font is a megabyte per block. @param {string} char */
export const inExtension = char => [...char].length === 1 && (char.codePointAt(0) ?? 0) >= 0x20000

/** Every form the rows show that is drawn from outlines: descriptions, and characters beyond the basic plane.
 * @param {Row[]} rows @returns {string[]} */
export function drawnForms(rows) {
  /** @type {Set<string>} */
  const out = new Set()
  /** @param {string} text */
  const add = text => { if ([...text].length > 1 || inExtension(text)) out.add(text) }
  for (const { entry, targets } of rows) {
    add(glyphSequence(entry.ids, entry.mappedChar) || entry.mappedChar)
    for (const { char, alignment } of targets) {
      add(char)
      if (alignment?.kind === 'component') for (const pair of alignment.pairs) { add(pair.abbr); add(pair.full) }
    }
  }
  return [...out]
}

/** @typedef {{ part: string, category: Category | 'all', region: string, kind: 'all' | 'component' | 'whole' }} Filters */

/** Read the page's query: a part, then `category:`, `region:` and `kind:` tokens. @param {string} q @returns {Filters} */
export function abbreviationFilters(q) {
  /** @type {Filters} */
  const out = { part: '', category: 'abbreviation', region: '', kind: 'all' }
  for (const token of q.trim().split(/\s+/u).filter(Boolean)) {
    const [name, value] = token.includes(':') ? [token.slice(0, token.indexOf(':')), token.slice(token.indexOf(':') + 1)] : ['', token]
    if (name === 'region' && (REGION_OF_TAG.has(value) || REGIONS.some(([id]) => id === value) || value === NO_REGION)) out.region = REGION_OF_TAG.get(value) ?? value
    else if (name === 'category' && (value === 'simplified' || value === 'invented' || value === 'all')) out.category = value
    else if (name === 'kind' && (value === 'component' || value === 'whole')) out.kind = value
    else if (!name) out.part = value
  }
  return out
}

/** @param {Filters} filters */
export function abbreviationQuery(filters) {
  return [filters.part, filters.category !== 'abbreviation' && `category:${filters.category}`, filters.region && `region:${filters.region}`, filters.kind !== 'all' && `kind:${filters.kind}`].filter(Boolean).join(' ')
}

/** Whether two spellings name one part. @param {string} a @param {string} b @param {Spellings} spellings */
export const samePart = (a, b, spellings) => key(parseIds(a) ?? a, spellings) === key(parseIds(b) ?? b, spellings)

/** Every part a description holds, at any depth, by key. @param {string} ids @param {Spellings} spellings */
function partKeys(ids, spellings) {
  const tree = parseIds(ids)
  /** @type {Set<string>} */
  const out = new Set()
  /** @param {Node} node */
  const walk = node => {
    out.add(key(node, spellings))
    if (typeof node !== 'string') node.parts.forEach(walk)
  }
  if (tree) walk(tree)
  else out.add(ids)
  return out
}

/** @param {Row} row */
const rowKinds = row => new Set(row.targets.flatMap(item => item.alignment ? [item.alignment.kind] : []))

/** The rows the filters keep: a part matches the parts of the abbreviation, or either side of a correspondence.
 * @param {Row[]} rows @param {Filters} filters @param {Spellings} spellings */
export function filterRows(rows, filters, spellings) {
  const want = filters.part ? key(parseIds(filters.part) ?? filters.part, spellings) : ''
  return rows.filter(row => {
    if (filters.category !== 'all' && !row.categories.includes(filters.category)) return false
    if (filters.region && !(filters.region === NO_REGION ? !row.regions.length : row.regions.includes(filters.region))) return false
    if (filters.kind !== 'all' && !rowKinds(row).has(filters.kind)) return false
    if (!want) return true
    if (row.entry.allIds.some(ids => partKeys(ids, spellings).has(want))) return true
    return row.targets.some(item => item.alignment?.pairs.some(pair => [pair.abbr, pair.full].some(side => key(parseIds(side) ?? side, spellings) === want)))
  })
}

/** @typedef {{ part: string, count: number }} PartCount */

/** @param {Map<string, { part: string, rows: Set<Row> }>} map @returns {PartCount[]} */
const ranked = map => [...map.values()].map(({ part, rows }) => ({ part, count: rows.size })).sort((a, b) => b.count - a.count || a.part.localeCompare(b.part))

/**
 * The abbreviated parts of component correspondences, most rows first; with a part, the full parts it corresponds to.
 * @param {Row[]} rows @param {Spellings} spellings @param {string} [part]
 * @returns {{ parts: PartCount[], full: PartCount[] }}
 */
export function correspondences(rows, spellings, part = '') {
  const want = part ? key(parseIds(part) ?? part, spellings) : ''
  /** @type {Map<string, { part: string, rows: Set<Row> }>} */
  const parts = new Map()
  /** @type {Map<string, { part: string, rows: Set<Row> }>} */
  const full = new Map()
  /** @param {typeof parts} map @param {string} text @param {Row} row */
  const add = (map, text, row) => {
    const k = key(parseIds(text) ?? text, spellings)
    const item = map.get(k) ?? { part: text, rows: new Set() }
    item.rows.add(row)
    map.set(k, item)
  }
  for (const row of rows) {
    for (const item of row.targets) {
      if (item.alignment?.kind !== 'component') continue
      for (const pair of item.alignment.pairs) {
        add(parts, pair.abbr, row)
        if (want && key(parseIds(pair.abbr) ?? pair.abbr, spellings) === want) add(full, pair.full, row)
      }
    }
  }
  return { parts: ranked(parts), full: ranked(full) }
}
