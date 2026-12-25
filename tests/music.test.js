import { describe, expect, test } from 'bun:test'
import rawData from '../data/music.json' with { type: 'json' }
import glyphPaths from '../app/lib/music-glyphs.json' with { type: 'json' }
import letters from '../data/music-jianzi.json' with { type: 'json' }
import { content } from '../worker/wiki.js'
import {
  MUSIC_GROUPS,
  systemsOf,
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
import { tuningTable } from '../src/music-tunings.js'
import { placePitch } from '../src/music-pitch.js'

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
      for (const part of entry.components ?? []) expect([...part], `component of ${entry.id} opens no card`).toHaveLength(1)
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
    const signs = filterMusicEntries(dataset.entries, { system: 'nanguan' }).filter(e => e.sourceId === 'yang-2015')
    expect(signs.map(e => e.char ?? e.ids)).toEqual([
      '⿱艹工', '𦬩', '⿰乂𦬩', '⿰貝⿻日乚', '⿻日乚', '下', '⿰貝乂',
      '乂', '⿰方乂', '工', '六', '⿱罒六', '⿰貝士', '士', '一', '⿺毛一', '𪜧',
      '⿱罒𪜧', '仜', '𠆾', '仕', '𫢅', '⿰彳乂',
    ])
    expect(signs.find(e => e.char === '乂')?.pitch).toBe('1 (do)')
    expect(filterMusicEntries(dataset.entries, { system: 'gongche', query: '乂' })).toEqual([])
  })

  test('records the 39 signs of 吳世忠 with the pitches of his staff', () => {
    const signs = filterMusicEntries(dataset.entries, { system: 'nanguan', subsystem: 'quanzhou' }).filter(e => e.sourceId === 'wu-shizhong-nanyin')
    expect(signs).toHaveLength(39)
    expect(new Set(signs.map(e => e.ids ?? e.char)).size).toBe(39)
    /** @type {Map<string, string[]>} */
    const byPitch = new Map()
    for (const sign of signs) {
      const pitch = sign.pitch.split(' ')[0]
      byPitch.set(pitch, [...byPitch.get(pitch) ?? [], sign.reading])
    }
    expect([...byPitch].map(([pitch, names]) => [pitch, names.join(' ')])).toEqual([
      ['2̣', '冇工'],
      ['3̣', '冇六 冇五六'],
      ['4̣', '冇四六'],
      ['♯4̣', '倍士 貝士'],
      ['5̣', '思'],
      ['6̣', '下 三線下 母線下'],
      ['7̣', '貝乂 三線貝乂 母線貝乂'],
      ['1', '乂 三線乂 母線乂'],
      ['♯1', '全乂'],
      ['2', '工 入工 三線工'],
      ['3', '六 五空六 入六 三線六'],
      ['4', '四空六'],
      ['♯4', '倍思'],
      ['5', '思 入思'],
      ['6', '一 入一'],
      ['♭7', '毛𪜧'],
      ['7', '五𪜧 入𪜧'],
      ['1̇', '四𪜧'],
      ['2̇', '高工'],
      ['3̇', '極六'],
      ['5̇', '極思'],
      ['6̇', '極一'],
      ['7̇', '極𪜧'],
    ])
    // The reverse of Yang 2015, where 士 is the middle and 思 the low note; the table reads both 思.
    expect(signs.filter(e => e.reading === '思').map(e => e.char ?? e.ids)).toEqual(['士', '⿻日乚'])
    expect(signs.find(e => e.ids === '⿰亻⿻日乚')?.reading).toBe('極思')
  })

  test('holds the fifteen basic nanyin signs of L2/25-275 and the full forms of 思', () => {
    const signs = filterMusicEntries(dataset.entries, { system: 'nanguan', subsystem: 'quanzhou' })
      .filter(e => [e.sourceId, ...(e.refs ?? [])].includes('chan-2025-nanyin'))
    expect(signs.map(e => e.char ?? e.ids)).toEqual([
      '⿱艹工', '𦬩', '士', '下', '乂',
      '工', '六', '⿻日乚', '思', '一', '𪜧',
      '仜', '𠆾', '偲', '⿰亻⿻日乚', '𫢅', '⿰彳乂',
    ])
  })

  test('lines up the four tunings of nanguan by pitch', () => {
    const table = tuningTable(dataset.entries)
    const steps = table.pitches.map(pitch => {
      const place = placePitch(pitch)?.places[0]
      return place ? place.octave * 12 + place.step : NaN
    })
    expect(steps.every((step, i) => Number.isFinite(step) && (i === 0 || step > steps[i - 1]))).toBe(true)
    const known = new Set(dataset.sources.map(s => s.id))
    expect(known.has(table.sourceId) && known.has(table.pitchSourceId)).toBe(true)
    // 工 and 一 stand still in every tuning; 六, 思 and 乂 with their octaves move.
    /** @param {string} name */
    const pitchesOf = name => table.tunings.map(({ signs }) => table.pitches[signs.findIndex(e => (e?.char ?? e?.ids) === name)])
    expect(table.tunings.map(({ name, key, signs }) => [name, key, signs.length, signs.filter(Boolean).length])).toEqual([
      ['四空管', 'F', 22, 15], ['五六四𪜧管', 'C', 22, 15], ['五空管', 'G', 22, 15], ['倍士管', 'D', 22, 15],
    ])
    expect(pitchesOf('工')).toEqual(['2', '2', '2', '2'])
    expect(pitchesOf('一')).toEqual(['6', '6', '6', '6'])
    expect(pitchesOf('六')).toEqual(['4', '3', '3', '3'])
    expect(pitchesOf('⿻日乚')).toEqual(['5', '5', '5', '♯4'])
    expect(pitchesOf('士')).toEqual(['5̣', '5̣', '5̣', '♯4̣'])
    expect(pitchesOf('乂')).toEqual(['1', '1', '1', '7̣'])
    expect(pitchesOf('𪜧')).toEqual(['1̇', '1̇', '7', '7'])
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

  test('places 勾 of Min opera between 上 and 尺, apart from the Song and twelve-mode signs', () => {
    const core = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'core' }).map(e => e.char)
    expect(core.slice(core.indexOf('上'), core.indexOf('尺') + 1)).toEqual(['上', '勾', '尺'])
    expect(filterMusicEntries(dataset.entries, { query: '勾' }).filter(e => e.char === '勾').map(e => e.pitch)).toEqual(['♯1 (♯do)', '蕤賓', '蕤賓'])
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
    const degrees = ['1 (do)', '2 (re)', '3 (mi)', '4 (fa)', '♯4 (fi)', '5 (sol)', '6 (la)', '♭7 (te)', '7 (ti)']
    expect(guqin.map(e => e.pitch)).toEqual(['', ' +1 oct', ' +2 oct', ' +3 oct'].flatMap(octave => degrees.map(degree => degree + octave)))
    expect(guqin.map(e => e.char ?? e.ids)).toEqual([
      ...'上尺工凢凡六五一乙',
      '仩', '伬', '仜', '⿰亻凢', '𠆩', '𠆾', '伍', '𫢅', '亿',
      '𱝫', '鿈', '𢓁', '⿰彳凢', '𱝬', '𢓌', '鿉', '⿰彳一', '𢒼',
      ...'上尺工凢凡六五一乙'].map((sign, i) => (i < 27 ? sign : `⿰⿱丿彳${sign}`)))
  })

  test('records the 琴律一得 signs from 彳 up to 冫, the top two of a row sounding with the first two of the next', () => {
    const signs = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'qinlu-yide' })
    expect(signs.map(e => e.char ?? e.ids).join(' ')).toBe('㣛 ⿰彳四 𱝫 鿈 𢓁 𢓌 鿉 佮 伵 仩 伬 仜 𠆾 伍 洽 泗 𰛈 沢 江 ⿰氵六 ⿰氵五 冾 ⿰冫四 ⿰冫上 𪞚 冮 ⿰冫六 ⿰冫五')
    expect(signs.slice(0, 7).map(e => e.pitch)).toEqual(['5 (sol) −1 oct', '6 (la) −1 oct', '1 (do)', '2 (re)', '3 (mi)', '5 (sol)', '6 (la)'])
    expect(signs.find(e => e.char === '冾')?.pitch).toBe('5 (sol) +2 oct')
    expect(signs.at(-1)?.pitch).toBe('6 (la) +3 oct')
    for (const row of [0, 7, 14]) expect(signs.slice(row + 5, row + 7).map(e => e.pitch)).toEqual(signs.slice(row + 7, row + 9).map(e => e.pitch))
  })

  test('records one sign per semitone from 夾鐘 in 天聞閣琴譜', () => {
    const signs = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'twelve-modes' })
    expect(signs.map(e => e.char).join('')).toBe('一乙上勾尺丅工几凡六𲎰五𫢅亿仩𪜩伬𲐕仜儿')
    expect(signs.map(e => e.pitch).join(' ')).toBe('夾鐘 姑洗 仲呂 蕤賓 林鐘 夷則 南呂 無射 應鐘 黃鐘 (+1 oct) 大呂 (+1 oct) 太簇 (+1 oct) 夾鐘 (+1 oct) 姑洗 (+1 oct) 仲呂 (+1 oct) 蕤賓 (+1 oct) 林鐘 (+1 oct) 夷則 (+1 oct) 南呂 (+1 oct) 無射 (+1 oct)')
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

  test('records the se signs that join two pitches', () => {
    const se = filterMusicEntries(dataset.entries, { system: 'lulu', subsystem: 'se' })
    expect(se.map(e => [e.char ?? e.ids, e.components?.join(''), e.pitch])).toEqual([
      ['⿰古南', '姑南', '姑洗＋南呂'], ['僙', '仲潢', '仲呂＋黃鐘'], ['橫', '林黃', '林鐘＋黃鐘'], ['𮲬', '林太', '林鐘＋太簇'], ['⿰南太', '南太', '南呂＋太簇'],
    ])
    expect(se.map(e => codePointHex(e.char ?? ''))).toEqual(['', 'U+50D9', 'U+6A6B', 'U+2ECAC', ''])
    expect(se.map(e => e.ids)).toEqual(['⿰古南', '⿰亻黃', '⿰木黃', '⿰木太', '⿰南太'])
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

  test('the pipe names of the 笙 stand with 工尺譜, the other 雅樂 notations with 日本邦樂譜', () => {
    const sho = filterMusicEntries(dataset.entries, { system: 'gongche', subsystem: 'sho' })
    expect(sho.map(entry => entry.char).join('')).toBe('千十下乙工美一八也言七行上凢乞毛比')
    const others = filterMusicEntries(dataset.entries, { system: 'gongche' }).filter(entry => entry.subsystem !== 'sho')
    const shared = sho.filter(entry => others.some(other => other.char === entry.char))
    for (const char of '乙工一上凢') expect(shared.map(entry => entry.char)).toContain(char)
    expect(MUSIC_SUBSYSTEMS.hogaku).toEqual(['ryuteki', 'hichiriki', 'koto', 'shakuhachi'])
  })

  test('工尺譜, 工乂譜 and 俗字譜 stand under one class', () => {
    expect(MUSIC_GROUPS).toEqual(['gongche-family', 'jianzi', 'wuyin', 'lulu', 'hogaku'])
    expect(systemsOf('gongche-family')).toEqual(['gongche', 'nanguan', 'suzipu'])
    expect(systemsOf('jianzi')).toEqual(['jianzi'])
    const all = filterMusicEntries(dataset.entries, { system: 'gongche-family' })
    const parts = ['gongche', 'nanguan', 'suzipu'].map(system => filterMusicEntries(dataset.entries, { system }).length)
    expect(all.length).toBe(parts.reduce((sum, count) => sum + count, 0))
    expect(new Set(all.map(entry => entry.system)).size).toBe(3)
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
