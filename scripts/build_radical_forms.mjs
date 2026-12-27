// Run with bun scripts/build_radical_forms.mjs after bumping ids-input or han-variants. Writes data/radical-forms.json:
// the shapes each Kangxi radical is written in, the source that names each shape, and characters that show it.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { createFileStore } from 'han-variants/node'
import { CACHE } from './lib.mjs'

const IDS_DATA = join(import.meta.dirname, '..', 'node_modules', 'ids-input', 'data')
const OUT = join(import.meta.dirname, '..', 'data', 'radical-forms.json')
const EXAMPLES = 4

/** CJKVI also lists strokes and separate characters that dictionaries file under a radical. */
const FILED_UNDER = new Set([
  ...'乀乁乛𠃉𠃊𠃋𠃌𠃍𠃎𠃑𠄌', // strokes under 丿, 乙 and 亅
  ...'𠄞𠄟𠄠', // 上 and 下 under 二
  ...'刁𠚣孑孒孓𡤼已巳巜𡿦𡿨才甩由甲申甴电𤰒考𣎳𣎴夨乡毌𤓰', // 毌 is an old 貫 and 𤓰 a 瓜 without its dot
])

/** UCV groups shapes that unify in some position, look-alikes included, so its shapes are picked one by one.
 * @type {Record<number, Record<string, string>>} */
const UCV_FORMS = {
  25: { '⺊': '45' }, 43: { 兀: '354b', 尤: '250' }, 47: { '𡿧': '270' }, 79: { '𪠲': '220a' }, 121: { '𠙻': '295' },
  122: { '𦉳': '238' }, 130: { '𠕎': '468', '𮌇': '468' }, 141: { '𭅰': '486', '𮓗': '486' }, 142: { 䖝: '275a' },
  156: { '𣥚': '423' }, 160: { '𨐌': '298s' }, 178: { '𮧯': '472' }, 193: { '𮫙': '354f' }, 195: { '𮫬': '322' },
}

/** Shapes that share one code point, drawn from the outlines of a UCV entry: radical, entry. */
const DRAWN = /** @type {const} */ ([[124, '33', '羽'], [140, '152', '艹'], [162, '245', '辶']])

/** CJKVI marks 镸 as simplified; it is the left-hand shape of 長 in traditional print. */
const NOT_SIMPLIFIED = new Set(['镸'])

/** @param {string} name */
const text = name => readFileSync(join(IDS_DATA, name), 'utf8')
/** @param {string} name */
const zipped = name => JSON.parse(gunzipSync(readFileSync(join(IDS_DATA, name))).toString('utf8'))
/** @param {number} radical */
const glyphOf = radical => String.fromCodePoint(0x2EFF + radical).normalize('NFKC')
const numberOf = new Map(Array.from({ length: 214 }, (_, i) => [glyphOf(i + 1), i + 1]))

/** @typedef {{ char: string, glyph?: string, d?: string, simplified?: true, sources: string[], pairs: [string, string][], chars: string[] }} Form */
/** @type {Map<number, Map<string, Form>>} */
const table = new Map()
/** @param {number} radical @param {string} key @param {string} char @param {string} source */
function add(radical, key, char, source) {
  const forms = table.get(radical) ?? new Map()
  table.set(radical, forms)
  const form = forms.get(key) ?? { char, sources: [], pairs: [], chars: [] }
  forms.set(key, form)
  if (!form.sources.includes(source)) form.sources.push(source)
  return form
}

for (const line of text('component-forms.tsv').split('\n')) {
  const [char, parent, source, detail = ''] = line.split('\t')
  const radical = numberOf.get(parent)
  if (source !== 'cjkvi-variants' || !radical || FILED_UNDER.has(char)) continue
  const form = add(radical, char.normalize('NFKC'), char.normalize('NFKC'), 'cjkvi')
  if (detail.startsWith('radical-variant-simplified') && !NOT_SIMPLIFIED.has(char)) form.simplified = true
}

const ucv = JSON.parse(text('ucv.json'))
const entries = new Map(ucv.entries.map((/** @type {{ id: string }} */ entry) => [entry.id, entry]))
for (const [radical, picks] of Object.entries(UCV_FORMS)) {
  for (const [char, id] of Object.entries(picks)) {
    if (!entries.get(id)?.forms.some((/** @type {{ text?: string }} */ form) => form.text === char)) throw new Error(`UCV ${id} has no ${char}`)
    add(Number(radical), char, char, `ucv:${id}`)
  }
}
// A shape both lists name carries both sources.
for (const entry of ucv.entries) {
  const written = entry.forms.map((/** @type {{ text?: string }} */ form) => form.text).filter(Boolean)
  for (const parent of written) {
    const forms = table.get(numberOf.get(parent) ?? 0)
    for (const char of written) if (forms?.has(char)) add(numberOf.get(parent) ?? 0, char, char, `ucv:${entry.id}`)
  }
}
const outlines = zipped('ucv-forms.json.gz')
for (const [radical, id, char] of DRAWN) {
  const named = table.get(radical)?.get(char)?.sources ?? []
  table.get(radical)?.delete(char)
  for (const { glyph } of entries.get(id).forms) {
    if (!outlines[glyph]) throw new Error(`No outline for ${glyph}`)
    // GlyphWiki draws in a 200-unit square, the site in 1000.
    const form = add(radical, glyph, char, `ucv:${id}`)
    form.sources.unshift(...named.filter(source => !form.sources.includes(source)))
    form.glyph = glyph
    form.d = outlines[glyph].replace(/-?[\d.]+/g, (/** @type {string} */ n) => String(Math.round(Number(n) * 5)))
  }
}

/** @type {Map<string, Set<number>>} */
const radicalsOf = new Map()
for (const line of readFileSync(join(CACHE, 'unihan', 'Unihan_IRGSources.txt'), 'utf8').split('\n')) {
  const [code, field, value] = line.split('\t')
  if (!code.startsWith('U+') || field !== 'kRSUnicode') continue
  radicalsOf.set(String.fromCodePoint(parseInt(code.slice(2), 16)), new Set(value.split(' ').map(item => parseInt(item, 10))))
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
  if (!radicalsOf.has(char) || char.normalize('NFKC') !== char) continue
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
/** @param {string} a @param {string} b */
const byCode = (a, b) => (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0)
/** The two parts of a plain ⿰ or ⿱, where the radical is read off without doubt. @param {string} description */
const isPlain = description => /^[⿰⿱⿺⿸⿵⿹].{2}$/u.test(description)

for (const [radical, forms] of table) {
  const parent = glyphOf(radical)
  for (const form of forms.values()) {
    if (form.d) continue
    /** @type {[string, string][]} */
    const pairs = []
    const chars = new Set()
    for (const [description, written] of byText) {
      const at = description.split(form.char)
      // With the radical in the description twice, the pair would not tell which of the two changed.
      if (at.length !== 2 || description === form.char || at.some(part => part.includes(parent))) continue
      const inRadical = [...written].filter(char => radicalsOf.get(char)?.has(radical))
      if (isPlain(description)) for (const char of inRadical) chars.add(char)
      for (const regular of byText.get(at.join(parent)) ?? []) {
        if (!radicalsOf.get(regular)?.has(radical)) continue
        for (const char of inRadical) if (char !== regular && !shareText(regular, char) && await isVariant(regular, char)) pairs.push([regular, char])
      }
    }
    const seen = new Set()
    form.pairs = pairs
      .sort((a, b) => Math.max(...a.map(c => c.codePointAt(0) ?? 0)) - Math.max(...b.map(c => c.codePointAt(0) ?? 0)))
      .filter(pair => !pair.some(char => seen.has(char)) && pair.every(char => seen.add(char)))
      .slice(0, EXAMPLES)
    const paired = new Set(form.pairs.flat())
    form.chars = [...chars].filter(char => char !== form.char && char !== parent && !paired.has(char))
      .sort(byCode).slice(0, EXAMPLES - form.pairs.length)
  }
}

const radicals = [...table].sort((a, b) => a[0] - b[0]).map(([radical, forms]) => ({ radical, forms: [...forms.values()] }))
writeFileSync(OUT, JSON.stringify({
  sources: {
    cjkvi: { name: 'CJKVI Variants Database, radical-variants.txt', author: '川幡太一', url: 'https://github.com/cjkvi/cjkvi-variants/blob/e4f1da248c9737a243f9930b5dc497cef5d5ae16/radical-variants.txt' },
    ucv: { name: 'IRG N2978, UCV & NUCV Lists', url: 'https://ids.mkpo.li/ucv.html' },
  },
  radicals,
}, null, 1) + '\n')
console.log(radicals.length, 'radicals', radicals.reduce((sum, row) => sum + row.forms.length, 0), 'forms')
