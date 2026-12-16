import { expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { catalogue, categoryKeys, indexTraditions, inventories, listQuery } from '../app/lib/tradition-list.js'
import { componentForms, links, linksFor, selectedLink } from '../app/lib/tradition-examples.js'
import { branches, categories, coinages, lineage, lineageFor, networkFocus, readings, treeLabel } from '../app/lib/tradition-lineage.js'
import paths from '../app/lib/tradition-glyphs.json' with { type: 'json' }
import { compareTraditions, exampleCsv, inIndex, proposals, sharedCsv, traditionView } from '../app/lib/traditions.js'
import { parseRccExport } from '../app/lib/rcc-data.js'

const { entries } = parseRccExport({
  entries: [['古壯字', 'sawndip', '布依字', 'nom'], ['布依方塊字', '古壯字'], ['miao'], ['unrelated']].map((tags, index) => ({
    id: index + 1,
    ids: '=1+1',
    claims: [
      ...tags.map(value => ({ kind: 'tag', value })),
      { kind: 'reading', value: 'test' },
      ...(index ? [] : [{ kind: 'meaning', value: 'test' }]),
    ],
  })),
})

test('each record counts once per pair, including records tagged three ways', () => {
  const graph = compareTraditions(entries, false)
  expect(graph.shared.length).toBe(2)
  expect(graph.pairs.map(p => [p.key, p.items.length])).toEqual([
    ['zhuang-bouyei', 2], ['nom-bouyei', 1], ['zhuang-nom', 1],
  ])
  const pairCsv = sharedCsv({ ...graph, shared: graph.pairs[1].items }, 'en')
  expect(pairCsv).toContain('R+0001')
  expect(pairCsv).not.toContain('R+0002')
  expect(graph.coverage.find(row => row.key === 'zhuang')).toMatchObject({ count: 2, shared: 2, both: 1 })
  expect(graph.coverage.find(row => row.key === 'miao')).toMatchObject({ count: 1, shared: 0, both: 0 })
})

test('grouping removes internal overlaps, keeps explicit tags and protects CSV cells', () => {
  const graph = compareTraditions(entries, true)
  expect(graph.pairs.map(p => p.key)).toEqual(['sawndip-nom'])
  expect(graph.coverage[0]).toMatchObject({ key:'sawndip', count:2, shared:1, both:1 })
  const csv = sharedCsv(graph, 'ja')
  expect(csv.trim().split('\r\n')).toHaveLength(2)
  expect(csv).toContain('布依字')
  expect(csv).toContain('sawndip | nom')
  expect(csv).toContain('/ja/entry/1')
  expect(csv).toContain("'=1+1")
})

test('deep links select evidence, grouping and reference samples', () => {
  expect(traditionView('proposals:constructor').focus).toBe('sawndip')
  expect(traditionView('proposals:latin').focus).toBe('latin')
  expect(traditionView('combined:sawndip-nom')).toEqual({ view:'shared', combined:true, focus:'sawndip-nom' })
  expect(traditionView('manuscripts:bama').focus).toBe('bama')
})

test('every proposed pair deep-links to sourced examples with local glyphs', () => {
  const nodes = proposals.map(([key]) => key)
  expect(linksFor(traditionView('').focus)).toHaveLength(24)
  for (const link of links) {
    const { focus } = traditionView('proposals:' + link.key)
    expect(linksFor(focus)).toEqual([link])
    for (const key of [link.a, link.b]) {
      expect(nodes).toContain(key)
      expect(linksFor(key)).toContain(link)
    }
    expect(link.citation).toBeTruthy()
    expect(new URL(link.url).protocol).toBe('https:')
    expect(link.examples.length).toBeGreaterThan(0)
    for (const { form, image } of link.examples) {
      if (image) expect(existsSync(new URL('../app/public/traditions/' + image + '.png', import.meta.url))).toBe(true)
      else if ([...form].length !== 1) expect(paths[form]).toMatch(/^M/)
    }
  }
})

test('the K-shaped examples match the distinct forms in G方块壮字', () => {
  const { records } = JSON.parse(readFileSync(new URL('../app/public/charsets/g_fkzz.ids.json', import.meta.url), 'utf8'))
  const forms = records.map(row => row.source).filter(form => form.includes('𰀠'))
  expect([...new Set(forms)].sort()).toEqual([...componentForms].sort())
  const [latin] = linksFor('latin')
  expect(latin.kind).toBe('resemblance')
  expect(latin.examples.map(example => example.form)).toContain('⿰𰀠老')
})

test('example exports follow the comparison and retain separate source and lookup URLs', () => {
  expect(exampleCsv('en').trim().split('\r\n')).toHaveLength(56)
  const csv = exampleCsv('en', linksFor('latin-sawndip'))
  expect(csv.trim().split('\r\n')).toHaveLength(7)
  expect(csv).toContain('zi.tools')
  expect(csv).toContain('https://ids.mkpo.li/' + encodeURIComponent('⿰𰀠老'))
  expect(csv).not.toContain('⿰乂也')
  expect(exampleCsv('ja', linksFor('maonan'))).toContain('/ja/entry/15')
  expect(linksFor('sawndip-maonan')[0].note).toBe('maonanOnly')
})

test('all six explicitly tagged traditions open their ungrouped record pairs', () => {
  const { coverage } = compareTraditions([], false)
  const pairs = links.filter(row => row.shared)
  expect(pairs).toHaveLength(8)
  for (const { a, b, shared, examples } of pairs) {
    const groups = [a, b].map(key => key === 'sawndip' ? 'zhuang' : key)
    expect(shared).toBe(coverage.filter(row => groups.includes(row.key)).map(row => row.key).join('-'))
    expect(examples.every(example => example.record)).toBe(true)
  }
})

test('kana source characters and paired forms survive export', () => {
  expect(proposals).toHaveLength(18)
  for (const [key] of proposals) expect(linksFor(key).length).toBeGreaterThan(0)
  expect(links.filter(row => row.kind === 'sourceForm').map(row => row.b)).toEqual(['hiragana', 'katakana', 'hentaigana'])
  expect(exampleCsv('ja', linksFor('kanji-hiragana'))).toContain('"安","あ"')
  expect(exampleCsv('en', linksFor('nushu'))).toContain('"correspondence","人","𛅳","ie21"')
})

test('node selection stays distinct from pair selection and citations resolve per character', () => {
  expect(selectedLink('hanja')).toBeUndefined()
  expect(selectedLink('han-hanja')?.sketch).toBe(false)
  expect(selectedLink('han-hanja')?.proposed).toBe(false)
  expect(selectedLink('latin-sawndip')?.proposed).toBe(true)
  const csv = exampleCsv('en', linksFor('han-kanji'))
  expect(csv.split('\r\n').find(row => row.includes('山'))).toContain('codepoint=5C71')
  expect(csv.split('\r\n').find(row => row.includes('人'))).toContain('codepoint=4EBA')
})

test('the default genealogy keeps unverified connections in the network', () => {
  expect(traditionView('')).toEqual({ view:'genealogy', focus:'' })
  expect(traditionView('genealogy:latin-sawndip')).toEqual(traditionView(''))
  expect(traditionView('proposals')).toEqual({ view:'proposals', focus:'' })
  expect(traditionView('proposals:latin-sawndip').focus).toBe('latin-sawndip')
  expect(lineageFor('')).toHaveLength(32)
  expect(lineageFor('kanji')).toHaveLength(1)
  expect(lineageFor('manyogana').map(row => row.b)).toEqual(['hiragana', 'hentaigana', 'katakana'])
  expect(lineageFor('hiragana')[0].a).toBe('manyogana')
  expect(lineageFor('han')).toHaveLength(28)
  const csv = exampleCsv('en', lineageFor('han-hanja'))
  expect(csv).toContain('Unicode 18.0 §18.1')
  expect(csv).toContain('kHangul')
  expect(csv).toContain('hanReadings')
})

test('regional readings share one Han character and no descent arrow', () => {
  expect(readings.map(row => row.sample.form)).toEqual(['山', '山', '山', '山'])
  expect(readings.map(row => row.sample.reading)).toEqual(['산', 'サン セン やま', 'saan1', 'sơn'])
  for (const row of readings) {
    expect(row.kind).toBe('hanReadings')
    expect(treeLabel(row.b)).toBe(row.language.replace('Reading', 'Title'))
    expect(row.examples[0]).toBe(row.sample)
    expect(row.sample.paired).toBeUndefined()
  }
})

test('each genealogy selection keeps its network comparison and relationship source', () => {
  for (const row of lineage) {
    expect(row.proposed).toBe(false)
    expect(row.reference.url).toStartWith('https://')
    expect(traditionView('genealogy:' + row.key).focus).toBe(row.key)
    expect(lineageFor(row.key)).toEqual([row])
    if ('network' in row) expect(linksFor(networkFocus(row.key)).length).toBeGreaterThan(0)
    else expect(selectedLink(row.key)?.b).toBe(row.b)
    expect(exampleCsv('en', [row])).toContain(row.relation)
  }
  expect(lineageFor('kanji-hiragana')[0].relation).toBe('manyogana')
  expect(lineageFor('kanji-hentaigana')[0].relation).toBe('variantKana')
  expect(lineageFor('han-nushu')[0].relation).toBe('hanInfluence')
  expect(lineage.filter(row => row.relation === 'extended').map(row => row.b)).toEqual(['nom', 'sawndip'])
})

test('the genealogy illustrates Nôm creation while the network compares a shared character', () => {
  const [nom] = lineageFor('han-nom')
  expect(nom.examples[0]).toEqual({ form:'𡗶', components:['天','上'], reading:'trời', gloss:'sky' })
  expect(exampleCsv('en', [nom])).toContain('"formation","","𡗶"')
  expect(linksFor('han-nom')[0].examples[0].form).toBe('山')
  expect(exampleCsv('en', linksFor('han-nom'))).toContain('"sameForm","山","山","sơn"')
})

test('gugyeol abbreviations are contextual pairs, separate from Korean readings', () => {
  const [row] = lineageFor('gugyeol')
  expect(row.a).toBe('han')
  expect(row.reference.url).toEndWith('/E0005629')
  expect(row.url).toEndWith('/E0035353')
  expect(row.kind).toBe('abbreviation')
  expect(row.directed).toBe(true)
  expect(lineageFor('hanja').map(row => row.key)).toEqual(['han-hanja'])
  expect(linksFor('hanja').map(row => row.key)).toContain(row.key)
  expect(links.filter(row => row.directed).map(row => row.b)).toEqual(['hiragana', 'katakana', 'hentaigana', 'gugyeol'])
  const csv = exampleCsv('ko', [row])
  for (const pair of ['"厓","厂"', '"爲","丷"', '"羅","亽"']) expect(csv).toContain(pair)
})

test('coinages describe construction within Han without a new script edge', () => {
  for (const [row, form, parts, region] of [
    [coinages[0], '峠', '山 + 上 + 下', 'kanji'],
    [coinages[1], '畓', '水 + 田', 'hanja'],
  ]) {
    expect(row.kind).toBe('formation')
    expect(row.directed).toBe(false)
    expect(row.examples[0].form).toBe(form)
    expect(row.examples[0].components.join(' + ')).toBe(parts)
    expect(row.examples[0].gloss).toBeTruthy()
    expect(exampleCsv('en', lineageFor(row.key))).toContain(parts)
    expect(networkFocus(row.key)).toBe(region)
    expect(traditionView('proposals:' + networkFocus(row.key)).focus).toBe(region)
    expect(linksFor(row.key)).toHaveLength(0)
  }
})

test('a lone written example cannot assert a shared form', () => {
  expect(linksFor('han-sawndip')[0].kind).toBe('attestation')
  expect(exampleCsv('en', lineageFor('han-sawndip'))).toContain('"attestation","","𣸤"')
  expect(exampleCsv('en', lineageFor('han-hanja'))).toContain('"hanReadings","山","山"')
})

test('each explanatory citation applies only to the form it discusses', () => {
  for (const [key, form] of [['kanji-hiragana','あ'], ['kanji-katakana','ア'], ['han-kanji','山']]) {
    for (const group of [linksFor(key), lineageFor(key)]) {
      const records = exampleCsv('en', group).trim().split('\r\n').slice(1)
      const cited = records.filter(record => record.includes('www.kanjipedia.jp'))
      expect(cited).toHaveLength(1)
      expect(cited[0]).toContain('"' + form + '"')
    }
  }
})

test('every branch has a unique selection, local glyph and translated evidence', () => {
  const messages = ['en','zh-Hant','zh-Hans','ja','ko'].map(id =>
    JSON.parse(readFileSync(new URL('../messages/' + id + '.json', import.meta.url), 'utf8')))
  expect(new Set(lineage.map(row => row.key)).size).toBe(lineage.length)
  for (const row of branches) {
    expect(row.url).toStartWith('https://')
    expect(row.examples.length).toBeGreaterThan(0)
    for (const example of row.examples) {
      if (example.record) expect(paths[example.form]).toMatch(/^M/)
      else expect([...example.form]).toHaveLength(1)
      for (const catalogue of messages) {
        for (const key of [row.b, row.kind, row.note, example.gloss].filter(Boolean)) {
          expect(catalogue['traditions.' + key]).toBeTruthy()
        }
      }
    }
  }
})

test('the tree distinguishes sound, shared character forms and visual analogies', () => {
  expect(lineageFor('tay')[0].examples[0]).toEqual({form:'刀', reading:'đao', gloss:'star'})
  expect(lineageFor('khitanLarge')[0].examples[0].form).toBe('囯')
  expect(lineageFor('khitanSmall')[0].kind).toBe('lookalike')
  expect(lineageFor('tangut')[0].kind).toBe('graphicModel')
  expect(branches.filter(row => row.directed).map(row => row.b)).toEqual(['bopomofo'])
  expect(lineageFor('bopomofo').map(row => row.b)).toEqual(['bopomofo','bopomofoExt'])
  expect(lineageFor('bopomofoExt')[0].a).toBe('bopomofo')
})

test('the download retains the context of each reading and specific catalogue links', () => {
  const rows = exampleCsv('en', lineageFor('kimmun'), key => 'label-' + key).trim().split('\r\n')
  expect(rows).toHaveLength(4)
  expect(rows[1]).toContain('"山","kim"')
  expect(rows[1]).toContain('label-vernacular')
  expect(rows[2]).toContain('label-literary')
  expect(rows[3]).toContain('label-ritualReading')
  const yao = exampleCsv('en', lineageFor('yao')).trim().split('\r\n')
  expect(yao[1]).toContain('/entry/635')
  expect(yao[2]).toContain('/entry/672')
  expect(yao[2]).not.toContain('/entry/635')
})

test('the full list includes both charts without repeating their shared comparisons', () => {
  expect(new Set(catalogue.map(({row}) => row.key)).size).toBe(catalogue.length)
  expect(catalogue.filter(({view}) => view === 'genealogy').map(item => item.row)).toEqual(lineage)
  expect(catalogue.filter(({view}) => view === 'proposals')).toHaveLength(14)
  expect(catalogue.flatMap(({row}) => row.examples)).toHaveLength(96)
  for (const link of links) {
    const rows = catalogue.filter(item => networkFocus(item.row.key) === link.key)
    for (const example of link.examples) {
      expect(rows.some(item => item.row.examples.includes(example))).toBe(true)
    }
  }
})

test('list filtering includes readings, hidden components, catalogue IDs and graph-only forms', () => {
  const search = indexTraditions(key => [key])
  expect(search('')).toEqual(catalogue)
  expect(search('  TAY   đao  ').map(item => item.row.key)).toEqual(['han-tay'])
  expect(search('dao').map(item => item.row.key)).toContain('han-tay')
  expect(search('ta41').map(item => item.row.key)).toContain('han-maonan')
  expect(search('gap3').map(item => item.row.key)).toEqual(['yue-sawndip'])
  expect(search('sơn').map(item => item.row.key)).toContain('han-vietnamese')
  expect(search('山 下').map(item => item.row.key)).toContain('kokuji')
  expect(search('R+02A0').map(item => item.row.key)).toContain('sawndip-yao')
  expect(search('⿰𰀠老').map(item => item.row.key)).toEqual(['latin-sawndip'])
  expect(search('𘱪').map(item => item.row.key)).toEqual(['han-khitanSmall'])
  expect(search('no-such-reading')).toEqual([])
  expect(traditionView(listQuery('han-kimmun','text:山'))).toEqual({view:'list', focus:'han-kimmun', filter:'text:山'})
  expect(listQuery('', '')).toBe('list')
})

test('category navigation covers every comparison once, including nested forms', () => {
  const search = indexTraditions(key => [key])
  const keys = categoryKeys.flatMap(group => search('', group).map(item => item.row.key))
  expect(keys.sort()).toEqual(catalogue.map(item => item.row.key).sort())
  for (const {title, rows} of categories) {
    expect(search('', title).map(item => item.row.key).sort()).toEqual(rows.map(row => row.key).sort())
  }
  expect(search('𛀂', 'manyogana').map(item => item.row.b)).toEqual(['hentaigana'])
  expect(search('ㆠ', 'notation').map(item => item.row.b)).toEqual(['bopomofoExt'])
  expect(search('山', 'formation').map(item => item.row.b)).toEqual(['kokuji'])
  expect(search('山', 'regional')).toHaveLength(4)
  expect(search('山', 'notation')).toHaveLength(0)
  expect(search('', 'proposals')).toHaveLength(14)
})

test('category, selection and filter round-trip independently', () => {
  for (const item of catalogue) {
    const key = item.row.key
    expect(traditionView(listQuery(key, 'R+:山', item.category))).toEqual({
      view:'list', category:item.category, focus:key, filter:'R+:山',
    })
  }
  expect(listQuery('', '', 'southern')).toBe('category:southern')
  expect(traditionView('category:southern::đao')).toEqual({view:'list', category:'southern', focus:'', filter:'đao'})
  expect(traditionView('category:constructor').category).toBe('')
})

test('inventory links point to real source sets and use the same character targets as the examples', () => {
  const sets = JSON.parse(readFileSync(new URL('../app/public/charsets/index.json', import.meta.url), 'utf8'))
  for (const [id, inventory] of inventories) {
    expect(lineage.some(row => row.b === id)).toBe(true)
    for (const set of inventory.sets ?? []) expect(sets.some(source => source.id === set)).toBe(true)
  }
  for (const char of ['峠','山','𛀂','𡗶']) expect(inIndex(char)).toBe(true)
  for (const glyph of ['','ㆠ','㆒','𘱪','𙁉','⿰𰀠老']) expect(inIndex(glyph)).toBe(false)
})
