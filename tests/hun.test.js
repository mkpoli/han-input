import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { hunRows } from '../scripts/sources/hun.mjs'
import { positionCharacters, indexHun, visibleHun, readingForEdit, searchHun, draftOf, validDraft, proposalUrl, parseDrafts, draftLink, sharedDraft, DRAFT_EXPORT_FORMAT, MAX_IMPORT_BYTES, MAX_IMPORT_DRAFTS, exportDrafts, parseImportedDrafts, readDraftFiles, mergeDrafts } from '../app/lib/hun.js'

const doc = JSON.parse(readFileSync(new URL('../app/public/hun/readings.json', import.meta.url), 'utf8'))

test('keeps only headwords marked 替, with the reading, other characters and first gloss', () => {
  const rows = hunRows([
    { 漢字: '一【替】', 羅馬字: 'tsi̍t', 異用字: [{ 漢字: '一', 異用字: '蜀' }, { 漢字: '一', 異用字: '蜀' }], 義項: [{ 解說: '數目。' }], 詞目id: '1', 網址: 'u' },
    { 漢字: '一', 羅馬字: 'it', 異用字: [], 義項: [{ 解說: 'not a replacement' }], 詞目id: '2', 網址: 'v' },
    { 漢字: '二【替】', 羅馬字: '', 異用字: [], 義項: [], 詞目id: '3', 網址: 'w' },
    { 漢字: '二【替】三', 羅馬字: 'x', 異用字: [], 義項: [], 詞目id: '4', 網址: 'x' },
    { 漢字: '二【替】', 羅馬字: 'nn̄g', 義項: [], 詞目id: '5', 網址: 'y' },
  ])
  expect(rows).toEqual([
    { char: '一', reading: 'tsi̍t', benzi: ['蜀'], gloss: '數目。', id: '1', url: 'u' },
    { char: '二', reading: 'nn̄g', benzi: [], gloss: '', id: '5', url: 'y' },
  ])
})

test('the committed list holds every 替 headword in the pinned dictionary', () => {
  expect(doc.source.name).toBe('教育部《臺灣台語常用詞辭典》')
  expect(doc.rows.length).toBe(999)
  expect(new Set(doc.rows.map(row => row.char)).size).toBe(914)
  expect(doc.rows.find(row => row.char === '一' && row.reading === 'tsi̍t')).toMatchObject({ benzi: ['蜀'], gloss: '數目。' })
  expect(doc.rows.find(row => row.char === '肉' && row.reading === 'bah')).toMatchObject({ benzi: [], gloss: '動物體中介於皮和骨骼之間的柔韌組織。' })
  expect(doc.rows.every(row => [...row.char].length === 1 && row.reading)).toBe(true)
})

const { readings, other } = indexHun(doc, [])
const find = (query, dialect = '') => searchHun(readings, query, dialect)

test('accounts for all 999 records without treating 替 as proof of semantic use', () => {
  const ids = [...readings, ...other].flatMap(row => row.dictionary ? [row.dictionary.id] : [])
  expect(ids.sort()).toEqual(doc.rows.map(row => row.id).sort())
  for (const row of readings.filter(row => row.reference)) {
    expect(row.dictionary.reading).toBe(row.reading)
    expect([row.dictionary.char, ...row.dictionary.benzi]).toContain(row.char)
  }
  expect(other.every(row => row.unclassified && row.char === row.dictionary.char && !row.original)).toBe(true)
  expect(readings.filter(row => row.reference).map(row => [row.reference, row.char, !!row.proposed])).toEqual([
    ['46', '人', false], ['1845', '田', true], ['11740', '濁', true], ['13567', '怹', true],
  ])
  expect(find('刣')).toEqual([])
  const milk = searchHun(other, '奶', '').find(entry => entry.char === '奶')
  expect(milk.rows.map(row => row.reading)).toEqual(['ling/ni', 'nai', 'ne'])
})

test('indexes by 訓用字 and distinguishes proposal, dictionary forms and possible originals', () => {
  for (const query of ['𪜶', '怹', '第三人稱']) {
    const hit = find(query).find(entry => entry.char === '怹')
    expect(hit.rows[0]).toMatchObject({ reading: 'in', proposed: true, dictionary: { char: '𪜶' } })
    expect(hit.rows[0].original).toBeUndefined()
  }
  expect(find('濁水溪')[0].rows[0].exampleUrl).toEndWith('/21447/')
  expect(find('塍')[0].rows[0]).toMatchObject({ char: '田', original: '塍', dictionary: { benzi: ['塍', '堘'] } })
  expect(find('人').find(entry => entry.char === '人').rows).toHaveLength(3)
  expect(find('人', '潮州話')[0].rows.map(row => row.reading)).toEqual(['nang5', 'nang7'])
  expect(searchHun(readings, 'nang5', '', true)[0].char).toBe('人')
  expect(searchHun(readings, '', '', true)[0].rows).toHaveLength(3)
  expect(find('lang')[0].char).toBe('人')
  expect(find('LA\u0302NG')[0].char).toBe('人')
})

test('drafts can refile a reading privately without hiding the dictionary entry', () => {
  const source = other.find(row => row.char === '一')
  const draft = draftOf({ ...source, char: '𪜶', position: 'test-position', loan: 'test-loan' })
  const addition = { ...draft, id: 'local', dialect: 'test-dialect', reference: undefined }
  const edited = indexHun(doc, [draft, addition])
  expect(edited.other).toContainEqual(source)
  expect(edited.readings).toEqual(readings)
  const results = searchHun(edited.drafts, 'test-position', '')
  expect(results).toHaveLength(1)
  expect(results[0].rows).toHaveLength(2)
  expect(results[0].rows[0].dictionary.char).toBe('一')
  expect(JSON.parse(new URL(proposalUrl(results[0].rows[0])).searchParams.get('body'))).toEqual(draft)
  expect(indexHun(doc, []).other).toContainEqual(source)
  expect(validDraft(draft)).toBe(true)
  for (const invalid of [{ char: '一二' }, { char: 'a' }, { dialect: '' }, { source: ' ' }, { reading: '' }, { loan: 1 }]) {
    expect(validDraft({ ...draft, ...invalid })).toBe(false)
  }
})

test('finds cited place names and ranks the requested headword first', () => {
  for (const name of ['莆田', '大田']) expect(find(name)[0].char).toBe('田')
  expect(searchHun(other, '大', '')[0].char).toBe('大')
  expect(find('潮州母语')[0].rows).toHaveLength(2)
})

test('preserves unchanged citations and recovers intact drafts from damaged storage', () => {
  const row = find('濁水溪')[0].rows[0]
  const draft = draftOf({ ...row, gloss: row.dictionary.gloss })
  const changed = draftOf({ ...draft, source: 'changed', example: 'changed' })
  expect(changed.url).toBeUndefined()
  expect(changed.exampleUrl).toBeUndefined()
  const raw = JSON.stringify([null, { ...draft, url: 'javascript:invalid' }, draft])
  expect(parseDrafts(raw)).toEqual({ drafts: [draft], damaged: true })
  expect(parseDrafts('{')).toEqual({ drafts: [], damaged: true })
  const body = JSON.parse(new URL(proposalUrl(draft)).searchParams.get('body'))
  expect(body.url).toBe(row.url)
  expect(body.exampleUrl).toBe(row.exampleUrl)
})

test('the alternate form filter includes drafts without a dictionary reference', () => {
  const row = { id: 'local', char: '一', reading: 'tsi̍t', dialect: '臺灣台語', source: doc.source.name }
  for (const forms of [{ original: '蜀' }, { loan: '蜀' }, { original: '  ' }]) {
    const { drafts } = indexHun(doc, [{ ...row, ...forms }])
    const matches = searchHun(drafts, '一', '', true)
    expect(matches.map(entry => entry.char)).toEqual(forms.original === '  ' ? [] : ['一'])
  }
})

test('a draft link carries only one editable copy in its fragment', () => {
  const row = draftOf({...readings[0], base:9, gloss:'𪜶 & + # % ?'})
  const url = new URL(draftLink({...row, url:'https://example.org/untrusted'}, 'https://test.invalid', doc))
  expect(url.pathname).toBe('/hun')
  expect(url.search).toBe('')
  expect(url.hash).toMatch(/^#draft=[\w-]+$/)
  expect(sharedDraft(url.hash, doc)).toEqual(row)
  const local = {...row, id:'local-123', reference:undefined, url:undefined}
  expect(sharedDraft(new URL(draftLink(local,url.origin,doc)).hash, doc)).toEqual(local)
})

test('a draft link cannot supply arbitrary citations, malformed fields or an oversized payload', () => {
  const link = value => '#draft=' + Buffer.from(JSON.stringify(value)).toString('base64url')
  const row = {...readings[0], id:'local-123', url:'https://test.invalid', reference:'46'}
  expect(sharedDraft(link(row), doc)?.reference).toBeUndefined()
  expect(sharedDraft(link(row), doc)?.url).toBeUndefined()
  for (const patch of [{base:-1},{source:''},{id:'unknown'},{char:'xx'},{reading:'x'.repeat(301)}]) {
    expect(sharedDraft(link({...row,...patch}), doc)).toBeNull()
    expect(draftLink({...row,...patch}, 'https://test.invalid',doc)).toBeNull()
  }
  expect(sharedDraft('#draft=bad!', doc)).toBeNull()
  expect(sharedDraft('#draft=' + 'a'.repeat(24576), doc)).toBeNull()
})

test('exportDrafts and parseImportedDrafts round-trip portable drafts and strip untrusted links', () => {
  const catalogRow = draftOf({ ...readings[0], base: 4, gloss: '測試釋義' })
  const localRow = draftOf({
    id: 'local-101',
    char: '一',
    reading: 'tsi̍t',
    dialect: '臺灣台語',
    source: '筆記',
    gloss: '數詞',
  })
  const exported = exportDrafts([
    { ...catalogRow, pdf: 10, url: 'https://untrusted.invalid', exampleUrl: 'https://untrusted.invalid' },
    localRow,
    localRow,
  ], doc, '2026-12-15T00:00:00.000Z')
  expect(exported).not.toBeNull()
  expect(exported.count).toBe(2)
  expect(exported.skipped).toBe(1)
  expect(exported.files).toHaveLength(1)
  const envelope = JSON.parse(exported.files[0].json)
  expect(envelope.format).toBe(DRAFT_EXPORT_FORMAT)
  expect(envelope.exportedAt).toBe('2026-12-15T00:00:00.000Z')
  expect(envelope.drafts).toHaveLength(2)
  expect(envelope.drafts[0].url).toBeUndefined()
  expect(envelope.drafts[0].pdf).toBeUndefined()
  envelope.drafts[0].pdf = 10
  expect(parseImportedDrafts(JSON.stringify(envelope), doc).drafts[0].pdf).toBeUndefined()

  const parsed = parseImportedDrafts(exported.files[0].json, doc)
  expect(parsed).toMatchObject({ part: 1, drafts: [catalogRow, localRow], skipped: 0 })

  // Also accepts a raw localStorage array dump.
  const rawArray = parseImportedDrafts(JSON.stringify([catalogRow, localRow]), doc)
  expect(rawArray).toMatchObject({ part: 1, drafts: [catalogRow, localRow], skipped: 0 })
})

test('exportDrafts splits oversized exports into importable batches by count and byte size', () => {
  const base = draftOf({ id: 'local-0', char: '一', reading: 'tsi̍t', dialect: '臺灣台語', source: '筆記' })
  const rows = Array.from({ length: MAX_IMPORT_DRAFTS + 1 }, (_, i) => ({ ...base, id: `local-${i}` }))
  const byCount = exportDrafts(rows, doc, '2026-12-15T00:00:00.000Z')
  expect(byCount).not.toBeNull()
  expect(byCount.count).toBe(MAX_IMPORT_DRAFTS + 1)
  expect(byCount.files.map(file => file.count)).toEqual([MAX_IMPORT_DRAFTS, 1])
  const roundTripped = byCount.files.flatMap(file => {
    expect(new TextEncoder().encode(file.json).length).toBeLessThanOrEqual(MAX_IMPORT_BYTES)
    const parsed = parseImportedDrafts(file.json, doc)
    expect(parsed).not.toBeNull()
    expect(parsed.skipped).toBe(0)
    return parsed.drafts
  })
  expect(roundTripped).toHaveLength(MAX_IMPORT_DRAFTS + 1)
  expect(roundTripped.map(row => row.id)).toEqual(rows.map(row => row.id))

  const smallRows = Array.from({ length: 5 }, (_, i) => ({ ...base, id: `local-b-${i}`, gloss: '釋義'.repeat(40) }))
  const maxBytes = 700
  const bySize = exportDrafts(smallRows, doc, '2026-12-15T00:00:00.000Z', { maxBytes })
  expect(bySize).not.toBeNull()
  expect(bySize.count).toBe(smallRows.length)
  expect(bySize.files.length).toBeGreaterThan(1)
  const restored = bySize.files.flatMap(file => {
    expect(new TextEncoder().encode(file.json).length).toBeLessThanOrEqual(maxBytes)
    const parsed = parseImportedDrafts(file.json, doc)
    expect(parsed).not.toBeNull()
    expect(parsed.skipped).toBe(0)
    return parsed.drafts
  })
  expect(restored.map(row => row.id)).toEqual(smallRows.map(row => row.id))
  expect(exportDrafts([smallRows[0]], doc, '2026-12-15T00:00:00.000Z', { maxBytes: 100 })).toBeNull()
})

test('parseImportedDrafts rejects malformed, oversized or unknown-format files and skips invalid entries', () => {
  const validLocal = draftOf({ id: 'local-202', char: '一', reading: 'tsi̍t', dialect: '臺灣台語', source: '筆記' })
  expect(parseImportedDrafts('{', doc)).toBeNull()
  expect(parseImportedDrafts(JSON.stringify({ format: 'wrong', drafts: [validLocal] }), doc)).toBeNull()
  expect(parseImportedDrafts('[' + ' '.repeat(MAX_IMPORT_BYTES) + ']', doc)).toBeNull()

  const tooMany = Array.from({ length: MAX_IMPORT_DRAFTS + 1 }, (_, i) => ({ ...validLocal, id: `local-${i}` }))
  expect(parseImportedDrafts(JSON.stringify({ format: DRAFT_EXPORT_FORMAT, drafts: tooMany }), doc)).toBeNull()

  const mixed = JSON.stringify({
    format: DRAFT_EXPORT_FORMAT,
    drafts: [
      validLocal,
      validLocal,
      { ...validLocal, id: 'unknown-id' },
      { ...validLocal, id: 'local-bad-char', char: 'ab' },
      { ...validLocal, id: 'local-ctrl', gloss: 'a\u0007b' },
      { ...validLocal, id: 'local-long', gloss: 'x'.repeat(301) },
      { ...validLocal, id: 'local-neg-base', base: -1 },
    ],
  })
  const parsed = parseImportedDrafts(mixed, doc)
  expect(parsed).toMatchObject({ part: 1, drafts: [validLocal], skipped: 6 })
  expect(exportDrafts([{ ...validLocal, id: 'unknown-id' }], doc)).toBeNull()
})

test('mergeDrafts adds new drafts, skips identical ones, and handles conflicts safely', () => {
  const a1 = draftOf({ id: 'local-a', char: '一', reading: 'tsi̍t', dialect: '臺灣台語', source: '筆記', gloss: 'v1' })
  const a2 = draftOf({ id: 'local-a', char: '一', reading: 'tsi̍t', dialect: '臺灣台語', source: '筆記', gloss: 'v2' })
  const a3 = draftOf({ id: 'local-a', char: '一', reading: 'tsi̍t', dialect: '臺灣台語', source: '筆記', gloss: 'v3-other-tab' })
  const b = draftOf({ id: 'local-b', char: '二', reading: 'nn̄g', dialect: '臺灣台語', source: '筆記' })
  const b2 = draftOf({ id: 'local-b', char: '二', reading: 'nn̄g', dialect: '臺灣台語', source: '筆記', gloss: 'v2' })
  const c = draftOf({ id: 'local-c', char: '三', reading: 'sann', dialect: '臺灣台語', source: '筆記' })

  const keepLocal = mergeDrafts([a1, b], [a2, b, c], false)
  expect(keepLocal).toEqual({ drafts: [a1, b, c], added: 1, replaced: 0, unchanged: 1, conflicts: 1, conflicting: [a1] })

  const replaceLocal = mergeDrafts([a1, b], [a2, b, c], true)
  expect(replaceLocal).toEqual({ drafts: [a2, b, c], added: 1, replaced: 1, unchanged: 1, conflicts: 1, conflicting: [a1] })

  // Confirmed snapshot map only replaces drafts that still match what the user confirmed.
  const confirmed = new Map([[a1.id, a1]])
  const staleCrossTab = mergeDrafts([a3, b], [a2, b2, c], confirmed)
  expect(staleCrossTab).toEqual({ drafts: [a3, b, c], added: 1, replaced: 0, unchanged: 0, conflicts: 2, conflicting: [a3, b] })

  const matchingSnapshot = mergeDrafts([a1, b], [a2, b2, c], confirmed)
  expect(matchingSnapshot).toEqual({ drafts: [a2, b, c], added: 1, replaced: 1, unchanged: 0, conflicts: 2, conflicting: [a1, b] })
})

test('editing a reading opens the current public copy even with a draft for that ID', () => {
  const row = readings.find(item => item.char === '田')
  const privateCopy = draftOf({ ...row, example: '', base: 3 })
  const published = draftOf({ ...row, gloss: row.dictionary.gloss })
  const index = indexHun(doc, [privateCopy], [published])
  expect(index.readings.filter(item => item.id === row.id)).toMatchObject([
    { draft: false, community: true, example: row.example, gloss: row.dictionary.gloss },
  ])
  const current = visibleHun(index, false, '田').readings.find(item => item.id === row.id)
  expect(readingForEdit('田', current, 8)).toMatchObject({ draft: false, base: 8, example: row.example })
  const [draft] = visibleHun(index, true, '田').readings
  expect(readingForEdit('田', draft, 8)).toMatchObject({ draft: true, base: 3 })
  expect(index.drafts.map(draftOf)).toEqual([privateCopy])
  expect(searchHun(index.drafts, '莆田', '')).toEqual([])
  expect(searchHun(index.readings, '莆田', '')[0].char).toBe('田')
})

test('the drafts grid stays private while a card without a draft shows public readings', () => {
  const row = readings.find(item => item.char === '田')
  const index = indexHun(doc, [draftOf(row)])
  const grid = visibleHun(index, true)
  expect(grid.readings.map(item => item.char)).toEqual(['田'])
  expect(grid.other).toEqual([])
  const card = visibleHun(index, true, '人')
  expect(card.readings.filter(item => item.char === '人')).toHaveLength(3)
  expect(card.other).toEqual(other)
})

test('historical positions follow the original of each reading independently', () => {
  const stone = { char: '石', original: '擔' }
  expect(positionCharacters(stone)).toEqual(['擔'])
  expect(positionCharacters({ ...stone, original: '斛' })).toEqual(['斛'])
  expect(positionCharacters({ ...stone, position: 'manual' })).toEqual([])
  expect(positionCharacters({ ...stone, original: '' })).toEqual([])
  expect(positionCharacters(readings.find(row => row.id === 'tw-46'))).toEqual(['農', '儂'])
  expect(positionCharacters(readings.find(row => row.id === 'chao-nang5'))).toEqual(['侬'])
  expect(positionCharacters(other.find(row => row.dictionary.benzi.length))).toEqual([])
})

test('original lookup skips annotations, deduplicates alternatives and limits fan-out', () => {
  expect(positionCharacters({ original: '擔、斛 / 擔，𪜶；未知' })).toEqual(['擔', '斛', '𪜶'])
  expect(positionCharacters({ original: '擔？·斛（一說）・下?' })).toEqual(['擔', '斛', '下'])
  expect(positionCharacters({ original: '未知（擔）' })).toEqual([])
  expect(positionCharacters({ original: '一、二、三、四、五、六、七、八、九' })).toHaveLength(8)
})

test('restore all selected draft parts in export order with a single merge', async () => {
  const originals = Array.from({length:12}, (_, i) => draftOf({ ...readings[0], id:'local-'+i, reference:undefined, base:i }))
  const backup = exportDrafts(originals, doc, '2026-12-16', {maxDrafts:1})
  const files = backup.files.map(({json}, i) => new File([json], 'renamed-' + i + '.json'))
  const restored = await readDraftFiles([...files].reverse(), doc)
  expect(restored).toEqual({drafts:originals, skipped:0, count:12, total:12})
  const sequential = files.reduce((rows, _, i) => mergeDrafts(rows, [originals[i]]).drafts, [])
  expect(sequential).toEqual(originals)
  expect(await readDraftFiles([...files, files[0]], doc)).toEqual({drafts:originals, skipped:1, count:12, total:12})
  const changed = new File([JSON.stringify([{ ...originals[0], gloss:'changed' }])], 'other.json')
  expect(await readDraftFiles([...files, changed], doc)).toBe('conflict')
  expect(await readDraftFiles([files[2]], doc)).toMatchObject({count:1, total:12})
  const stale = new File([JSON.stringify([{ ...originals[0], id:'removed' }])], 'stale.json')
  expect(await readDraftFiles([files[0], stale], doc)).toMatchObject({ drafts:[originals[0]], skipped:1 })
  expect(parseImportedDrafts(JSON.stringify([originals[0], {...originals[0], gloss:'other'}]), doc)).toBeNull()
  for (const invalid of [new File(['{'], 'broken.json'), new File(['[]'], 'empty.json')]) {
    expect(await readDraftFiles([...files, invalid], doc)).toBeNull()
  }
  const unreadable = {size:MAX_IMPORT_BYTES, text:() => {throw Error('unexpected read')}}
  expect(await readDraftFiles(Array(4).fill(unreadable), doc)).toBe('limit')
  expect(await readDraftFiles(Array(33).fill(files[0]), doc)).toBe('limit')
})

test('indexes Cantonese 廣州話 訓讀 readings from 玄平方 without damaged U+FFFD forms', () => {
  const gz = readings.filter(row => row.dialect === '廣州話')
  expect(gz).toHaveLength(56)
  expect(new Set(gz.map(row => row.char)).size).toBe(51)
  expect(new Set(gz.map(row => row.id)).size).toBe(56)
  expect(gz.every(row => validDraft(row) && row.url === 'https://zhuanlan.zhihu.com/p/425580724')).toBe(true)
  expect(gz.some(row => [row.char, row.reading, row.original ?? '', row.example ?? ''].some(s => s.includes('\uFFFD')))).toBe(false)

  expect(find('彙', '廣州話')[0].rows.map(row => [row.reading, row.original])).toEqual([
    ['wui6', '匯'],
    ['leoi6', '類'],
  ])
  expect(find('訂', '廣州話')[0].rows.map(row => row.reading)).toEqual(['ding6、deng6', 'deng1'])
  expect(find('leng', '廣州話')[0]).toMatchObject({ char: '靚', rows: [{ reading: 'leng3', original: '令（俗作「姈」）', example: '靚女' }] })
  expect(find('熨斗', '廣州話')[0].char).toBe('熨')
  expect(positionCharacters(gz.find(row => row.char === '靚'))).toEqual(['令'])
  expect(positionCharacters(gz.find(row => row.char === '無'))).toEqual(['冇'])
  expect(positionCharacters(gz.find(row => row.char === '撓'))).toEqual([])
  expect(positionCharacters(gz.find(row => row.char === '凹'))).toEqual([])
})

const cited = JSON.parse(readFileSync(new URL('../app/public/hun/cited.json', import.meta.url), 'utf8'))

test('every reading from a printed study names its page and can be edited like any other', () => {
  expect(new Set(cited.map(row => row.id)).size).toBe(cited.length)
  for (const row of cited) {
    expect(validDraft(row)).toBe(true)
    expect(row.id).toMatch(/^cited-[a-z0-9-]{1,90}$/)
    expect(row.source).toMatch(/\d頁/)
    for (const key of ['char', 'reading', 'dialect', 'original', 'gloss', 'source']) expect((row[key] ?? '').length).toBeLessThanOrEqual(300)
  }
  const chars = rows => new Set(rows.map(row => row.char)).size
  expect(chars(cited.filter(row => row.id.startsWith('cited-zihui-')))).toBe(124)
  expect(chars(cited.filter(row => !row.id.startsWith('cited-zihui-')))).toBe(451)
})

test('includes verified 訓用字 from 《臺日大辭典》 with original volume and page citations', () => {
  const taijit = cited.filter(row => row.id.startsWith('cited-taijit-'))
  expect(taijit).toHaveLength(101)
  expect(new Set(taijit.map(row => row.char)).size).toBe(95)
  for (const row of taijit) {
    expect(row.dialect).toBe('臺灣台語')
    expect(row.source).toMatch(/《臺日大辭典》.*[上下]卷\d+頁$/)
    expect(row.url).toMatch(/^https:\/\/chhoe\.taigi\.info\/TaijitToaSutian\/\d+$/)
  }
  expect(taijit.find(row => row.id === 'cited-taijit-56735')).toBeUndefined()
  expect(taijit.find(row => row.id === 'cited-taijit-56734')).toMatchObject({ char: '事', reading: 'tāi' })
  for (const id of ['cited-taijit-41046', 'cited-taijit-41194', 'cited-taijit-42852', 'cited-taijit-45579']) {
    expect(taijit.find(row => row.id === id)?.original).toBeUndefined()
  }
  expect(taijit.find(row => row.id === 'cited-taijit-26420')?.gloss).toContain('應該')
  expect(taijit.find(row => row.char === '高' && row.reading === 'koâiⁿ')).toMatchObject({ original: '懸' })
  expect(taijit.find(row => row.char === '嘴' && row.reading === 'chhùi')).toMatchObject({ original: '喙' })
  expect(taijit.find(row => row.char === '匿' && row.reading === 'bih')).toMatchObject({ original: '覕' })
  expect(taijit.find(row => row.char === '在' && row.reading === 'tī')).toMatchObject({ original: '佇' })
})

test('readings of a manuscript in 方塊白文 keep the printed character and its page', () => {
  const bai = cited.filter(row => row.dialect === '雲龍白語')
  expect(bai).toHaveLength(65)
  expect(bai.every(row => /[⁰-⁹¹²³]$/.test(row.reading) && /10[0-3]頁$/.test(row.source))).toBe(true)
  expect(bai.find(row => row.char === '頭')).toBeUndefined()
  expect(bai.find(row => row.char === '头').reading).toBe('tɯ²¹')
  expect(bai.filter(row => row.char === '難').map(row => row.reading)).toEqual(['na²¹', 'na⁴²'])
})

test('cited readings join the published ones and give way to a public edit', () => {
  const data = { ...doc, cited }
  const index = indexHun(data, [])
  expect(index.readings).toHaveLength(readings.length + cited.length)
  const row = index.readings.find(row => row.id === 'cited-haikou-4f4f')
  expect(row).toMatchObject({ char: '住', reading: 'xia³³', original: '徛', dialect: '海口話' })
  const edit = { ...draftOf(row), gloss: 'edited' }
  expect(indexHun(data, [], [edit]).readings.filter(item => item.id === row.id)).toMatchObject([{ gloss: 'edited' }])
  expect(parseImportedDrafts(exportDrafts([edit], data).files[0].json, data).drafts).toMatchObject([{ id: row.id, gloss: 'edited' }])
  expect(exportDrafts([edit], doc)).toBeNull()
})

test('one character finds the characters of an entry and leaves titles of sources alone', () => {
  const rows = indexHun({ ...doc, cited }, []).readings
  const hits = searchHun(rows, '人', '')
  expect(hits[0].char).toBe('人')
  expect(hits.some(entry => entry.char === '緩')).toBe(false)
  expect(searchHun(rows, '儂', '').map(entry => entry.char)).toEqual(['人'])
  expect(searchHun(rows, '林倫倫', '')).toHaveLength(20)
})

test('includes verified historical Korean and regional Korean dialect kun-readings', () => {
  const kr = readings.filter(row => row.id.startsWith('kr-'))
  expect(kr.length).toBeGreaterThanOrEqual(45)
  for (const row of kr) expect(validDraft(row)).toBe(true)
  const dong = searchHun(readings, '洞', '').find(entry => entry.char === '洞')
  expect(dong?.rows.map(row => [row.dialect, row.reading])).toEqual([
    ['朝鮮中世語', '골'],
    ['朝鮮語（忠清・內陸方言）', '실／골'],
    ['朝鮮語（中部方言）', '마을／말'],
    ['朝鮮語（中部方言）', '골／굴'],
    ['朝鮮語（江原方言）', '말'],
    ['朝鮮語（南部方言）', '마실'],
    ['朝鮮語（北部方言）', '골'],
    ['朝鮮語（北部方言）', '말・몰・모울'],
    ['朝鮮語（濟州方言）', '모실・마슬'],
  ])
  expect(searchHun(readings, '谷', '朝鮮語（忠清・內陸方言）')[0]?.rows[0]?.reading).toBe('실')
  expect(searchHun(readings, '오름', '朝鮮語（濟州方言）')[0]?.char).toBe('岳')
  expect(searchHun(readings, '高伊', '高麗語（借字・方言）')[0]?.char).toBe('貓')
})
