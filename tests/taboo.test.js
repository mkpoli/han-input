import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { citationParts } from '../src/taboo-citation.js'
import {
  TABOO_CATEGORIES,
  TABOO_DYNASTIES,
  TABOO_DYNASTY_GROUPS,
  TABOO_KINDS,
  allTabooForms,
  applyTabooRevision,
  cleanTabooChange,
  codePointHex,
  drawnFormIds,
  countByCategory,
  countByDynasty,
  countByKind,
  entriesByTabooForm,
  entryCategory,
  entryKinds,
  stepKind,
  filterTabooEntries,
  hasIvdForm,
  idsForForm,
  isTabooGlyph,
  moeListing,
  relatedChars,
  sharedFormPeers,
  sortTabooEntries,
  sortTabooSources,
  unencodedIds,
  witnessIds,
} from '../src/taboo.js'
import { parseMoeTaboo } from '../scripts/import_moe_taboo.mjs'
import MOE from '../data/moe-taboo.json' with { type: 'json' }
import { content } from '../worker/wiki.js'
import glyphPaths from '../app/lib/taboo-glyphs.json' with { type: 'json' }

const DATA = JSON.parse(readFileSync(join(import.meta.dir, '../data/taboo.json'), 'utf8'))

describe('taboo-character reference dataset and helpers', () => {
  test('marks an omission on the part that lost the stroke', () => {
    const get = id => DATA.entries.find(e => e.id === id).ids
    expect(get('tang-hu-hao')).toBe('⿰号㇯虎乚')
    expect(get('tang-min-water')).toBe('⿰氵㇯民乀')
    expect(get('song-jing')).toBe('⿰苟㇯攵乀')
    expect(get('tang-ji')).toBe('⿱其十')
    expect(get('tang-shi-middle')).toBe('㇯𠀍丨')
  })

  test('describes every method by structured steps that agree with its kind and IDS', () => {
    for (const e of DATA.entries) {
      const steps = e.change ?? []
      if (steps.length) expect(cleanTabooChange(steps)).toEqual(steps)
      const lost = steps.map(s => s.lost ?? '').join('')
      for (const [, taken] of (e.ids ?? '').matchAll(/㇯(?:㇯..|.)(⿰..|.)/gu)) {
        for (const stroke of taken.replace('⿰', '')) expect(`${e.id} ${lost}`).toContain(stroke)
      }
      if (steps.length > 1) expect(steps.map(s => stepKind(e, s))).toContain(e.kind)
      if (e.kind === 'component-omission') expect(lost).not.toBe('')
      // A form shown only by its picture has no parts to name.
      if (e.kind === 'component-substitution' && (e.tabooForm || e.ids)) expect(steps.some(s => s.to)).toBe(true)
      if (['substitution', 'decomposition', 'blank'].includes(e.kind)) expect(steps).toEqual([])
      if (e.avoids) expect(e.avoids).not.toBe(e.char)
      // The method, the avoided character and the taboo form have their own fields.
      expect(e.omissionZh ?? '').not.toMatch(/^避|缺筆避諱|代字避諱|亦同形|同例/)
    }
    expect(cleanTabooChange([{ part: '玄' }])).toBeNull()
    expect(cleanTabooChange([{ to: '氏' }])).toBeNull()
    expect(cleanTabooChange([{ lost: '丶', at: 'somewhere' }])).toBeNull()
    expect(cleanTabooChange([{ lost: '丶', to: '一' }])).toBeNull()
    // Every shape-altering entry with structured change steps has an IDS description.
    for (const e of DATA.entries) {
      if (['stroke-omission', 'component-substitution', 'component-omission'].includes(e.kind) && (e.change?.length ?? 0) > 0) {
        expect(e.ids, e.id).toBeTruthy()
      }
    }
  })

  test('orders entries by tradition, ruler and character avoided', () => {
    const sorted = sortTabooEntries(DATA.entries)
    expect(sorted).toHaveLength(DATA.entries.length)
    const dynasties = sorted.map(e => TABOO_DYNASTIES.indexOf(e.dynasty))
    expect(dynasties).toEqual([...dynasties].sort((a, b) => a - b))
    const taizong = sorted.filter(e => e.ruler.startsWith('唐太宗')).map(e => e.avoids ?? e.char)
    expect(taizong.join('').replace(/(.)\1+/gu, '$1')).toBe('世民')
    const song = sorted.filter(e => e.dynasty === 'song').map(e => e.ruler)
    expect(song.findIndex(r => r.startsWith('宋太祖'))).toBeLessThan(song.findIndex(r => r.startsWith('宋太宗')))
    expect(sorted.filter(e => e.ruler.startsWith('宋英宗') && e.kind !== 'substitution').map(e => e.char).join('')).toBe('曙戍戍樹署豎')
    expect(sorted.filter(e => e.dynasty === 'japan').map(e => e.char).join('')).toBe('遐智英兼惠統睦')
    // The order holds whatever order the entries come in.
    const rulers = list => [...new Set(list.map(e => `${e.dynasty} ${e.ruler.split('（')[0]}`))]
    const naming = DATA.entries.filter(e => entryCategory(e) === 'naming' && !['jin', 'southern-dynasties'].includes(e.dynasty))
    const byName = rulers(sortTabooEntries(naming)).filter(r => !/昚|眘|福時|洪任/u.test(r))
    expect(rulers(sortTabooEntries([...naming].reverse())).filter(r => !/昚|眘|福時|洪任/u.test(r))).toEqual(byName)
  })

  test('orders sources by year with undated ones last', () => {
    const years = sortTabooSources(DATA.sources).map(s => parseInt(s.year ?? '0', 10))
    const dated = years.filter(Boolean)
    expect(years.slice(0, dated.length)).toEqual([...dated].sort((a, b) => a - b))
    expect(years[0]).toBe(837)
  })

  test('derives related characters from the character each entry avoids', () => {
    const relatedOf = relatedChars(DATA.entries)
    const of = id => relatedOf(DATA.entries.find(e => e.id === id)).join('')
    expect(of('song-shu')).toBe('戍署樹豎薯喻')
    expect(of('song-gou')).toBe('購拘勾溝句姤遘覯媾')
    expect(of('song-huan')).toBe(of('song-huan-omit'))
    expect(of('qing-xuan')).toContain('牽')
    expect(of('song-shu-tree')).toBe('')
    expect(of('qing-jibi-di-sub')).toBe('夷虜胡戎蕃酋寇賊僞漢羌殊')
    expect(of('taiping-hun')).toBe('鬼魁魏魄愧媿塊槐')
    // Every character listed has its own entry in the same tradition.
    for (const e of DATA.entries) {
      for (const char of relatedOf(e)) expect(DATA.entries.some(x => x.char === char && x.dynasty === e.dynasty)).toBe(true)
    }
  })

  test('lists the forms of 寧 one per entry', () => {
    const forms = DATA.entries.filter(e => e.char === '寧' && e.id !== 'vietnam-le-ninh-place').map(e => [e.tabooForm, e.ids ?? '', e.kind])
    expect(forms).toEqual([
      ['𡩬', '㇯寧亅', 'stroke-omission'],
      ['', '⿱⿱宀⿱丆皿一', 'stroke-omission'],
      ['𡨴', '⿱⿱宀⿱丆皿丁', 'component-substitution'],
      ['甯', '', 'substitution'],
      ['', '⿱⿰巜巜⿰⿱⿱心皿丁宀', 'component-substitution'],
      ['', '⿱宀⿱丆皿', 'component-omission'],
    ])
  })

  test('names the character avoided wherever it is another character of the name', () => {
    for (const e of DATA.entries) {
      if (/從「.」字/u.test(e.ruler)) expect([e.id, !!e.avoids && e.ruler.includes(e.avoids)]).toEqual([e.id, true])
    }
  })

  test('finds an entry by the parts its method names', () => {
    expect(filterTabooEntries(DATA.entries, { dynasty: 'qing', query: '火' }).map(e => e.id)).toContain('qing-yan')
  })

  test('a revision without steps keeps the recorded ones while form and method stay the same', () => {
    const jing = DATA.entries.find(e => e.id === 'song-jing-mirror')
    const data = { ...jing, rule: jing.kind, source: jing.citation, change: undefined, avoids: undefined }
    expect(applyTabooRevision(jing, jing.id, data).change).toEqual(jing.change)
    expect(applyTabooRevision(jing, jing.id, data).avoids).toBe('敬')
    expect(applyTabooRevision(jing, jing.id, { ...data, rule: 'blank' }).change).toBeUndefined()
    expect(applyTabooRevision(jing, jing.id, { ...data, change: [], avoids: '' }).avoids).toBeUndefined()
    const english = applyTabooRevision(jing, jing.id, { ...data, omissionZh: '', omissionEn: 'On steles' })
    expect(english.omissionZh).toBe('On steles')
  })

  test('lists 太平天國 as its own period after 清', () => {
    expect(TABOO_DYNASTIES.indexOf('taiping')).toBe(TABOO_DYNASTIES.indexOf('qing') + 1)
    expect(TABOO_DYNASTIES.indexOf('regimes')).toBe(TABOO_DYNASTIES.indexOf('taiping') + 1)
    expect(filterTabooEntries(DATA.entries, { dynasty: 'regimes' }).map(e => e.id)).toEqual(['ming-sub-zhen-zhen', 'shun-yin', 'wuzhou-xiang', 'wuzhou-san', 'wuzhou-gui'])
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'taiping')
    expect(rows.map(e => e.char).join('')).toStartWith('爺火華天父上皇帝主聖神高老')
    expect(rows.every(e => e.sourceId === 'shi-wu-1993' && (allTabooForms(e).length > 0 || e.ids))).toBe(true)
  })

  test('shows the Shaoxing Guangyun print for every form cited from it', () => {
    const rows = DATA.entries.filter(e => e.witnessImg?.startsWith('/taboo/guangyun-shaoxing-'))
    expect(rows.map(e => e.char).sort().join('')).toBe([...'竟鏡玄絃弘殷慇驚儆貞楨禎湞偵赬'].sort().join(''))
    for (const e of rows) {
      expect(e.citation).toStartWith('《大宋重修廣韻》')
      expect(e.citation).toContain(e.ids)
    }
  })

  test('shows the 1169 Jusong Guangyun print for every form cited from it', () => {
    const rows = DATA.entries.filter(e => e.witnessImg?.startsWith('/taboo/guangyun-jusong-naj-'))
    expect(rows.map(e => e.char).sort().join('')).toBe([...'垣桓洹匡筐眶框恇劻恒樹戍遘媾覯購'].sort().join(''))
    for (const e of rows) {
      expect(e.sourceId).toBe('guangyun-jusong-naj')
      expect(e.evidence).toBe('primary')
      expect(e.citation).toStartWith('《鉅宋廣韻》')
      expect(e.citation).toContain(e.ids)
      expect(existsSync(join(import.meta.dir, '../app/public', e.witnessImg))).toBe(true)
    }
    for (const id of ['song-gou-buy', 'song-gou-meet', 'song-gou-marry', 'song-gou-see', 'song-shu-guard-dot']) {
      expect(DATA.entries.find(e => e.id === id)?.change?.[0]?.at).toBe('inner')
    }
  })

  test('stores a drawing for every taboo form unified with its regular character or without a code point', () => {
    const unified = DATA.entries.flatMap(e => allTabooForms(e).filter(f => [...f][0] === e.char || hasIvdForm({ tabooForm: f }) || f === '𢚓').map(f => drawnFormIds(e, f)))
    expect(unified).not.toContain('')
    const unencoded = DATA.entries.map(unencodedIds).filter(Boolean)
    expect(Object.keys(glyphPaths).sort()).toEqual([...new Set([...unified, ...unencoded])].sort())
    // The chart now draws U+25A5A with the full 玄, so the reduced form has no code point.
    expect(DATA.entries.find(e => e.id === 'qing-25a5a')).toMatchObject({ tabooForm: '', ids: '⿰立𤣥' })
    for (const path of Object.values(glyphPaths)) expect(path).toMatch(/^M/)
    expect(drawnFormIds({ char: '玄', tabooForm: '𤣥', ids: '⿱亠⿸𠃋𠃋' }, '𤣥')).toBe('')
  })

  test('gives a page for each entry taken from Ngô Đức Thọ', () => {
    for (const e of DATA.entries.filter(e => e.sourceId === 'ngo-1997')) expect(`${e.id} ${e.citation}`).toMatch(/（1997）pp?\. \d/)
  })

  test('gives a page for each citation of the two books by 卞仁海', () => {
    const books = /《(?:中國避諱學史|漢字與避諱)》(?:（201[57]）)?(?:附錄 )?/g
    for (const { id, citation } of DATA.entries) {
      for (const { 0: name, index } of citation.matchAll(books)) {
        expect(citation.slice(index + name.length), id).toMatch(/^pp?\. \d/)
      }
    }
  })

  test('keeps an IDS that an edit cleared empty, and restores one that the edit left out', () => {
    const orig = DATA.entries.find(e => e.id === 'tang-shi-middle')
    const edit = { kind: 'taboo', char: orig.char, tabooForm: orig.tabooForm, dynasty: orig.dynasty, ruler: orig.ruler, rulerEn: orig.rulerEn, rule: orig.kind, source: orig.citation }
    const cleared = content('page:/taboo', 'taboo-tang-shi-middle', { ...edit, ids: ' ' })
    expect(cleared.ids).toBe('')
    expect(applyTabooRevision(orig, orig.id, cleared).ids).toBeUndefined()
    const untouched = content('page:/taboo', 'taboo-tang-shi-middle', edit)
    expect(untouched).not.toHaveProperty('ids')
    expect(orig.ids).toBeTruthy()
    expect(applyTabooRevision(orig, orig.id, untouched).ids).toBe(orig.ids)
  })

  test('records the Dunhuang manuscript forms of Dou Huaiyong, chapter 4', () => {
    const dunhuang = DATA.entries.filter(e => e.sourceId === 'dou-2013' && e.citation.includes('字形舉隅'))
    expect(dunhuang.length).toBe(69)
    for (const e of dunhuang) {
      const page = Number(e.citation.match(/p\. (\d+)，/)?.[1])
      expect(page).toBeGreaterThanOrEqual(222)
      expect(page).toBeLessThanOrEqual(249)
      expect(e.citation).toMatch(/引(?:P|S|散|北|上圖)\.?\d/)
      expect(e.witnessImg).toMatch(/^\/?taboo\/dou-2013-.+\.webp$/)
      expect(existsSync(join(import.meta.dir, '../app/public', e.witnessImg))).toBe(true)
      if (e.ids) expect(e.citation).toContain(e.ids)
    }
    const forms = { 諜: '𧨯', 牒: '𤗊', 堞: '𡍕', 喋: '𠴬', 媟: '𡝥', 殜: '𣨚', 韝: '𩏎', 褠: '𧛥', 愍: '𰑭', 暋: '𣇻' }
    for (const [char, form] of Object.entries(forms)) expect(dunhuang.some(e => e.char === char && e.tabooForm === form)).toBe(true)
    expect(DATA.entries.find(e => e.id === 'tang-shi-ye')?.tabooForm).toBe('𦯧')
    expect(DATA.entries.find(e => e.id === 'tang-shi-xie-wood')?.tabooForm).toBe('㳿')
    expect(DATA.entries.find(e => e.id === 'tang-zhi')?.ids).toBe('⿰氵㇯台一')
  })

  test('attaches the change in 泓 and 紭 to the component 弘', () => {
    const get = id => DATA.entries.find(e => e.id === id)
    expect(get('song-hong-hong').ids).toBe('⿰氵𢎪')
    expect(get('song-hong-silk').ids).toBe('⿰糹𢎪')
    expect(get('tang-shu').tabooForm).toBe('𠦑')
    expect(get('tang-han-han').tabooForm).toBe('圅')
  })

  test('records the forms read from Zhang Weixiang, Lidai huizi pu', () => {
    const zhang = DATA.entries.filter(e => e.sourceId === 'zhang-1928')
    const chars = dynasty => zhang.filter(e => e.dynasty === dynasty).map(e => e.char).join('')
    expect(chars('qing')).toBe('寧玄玄湚苧宁紵貯佇強牽')
    expect(chars('southern-dynasties')).toBe('準騧')
    expect(chars('five-dynasties')).toBe('成城戊夫')
    expect(chars('song')).toBe('署構筠敦泓紭勾溝朓㬎叡眘佶佶')
    expect(chars('jurchen-jin')).toBe('允充統沇鈗亶')
    expect(chars('tang')).toBe('基隆純屯肫瀍廛纏亨函叔量景暨但坦怛亶亶湣緡泯岷泄紲渫葉棄')
    // Song entries from other works whose altered form is taken from the register
    const forms = { 'song-jiong': '⿱日㇯火乀', 'song-zhen': '⿰礻㇯貞丶', 'song-xu': '⿰王㇯頁丶', 'song-dun': '⿰忄亨', 'song-kuo': '⿰扌㇯廣丶', 'song-shu': '⿰日⿱罒㇯者二', 'song-xu-zhezong': '⿰日句', 'song-gou': '⿰木㇯冓丨' }
    for (const [id, ids] of Object.entries(forms)) {
      const entry = DATA.entries.find(e => e.id === id)
      expect(entry.ids ?? '').toBe(ids)
      expect(entry.citation).toContain('《歷代諱字譜》')
      expect(existsSync(join(import.meta.dir, '../app/public', entry.witnessImg))).toBe(true)
    }
    // A form that cannot be described by an IDS is shown by its printed image
    for (const e of zhang) {
      if (!e.tabooForm && !e.ids) expect(e.witnessImg).toBeTruthy()
      if (e.witnessImg) expect(existsSync(join(import.meta.dir, '../app/public', e.witnessImg))).toBe(true)
    }
    for (const e of zhang) expect(e.citation).toContain('《歷代諱字譜》')
    // Huang 2024, table 1.5–1.6 marks these as errors in the register
    for (const char of '氣珍嘉軻') expect(zhang.some(e => e.char === char)).toBe(false)
  })

  test('the five names 說文解字 leaves unexplained have a row of their own beside the replaced character', () => {
    const han = sortTabooEntries(DATA.entries.filter(e => e.dynasty === 'eastern-han'))
    const rows = han.filter(e => e.kind === 'blank')
    expect(rows.map(e => e.char).join('')).toBe('秀莊炟肇祜')
    for (const e of rows) {
      expect(e.citation).toContain('只書「上諱」')
      const replaced = han[han.indexOf(e) - 1]
      expect([replaced.char, replaced.kind]).toEqual([e.char, 'substitution'])
      expect(replaced.citation).not.toContain('上諱')
    }
  })

  test('no row gives both a replaced character and an empty place', () => {
    for (const e of DATA.entries) expect(entryKinds(e).includes('blank') && entryKinds(e).includes('substitution')).toBe(false)
  })

  test('only links to page images are labelled as scans', () => {
    expect(DATA.sources.filter(s => s.scan).map(s => s.id)).toEqual(['jiujing-ziyang-wul', 'chen-1928', 'ndl-zushoryo-1887', 'kangxi-1780'])
    for (const src of DATA.sources.filter(s => s.scan)) expect(src.url).toMatch(/^https:/)
    expect(new URL(DATA.sources.find(s => s.id === 'zhang-1928').url).hostname).toBe('zh.wikisource.org')
  })

  test('every entry has a valid dynasty, source reference, and non-empty citation', () => {
    const sourceIds = new Set(DATA.sources.map(s => s.id))
    for (const src of DATA.sources) {
      expect(src.work.length).toBeGreaterThan(0)
      expect(src.workEn.length).toBeGreaterThan(0)
      expect(Boolean(src.author || src.dynasty)).toBe(true)
    }
    const ids = new Set()
    expect(DATA.entries.length).toBeGreaterThanOrEqual(30)
    for (const entry of DATA.entries) {
      expect(ids.has(entry.id)).toBe(false)
      ids.add(entry.id)
      expect([...entry.char]).toHaveLength(1)
      expect(TABOO_DYNASTIES).toContain(entry.dynasty)
      expect(sourceIds.has(entry.sourceId)).toBe(true)
      expect(entry.citation.length).toBeGreaterThan(5)
      expect(Boolean(entry.omissionZh)).toBe(Boolean(entry.omissionEn))
    }
  })

  test('gives 竟 and 鏡 their own Guangyun entries and none for 境', () => {
    for (const [char, ids] of [['竟', '㇯竟乚'], ['鏡', '⿰釒㇯竟乚']]) {
      const entries = DATA.entries.filter(e => e.char === char && e.dynasty === 'song' && e.kind !== 'substitution')
      expect(entries).toHaveLength(1)
      expect(entries[0].sourceId).toBe('guangyun-shaoxing')
      expect(entries[0].evidence).toBe('primary')
      expect(entries[0].ids).toBe(ids)
      expect(existsSync(join(import.meta.dir, '../app/public', entries[0].witnessImg))).toBe(true)
    }
    expect(DATA.entries.filter(e => e.char === '境').map(e => e.sourceId)).toEqual(['bian-2017'])
  })

  test('includes 淵 and 世 attested in Xinjia Jiujing Ziyang with witness images', () => {
    const yuan = DATA.entries.find(e => e.id === 'tang-yuan')
    expect(yuan).toBeDefined()
    expect(yuan.char).toBe('淵')
    expect(yuan.witnessImg).toBe('/taboo/jjzy-yuan.webp')
    expect(yuan.sourceId).toBe('jiujing-ziyang-wul')

    const shi = DATA.entries.find(e => e.id === 'tang-shi')
    expect(shi).toBeDefined()
    expect(shi.char).toBe('世')
    expect(shi.tabooForm).toBe('𠃒')
    expect(shi.citation).toContain('今廟諱作𠃒')
    expect(shi.witnessImg).toBe('/taboo/jjzy-shi.webp')
  })

  test('records U+25A5A as an inferred Kangxi taboo form from IRG N2787', () => {
    const entry = DATA.entries.find(e => e.id === 'qing-25a5a')
    expect(filterTabooEntries(DATA.entries, { query: 'U+25A5A' }).map(e => e.id)).toEqual(['qing-25a5a'])
    expect(entry?.ids).toBe('⿰立𤣥')
    expect(entry?.sourceId).toBe('irg-n2787')
    expect(entry?.evidence).toBe('inferred')
  })

  test('cites each form from the dictionary of variants by its number and old text', () => {
    const rows = DATA.entries.filter(e => e.id.includes('-moe-'))
    expect(rows).toHaveLength(38)
    for (const e of rows) {
      expect(`${e.id} ${e.citation}`).toMatch(/教育部《異體字字典》[ABC]\d{5}-\d{3}（2024）〔關鍵文獻〕《/)
      expect(e.sourceId).toBe('moe-variants')
      expect(e.ids).toMatch(/𤣥|㇯竟乚|㇯貞丶/u)
    }
  })

  test('formats BMP, supplementary, and IVD sequence code points', () => {
    expect(codePointHex('淵')).toBe('U+6DF5')
    expect(codePointHex('卋')).toBe('U+534B')
    expect(codePointHex('𤣥')).toBe('U+248E5')
    expect(codePointHex('絃\u{E0102}')).toBe('U+7D43 U+E0102')
    expect(codePointHex('')).toBe('')
    expect(isTabooGlyph('𤣥')).toBe(true)
    expect(isTabooGlyph('絃\u{E0102}')).toBe(true)
    expect(isTabooGlyph('絃絃')).toBe(false)
    expect(isTabooGlyph('\u{E0102}')).toBe(false)
  })

  test('filters by query, code point, related character, dynasty, and witness/encoded preset', () => {
    expect(filterTabooEntries(DATA.entries, { query: '淵' })[0]?.id).toBe('tang-yuan')
    expect(filterTabooEntries(DATA.entries, { query: 'U+6DF5' }).map(e => e.id)).toEqual(['tang-yuan', 'tang-sub-yuan-quan', 'tang-sub-yuan-shen', 'tang-sub-yuan-shui', 'tang-sub-yuan-hai'])
    const withXuan = filterTabooEntries(DATA.entries, { query: '𤣥' }).map(e => e.id)
    expect(withXuan.filter(id => id.includes('-moe-'))).toHaveLength(33)
    expect(withXuan.filter(id => !id.includes('-moe-'))).toEqual([
      'song-xuan',
      'song-xian-ivd',
      'song-xuan-bow',
      'song-xuan-gun',
      'qing-xuan',
      'qing-xian-ivd',
      'qing-25a5a',
      'qing-xuan-fire',
      'qing-xuan-bow',
      'qing-xuan-eye',
      'qing-xuan-horse',
      'qing-xuan-boat',
      'qing-xuan-ill',
      'qing-xuan-water',
      'qing-xuan-metal',
      'qing-xuan-gun',
      'qing-xuan-go', 'qing-xuan-jade',
      'song-xu-chu',
      'song-xuan-eye',
    ])
    expect(filterTabooEntries(DATA.entries, { query: '虢' }).map(e => e.id)).toEqual(['tang-hu', 'tang-hu-guo'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'tang' }).every(e => e.dynasty === 'tang')).toBe(true)
    const witnessIds = filterTabooEntries(DATA.entries, { filter: 'witness' }).map(e => e.id)
    expect(witnessIds).toContain('tang-yuan')
    expect(witnessIds).toContain('tang-shi')
    expect(witnessIds.length).toBeGreaterThanOrEqual(70)
    expect(filterTabooEntries(DATA.entries, { filter: 'encoded' }).every(e => Boolean(e.tabooForm))).toBe(true)
    const ivdEntries = filterTabooEntries(DATA.entries, { filter: 'ivd' })
    const encodedIds = new Set(filterTabooEntries(DATA.entries, { filter: 'encoded' }).map(e => e.id))
    expect(ivdEntries.filter(e => encodedIds.has(e.id))).toEqual([])
    // A row with a form of each kind stands under both.
    const both = [{ ...ivdEntries[0], altForms: ['玄'] }]
    expect(filterTabooEntries(both, { filter: 'encoded' })).toEqual(both)
    expect(filterTabooEntries(both, { filter: 'ivd' })).toEqual(both)
    expect(ivdEntries.map(e => e.id)).toEqual(['song-xian-ivd', 'qing-xuan-both', 'qing-xian-ivd', 'qing-xuan-221b0-ivd', 'song-xuan-moe-6621'])
    expect(ivdEntries.every(e => hasIvdForm(e))).toBe(true)
    // One sequence is shown one way: with its registered number and as a drawing, since fonts may ignore the selector.
    for (const e of ivdEntries) {
      expect(e.ivd).toMatch(/^(Moji_Joho MJ\d{6}|CAAPH J\d{4}|Hanyo-Denshi TK\d{8})$/)
      expect(drawnFormIds(e, e.tabooForm)).toBe(e.ids)
    }
    expect(hasIvdForm({ tabooForm: '一\uFE00' })).toBe(false)
    expect(hasIvdForm({ tabooForm: '' })).toBe(false)
    const sourcesById = new Map(DATA.sources.map(s => [s.id, s]))
    expect(filterTabooEntries(DATA.entries, { query: 'Bian Renhai, History', sourcesById }).length).toBeGreaterThan(0)
    expect(filterTabooEntries(DATA.entries, { query: '卞仁海《中國避諱學史》', sourcesById }).length).toBeGreaterThan(0)
    expect(filterTabooEntries(DATA.entries, { query: 'Xinjia Jiujing Ziyang', sourcesById }).map(e => e.id)).toEqual(['tang-yuan', 'tang-shi'])

    const kindCounts = countByKind(DATA.entries)
    expect([...TABOO_KINDS].reduce((sum, k) => sum + (kindCounts.get(k) ?? 0), 0)).toBe(DATA.entries.flatMap(entryKinds).length)
    for (const k of TABOO_KINDS) {
      const byKind = filterTabooEntries(DATA.entries, { kind: k })
      expect(byKind.length).toBe(kindCounts.get(k) ?? 0)
      expect(byKind.every(e => entryKinds(e).includes(k))).toBe(true)
    }
    const qingSub = filterTabooEntries(DATA.entries, { dynasty: 'qing', kind: 'substitution' })
    expect(qingSub.length).toBeGreaterThan(0)
    expect(qingSub.every(e => e.dynasty === 'qing' && e.kind === 'substitution')).toBe(true)
  })

  test('describes taboo forms by the G-source shape where regional glyphs differ', () => {
    const silk = DATA.entries.find(e => e.id === 'qing-25fac')
    expect(silk?.tabooForm).toBe('𥾬')
    expect(silk?.ids).toBe('⿰糹⿱一⿸𠃋𠃋')
    expect(DATA.entries.find(e => e.id === 'song-kuang')?.ids).toBe('⿸⿾𠃍王')
  })

  test('counts entries per dynasty and covers sage, Goryeo, Vietnam, and Japan traditions', () => {
    const counts = countByDynasty(DATA.entries)
    expect(counts.get('tang')).toBeGreaterThanOrEqual(7)
    expect(counts.get('qing')).toBeGreaterThanOrEqual(11)
    expect(counts.get('song')).toBeGreaterThanOrEqual(17)
    expect(counts.get('sage')).toBeGreaterThanOrEqual(2)
    expect(counts.get('goryeo')).toBeGreaterThanOrEqual(10)
    expect(counts.get('vietnam-tran')).toBeGreaterThanOrEqual(2)
    expect(counts.get('vietnam-le')).toBeGreaterThanOrEqual(3)
    expect(counts.get('vietnam-nguyen')).toBeGreaterThanOrEqual(11)
    expect(counts.get('japan')).toBeGreaterThanOrEqual(7)
  })

  test('writes the stele forms of the Later Lê under four or three bent strokes', () => {
    const rows = DATA.entries.filter(e => e.id.startsWith('vietnam-le-stele-'))
    expect(rows.map(e => e.char).join('')).toHaveLength(26)
    for (const e of rows) {
      expect(e.ids).toMatch(/^⿱(?:⿰巜巜|巛)/u)
      expect(e.citation).toContain(e.ids)
      expect(e.citation).toContain(e.ids.startsWith('⿱巛') ? '三折筆' : 'p. 91')
      expect(e.omissionZh).toContain(e.ids.startsWith('⿱巛') ? '三折筆' : '四折筆')
    }
    expect(rows.filter(e => e.ids.startsWith('⿱巛')).map(e => e.char)).toEqual(['陳', '提'])
  })

  test('sets the Trịnh lords apart inside the Later Lê, which still shows and counts them', () => {
    const lords = filterTabooEntries(DATA.entries, { dynasty: 'vietnam-le-trinh' })
    expect(sortTabooEntries(lords).map(e => e.char).join('')).toBe('檢寶松松西根柄江楹森')
    expect(DATA.entries.filter(e => e.ruler.startsWith('鄭') && e.dynasty === 'vietnam-le')).toEqual([])
    const all = filterTabooEntries(DATA.entries, { dynasty: 'vietnam-le' })
    expect(all.filter(e => e.dynasty === 'vietnam-le-trinh')).toHaveLength(lords.length)
    expect(countByDynasty(DATA.entries).get('vietnam-le')).toBe(all.length)
  })

  test('lists the Tây Sơn taboos before the Nguyễn dynasty that followed', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'vietnam-new-nguyen')
    expect(rows.map(e => e.char + (e.tabooForm || e.ids || '')).join(' ')).toBe('平憑 平 福祿 福⿱一⿰礻⿱口田')
    expect(TABOO_DYNASTIES.indexOf('vietnam-new-nguyen')).toBe(TABOO_DYNASTIES.indexOf('vietnam-nguyen') - 1)
  })

  test('opens the table with Qin, its avoidance entries after the naming taboos', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'qin')
    expect(rows.map(e => e.char + e.tabooForm).join(' ')).toBe('楚荊 正端 辠罪 秦')
    expect(DATA.sources.some(s => s.id === 'chen-2025' && s.year === '2025')).toBe(true)
    const chu = rows.find(e => e.id === 'qin-chu')
    expect(chu?.sourceId).toBe('chen-2025')
    expect(chu?.citation).toContain('里耶更名方')
    const zheng = rows.find(e => e.id === 'qin-zheng')
    expect(zheng?.citation).toContain('陳彬彬（2025）')
    const zui = rows.find(e => e.id === 'qin-zui')
    const qinName = rows.find(e => e.id === 'qin-qin')
    expect(qinName?.sourceId).toBe('chen-2025')
    expect(qinName?.kind).toBe('exclusion')
    expect(qinName?.category).toBe('avoidance')
    expect(qinName?.evidence).toBe('secondary')
    const relatedOf = relatedChars(DATA.entries)
    expect(relatedOf(zui)).not.toContain('秦')
    expect(relatedOf(qinName)).not.toContain('辠')
  })

  test('offers every period in the menu, in the order of the table', () => {
    expect(TABOO_DYNASTY_GROUPS.flatMap(group => [...group.dynasties])).toEqual([...TABOO_DYNASTIES])
  })

  test('lists the Western Han names in order of succession, private names last', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'western-han')
    expect(rows.map(e => e.char).join('')).toBe('邦雉盈楹恒啓徹弗茀詢詢奭禁驁欣衎長談')
  })

  test('includes Hanshu taboo entries cited to Poon (2019) and parses article titles cleanly', async () => {
    const { citationParts } = await import('../src/taboo-citation.js')
    const src = DATA.sources.find(s => s.id === 'poon-2019')
    expect(src?.author).toBe('潘銘基')
    expect(src?.year).toBe('2019')
    const poon = DATA.entries.filter(e => e.sourceId === 'poon-2019')
    expect(poon.map(e => `${e.char}->${e.tabooForm}`)).toEqual(['茀->孛', '詢->存', '莊->裝', '彪->叔皮'])
    for (const e of poon) {
      expect(e.citation).toMatch(/（2019）p\. \d+/)
      const [first] = citationParts(e.citation)
      expect(first.work).toBe('潘銘基〈《漢書》所見避諱資料研究〉（2019）')
      expect(first.locus).toMatch(/^p\. \d+/)
    }
    const xunCun = poon.find(e => e.id === 'western-han-xun-cun')
    expect(xunCun?.omissionZh).toContain('或為')
    expect(xunCun?.omissionEn).toContain('possibly')
  })

  test('lists the Xin taboos between the two Han periods', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'xin')
    expect(rows.map(e => e.char + e.tabooForm).join(' ')).toBe('曼延 莽均 奔賁 新心')
    expect(TABOO_DYNASTIES.slice(2, 5)).toEqual(['western-han', 'xin', 'eastern-han'])
  })

  test('finds a renamed Vietnamese place under the ruler whose name it avoided', () => {
    const at = place => filterTabooEntries(DATA.entries, { query: place }).filter(e => e.id.startsWith('vietnam-')).map(e => `${e.char}${e.tabooForm} ${e.ruler.split('（')[0]}`)
    expect(at('南唐')).toEqual(['唐源 同慶帝阮福膺禟'])
    expect(at('安邦')).toEqual(['邦廣 後黎英宗黎維邦'])
    expect(at('思容')).toEqual(['容客 莫太祖莫登庸', '容賢 阮憲祖阮福綿宗'])
    expect(at('西湖')).toEqual(['西南 鄭柞'])
  })

  test('lists the taboos of the Three Kingdoms by state and ruler, between Han and Jin', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'three-kingdoms')
    expect(rows.map(e => e.char + e.tabooForm).join(' ')).toBe('操捉 懆慘 叡諱 芳華 敬度 鍾蔣 堅牢 策計 策筞 權柄 禾嘉 休海 宗仁')
    expect(TABOO_DYNASTIES.slice(4, 7)).toEqual(['eastern-han', 'three-kingdoms', 'jin'])
  })

  test('lists the taboos of the Sixteen Kingdoms by state and ruler, between Jin and Liu Song', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'sixteen-kingdoms')
    expect(rows.map(e => e.char + e.tabooForm).join(' ')).toBe('勒轡 虎龍 垂端 萇藏 長常 興昌 胡麻')
    expect(TABOO_DYNASTIES.slice(6, 9)).toEqual(['jin', 'sixteen-kingdoms', 'southern-dynasties'])
  })

  test('lists the taboos of the Northern Dynasties by state and ruler, between Liu Song and Tang', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'northern-dynasties')
    expect(rows.map(e => e.char + e.tabooForm).join(' ')).toBe('珪廆 邽封 燾諱 陶遙 晃光 弘洪 宏容 恪 詡羽 懷莊 泰太 歡忻 殷趙 泰太 太郡 黑烏 邕和 上長 大長')
    expect(TABOO_DYNASTIES.slice(8, 11)).toEqual(['southern-dynasties', 'northern-dynasties', 'sui'])
  })

  test('lists the taboos of the Tokugawa shoguns in order, inside Japan', () => {
    const rows = sortTabooEntries(filterTabooEntries(DATA.entries, { dynasty: 'japan-tokugawa' }))
    expect(rows.map(e => `${e.char}${e.tabooForm} ${e.ruler}`)).toEqual([
      '家 德川將軍家', '康保 德川家康', '康 德川家康', '吉助 德川綱吉', '吉切 德川綱吉', '吉 德川綱吉（並及德川吉宗）',
      '宗 德川吉宗', '重 德川家重', '治 德川家治', '齊 德川家齊', '斉 德川家齊',
    ])
    expect(DATA.entries.find(e => e.id === 'japan-qi')?.evidence).toBe('inferred')
  })

  test('shows a saved edit from Edo, Meiji or 劉宋 in the group that now holds the period', () => {
    const data = /** @type {any} */ ({ char: '吉', tabooForm: '', dynasty: 'japan-edo', ruler: '德川吉宗', rule: 'stroke-omission', source: 'x' })
    expect(applyTabooRevision(undefined, 'x', data).dynasty).toBe('japan')
    expect(applyTabooRevision(undefined, 'x', { ...data, dynasty: 'joseon' }).dynasty).toBe('joseon')
    expect(applyTabooRevision(undefined, 'x', { ...data, dynasty: 'liu-song' }).dynasty).toBe('southern-dynasties')
  })

  test('filters new traditions, IRG N3010R encoded forms, component-substitution, and shared peers', () => {
    expect(filterTabooEntries(DATA.entries, { dynasty: 'sage' }).map(e => e.char)).toEqual(['丘', '丘', '丘', '丘', '丘'])
    expect(filterTabooEntries(DATA.entries, { query: '邱' }).map(e => e.id)).toEqual(['sage-qiu'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+20009' }).map(e => e.id)).toEqual(['sage-qiu-omit'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+2D156' }).map(e => e.id)).toEqual(['song-kuang'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+2435E' }).map(e => e.id)).toEqual(['qing-ye'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+3198E' }).map(e => e.id)).toEqual(['tang-yuan'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'goryeo', query: '王建' }).map(e => e.id)).toEqual(['goryeo-jian', 'goryeo-jian-jun', 'goryeo-jian-omit', 'goryeo-jian-qian'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'goryeo', query: '金富儀' }).map(e => e.id)).toEqual(['goryeo-che'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'goryeo', query: '卓' }).map(e => e.id)).toEqual(['goryeo-zhuo'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'vietnam-tran', query: '阮' }).map(e => e.id)).toEqual(['vietnam-tran-li'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'vietnam-le', query: '黎利' }).map(e => e.id)).toEqual(['vietnam-le-li', 'vietnam-le-li-nghi', 'vietnam-le-li-dao', 'vietnam-le-li-luc', 'vietnam-le-stele-loi', 'vietnam-le-li-lai'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'vietnam-nguyen', query: '尊' }).map(e => e.id)).toEqual(['vietnam-zong'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'vietnam-nguyen', query: '種' }).map(e => e.id)).toEqual(['vietnam-nguyen-zhong', 'vietnam-nguyen-nuan'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'japan' }).filter(e => e.dynasty === 'japan').map(e => e.char)).toEqual(['遐', '英', '智', '兼', '惠', '統', '睦'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'japan', query: '明治天皇' }).map(e => e.id)).toEqual(['japan-mu'])
    expect(DATA.entries.find(e => e.id === 'japan-hui')?.witnessImg).toBe('/taboo/ndl-789216-hui.webp')
    expect(DATA.entries.find(e => e.id === 'japan-hui')?.ids).toBe('⿱叀㇯心丶')
    expect(DATA.entries.find(e => e.id === 'japan-tong')?.witnessImg).toBe('/taboo/ndl-789216-tong.webp')
    expect(DATA.entries.find(e => e.id === 'japan-tong')?.ids).toBe('⿰糹㇯充乚')
    expect(DATA.entries.find(e => e.id === 'japan-mu')?.witnessImg).toBe('/taboo/ndl-789216-mu.webp')
    expect(DATA.entries.find(e => e.id === 'japan-mu')?.ids).toBe('⿰目⿳土儿十')
    expect(DATA.entries.find(e => e.id === 'qing-xuan-seal')?.script).toBe('zhuanshu')
    const chun = DATA.entries.find(e => e.id === 'qing-chun')
    expect(chun?.kind).toBe('component-substitution')
    const validKinds = new Set(TABOO_KINDS)
    expect(DATA.entries.every(e => validKinds.has(e.kind))).toBe(true)

    const byForm = entriesByTabooForm(DATA.entries)
    expect(byForm.get('𤣥')?.map(e => e.id)).toEqual(['song-xuan', 'qing-xuan'])
    expect(byForm.get('𦙍')?.map(e => e.id)).toEqual(['song-yin', 'qing-yin'])
    expect(byForm.get('𢘆')?.map(e => e.id)).toEqual(['tang-heng', 'song-heng'])
    expect(byForm.get('𢎞')?.map(e => e.id)).toEqual(['song-hong', 'qing-hong'])
    const songXuan = DATA.entries.find(e => e.id === 'song-xuan')
    expect(sharedFormPeers(songXuan, byForm).map(e => e.id)).toEqual(['qing-xuan'])
    // Unencoded forms are shared by IDS: 弦 lacks a stroke for both 趙玄朗 and 玄燁.
    const songBow = DATA.entries.find(e => e.id === 'song-xuan-bow')
    expect(allTabooForms(songBow)).toEqual([])
    expect(sharedFormPeers(songBow, byForm).map(e => e.id)).toEqual(['qing-xuan-bow'])
    expect(sharedFormPeers(DATA.entries.find(e => e.id === 'qing-xuan-gun'), byForm).map(e => e.id)).toEqual(['song-xuan-gun'])
    // 宜 stands for 利 under 黎利 and for 儀 under 溥儀, which are separate taboos.
    expect(sharedFormPeers(DATA.entries.find(e => e.id === 'vietnam-le-li-nghi'), byForm)).toEqual([])
    expect(allTabooForms(DATA.entries.find(e => e.id === 'qing-yin'))).toEqual(['𦙍'])
    expect(allTabooForms(DATA.entries.find(e => e.id === 'qing-yin-first'))).toEqual(['𦙌'])
  })

  test('validates structured taboo wiki revisions for page:/taboo', () => {
    const valid = content('page:/taboo', 'taboo-song-kuang', {
      kind: 'taboo',
      id: 'song-kuang',
      char: '匡',
      tabooForm: '𭅖',
      altForms: ['𭅖'],
      dynasty: 'song',
      ruler: '宋太祖趙匡胤',
      rulerEn: 'Zhao Kuangyin',
      rule: 'stroke-omission',
      omissionZh: '缺末筆作「𭅖」',
      omissionEn: 'Omits final stroke as 𭅖',
      source: 'IRG N3010R #20',
    })
    expect(valid).toEqual({
      kind: 'taboo',
      id: 'song-kuang',
      char: '匡',
      tabooForm: '𭅖',
      altForms: ['𭅖'],
      dynasty: 'song',
      ruler: '宋太祖趙匡胤',
      rulerEn: 'Zhao Kuangyin',
      rule: 'stroke-omission',
      omissionZh: '缺末筆作「𭅖」',
      omissionEn: 'Omits final stroke as 𭅖',
      source: 'IRG N3010R #20',
    })
    // Accepts IVD sequence in tabooForm
    expect(content('page:/taboo', 'taboo-ivd', { ...valid, char: '絃', tabooForm: '絃\u{E0102}', altForms: [] })?.tabooForm).toBe('絃\u{E0102}')
    // Rejects wrong topic, invalid dynasty, or multi-char headword
    expect(content('page:/hun', 'taboo-song-kuang', valid)).toBeNull()
    expect(content('page:/taboo', 'taboo-bad', { ...valid, dynasty: 'invalid' })).toBeNull()
    expect(content('page:/taboo', 'taboo-bad', { ...valid, char: '匡胤' })).toBeNull()
    expect(content('page:/taboo', 'taboo-bad', { ...valid, source: '' })).toBeNull()

    // Finds IRG N3010R #19 and Moji_Joho IVD sequences by selector hex, IVD collection ID, and shared peer
    expect(filterTabooEntries(DATA.entries, { query: 'E0102' }).map(e => e.id)).toEqual(['song-xian-ivd', 'qing-xian-ivd', 'song-xuan-moe-6621'])
    expect(filterTabooEntries(DATA.entries, { query: 'TK01038300' }).map(e => e.id)).toEqual(['song-xuan-moe-6621'])
    expect(filterTabooEntries(DATA.entries, { query: 'CAAPH' }).map(e => e.id)).toEqual(['song-xian-ivd', 'qing-xian-ivd'])
    expect(filterTabooEntries(DATA.entries, { query: 'MJ056823' }).map(e => e.id)).toEqual(['qing-xuan-both', 'qing-xuan-221b0-ivd'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+2494E' }).map(e => e.id)).toEqual(['qing-yan'])
    expect(DATA.entries.find(e => e.id === 'song-lang-moe')?.evidence).toBe('inferred')
    expect(DATA.entries.find(e => e.id === 'song-lang-moe')?.char).toBe('朖')
    expect(DATA.entries.find(e => e.id === 'song-lang-moe')?.tabooForm).toBe('𰰔')
    expect(filterTabooEntries(DATA.entries, { query: 'U+30C14' }).map(e => e.id)).toEqual(['song-lang-moe'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+6716' }).map(e => e.id)).toEqual(['song-lang-moe'])
    expect(filterTabooEntries(DATA.entries, { query: '朗' }).map(e => e.id)).toContain('song-lang-moe')
    expect(DATA.entries.find(e => e.id === 'song-shu-shu')?.ids).toBe('㇯戍㇒')
    expect(DATA.entries.find(e => e.id === 'goryeo-wu-omit')?.ids).toBe('㇯武㇂')
    expect(DATA.entries.find(e => e.id === 'qing-yan')?.kind).toBe('component-substitution')
    expect(DATA.entries.find(e => e.id === 'qing-yan')?.witnessImg).toBeUndefined()
    expect(DATA.entries.find(e => e.id === 'qing-yan-omit')?.kind).toBe('stroke-omission')
    expect(DATA.entries.find(e => e.id === 'qing-ye-ref')?.kind).toBe('component-omission')
    expect(DATA.entries.find(e => e.id === 'song-zhen-variant')?.ids).toBe('㇯貞丶')
    expect(DATA.entries.find(e => e.id === 'song-zhen-ref')?.ids).toBe('㇯貞二')
    expect(DATA.entries.find(e => e.id === 'song-lang')?.ids).toBe('⿰良⺆')
    expect(DATA.entries.find(e => e.id === 'qing-yan-omit')?.ids).toBe('⿰王⿱火㇯火乀')
    expect(DATA.entries.find(e => e.id === 'song-kuang-ref')?.ids).toBe('⿸⿾𠃍干')
    expect(DATA.entries.find(e => e.id === 'song-kuang-yi')?.ids).toBe('⿰⿸⿾𠃍一阝')
    expect(DATA.entries.find(e => e.id === 'tang-hu-zan')?.ids).toBe('⿱⿰㇯虎乚㇯虎乚貝')
    expect(filterTabooEntries(DATA.entries, { query: 'U+25B9F' }).map(e => e.id)).toEqual(['song-25b9f'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+25FAC' }).map(e => e.id)).toEqual(['qing-25fac'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+22693' }).map(e => e.id)).toEqual(['tang-min-min'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+2447B' }).map(e => e.id)).toEqual(['qing-ye-variant'])
    expect(filterTabooEntries(DATA.entries, { query: 'U+2A42A' }).map(e => e.id)).toEqual(['tang-dan-dan'])
    const songZheng = DATA.entries.find(e => e.id === 'song-zhen-zheng')
    expect(songZheng?.char).toBe('徵')
    expect(songZheng?.ids).toBe('⿲彳⿳山一王㇯攵乀')
    expect(songZheng?.sourceId).toBe('irg-n3010r')
    expect(songZheng?.citation).toContain('《論衡校釋》p. 1298')
    expect(songZheng?.citation).not.toContain('郝懿行')
    expect(DATA.entries.find(e => e.id === 'song-shen')?.ids).toBe('⿰忄㇯眞丶')
    const lunheng = DATA.entries.filter(e => e.witnessImg?.startsWith('/taboo/lunheng-'))
    expect(lunheng.map(e => e.char).sort()).toEqual([...'弦鮌徵讓完慎'].sort())
    for (const e of lunheng) {
      expect(existsSync(join(import.meta.dir, '../app/public', e.witnessImg))).toBe(true)
      expect(e.citation).toContain('書影取自《論衡校釋》現代排印本')
    }
    expect(DATA.entries.find(e => e.id === 'song-huan-omit')?.ids).toBe('⿰木⿱一日')
    expect(DATA.entries.find(e => e.id === 'song-huan-wan')?.ids).toBe('㇯完乚')
    expect(DATA.entries.find(e => e.id === 'song-jing-jing')?.ids).toBe('㇯竟乚')
    expect(DATA.entries.find(e => e.id === 'song-kuang-kuang')?.ids).toBe('⿱𥫗⿸⿾𠃍王')
    expect(DATA.entries.find(e => e.id === 'song-rang')?.ids).toBe('⿰言㇯襄⿰丿乀')
    expect(DATA.entries.find(e => e.id === 'song-xuan-bow')?.ids).toBe('⿰弓𤣥')
    expect(DATA.entries.find(e => e.id === 'song-xuan-gun')?.ids).toBe('⿰魚𤣥')
    expect(DATA.sources.some(s => s.id === 'irg-taboo-misc')).toBe(true)
    const wang2009 = DATA.sources.find(s => s.id === 'wang-2009')
    const dou2013 = DATA.sources.find(s => s.id === 'dou-2013')
    expect(wang2009?.work).toBe('歷代避諱字彙典')
    expect(wang2009?.isbn).toBe('978-7-101-06995-2')
    expect(dou2013?.work).toBe('敦煌文獻避諱研究')
    expect(dou2013?.isbn).toBe('978-7-5423-2386-6')
    expect(DATA.entries.every(e => !e.citation.includes('歷代避諱字匯典'))).toBe(true)
    expect(DATA.entries.filter(e => e.sourceId === 'dou-2013').every(e => /表3-1，《開成石經》|第四章第三節「敦煌文獻避諱字形舉隅」引/.test(e.citation))).toBe(true)
    expect(filterTabooEntries(DATA.entries, { query: '㇯玄丶' }).map(e => e.id)).toEqual(['song-xuan', 'qing-xuan'])
    expect(filterTabooEntries(DATA.entries, { query: '㇯民乀' }).map(e => e.id)).toEqual(['tang-min', 'tang-min-water', 'tang-min-nong'])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'five-dynasties' }).filter(e => e.kind !== 'substitution').map(e => e.char)).toEqual(['察', '成', '城', '戊', '夫'])
    expect(filterTabooEntries(DATA.entries, { filter: 'witness' }).length).toBeGreaterThanOrEqual(70)
    expect(codePointHex('𢆰\u{E0101}')).toBe('U+221B0 U+E0101')
    const byForm = entriesByTabooForm(DATA.entries)
    expect(byForm.get('絃\u{E0102}')?.map(e => e.id)).toEqual(['song-xian-ivd', 'qing-xian-ivd'])
  })

  test('lists the Qing substitute characters of Huang 2024, table 12.1', () => {
    const table = {
      玄: '元', 燁: '煜爗華曄曅㒯', 胤: '允印廕蔭應引育', 礽: '仍', 禛: '禎真正貞', 弘: '宏', 璉: '連漣槤蓮廉聯',
      顒: '禺容', 琰: '炎琬', 奕: '亦', 淳: '純澂', 湉: '恬', 儀: '怡宜輿禮典威',
    }
    for (const [char, forms] of Object.entries(table)) {
      const entries = DATA.entries.filter(e => e.char === char && e.dynasty === 'qing' && e.kind === 'substitution' && e.citation.includes('黃一農《清代避諱研究'))
      expect(entries.flatMap(e => allTabooForms(e)).sort()).toEqual([...forms].sort())
      expect(entries.every(e => /圖表12\.1|亦列/.test(e.citation))).toBe(true)
    }
  })

  test('pairs per-glyph IDS with each form and keeps distinct witness IDS separate', () => {
    const shi = DATA.entries.find(e => e.id === 'tang-shi')
    expect(idsForForm(shi, '𠃒')).toBe('⿻㇄十')
    expect(witnessIds(shi)).toBe('')

    const yin = DATA.entries.find(e => e.id === 'qing-yin')
    expect(idsForForm(yin, '𦙍')).toBe('㇯胤乚')
    expect(idsForForm(DATA.entries.find(e => e.id === 'qing-yin-first'), '𦙌')).toBe('㇯胤丿')
    expect(witnessIds(yin)).toBe('')
    const yinRef = DATA.entries.find(e => e.id === 'qing-yin-ref')
    expect(witnessIds(yinRef)).toBe('⿰彳⿱幺月')
    expect(yinRef?.kind).toBe('stroke-omission')
    expect(yinRef?.change).toEqual([{ lost: '乚', at: 'last' }])

    const yuan = DATA.entries.find(e => e.id === 'tang-yuan')
    expect(idsForForm(yuan, '𱦎')).toBe('⿲氵丨⿳儿一儿')
    expect(witnessIds(yuan)).toBe('')

    const hu = DATA.entries.find(e => e.id === 'tang-hu')
    expect(witnessIds(hu)).toBe('㇯虎乚')

    const ning = DATA.entries.find(e => e.id === 'qing-ning')
    expect(idsForForm(ning, '𡩬')).toBe('㇯寧亅')
    expect(witnessIds(ning)).toBe('')

    const ye = DATA.entries.find(e => e.id === 'qing-ye')
    expect(idsForForm(ye, '𤍞')).toBe('⿰火㇯華丨')
    expect(witnessIds(ye)).toBe('')
    const yeRef = DATA.entries.find(e => e.id === 'qing-ye-ref')
    expect(witnessIds(yeRef)).toBe('㇯𤍞艹')

    // Split entries keep stroke-omission, substitution, and blank-space methods separate
    const qingLi = DATA.entries.find(e => e.id === 'qing-li')
    const qingLiOmit = DATA.entries.find(e => e.id === 'qing-li-omit')
    expect(qingLi?.kind).toBe('substitution')
    expect(qingLi?.witnessImg).toBeUndefined()
    expect(qingLiOmit?.kind).toBe('stroke-omission')
    expect(qingLiOmit?.witnessImg).toBe('/taboo/ref-08.webp')
    expect(DATA.entries.find(e => e.id === 'qing-li-ri')?.evidence).toBe('secondary')
    expect(DATA.entries.find(e => e.id === 'qing-li-stop')?.evidence).toBe('pending')

    const qiuOmit = DATA.entries.find(e => e.id === 'sage-qiu-omit')
    const qiuRef = DATA.entries.find(e => e.id === 'sage-qiu-ref')
    expect(qiuOmit?.witnessImg).toBeUndefined()
    expect(qiuOmit?.ids).toBe('㇯丘丨')
    expect(qiuOmit?.omissionZh ?? '').not.toContain('宋金刻本')
    expect(qiuRef?.witnessImg).toBe('/taboo/ref-09.webp')
    expect(qiuRef?.ids).toBe('㇯丘一')

    expect(DATA.entries.find(e => e.id === 'vietnam-cheng')?.kind).toBe('blank')
    const mixedRe = /缺[筆畫].*(改[字形避用]|空字|代字|易字)|改[字形作].*缺[筆畫]/
    expect(DATA.entries.filter(e => mixedRe.test(e.omissionZh))).toEqual([])

    // Every multi-form entry with IDS has explicit per-form mappings
    for (const entry of DATA.entries) {
      const forms = allTabooForms(entry)
      if (forms.length > 1 && entry.ids) {
        for (const f of forms) {
          expect(idsForForm(entry, f).length).toBeGreaterThan(0)
        }
      }
    }

    // Query matches per-form IDS values
    expect(filterTabooEntries(DATA.entries, { query: '㇯胤丿' }).map(e => e.id)).toEqual(['qing-yin-first'])
    expect(filterTabooEntries(DATA.entries, { query: '⿻㇄十' }).map(e => e.id)).toEqual(['tang-shi'])
  })

  test('lists the late Ming names by reign, down to the Hongguang Emperor', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'ming' && /^明.[祖宗]/.test(e.ruler))
    expect([...new Set(rows.map(e => e.ruler.slice(0, 3)))]).toEqual(['明太祖', '明成祖', '明神宗', '明光宗', '明熹宗', '明思宗', '明安宗'])
    const forms = rows.map(e => e.char + (e.tabooForm ?? e.ids))
    expect(forms).toEqual(expect.arrayContaining(['鈞銁', '鈞均', '鈞禹', '常嘗', '洛雒', '校較', '校挍', '檢簡', '檢撿', '松嵩', '淞⿰氵嵩']))
  })

  test('opens with the names avoided in the states of Zhou', () => {
    expect(TABOO_DYNASTIES[0]).toBe('zhou')
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'zhou')
    expect(rows.map(e => e.char + e.tabooForm)).toEqual(['徒城', '空城', '白皓', '宋商', '陳田'])
  })

  test('puts Western Xia between Liao and Jin, with 明 written 顯 and 開運 changed to 廣運', async () => {
    const { citationParts } = await import('../src/taboo-citation.js')
    const at = TABOO_DYNASTIES.indexOf('xixia')
    expect(TABOO_DYNASTIES.slice(at - 1, at + 2)).toEqual(['liao', 'xixia', 'jurchen-jin'])
    expect(sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'xixia').map(e => e.char + e.tabooForm)).toEqual(['明顯', '開廣'])
    const src = DATA.sources.find(s => s.id === 'han-1994')
    expect(src?.author).toBe('韓小忙')
    expect(src?.year).toBe('1994')
    const kai = DATA.entries.find(e => e.id === 'xixia-kai-guang')
    expect(kai?.sourceId).toBe('han-1994')
    expect(kai?.category).toBe('avoidance')
    expect(kai?.citation).toContain('p. 59、61')
    const [first] = citationParts(kai.citation)
    expect(first.work).toBe('韓小忙〈西夏避諱制度初探〉（1994）')
    expect(first.locus).toBe('p. 59、61')
  })

  test('lists the characters 元典章 keeps out of memorials, none with a replacement', () => {
    const at = TABOO_DYNASTIES.indexOf('yuan')
    expect(TABOO_DYNASTIES.slice(at - 1, at + 2)).toEqual(['jurchen-jin', 'yuan', 'ming'])
    const rows = DATA.entries.filter(e => e.dynasty === 'yuan')
    expect(rows.filter(e => e.kind === 'substitution').map(e => e.char + e.tabooForm)).toEqual(['胡北', '虜敵'])
    const listed = rows.filter(e => e.kind === 'exclusion' && e.sourceId === 'yuandianzhang-2007')
    // 160 characters in the list and 19 named in its notes
    expect(listed.length).toBe(179)
    expect(new Set(listed.map(e => e.char)).size).toBe(179)
    expect(listed.filter(e => e.citation.includes('下注')).length).toBe(19)
    for (const e of listed) expect([e.tabooForm, e.category]).toEqual(['', 'avoidance'])
  })

  test('orders the Sui rows from 楊忠 to 楊廣, the avoided words after the names', () => {
    const at = TABOO_DYNASTIES.indexOf('sui')
    expect(TABOO_DYNASTIES.slice(at - 1, at + 2)).toEqual(['northern-dynasties', 'sui', 'tang'])
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'sui')
    expect([...new Set(rows.map(e => e.avoids ?? e.char))]).toEqual(['忠', '堅', '勇', '廣', '曲', '汳'])
    expect(rows.filter(e => e.char === '中').map(e => e.tabooForm)).toEqual(['內', '和'])
  })

  test('gives the taboo decrees of the Trần, their own names before those of the Lý', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'vietnam-tran' && e.sourceId === 'dvsktt-1885')
    expect(rows.map(e => e.char).join('')).toBe('晃昑烇蜂妙瑩歆柳峻英濕蘇魏珠蘊瑪尊德煥祚旵')
    expect(rows.filter(e => e.kind === 'exclusion').map(e => e.char).join('')).toBe('蜂妙瑩歆柳珠')
  })

  test('gives the taboo decrees of the Later Lê in the order of the persons', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'vietnam-le' && e.kind === 'exclusion')
    expect(rows.map(e => e.char).join('')).toBe('汀廓曠蒼龍基英瑤')
  })

  test('orders the Jin rows from 司馬懿 to 桓彝', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'jin')
    expect([...new Set(rows.map(e => e.avoids ?? e.char))].join('')).toBe('懿師昭炎毗鄴紹岳昱春彝')
    expect(rows.filter(e => e.char === '昭').map(e => e.tabooForm).join('')).toBe('明韶邵曜顯宣')
  })

  test('orders the Southern Dynasties from 劉宋 to 陳', () => {
    const rows = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'southern-dynasties' && entryCategory(e) === 'naming')
    expect([...new Set(rows.map(e => e.avoids ?? e.char))].join('')).toBe('慧準承道鳳鸞副順衍練統綱智周景讚先叔')
    expect(rows.filter(e => e.char === '順').map(e => e.tabooForm).join('')).toBe('從慎填')
  })

  test('gives the characters that replaced the names of the Tang emperors', () => {
    const forms = char => DATA.entries.filter(e => e.dynasty === 'tang' && e.char === char && e.kind === 'substitution').map(e => e.tabooForm).join('')
    expect(['虎', '淵', '世', '民', '治', '顯'].map(forms)).toEqual(['獸武彪龍', '泉深水海', '代葉太時君', '人戶庶臣萌', '理化奉閱', '明昭章峴榮'])
  })

  test('gives the characters that replaced the names of the Five Dynasties', () => {
    const forms = char => DATA.entries.filter(e => e.dynasty === 'five-dynasties' && e.char === char && e.kind === 'substitution').map(e => e.tabooForm).join('')
    expect(['昌', '城', '唐', '威'].map(forms)).toEqual(['興萊平南彰鄉', '興陽原平邑', '泌橫陶', '武彰成英屯義'])
  })

  test('gives the characters that replaced the names of the Liao emperors', () => {
    const forms = char => DATA.entries.filter(e => e.dynasty === 'liao' && e.char === char && e.kind === 'substitution').map(e => e.tabooForm).join('')
    expect(['億', '光', '真', '熙'].map(forms)).toEqual(['意翼易', '崇廣暉', '直', '和顒'])
  })

  test('gives the characters that replaced names under the Jin of the Jurchen', () => {
    const jin = DATA.entries.filter(e => e.dynasty === 'jurchen-jin' && e.kind === 'substitution')
    const forms = char => jin.filter(e => e.char === char).map(e => e.tabooForm).join('')
    expect(['宗', '雍', '濟', '遼'].map(forms)).toEqual(['崇姬萊瑞', '和唐杞', '遂', '恒'])
    expect(filterTabooEntries(jin, { category: 'avoidance' }).length).toBe(15)
  })

  test('gives the characters replaced under Wu Zetian', () => {
    const wu = DATA.entries.filter(e => e.dynasty === 'tang' && e.ruler.startsWith('武則天'))
    const forms = char => wu.filter(e => e.char === char).map(e => e.tabooForm).join('')
    expect(['華', '照', '詔', '則'].map(forms)).toEqual(['大太行', '光潤昭', '制', '應'])
    expect(filterTabooEntries(wu, { category: 'avoidance' }).map(e => e.char)).toEqual(['璽'])
  })

  test('gives the characters that replaced the names of the forefathers of the Song', () => {
    const song = DATA.entries.filter(e => e.id.startsWith('song-sub-'))
    const forms = char => song.filter(e => e.char === char).map(e => e.tabooForm).join('')
    expect(['玄', '朗', '敬', '弘', '殷'].map(forms)).toEqual(['真元黝幽冥鳦至', '明鼎確', '恭文欽嚴景安梅慕質鏡', '洪昭崇恒疏冠', '商湯殿欣興'])
  })

  test('gives the characters that replaced the names of the first three Song emperors', () => {
    const song = DATA.entries.filter(e => e.id.startsWith('song-sub-'))
    const forms = char => song.filter(e => e.char === char).map(e => e.tabooForm).join('')
    expect(['匡', '胤', '義', '恒', '通'].map(forms)).toEqual(['康主王羌正輔規定刊糾光興章莊弼', '裔嗣生允', '德定平武化信仁宜儀順訓乂毅', '常泰鎮', '同崇承中宣達安正'])
  })

  test('gives the characters that replaced the names of 仁宗, 英宗 and his father', () => {
    const song = DATA.entries.filter(e => e.id.startsWith('song-sub-'))
    const forms = char => song.filter(e => e.char === char && /宋仁宗|宋英宗|濮/.test(e.ruler)).map(e => e.tabooForm).join('')
    expect(['禎', '貞', '徵', '讓', '曙', '樹'].map(forms)).toEqual(['惠祺祥真貞', '正真簡賢昌', '承聘證正貞澄祉成幣', '遜避責謹', '曉旭林', '木植立林暮'])
  })

  test('gives the characters that replaced the names of the later Song emperors', () => {
    const song = DATA.entries.filter(e => e.id.startsWith('song-sub-'))
    const forms = char => song.filter(e => e.char === char && /神宗|哲宗|欽宗|高宗|孝宗|光宗|寧宗|理宗/.test(e.ruler)).map(e => e.tabooForm).join('')
    expect(['桓', '丸', '構', '句', '慎', '惇', '墩', '廓'].map(forms)).toEqual(['威常歡相植垣', '元圓', '儲措搆基造', '勾鉤絇苟', '謹梁真切甚順', '博崇亨孝', '堆村坡', '郭闊先'])
  })

  test('keeps the private taboos of the Song after its emperors and its shunned words last', () => {
    const song = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'song')
    const place = song.map(e => entryCategory(e) === 'avoidance' ? 2 : e.id.startsWith('song-sub-private-') ? 1 : 0)
    expect(place).toEqual([...place].sort())
    expect(song.filter(e => e.ruler.startsWith('蘇序')).map(e => e.char + e.tabooForm)).toEqual(['序說', '序敘', '序引'])
    expect(song.filter(e => e.char === '天').map(e => e.tabooForm)).toEqual(['大', '元', '軒'])
    // Only the characters forbidden in names together stand as related, and those of one passage on 申 and 支.
    const related = relatedChars(DATA.entries)
    const of = id => related(DATA.entries.find(e => e.id === id)).join('')
    expect(of('song-word-tian-da')).toBe('君上聖玉')
    expect(of('song-word-shen-ya')).toBe('支')
    expect(of('song-word-luan-qing')).toBe('')
  })

  test('gives the characters that replaced the names of the Ming', () => {
    const ming = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'ming')
    expect(ming[0].ruler).toBe('明太祖朱元璋（字國瑞）')
    const forms = char => ming.filter(e => e.char === char).map(e => e.tabooForm).join('')
    expect(['由', '校', '檢', '魏', '天'].map(forms)).toEqual(['凷繇', '挍較政', '簡撿舉', '委張', '莄霄'])
    const related = relatedChars(DATA.entries)
    expect(related(ming.find(e => e.id === 'ming-word-tian-geng'))).toEqual([])
  })

  test('gives the characters that replaced the names of the Qing', () => {
    const qing = DATA.entries.filter(e => e.id.startsWith('qing-sub-'))
    const forms = char => qing.filter(e => e.char === char).map(e => e.tabooForm).join('')
    expect(['玄', '胤', '真', '曆', '儀'].map(forms)).toEqual(['圓昊上黑神微', '裔衍茂㣧', '正徵實貞', '法天書位憲', '典封禮輿宜'])
    const listed = DATA.entries.filter(e => e.dynasty === 'qing').flatMap(e => [e.tabooForm, ...(e.altForms ?? [])].filter(Boolean).map(form => `${e.char} ${form} ${e.ruler}`))
    expect(listed.filter((form, i) => listed.indexOf(form) !== i)).toEqual([])
    const rulers = sortTabooEntries(DATA.entries).filter(e => e.dynasty === 'qing').map(e => e.ruler)
    expect(rulers.indexOf('福康安')).toBeGreaterThan(rulers.lastIndexOf('清末帝溥儀（宣統）'))
  })

  test('gives the words changed in books printed under the Qing', () => {
    const words = DATA.entries.filter(e => e.id.startsWith('qing-word-'))
    const forms = char => words.filter(e => e.char === char).map(e => e.tabooForm).join('')
    expect(['虜', '胡', '戎', '夷'].map(forms)).toEqual(['邊部重地境晉幕人塞外王釁勇北戎', '邊部虎麻人蕃符糊', '北兵方軍', '蕃裔𡰥'])
    expect(words.every(e => e.category === 'avoidance' && e.citation.includes('王建《史諱辭典》'))).toBe(true)
  })

  test('separates naming taboos (避諱) and non-naming avoidance taboos (忌避)', () => {
    expect([...TABOO_CATEGORIES]).toEqual(['naming', 'avoidance'])
    const catCounts = countByCategory(DATA.entries)
    const naming = filterTabooEntries(DATA.entries, { category: 'naming' })
    const avoidance = filterTabooEntries(DATA.entries, { category: 'avoidance' })

    expect(naming.length).toBe(catCounts.get('naming'))
    expect(avoidance.length).toBe(catCounts.get('avoidance'))
    expect(naming.length + avoidance.length).toBe(DATA.entries.length)
    expect(avoidance.length).toBeGreaterThanOrEqual(8)
    expect(avoidance.every(e => entryCategory(e) === 'avoidance')).toBe(true)
    expect(naming.every(e => entryCategory(e) === 'naming')).toBe(true)

    expect(DATA.sources.some(s => s.id === 'siku-zongmu')).toBe(true)
    expect(avoidance.map(e => e.id)).toEqual(
      expect.arrayContaining([
        'qing-jibi-yi-sub',
        'qing-jibi-yi-blank',
        'qing-jibi-lu-sub',
        'qing-jibi-di-sub',
        'qing-jibi-hu-sub',
        'qing-jibi-hu-blank',
        'qing-jibi-rong-sub',
        'tang-jibi-an',
      ]),
    )
    expect(allTabooForms(DATA.entries.find(e => e.id === 'qing-jibi-yi-sub'))).toEqual(['彞', '彝'])
    expect(allTabooForms(DATA.entries.find(e => e.id === 'qing-jibi-lu-sub'))).toEqual(['鹵', '敵', '金'])
    expect(filterTabooEntries(DATA.entries, { category: 'avoidance', dynasty: 'qing', kind: 'blank' }).map(e => e.char)).toEqual([
      '夷',
      '胡',
    ])

    const basePayload = {
      kind: 'taboo',
      id: 'qing-jibi-di-sub',
      char: '狄',
      tabooForm: '敵',
      dynasty: 'qing',
      ruler: '清代四庫全書忌避（夷狄字）',
      rulerEn: 'Qing Siku Quanshu avoidance (夷狄)',
      rule: 'substitution',
      omissionZh: '改作「敵」',
      omissionEn: 'Replaced with 敵',
      source: '《欽定四庫全書總目》卷首乾隆四十二年上諭',
    }
    expect(content('page:/taboo', 'taboo-qing-jibi-di-sub', { ...basePayload, category: 'avoidance' })?.category).toBe('avoidance')
    expect(content('page:/taboo', 'taboo-qing-jibi-di-sub', { ...basePayload, category: 'invalid' })).toBeNull()

    // Switching an avoidance entry back to naming must override the dataset category; older revisions without one inherit it.
    const orig = DATA.entries.find(e => e.id === 'qing-jibi-di-sub')
    const toNaming = content('page:/taboo', 'taboo-qing-jibi-di-sub', { ...basePayload, category: 'naming' })
    expect(toNaming?.category).toBe('naming')
    expect(entryCategory(applyTabooRevision(orig, orig.id, toNaming))).toBe('naming')
    expect(entryCategory(applyTabooRevision(orig, orig.id, content('page:/taboo', 'taboo-qing-jibi-di-sub', basePayload)))).toBe('avoidance')
  })

  test('a revision keeps the recorded structure only for the recorded form', () => {
    const orig = DATA.entries.find(e => e.id === 'qing-25a5a')
    const data = { ...orig, rule: orig.kind, source: orig.citation, ids: undefined }
    expect(applyTabooRevision(orig, orig.id, data).ids).toBe('⿰立𤣥')
    expect(applyTabooRevision(orig, orig.id, { ...data, char: '𥾬', tabooForm: '𥾬' }).ids).toBeUndefined()
  })

  test('records the code point of taboo forms that are encoded', () => {
    const forms = { 'qing-zhu-ramie': '苎', 'qing-zhu-zhu': '㝉', 'qing-zhu-store': '𫎓', 'qing-zhu-stand': '伫', 'song-xu-zhezong': '昫', 'song-dun': '悙', 'song-gou-gou': '勹', 'tang-dan-liang': '𨤥', 'tang-dan-dan-mian': '𮧊', 'jurchen-jin-dan': '𮧊' }
    for (const [id, form] of Object.entries(forms)) expect(DATA.entries.find(e => e.id === id)?.tabooForm).toBe(form)
  })

  test('files the Song stone-classics form of 徵 under 趙禎', () => {
    // Wang 2009 p. 396 quotes it in the 禎 article; the article on 顏徵在 (p. 399) gives no altered form.
    const entry = DATA.entries.find(e => e.witnessImg === '/taboo/ref-70.webp')
    expect(entry).toMatchObject({ char: '徵', tabooForm: '', ids: '⿲彳⿳山一干攵', dynasty: 'song', avoids: '禎' })
    expect(DATA.entries.some(e => e.tabooForm === '徴')).toBe(false)
  })

  test('shows the Kangxi Dictionary headwords that omit the last dot of 玄', () => {
    const shown = DATA.entries.filter(e => e.witnessImg?.startsWith('/taboo/kangxi-1716-'))
    expect(shown.map(e => e.char).join('')).toBe('䮄舷痃鉉鮌衒')
    for (const e of shown) {
      expect(e.citation).toContain('《康熙字典》')
      expect(existsSync(join(import.meta.dir, '../app/public', e.witnessImg))).toBe(true)
    }
  })

  test('records the split wording of characters described by their components', () => {
    const split = DATA.entries.filter(e => e.kind === 'decomposition')
    expect(split.map(e => e.char + e.wording)).toEqual(['枃從木從勻', '耿從耳從火', '句從勹從口', '恒從心從亙'])
    for (const e of split) expect(e.tabooForm).toBe('')
    const { id, char, tabooForm, wording, dynasty, ruler, rulerEn, omissionZh, omissionEn, citation } = split[0]
    const data = content('page:/taboo', `taboo-${id}`, { kind: 'taboo', char, tabooForm, wording, dynasty, ruler, rulerEn, rule: 'decomposition', omissionZh, omissionEn, source: citation })
    expect(applyTabooRevision(split[0], split[0].id, data).wording).toBe('從木從勻')
    expect(applyTabooRevision(split[0], split[0].id, { ...data, rule: 'blank' }).wording).toBeUndefined()
  })

  test('covers every 玄-component character on Wang 2009, p. 319', () => {
    for (const char of '弦絃眩䮄舷痃泫鉉炫衒') {
      const entry = DATA.entries.find(e => e.char === char && e.dynasty === 'qing' && e.citation.includes('p. 319'))
      expect(entry?.kind).toBe('stroke-omission')
      if (!entry.ivd) expect(entry.ids).toContain('𤣥')
    }
  })

  test('finds rows whose character the Ministry of Education lists under the same ruler', () => {
    const listed = moeListing(MOE.rulers)
    const of = id => listed(DATA.entries.find(e => e.id === id))
    expect(of('song-rang')).toBeUndefined()
    expect(of('song-zhen-zheng')).toMatchObject({ page: 2, names: ['趙禎'] })
    expect(of('five-dynasties-cha')).toMatchObject({ names: ['孟察'] })
    expect(listed({ char: '函', ruler: '唐太宗李世民' })).toBeUndefined()
    expect(listed({ char: '瀍', ruler: '唐武宗（初名李瀍）' })).toMatchObject({ page: 1 })
  })

  test('reads rulers and characters from a page of the Ministry of Education list', () => {
    const row = (id, who, chars) => `<tr id=av${id}><td>宋</td><td>x</td><td><div class='' style='a'>${who}</div><div class='' style='b'>${chars}</div><div class='' style='c'>　</div></td></tr>`
    const page = `${row(1, '趙眘（太祖七世孫）<br/>字元永', "慎、蜃、<img src='w1.png'>、慎、章（僅見於劉漢章易字）、洮等從兆之字")}${row(2, '鐵木真', ' ')}<span>[2/3]</span>`
    expect(parseMoeTaboo(page)).toEqual([{ page: 2, names: ['趙眘', '趙昚'], chars: '慎蜃章洮' }])
    expect(() => parseMoeTaboo('<html></html>')).toThrow()
  })

  test('a form reached in several steps shows the method of each step in order', () => {
    const kinds = id => entryKinds(/** @type {any} */ (DATA.entries.find(e => e.id === id)))
    expect(kinds('qing-ning-ref')).toEqual(['component-substitution', 'stroke-omission'])
    expect(kinds('qing-ning-ding')).toEqual(['component-substitution', 'component-omission'])
    expect(kinds('qing-ye-ref')).toEqual(['component-omission', 'stroke-omission'])
    // A method chosen in an edit stays even where the steps describe another.
    const ref = /** @type {any} */ (DATA.entries.find(e => e.id === 'qing-ning-ref'))
    expect(entryKinds({ ...ref, kind: 'blank' })).toContain('blank')
    // Two steps of one method show it once.
    expect(kinds('song-kuang-ref')).toEqual(['stroke-omission'])
    for (const kind of ['component-substitution', 'stroke-omission'])
      expect(filterTabooEntries(DATA.entries, { kind, query: '寧' }).map(e => e.id)).toContain('qing-ning-ref')
  })

  test('an entry with several methods stands once and is found under each', () => {
    const song = DATA.entries.filter(e => e.char === '誦' && e.dynasty === 'goryeo')
    expect(song.map(entryKinds)).toEqual([['stroke-omission', 'substitution']])
    for (const kind of ['stroke-omission', 'substitution'])
      expect(filterTabooEntries(DATA.entries, { kind, dynasty: 'goryeo' })).toContain(song[0])
    // Methods whose forms are unknown share one row per character, ruler and source.
    const bare = DATA.entries.filter(e => !e.tabooForm && !e.ids && !e.witnessImg).map(e => [e.char, e.dynasty, e.ruler, e.sourceId].join())
    expect(new Set(bare).size).toBe(bare.length)
  })

  test('links all 213 Rare Character Compendium records with valid R+XXXX codes and makes them searchable', () => {
    const linked = DATA.entries.filter(e => e.rcc)
    expect(linked).toHaveLength(213)
    for (const e of linked) {
      expect(e.rcc, e.id).toMatch(/^R\+[0-9A-F]{4,}$/)
    }
    expect(DATA.entries.find(e => e.id === 'song-xian-ivd').rcc).toBe('R+197E')
    const hitsUpper = filterTabooEntries(DATA.entries, { query: 'R+197E' }).map(e => e.id)
    const hitsLower = filterTabooEntries(DATA.entries, { query: 'r+197e' }).map(e => e.id)
    expect(hitsUpper).toContain('song-xian-ivd')
    expect(hitsLower).toEqual(hitsUpper)
    const base = DATA.entries.find(e => e.id === 'song-xian-ivd')
    expect(applyTabooRevision(base, base.id, { kind: 'taboo', char: base.char, tabooForm: base.tabooForm, dynasty: base.dynasty, ruler: base.ruler, rulerEn: base.rulerEn, rule: base.kind, source: base.citation }).rcc).toBe('R+197E')
    expect(applyTabooRevision(base, base.id, { kind: 'taboo', char: base.char, tabooForm: base.tabooForm, ids: '⿰糹玄', dynasty: base.dynasty, ruler: base.ruler, rulerEn: base.rulerEn, rule: base.kind, source: base.citation }).rcc).toBeUndefined()
  })

  test('cites Liu and Yang (2021) on Southern Song Imperial Stone Classics taboo entries', () => {
    const src = DATA.sources.find(s => s.id === 'liu-yang-2021')
    expect(src).toBeDefined()
    expect(src?.year).toBe('2021')
    expect(src?.isbn).toBe('978-7-5531-1452-1')
    const sourcesById = new Map(DATA.sources.map(s => [s.id, s]))
    // Search by ISBN (present only in DATA.sources) to verify structured sourceId linkage.
    const linked = filterTabooEntries(DATA.entries, { query: '978-7-5531-1452-1', sourcesById }).map(e => e.id)
    expect(linked).toEqual(['song-sub-jing-qin', 'song-sub-rang-ze'])
    const enriched = [
      'song-kuang-ref',
      'song-zhen-ref',
      'song-jing-kou',
      'song-yin-left',
      'song-sub-jing-qin',
      'song-sub-yin-shang',
      'song-sub-kuang-zheng',
      'song-sub-heng-chang',
      'song-sub-zhen-zheng',
      'song-sub-zheng-zheng-wei',
      'song-sub-rang-xun',
      'song-sub-rang-ze',
      'song-sub-huan-wei',
    ]
    for (const id of enriched) {
      const entry = DATA.entries.find(e => e.id === id)
      const parts = citationParts(entry.citation)
      expect(parts, id).toHaveLength(2)
      expect(parts[1].work, id).toBe('劉相、楊立英《後學衡》（2021）')
      expect(parts[1].locus, id).toMatch(/^第三輯 pp?\. \d+/)
      expect(parts[1].body.length, id).toBeGreaterThan(0)
    }
  })

  test('cites Bai Juzheng (2019) and orders attested Yuan dynasty imperial taboos chronologically', () => {
    const src = DATA.sources.find(s => s.id === 'bai-2019')
    expect(src).toBeTruthy()
    expect(src.author).toBe('白居正')
    expect(src.year).toBe('2019')
    const baiEntries = DATA.entries.filter(e => e.sourceId === 'bai-2019')
    expect(baiEntries).toHaveLength(15)
    const yuanNaming = sortTabooEntries(DATA.entries.filter(e => e.dynasty === 'yuan' && entryCategory(e) === 'naming'))
    expect(yuanNaming.map(e => e.id)).toEqual([
      'yuan-taizu-zhen',
      'yuan-taizong-tai',
      'yuan-ruizong-lei',
      'yuan-dingzong-you',
      'yuan-xianzong-ge',
      'yuan-shizu-lie',
      'yuan-yuzong-jin',
      'yuan-shunzong-la',
      'yuan-chengzong-er',
      'yuan-wuzong-hai',
      'yuan-wuzong-shan',
      'yuan-renzong-da',
      'yuan-yingzong-la',
    ])
    // Yuan avoidance groups stay separate by reason (龍 is not linked to 宋史 胡/虜 or 表章回避字樣).
    const relatedOf = relatedChars(DATA.entries)
    const longEntry = DATA.entries.find(e => e.id === 'yuan-shilin-long')
    expect(longEntry?.category).toBe('avoidance')
    expect(relatedOf(longEntry)).toEqual([])
    expect(relatedOf(DATA.entries.find(e => e.id === 'yuan-songshi-hu'))).toEqual(['虜'])
    // Spoken reading substitutions carry no written tabooForm and are excluded from encoded-form filters.
    const readingEntry = DATA.entries.find(e => e.id === 'sage-qiu-yuan-reading')
    expect(readingEntry?.tabooForm).toBe('')
    expect(allTabooForms(readingEntry)).toEqual([])
    expect(filterTabooEntries(DATA.entries, { dynasty: 'sage', filter: 'encoded' }).map(e => e.id)).not.toContain('sage-qiu-yuan-reading')
  })

  test('reflects 珍字集覽 batch-2 review outcomes and syncs qing-ning-ding IDS', () => {
    const ning = DATA.entries.find(e => e.id === 'qing-ning-ding')
    expect(ning?.rcc).toBe('R+222D')
    expect(ning?.ids).toBe('⿱宀⿱丆皿')

    const reviewed = DATA.entries.filter(e => e.rccReview)
    expect(reviewed.filter(e => e.rccReview.status === 'rejected')).toHaveLength(11)
    expect(reviewed.filter(e => e.rccReview.status === 'postponed')).toHaveLength(31)
    expect(reviewed.filter(e => e.rccReview.status === 'drawing-issue')).toHaveLength(4)
    for (const e of reviewed) {
      expect(e.rcc, e.id).toMatch(/^R\+[0-9A-F]{4}$/)
      expect(['rejected', 'postponed', 'drawing-issue']).toContain(e.rccReview.status)
      expect(e.rccReview.reason?.length, e.id).toBeGreaterThan(0)
    }

    const rejected = DATA.entries.find(e => e.rcc === 'R+22AC')
    expect(rejected?.rccReview?.status).toBe('rejected')
    expect(filterTabooEntries(DATA.entries, { query: '我看不到缺失的竖笔' }).map(e => e.rcc)).toEqual([
      'R+2203',
      'R+22AA',
      'R+22AB',
      'R+22AC',
    ])

    const kept = applyTabooRevision(rejected, rejected.id, {
      char: rejected.char,
      tabooForm: rejected.tabooForm,
      ids: rejected.ids,
      dynasty: rejected.dynasty,
      ruler: rejected.ruler,
      rulerEn: rejected.rulerEn,
      rule: rejected.kind,
      citation: rejected.citation,
    })
    expect(kept.rccReview).toEqual(rejected.rccReview)
  })

  test('records Later Liang 彭城郡王 → 大彭郡王 as an inferred 城 avoidance under 朱誠', () => {
    const src = DATA.sources.find(s => s.id === 'jiu-wudaishi')
    expect(src?.work).toBe('舊五代史')
    const entry = DATA.entries.find(e => e.id === 'five-dynasties-sub-cheng-dapeng')
    expect(entry?.char).toBe('城')
    expect(entry?.avoids).toBe('誠')
    expect(entry?.evidence).toBe('inferred')
    expect(entry?.wording).toBe('彭城郡王 → 大彭郡王')
    expect(entry?.sourceId).toBe('jiu-wudaishi')
  })
})
