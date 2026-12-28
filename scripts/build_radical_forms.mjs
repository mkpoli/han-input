// Run with bun scripts/build_radical_forms.mjs after bumping ids-input or han-variants. Writes data/radical-forms.json:
// the shapes each Kangxi radical is written in, the source that names each shape, and characters that show it.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createFileStore } from 'han-variants/node'
import { CACHE, fetchOnce } from './lib.mjs'

const IDS_DATA = join(import.meta.dirname, '..', 'node_modules', 'ids-input', 'data')
const OUT = join(import.meta.dirname, '..', 'data', 'radical-forms.json')
const EXAMPLES = 4

const CJKVI = 'https://raw.githubusercontent.com/cjkvi/cjkvi-variants/e4f1da248c9737a243f9930b5dc497cef5d5ae16/radical-variants.txt'

/** CJKVI also lists strokes and separate characters that dictionaries file under a radical. */
const FILED_UNDER = new Set([
  ...'乀乁乛𠃉𠃊𠃋𠃌𠃍𠃎𠃑𠄌', // strokes under 丿, 乙 and 亅
  ...'𠄞𠄟𠄠', // 上 and 下 under 二
  ...'刁𠚣孑孒孓𡤼已巳巜𡿦𡿨才甩由甲申甴电𤰒考𣎳𣎴夨乡毌𤓰', // 毌 is an old 貫 and 𤓰 a 瓜 without its dot
  '⺳', // the radical symbol for 㓁, which is listed itself
  // Characters with a reading of their own in Unihan: 𠘧 shū, 𡕒 kuà, 𧮫 jué and the like.
  ...'𠘧𡕒𡳾𢎘𢖩𣬛𣱱𤓯㸦𦓐𦓤𦘒𧥛𧥜𧮫𨐋𩡧',
])

/** UCV groups shapes that unify in some position, look-alikes included, so its shapes are picked one by one.
 * @type {Record<number, Record<string, string>>} */
const UCV_FORMS = {
  25: { '⺊': '45' }, 43: { 兀: '354b', 尤: '250' }, 79: { '𪠲': '220a' }, 121: { '𠙻': '295' },
  122: { '𦉳': '238' }, 130: { '𠕎': '468', '𮌇': '468' }, 141: { '𭅰': '486', '𮓗': '486' }, 142: { 䖝: '275a' },
  156: { '𣥚': '423' }, 160: { '𨐌': '298s' }, 178: { '𮧯': '472' }, 193: { '𮫙': '354f' }, 195: { '𮫬': '322' },
}

/** Shapes that share one code point, drawn side by side from the outlines of a UCV entry: radical, entry. */
const DRAWN = /** @type {const} */ ([[124, '33', '羽'], [140, '152', '艹'], [162, '245', '辶']])

/** 尧 is filed under 尢, but its 兀 comes from 堯. */
const NO_EXAMPLE = new Set(['尧'])

/** CJKVI marks 镸 as simplified; it is the left-hand shape of 長 in traditional print. */
const NOT_SIMPLIFIED = new Set(['镸'])

/** @param {string} name */
const text = name => readFileSync(join(IDS_DATA, name), 'utf8')
/** @param {string} name */
const zipped = name => JSON.parse(gunzipSync(readFileSync(join(IDS_DATA, name))).toString('utf8'))
/** @param {number} radical */
const glyphOf = radical => String.fromCodePoint(0x2EFF + radical).normalize('NFKC')
const numberOf = new Map(Array.from({ length: 214 }, (_, i) => [glyphOf(i + 1), i + 1]))

/** Where a part stands, by the operator above it. A part inside another has no place of its own here. @type {Record<string, (string | null)[]>} */
const PLACE_OF = {
  '⿰': ['left', 'right'], '⿲': ['left', null, 'right'], '⿱': ['top', 'bottom'], '⿳': ['top', null, 'bottom'],
  '⿺': ['bottom-left', null], '⿸': ['top-left', null], '⿹': ['top-right', null], '⿽': ['bottom-right', null],
  '⿴': ['around', null], '⿵': ['around', null], '⿶': ['around', null], '⿷': ['around', null], '⿼': ['around', null],
}
const PLACES = ['left', 'right', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'around']
/** Below this many characters a shape has a place only when three quarters of them agree on it. */
const FEW = 10
/** @param {number} count characters in a place @param {number} total characters with the shape */
const isUsual = (count, total) => total < FEW
  ? count >= 3 && count >= total * 0.75
  : (count >= 5 && count >= total * 0.03) || count >= total / 4

/** @typedef {{ char: string, drawings?: { glyph: string, d: string }[], simplified?: true, places: string[], sources: string[], pairs: [string, string][], chars: string[] }} Form */
/** @type {Map<number, Map<string, Form>>} */
const table = new Map()
/** @param {number} radical @param {string} key @param {string} char @param {string} source */
function add(radical, key, char, source) {
  const forms = table.get(radical) ?? new Map()
  table.set(radical, forms)
  const form = forms.get(key) ?? { char, places: [], sources: [], pairs: [], chars: [] }
  forms.set(key, form)
  if (!form.sources.includes(source)) form.sources.push(source)
  return form
}

// The copy in ids-input gives each shape one parent, which loses 阝 under 阜 and 月 under 肉.
for (const line of readFileSync(await fetchOnce(CJKVI), 'utf8').split(/\r?\n/)) {
  const [parent, relation, char, place] = line.split(',')
  const radical = numberOf.get(parent)
  if (!radical || !char || !/^cjkvi\/radical-variant(-simplified)?$/.test(relation) || FILED_UNDER.has(char)) continue
  const form = add(radical, char.normalize('NFKC'), char.normalize('NFKC'), 'cjkvi')
  // Stands unless the corpus shows a usual place.
  if (PLACES.includes(place)) form.places = [place]
  if (relation.endsWith('-simplified') && !NOT_SIMPLIFIED.has(char)) form.simplified = true
}

const ucv = JSON.parse(text('ucv.json'))
const entries = new Map(ucv.entries.map((/** @type {{ id: string }} */ entry) => [entry.id, entry]))
/** NUCV holds the entries that keep their shapes apart as characters. @param {string} id */
const ucvSource = id => `${entries.get(id).kind === 'not-unifiable' ? 'nucv' : 'ucv'}:${id}`
for (const [radical, picks] of Object.entries(UCV_FORMS)) {
  for (const [char, id] of Object.entries(picks)) {
    if (!entries.get(id)?.forms.some((/** @type {{ text?: string }} */ form) => form.text === char)) throw new Error(`UCV ${id} has no ${char}`)
    add(Number(radical), char, char, ucvSource(id))
  }
}
// A shape both lists name carries both sources.
for (const entry of ucv.entries) {
  const written = entry.forms.map((/** @type {{ text?: string }} */ form) => form.text).filter(Boolean)
  for (const parent of written) {
    const forms = table.get(numberOf.get(parent) ?? 0)
    for (const char of written) if (forms?.has(char)) add(numberOf.get(parent) ?? 0, char, char, ucvSource(entry.id))
  }
}
const outlines = zipped('ucv-forms.json.gz')
for (const [radical, id, char] of DRAWN) {
  add(radical, char, char, ucvSource(id)).drawings = entries.get(id).forms.map((/** @type {{ glyph: string }} */ { glyph }) => {
    if (!outlines[glyph]) throw new Error(`No outline for ${glyph}`)
    // GlyphWiki draws in a 200-unit square, the site in 1000.
    return { glyph, d: outlines[glyph].replace(/-?[\d.]+/g, (/** @type {string} */ n) => String(Math.round(Number(n) * 5))) }
  })
}

/** @type {Map<string, number>} */
const radicalOf = new Map()
for (const line of readFileSync(join(CACHE, 'unihan', 'Unihan_IRGSources.txt'), 'utf8').split('\n')) {
  const [code, field, value] = line.split('\t')
  if (!code.startsWith('U+') || field !== 'kRSUnicode') continue
  // The first value is the radical the character is filed under; later ones help a lookup.
  radicalOf.set(String.fromCodePoint(parseInt(code.slice(2), 16)), parseInt(value, 10))
}

for (const line of readFileSync(join(CACHE, 'unihan', 'Unihan_Variants.txt'), 'utf8').split('\n')) {
  const [code, field, value] = line.split('\t')
  if (!code.startsWith('U+') || field !== 'kSimplifiedVariant') continue
  const parent = String.fromCodePoint(parseInt(code.slice(2), 16))
  for (const item of value.split(' ')) {
    const char = String.fromCodePoint(parseInt(item.slice(2), 16))
    const form = char === parent ? undefined : table.get(numberOf.get(parent) ?? 0)?.get(char)
    if (form) form.simplified = true
  }
}

/** Characters by description. @type {Map<string, Set<string>>} */
const byText = new Map()
/** Descriptions by character. @type {Map<string, Set<string>>} */
const textsOf = new Map()
for (const [subject, description] of zipped('ids-corpus.json.gz').descriptions.rows) {
  const code = /^ucs:([0-9A-F]+)$/.exec(subject)?.[1]
  const char = code ? String.fromCodePoint(parseInt(code, 16)) : ''
  if (!radicalOf.has(char) || char.normalize('NFKC') !== char) continue
  const chars = byText.get(description) ?? new Set()
  byText.set(description, chars.add(char))
  textsOf.set(char, (textsOf.get(char) ?? new Set()).add(description))
}

/** Two characters that share a description differ in something it leaves out: 謡 and 謠 differ on the right.
 * @param {string} a @param {string} b */
const shareText = (a, b) => [...textsOf.get(a) ?? []].some(description => textsOf.get(b)?.has(description))

const store = createFileStore()
/** @param {string} a @param {string} b */
const isVariant = async (a, b) => Boolean((await store.lookup(a))?.links.some(link => link.target === b && (link.written || link.simplified)))

/** School grade (Hong Kong), then the first level of 通用規範漢字表 and 常用漢字; strokes break ties. @type {Map<string, number>} */
const commonness = new Map()
/** @type {Map<string, number>} */
const strokes = new Map()
/** @param {string} file @param {(char: string, field: string, value: string) => void} read */
function unihan(file, read) {
  for (const line of readFileSync(join(CACHE, 'unihan', file), 'utf8').split('\n')) {
    const [code, field, value] = line.split('\t')
    if (code.startsWith('U+')) read(String.fromCodePoint(parseInt(code.slice(2), 16)), field, value)
  }
}
/** Characters outside every list. */
const RARE = 9
const TGH_LEVEL_1 = 3500
/** @param {string} char @param {number} level */
const setCommon = (char, level) => commonness.set(char, Math.min(level, commonness.get(char) ?? RARE))
unihan('Unihan_DictionaryLikeData.txt', (char, field, value) => { if (field === 'kGradeLevel') setCommon(char, Number(value)) })
unihan('Unihan_OtherMappings.txt', (char, field, value) => {
  if (field === 'kTGH' && Number(value.split(':')[1]) <= TGH_LEVEL_1) setCommon(char, 7)
  if (field === 'kJoyoKanji' && !value.startsWith('U+')) setCommon(char, 7)
})
unihan('Unihan_IRGSources.txt', (char, field, value) => { if (field === 'kTotalStrokes') strokes.set(char, Number(value.split(' ')[0])) })
/** @param {string} char */
const levelOf = char => commonness.get(char) ?? RARE
/** @param {string} a @param {string} b */
const byUse = (a, b) => levelOf(a) - levelOf(b) || (strokes.get(a) ?? 0) - (strokes.get(b) ?? 0) || (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0)
const PARTS = new Map([...'⿰⿱⿴⿵⿶⿷⿸⿹⿺⿻⿼⿽'].map(operator => [operator, 2]))
PARTS.set('⿲', 3).set('⿳', 3).set('⿾', 1).set('⿿', 1).set('〾', 1)
/** The parts of the first operator of a description, or none when it holds marks this does not read.
 * @param {string} description */
function topParts(description) {
  const glyphs = [...description]
  let at = 0
  const read = () => {
    const from = at
    for (let open = 1; open > 0; open--) {
      if (at >= glyphs.length) return ''
      open += PARTS.get(glyphs[at++]) ?? 0
    }
    return glyphs.slice(from, at).join('')
  }
  const count = PARTS.get(glyphs[at++]) ?? 0
  const parts = Array.from({ length: count }, read)
  return at === glyphs.length && !/[(.[]/u.test(description) ? parts : []
}

/** Characters by the radical they are filed under, a part and its place. @type {Map<string, Map<string | null, Set<string>>>} */
const standing = new Map()
for (const [description, written] of byText) {
  topParts(description).forEach((part, i) => {
    const place = PLACE_OF[[...description][0]]?.[i] ?? null
    for (const char of written) {
      const key = `${radicalOf.get(char)} ${part}`
      const places = standing.get(key) ?? new Map()
      standing.set(key, places)
      places.set(place, (places.get(place) ?? new Set()).add(char))
    }
  })
}
for (const [radical, forms] of table) for (const form of forms.values()) {
  const places = standing.get(`${radical} ${form.char}`) ?? new Map()
  const total = new Set([...places.values()].flatMap(chars => [...chars])).size
  /** @param {string} place */
  const count = place => places.get(place)?.size ?? 0
  const usual = PLACES.filter(place => isUsual(count(place), total)).sort((a, b) => count(b) - count(a))
  if (usual.length) form.places = usual
}

for (const [radical, forms] of table) {
  const parent = glyphOf(radical)
  for (const form of forms.values()) {
    /** @type {[string, string][]} */
    const pairs = []
    const chars = new Set()
    for (const [description, written] of byText) {
      const at = description.split(form.char)
      // With the radical in the description twice, the pair would not tell which of the two changed.
      if (at.length !== 2 || description === form.char || at.some(part => part.includes(parent))) continue
      const inRadical = [...written].filter(char => radicalOf.get(char) === radical)
      const parts = topParts(description)
      if (parts[0] === form.char || parts.at(-1) === form.char) for (const char of inRadical) chars.add(char)
      for (const regular of byText.get(at.join(parent)) ?? []) {
        if (radicalOf.get(regular) !== radical) continue
        for (const char of inRadical) if (char !== regular && !shareText(regular, char) && await isVariant(regular, char)) pairs.push([regular, char])
      }
    }
    const seen = new Set()
    form.pairs = pairs
      .sort((a, b) => levelOf(a[0]) + levelOf(a[1]) - levelOf(b[0]) - levelOf(b[1]) || byUse(a[1], b[1]))
      .filter(pair => !pair.some(char => seen.has(char)) && pair.every(char => seen.add(char)))
    const singles = [...chars].filter(char => char !== parent && !forms.has(char) && !NO_EXAMPLE.has(char)).sort(byUse)
    // Common characters first; rare ones only fill what is left.
    /** @param {string} char */
    const isCommon = char => levelOf(char) < RARE
    const commonPairs = pairs.filter(pair => form.pairs.includes(pair) && pair.every(isCommon)).slice(0, EXAMPLES)
    const commonChars = singles.filter(char => isCommon(char) && !commonPairs.some(pair => pair.includes(char))).slice(0, EXAMPLES - commonPairs.length)
    const rarePairs = form.pairs.filter(pair => !commonPairs.includes(pair) && !pair.some(char => commonChars.includes(char))).slice(0, EXAMPLES - commonPairs.length - commonChars.length)
    form.pairs = [...commonPairs, ...rarePairs]
    const shown = new Set([...form.pairs.flat(), ...commonChars])
    form.chars = [...commonChars, ...singles.filter(char => !isCommon(char) && !shown.has(char)).slice(0, EXAMPLES - form.pairs.length - commonChars.length)]
  }
}

const radicals = [...table].sort((a, b) => a[0] - b[0]).map(([radical, forms]) => ({ radical, forms: [...forms.values()] }))
writeFileSync(OUT, JSON.stringify({
  sources: {
    cjkvi: { name: 'CJKVI Variants Database, radical-variants.txt', author: '川幡太一', url: 'https://github.com/cjkvi/cjkvi-variants/blob/e4f1da248c9737a243f9930b5dc497cef5d5ae16/radical-variants.txt' },
    ucv: { name: 'IRG N2978, UCV List', url: 'https://ids.mkpo.li/ucv.html' },
    nucv: { name: 'IRG N2978, NUCV List', url: 'https://ids.mkpo.li/ucv.html' },
  },
  radicals,
}, null, 1) + '\n')
console.log(radicals.length, 'radicals', radicals.reduce((sum, row) => sum + row.forms.length, 0), 'forms')
