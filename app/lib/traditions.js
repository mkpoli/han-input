import { categoryKeys } from './tradition-list.js'
import { supportsLineage } from './tradition-lineage.js'
import { formSources, links, unihan } from './tradition-examples.js'
import { rccEntryUrl } from './rcc.js'

// Positions are percentages of the diagram. Proximity carries no distance or dating claim.
export const proposals = /** @type {const} */ ([
  ['gugyeol', 11, 6, '口訣'], ['katakana', 33, 6, '片仮名'], ['hiragana', 56, 6, '平仮名'], ['hentaigana', 87.5, 6, '変体仮名'],
  ['hanja', 15, 22, '韓國漢字'], ['kanji', 50, 22, '日本漢字'], ['nushu', 85, 22, '女書'],
  ['yue', 15, 38, '粵語字'], ['han', 50, 38, '通用漢字'], ['nom', 85, 38, '字喃'],
  ['signs', 12, 55, '象形符號'], ['sawndip', 43, 55, '方塊僮字'], ['miao', 72, 55, '方塊苗字'],
  ['latin', 11, 73, 'A–Z'], ['maonan', 61, 84, '方塊毛南字'], ['bouyei', 87, 70, '方塊布依字'],
  ['digits', 14, 93, '0–9'], ['yao', 38, 93, '方塊瑤字'],
])

/** @param {string} query */
export function traditionView(query) {
  const [page, key] = query.split(':')
  if (page === 'category') {
    const [, , focus = '', ...terms] = query.split(':')
    return { view:'list', category:categoryKeys.includes(key) ? key : '', focus, filter:terms.join(':') }
  }
  if (page === 'list') return { view:page, focus:key ?? '', filter:query.split(':').slice(2).join(':') }
  if (page === 'manuscripts') return { view: page, focus: key === 'bama' ? key : 'jingxi' }
  if (page === 'shared' || page === 'combined') return { view: 'shared', focus: key || '', combined: page === 'combined' }
  if (!page || page === 'genealogy') {
    return { view: 'genealogy', focus: supportsLineage(key) ? key : '' }
  }
  if (page === 'proposals' && !key) return { view: 'proposals', focus: '' }
  if (page !== 'proposals') return { view: 'genealogy', focus: '' }
  const proposal = (proposals.some(([id]) => id === key) || links.some(link => link.key === key))
  return { view: 'proposals', focus: proposal ? key : 'sawndip' }
}

// Compare only explicit tags. An inferred tag would count the same
// evidence twice when one tradition is grouped under another.
export const traditionTags = {
  zhuang: ['古壯字', 'sawndip'], nom: ['nom'], bouyei: ['布依字', '布依方塊字', 'bouyei'],
  maonan: ['毛南土俗字', '古毛南字'], miao: ['miao'], yao: ['yao'],
}
const groups = Object.entries(traditionTags)
/** @type {[string, string[]][]} */
const combinedGroups = [['sawndip', [...traditionTags.zhuang, ...traditionTags.bouyei]], ...groups.filter(([id]) => id !== 'zhuang' && id !== 'bouyei')]

/** @typedef {import('./rcc-data.js').RccEntry} Entry */
/** @param {Entry[]} entries @param {boolean} combined */
export function compareTraditions(entries, combined) {
  const labels = combined ? combinedGroups : groups
  const coverage = labels.map(([key, names]) => ({ key, names, count: 0, both: 0, shared: 0 }))
  /** @type {Map<string, {key:string, a:string, b:string, items: {entry: Entry, keys: string[]}[]}>} */
  const pairs = new Map()
  const shared = []
  for (const entry of entries) {
    const matched = coverage.filter(row => row.names.some(tag => entry.tags.includes(tag)))
    for (const row of matched) {
      row.count++
      if (entry.readings.length && entry.meanings.length) row.both++
      if (matched.length > 1) row.shared++
    }
    if (matched.length < 2) continue
    const keys = matched.map(row => row.key)
    const row = { entry, keys }
    shared.push(row)
    for (const [i, a] of keys.entries()) {
      for (const b of keys.slice(i + 1)) {
        const key = a + '-' + b
        const pair = pairs.get(key)
        if (pair) pair.items.push(row)
        else pairs.set(key, { key, a, b, items: [row] })
      }
    }
  }
  return { coverage, shared, pairs: [...pairs.values()].sort((a, b) => b.items.length - a.items.length || a.key.localeCompare(b.key)) }
}

/** @param {string} value */
function csvCell(value) {
  const text = /^\s*[=+@-]/u.test(value) ? "'" + value : value
  return '"' + text.replaceAll('"', '""') + '"'
}

/** @param {ReturnType<typeof compareTraditions>} graph @param {string} locale */
export function sharedCsv(graph, locale) {
  const labels = new Set(graph.coverage.flatMap(row => row.names))
  const rows = graph.shared.map(({ entry, keys }) => [
    entry.code, entry.ids ?? '', entry.tags.filter(tag => labels.has(tag)).join(' | '), keys.join(' | '),
    rccEntryUrl(entry.id, locale), 'Glyph Atlas', 'CC BY-SA 4.0',
  ])
  return [['record', 'ids', 'tags', 'groups', 'url', 'publisher', 'license'], ...rows]
    .map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/** @param {import('./tradition-examples.js').Example} example @param {string} source @param {string} locale */
export function exampleSource(example, source, locale) {
  if (source.startsWith(unihan)) return unihan + example.form.codePointAt(0)?.toString(16).toUpperCase()
  if (example.record) return rccEntryUrl(example.record, locale)
  if ([...example.form].length > 1) return 'https://ids.mkpo.li/' + encodeURIComponent(example.form)
  return source
}

/** @param {string} locale @param {Array<(typeof links)[number] & {reference?:{citation:string,url:string},relation?:string}>} comparisons
 * @param {(key:string) => string} [gloss] */
export function exampleCsv(locale, comparisons = links, gloss = key => key) {
  const rows = comparisons.flatMap(link => link.examples.map(example => [
    link.a, link.b, link.kind, example.paired ?? (['sameForm','hanReadings'].includes(link.kind) ? example.form : ''), example.form,
    example.reading ?? '', example.cantonese ?? '', example.image ?? '',
    link.citation, example.record || link.url.startsWith(unihan) ? exampleSource(example, link.url, locale) : link.url,
    link.supplement ?? '', exampleSource(example, link.url, locale),
    link.reference?.url !== link.url ? link.reference?.citation ?? '' : '', link.reference?.url !== link.url ? link.reference?.url ?? '' : '', link.relation ?? '',
    example.components?.join(' + ') ?? '', formSources.get(link.key)?.form === example.form ? formSources.get(link.key)?.url ?? '' : '',
    example.gloss ? gloss(example.gloss) : '',
  ]))
  return [['tradition_a', 'tradition_b', 'comparison', 'form_a', 'form_b', 'reading_or_value', 'cantonese', 'figure', 'citation', 'source', 'supplement', 'example', 'branch_citation', 'branch_source', 'relationship', 'components', 'explanation_source', 'gloss_or_context'], ...rows]
    .map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

/** @param {string} contents @param {string} filename */
export function downloadCsv(contents, filename) {
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Scripts outside the character index open their evidence directly.
/** @param {string} form */
export function inIndex(form) {
  return [...form].length === 1 && !/[\u3100-\u312f\u3190-\u31bf\u{17000}-\u{191ff}]/u.test(form)
}
