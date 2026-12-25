import { describe, expect, test } from 'bun:test'
import rawData from '../data/music.json' with { type: 'json' }
import glyphPaths from '../app/lib/music-glyphs.json' with { type: 'json' }
import letters from '../data/music-jianzi.json' with { type: 'json' }
import { content } from '../worker/wiki.js'
import {
  MUSIC_SUBSYSTEMS,
  MUSIC_SYSTEMS,
  codePointHex,
  drawnSequences,
  countBySubsystem,
  countBySystem,
  filterMusicEntries,
  musicEntryOf,
  withJianziLetters,
  withMusicRevisions,
} from '../src/music.js'

const dataset = withJianziLetters(
  /** @type {import('../src/music.js').MusicDataset} */ (rawData),
  /** @type {import('../src/music.js').MusicEntry[]} */ (letters),
)

describe('music notation dataset', () => {
  test('every entry has a unique id, valid system/subsystem, and known source', () => {
    const ids = new Set()
    const sources = new Set(dataset.sources.map(s => s.id))
    const validSystems = new Set(MUSIC_SYSTEMS)

    for (const entry of dataset.entries) {
      expect(ids.has(entry.id), `duplicate id ${entry.id}`).toBe(false)
      ids.add(entry.id)
      expect(validSystems.has(entry.system), `invalid system ${entry.system}`).toBe(true)
      expect(
        MUSIC_SUBSYSTEMS[entry.system].includes(entry.subsystem),
        `invalid subsystem ${entry.subsystem} for ${entry.system}`,
      ).toBe(true)
      expect(sources.has(entry.sourceId), `unknown source ${entry.sourceId}`).toBe(true)
      expect(Boolean(entry.char || entry.ids), `missing char and ids on ${entry.id}`).toBe(true)
      for (const ref of entry.refs ?? []) expect(sources.has(ref), `unknown source ${ref}`).toBe(true)
      expect(entry.pitch.length).toBeGreaterThan(0)
      expect(Boolean(entry.roleZh), `one-sided description on ${entry.id}`).toBe(Boolean(entry.roleEn))
      if (entry.sourceId === 'irg-n2645') continue
      expect(entry.reading.length).toBeGreaterThan(0)
      expect(entry.roleZh.length).toBeGreaterThan(0)
    }
  })

  test('stores a drawing for every sign without a code point', () => {
    expect(Object.keys(glyphPaths).sort()).toEqual(drawnSequences(dataset.entries).sort())
    for (const path of Object.values(glyphPaths)) expect(path).toMatch(/^M/)
  })

  test('covers every notation system and every declared subsystem', () => {
    const counts = countBySystem(dataset.entries)
    for (const system of MUSIC_SYSTEMS) {
      expect(counts.get(system) ?? 0, `empty system ${system}`).toBeGreaterThan(0)
      const subCounts = countBySubsystem(dataset.entries, system)
      for (const sub of MUSIC_SUBSYSTEMS[system]) {
        expect(subCounts.get(sub) ?? 0, `empty subsystem ${system}/${sub}`).toBeGreaterThan(0)
      }
    }
  })

  test('formats BMP, CJK Ext-A, and CJK Ext-J code points accurately', () => {
    expect(codePointHex('潢')).toBe('U+6F62')
    expect(codePointHex('㣴')).toBe('U+38F4')
    expect(codePointHex('凢')).toBe('U+51E2')
    expect(codePointHex('𲐐')).toBe('U+32410')
    expect(codePointHex('𲐓')).toBe('U+32413')
    expect(codePointHex('')).toBe('')
  })

  test('records the 23 Nanguan signs of Yang 2015 fig. 1 in pitch order', () => {
    const signs = filterMusicEntries(dataset.entries, { system: 'nanguan' })
    expect(signs.map(e => e.char ?? e.ids)).toEqual([
      '⿱艹工', '𦬩', '⿰乂𦬩', '⿰貝⿻日乚', '⿻日乚', '下', '⿰貝乂',
      '乂', '⿰方乂', '工', '六', '⿱罒六', '⿰貝士', '士', '一', '⿺毛一', '𪜧',
      '⿱罒𪜧', '仜', '𠆾', '仕', '𫢅', '⿰彳乂',
    ])
    expect(signs.find(e => e.char === '乂')?.pitch).toBe('1 (do)')
    expect(filterMusicEntries(dataset.entries, { system: 'gongche', query: '乂' })).toEqual([])
  })

  test('records attested five-tone signs and Tianwenge Qinpu Ext-J ligatures', () => {
    const core = filterMusicEntries(dataset.entries, { system: 'wuyin', subsystem: 'five-tones' })
    expect(core.map(e => e.char).join('')).toBe('宮商角徵羽')

    const biangong = dataset.entries.find(e => e.id === 'wy-biangong')
    expect(biangong?.char).toBe('𲐐')
    expect(codePointHex(biangong?.char)).toBe('U+32410')
    expect(biangong?.ids).toBe('⿱亠宮')

    const bianzhi = dataset.entries.find(e => e.id === 'wy-bianzhi')
    expect(bianzhi?.char).toBe('𲐓')
    expect(codePointHex(bianzhi?.char)).toBe('U+32413')
    expect(bianzhi?.ids).toBe('⿱亠徵')

    const ligatures = filterMusicEntries(dataset.entries, { system: 'wuyin', subsystem: 'bianyin' })
      .filter(e => e.ids)
      .map(e => [e.char, e.ids, e.pitch])
    expect(ligatures).toEqual([
      ['𲐐', '⿱亠宮', '7 (ti)'],
      ['𲐓', '⿱亠徵', '♯4 (fi)'],
      ['滳', '⿰氵商', '♯2 (ri)'],
      ['𱦨', '⿰氵角', '4 (fa)'],
      ['瀓', '⿰氵徵', '♯5 (si)'],
      ['𣴆', '⿰氵羽', '♯6 (li)'],
    ])
    expect(filterMusicEntries(dataset.entries, { system: 'wuyin' })).toHaveLength(16)
  })

  test('finds 宮商字譜 by its other names', () => {
    for (const query of ['宮商譜', '宫商谱', '五音譜', '五音谱']) {
      const found = filterMusicEntries(dataset.entries, { query })
      expect(found.length, query).toBe(16)
      expect(found.every(entry => entry.system === 'wuyin'), query).toBe(true)
    }
  })

  test('records the Yuljabo signs of each octave in pitch order', () => {
    const octaves = filterMusicEntries(dataset.entries, { system: 'lulu', subsystem: 'yuljabo' })
    const octave = (/** @type {string} */ mark) => octaves.filter(e => e.pitch.endsWith(mark)).map(e => e.char ?? e.ids).join('')
    expect(octave('(+1 oct)')).toBe('潢汏汰浹㴌㳞㶋淋洟湳潕㶐')
    expect(octave('(+2 oct)')).toBe('㶂𣴘㳲㴺㵈㴢㶙㵉㴣㵜㶃㶝')
    expect(octave('(−1 oct)')).toBe('僙㐲㑀俠㑬㑖𠐭㑣侇㑲㒇㒣')
    expect(octave('(−2 oct)')).toBe('㣴㣕㣖⿰彳夾㣨㣡㣸㣩𢓡㣮㣳㣹')
  })

  test('records verified Gagaku shō and ryūteki readings and unencoded jianzi compounds', () => {
    const sen = dataset.entries.find(e => e.id === 'hg-sho-sen')
    expect(sen?.pitch).toContain('F♯6')
    const seki = dataset.entries.find(e => e.id === 'hg-ryu-seki')
    expect(seki?.reading).toContain('shaku')
    const cmp = dataset.entries.find(e => e.id === 'jz-cmp-sangou7')
    expect(cmp?.char).toBeUndefined()
    expect(cmp?.ids).toBe('⿳艹勹七')
  })

  test('records the four beat signs of 桂華曲 and the octave series of 琴學備要', () => {
    const beat = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'beat' })
    expect(beat.map(e => e.ids)).toEqual(['⿰上才', '⿰尺才', '⿰工才', '⿰六才'])
    const guqin = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'guqin' })
    expect(guqin.map(e => e.char ?? e.ids)).toEqual([
      '仩', '伬', '仜', '⿰亻凢', '𠆩', '𠆾', '伍', '𫢅', '亿',
      '𱝫', '鿈', '𢓁', '⿰彳凢', '𱝬', '𢓌', '鿉', '⿰彳一', '𢒼',
      ...'上尺工凢凡六五一乙'].map((sign, i) => (i < 18 ? sign : `⿰⿱丿彳${sign}`)))
  })

  test('records Cantonese signs with 亻 as the lower and 彳 as the upper octave', () => {
    const cantonese = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'cantonese' })
    const signs = (/** @type {string} */ kind) => cantonese.filter(e => e.id.startsWith(`gc-cant-${kind}-`)).map(e => e.char ?? e.ids)
    expect(signs('low')).toEqual(['佮', '仕', '亿', '仩', '伬', '仜', '仮'])
    expect(signs('high')).toEqual(['𢒼', '鿈', '𢓁', '𢓉', '𢓌', '鿉'])
    expect(signs('dun')).toEqual(['洽', '⿰氵士', '㲸', '𰛈', '沢', '江', '汳', '⿰氵六'])
    expect(cantonese.find(e => e.char === '仩')?.pitch).toBe('1̣ (low do)')
  })

  test('records the gazetteer signs for the lower octave of 夷則 and 應鐘', () => {
    const low = filterMusicEntries(dataset.entries, { system: 'lulu', subsystem: 'twelve-lulu' }).filter(e => e.char && e.ids)
    expect(low.map(e => [e.char?.codePointAt(0)?.toString(16), e.ids, e.pitch])).toEqual([
      ['3245a', '⿱倍夷', '倍夷則 (−1 oct)'], ['3246b', '⿱倍應', '倍應鐘 (−1 oct)'],
    ])
  })

  test('records the Kunqu low signs an octave below their letters', () => {
    const low = dataset.entries.filter(e => e.id.startsWith('gc-low-'))
    expect(low.map(e => [e.char?.codePointAt(0)?.toString(16), e.components?.join(''), e.pitch])).toEqual([
      ['2a6d7', '合', '5̤ (double-low sol)'], ['2a6d8', '四', '6̤ (double-low la)'], ['2a6d9', '一', '7̤ (double-low ti)'],
      ['2a6da', '上', '1̣ (low do)'], ['2a6db', '尺', '2̣ (low re)'], ['2a6dc', '工', '3̣ (low mi)'], ['2a6dd', '凡', '4̣ (low fa)'],
    ])
  })

  test('filters by system, subsystem, character, reading, and code point', () => {
    const kunkunshi = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'kunkunshi' })
    expect(kunkunshi.length).toBe(13)
    expect(kunkunshi.map(e => e.char).join('')).toBe('合乙老四上中尺工五六七八九')

    const byChar = filterMusicEntries(dataset.entries, { query: '㣴' })
    expect(byChar.some(e => e.id === 'll-yj-xiabei-huang')).toBe(true)

    const byHex = filterMusicEntries(dataset.entries, { query: 'U+6F62' })
    expect(byHex.some(e => e.char === '潢')).toBe(true)

    const byIds = filterMusicEntries(dataset.entries, { system: 'jianzi', query: '艹勹七' })
    expect(byIds.some(e => e.id === 'jz-cmp-sangou7')).toBe(true)

    const byExtJ = filterMusicEntries(dataset.entries, { system: 'wuyin', query: 'U+32410' })
    expect(byExtJ.some(e => e.id === 'wy-biangong')).toBe(true)
  })
})

describe('music entries kept on the wiki', () => {
  const sourceIds = new Set(dataset.sources.map(source => source.id))
  /** @type {import('../src/wiki.js').Music} */
  const record = { kind: 'music', system: 'lulu', subsystem: 'twelve-lulu', ids: '⿰彳夾', reading: 'jiá', pitch: '夾鐘',
    roleZh: '瑟譜', roleEn: '', source: '《某書》頁3' }
  /** @param {string} id @param {string} action @param {any} data */
  const head = (id, action, data) => /** @type {any} */ ({ id, rev: 1, base: 0, action, data })

  test('every shipped entry can be stored as a record and reads back the same', () => {
    const labels = new Map(dataset.sources.map(source => [source.id, source.label]))
    for (const entry of dataset.entries) {
      const { id, ...fields } = entry
      const saved = content('page:/music', `music-${id}`, /** @type {any} */ ({ ...fields, kind: 'music', source: labels.get(entry.sourceId) }))
      expect(saved, `refused ${id}`).not.toBeNull()
      expect(musicEntryOf(id, /** @type {any} */ (saved), sourceIds)).toEqual(entry)
    }
  })

  test('refuses records the page could not show', () => {
    expect(content('page:/music', 'music-x', record)).toEqual(record)
    expect(content('page:/taboo', 'music-x', record)).toBeNull()
    for (const wrong of [{ system: 'flute' }, { system: 'constructor' }, { subsystem: 'core' }, { ids: undefined }, { ids: '彳夾' }, { char: '夾鐘' },
      { pitch: ' ' }, { source: '' }, { refs: 'n4967' }, { sourceId: '../x' }, { variants: ['a b'] }, { roleZh: undefined }]) {
      expect(content('page:/music', 'music-x', /** @type {any} */ ({ ...record, ...wrong })), JSON.stringify(wrong)).toBeNull()
    }
  })

  test('refuses half a surrogate pair and takes whole ones', () => {
    for (const edit of [{ ids: '⿰木\ud800' }, { char: '\ud800' }, { char: '橫', ids: '⿰木\udc00' }, { source: '\ud800' }, { variants: ['\ud800', '\udc00'] }]) {
      expect(content('page:/music', 'music-x', { ...record, ...edit })).toBeNull()
    }
    expect(content('page:/music', 'music-x', { ...record, char: '𮲬', ids: '⿰木太' })).toMatchObject({ char: '𮲬' })
  })

  test('takes one system by name and source ids alone as references', () => {
    expect(content('page:/music', 'music-x', { ...record, system: [record.system] })).toBeNull()
    expect(content('page:/music', 'music-x', { ...record, refs: ['../x'] })).toBeNull()
  })

  test('shows the citation of a record whose source is not listed', () => {
    const saved = /** @type {any} */ (content('page:/music', 'music-x', { ...record, sourceId: 'gone', source: '《某書》頁3' }))
    expect(musicEntryOf('x', saved, new Set(['n4967']))).toMatchObject({ sourceId: '', citation: '《某書》頁3' })
  })

  test('stores each source, variant and component once', () => {
    const saved = content('page:/music', 'music-x', { ...record, sourceId: 'n4967', refs: ['n4967', 'wang2019', 'wang2019'], variants: ['仩', '仩'], components: ['南', '南'] })
    expect(saved).toMatchObject({ refs: ['wang2019'], variants: ['仩'], components: ['南'] })
    expect(content('page:/music', 'music-x', { ...record, sourceId: 'n4967', refs: ['n4967'] })).not.toHaveProperty('refs')
  })

  test('lays edits over the shipped entries, in their place', () => {
    const first = dataset.entries[0]
    const last = dataset.entries.findLastIndex(entry => entry.subsystem === 'twelve-lulu')
    const shown = withMusicRevisions(dataset, [
      head(`music-${first.id}`, 'publish', { ...record, pitch: '改' }), head('music-se-jia', 'publish', record),
      head('music-other', 'suggest', record), head(`music-${dataset.entries[1].id}`, 'remove', record), head('post-1', 'publish', { kind: 'post' }),
    ])
    expect(shown.length).toBe(dataset.entries.length + 1)
    expect(shown[0]).toMatchObject({ id: first.id, pitch: '改', sourceId: '', citation: '《某書》頁3' })
    expect(shown[1]).toEqual(dataset.entries[1])
    expect(shown[last + 1].id).toBe('se-jia')
    expect(filterMusicEntries(shown, { query: '某書' }).length).toBe(2)
  })
})
