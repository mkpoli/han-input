import { describe, expect, test } from 'bun:test'
import rawData from '../data/music.json' with { type: 'json' }
import { LU_NAMES, pitchTables, placePitch } from '../src/music-pitch.js'

const entries = /** @type {import('../src/music.js').MusicDataset} */ (rawData).entries

/** @param {string} pitch */
const at = pitch => placePitch(pitch)?.places.map(({ step, octave }) => [step, octave])

describe('music signs by pitch', () => {
  test('reads degrees with their octave', () => {
    expect(at('1 (do)')).toEqual([[0, 0]])
    expect(at('5̤ (double-low sol)')).toEqual([[7, -2]])
    expect(at('♯4̣ (fi)')).toEqual([[6, -1]])
    expect(at('1̇ (high do)')).toEqual([[0, 1]])
    expect(at('♭7 (te) +2 oct')).toEqual([[10, 2]])
    expect(at('5̣ (low sol), staccato')).toEqual([[7, -1]])
    expect(at('1 (do／re) +1 oct')).toEqual([[0, 1]])
  })

  test('reads the twelve 律, two of them where a sign stands for two', () => {
    expect(at('黃鐘 (雅樂 C / 鄉樂 E♭)')).toEqual([[0, 0]])
    expect(at('重清黃鐘 (+2 oct)')).toEqual([[0, 2]])
    expect(at('下倍應鐘 (−2 oct)')).toEqual([[11, -2]])
    expect(at('清太簇／清大呂')).toEqual([[2, 1], [1, 1]])
    expect(at('姑洗＋南呂')).toEqual([[4, 0], [9, 0]])
    expect(at('太簇 (+1 oct)／大呂')).toEqual([[2, 1], [1, 0]])
    expect(at('黃鐘／清黃鐘 (+1 oct)')).toEqual([[0, 0], [0, 1]])
    expect(at('黃鐘／黃鐘')).toEqual([[0, 0]])
  })

  test('reads note names', () => {
    expect(placePitch('F♯6 (下無)')).toEqual({ scale: 'note', places: [{ step: 6, name: 'F♯', octave: 6 }] })
  })

  test('leaves out strings, holes, techniques and modifiers', () => {
    for (const pitch of ['三弦第一柱', '第一孔', '上 + 拍', '−½ step (二變)', '泛音勾四弦', '無簧管']) {
      expect(placePitch(pitch), pitch).toBeNull()
    }
  })

  test('places every sign whose source gives a pitch', () => {
    const left = entries.filter(entry => !placePitch(entry.pitch))
    expect([...new Set(left.map(entry => `${entry.system}/${entry.subsystem}`))].sort()).toEqual([
      'gongche/beat', 'gongche/kunkunshi', 'gongche/sho', 'hogaku/hichiriki', 'hogaku/koto', 'hogaku/ryuteki',
      'jianzi/compound', 'suzipu/dunhuang', 'wuyin/register',
    ])
    expect(left.filter(entry => entry.subsystem === 'sho').map(entry => entry.char)).toEqual(['也', '毛'])
    expect(pitchTables(entries).unplaced).toBe(left.length)
  })

  test('lines notations up on one row and keeps the scales apart', () => {
    const { tables } = pitchTables(entries)
    expect(tables.map(table => table.scale)).toEqual(['degree', 'lu', 'note'])
    const [degree, lu] = tables
    const signs = (/** @type {typeof degree} */ table, /** @type {number} */ step, /** @type {string} */ column) =>
      table.rows.find(row => row.step === step)?.cells.get(column)?.map(({ entry }) => entry.char ?? entry.ids).join('')
    expect(signs(degree, 0, 'gongche/core')).toBe('𪛚上')
    expect(signs(degree, 0, 'nanguan')).toBe('乂⿱罒𪜧')
    expect(signs(degree, 0, 'wuyin')).toBe('宮')
    expect(lu.rows.map(row => row.names)).toEqual(LU_NAMES.map(name => [name]))
    expect(signs(lu, 0, 'suzipu/song-suzipu')).toBe('合六')
    expect(signs(lu, 0, 'lulu/yuljabo')).toBe('㣴僙潢㶂')
  })
})

test('a sign keeps its own note name on a row shared by two spellings', () => {
  const [first] = entries
  const { tables: [table] } = pitchTables([{ ...first, id: 'a', pitch: 'F♯5' }, { ...first, id: 'b', pitch: 'G♭5' }])
  expect(table.rows.map(row => row.names)).toEqual([['F♯', 'G♭']])
  expect([...table.rows[0].cells.values()][0].map(sign => sign.name)).toEqual(['F♯', 'G♭'])
})
