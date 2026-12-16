import { links } from './tradition-examples.js'
import { rccEntryUrl } from './rcc.js'

// The selected links in the 13 December sketch by NGWU YOH and 渚
// (personal communication). Neither direction nor chronology is established.
export const proposals = /** @type {const} */ ([
  ['han', 17, 15, '通用漢字'], ['nom', 50, 15, '字喃'], ['yue', 83, 15, '粵語字'],
  ['signs', 17, 50, '象形符號'], ['sawndip', 50, 50, '方塊僮字'], ['maonan', 83, 50, '方塊毛南字'],
  ['latin', 33, 85, 'A–Z'], ['digits', 67, 85, '0–9'],
])
/** @param {string} query */
export function traditionView(query) {
  const [page, key] = query.split(':')
  if (page === 'manuscripts') return { view: page, focus: key === 'bama' ? key : 'jingxi' }
  if (page === 'shared' || page === 'combined') return { view: 'shared', focus: key || '', combined: page === 'combined' }
  if (!page || page === 'proposals' && !key) return { view: 'proposals', focus: '' }
  const proposal = page === 'proposals' && (proposals.some(([id]) => id === key) || links.some(link => link.key === key))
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
  if (example.record) return rccEntryUrl(example.record, locale)
  if ([...example.form].length > 1) return 'https://ids.mkpo.li/' + encodeURIComponent(example.form)
  return source
}

/** @param {string} locale @param {typeof links} comparisons */
export function exampleCsv(locale, comparisons = links) {
  const rows = comparisons.flatMap(link => link.examples.map(example => [
    link.a, link.b, link.kind, example.form, example.reading ?? '', example.cantonese ?? '', example.image ?? '',
    link.citation, link.url, exampleSource(example, link.url, locale),
  ]))
  return [['tradition_a', 'tradition_b', 'comparison', 'form_or_ids', 'reading_or_value', 'cantonese', 'figure', 'citation', 'source', 'example'], ...rows]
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
