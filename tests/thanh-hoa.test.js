import { describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import districts from '../data/thanh-hoa.json' with { type: 'json' }
import { CELL, cellAt, wordGroups } from '../app/lib/thanh-hoa.js'

describe('the songs of 清化觀風', () => {
  const texts = districts.flatMap(district => [...district.songs, ...district.note ? [district.note] : []])
  test('all four districts are there, each song with its text and a translation line for line', () => {
    expect(districts.map(district => [district.han, district.songs.length])).toEqual([['如春州', 11], ['常春州', 5], ['玉勒州', 8], ['良政州', 3]])
    for (const song of texts) expect([song.id, song.zh.length]).toEqual([song.id, song.vi.length])
  })
  test('every cut named in the table is in the repository', () => {
    const cuts = [...texts.flatMap(song => [song.local, ...'gloss' in song && song.gloss ? [song.gloss] : []]), ...districts.map(district => district.sheet)]
    for (const cut of cuts) expect([cut.src, existsSync(new URL(`../app/public/thanh-hoa/${cut.src}.webp`, import.meta.url))]).toEqual([cut.src, true])
  })
  test('each word points to its own cells inside the sheet', () => {
    for (const { words, sheet } of districts) {
      const spellings = /** @type {import('../app/lib/thanh-hoa.js').Word[]} */ (words).flatMap(word => [word.local, word.gloss])
      const cells = spellings.flatMap(({ print, hand }) => [print, hand]).filter(cell => cell !== undefined)
      for (const { form, unsure, hand, handForm, handUnsure } of spellings) {
        expect(Boolean(unsure) && !form).toBe(false)
        expect(Boolean(handUnsure) && !handForm).toBe(false)
        if (handForm !== undefined) {
          expect(handForm.length).toBeGreaterThan(0)
          expect(handForm).not.toBe(form)
          expect(hand).not.toBeUndefined()
        }
      }
      expect(new Set(cells).size).toBe(cells.length)
      expect(Math.max(...cells)).toBeLessThan(sheet.w * sheet.h / CELL ** 2)
    }
  })
  test('the words stand by page in 如春州 and by song in the other districts', () => {
    expect(districts.map(({ words }) => wordGroups(/** @type {any} */ (words)).map(group => group.song ?? group.page))).toEqual([['83', '84', '85'], [1, 2, 3, 4, 5], [1, 2, 3, 4, 5, 6, 7], [1, 2]])
  })
  test('wordGroups numbers every word continuously from 1 within each district', () => {
    for (const { words } of districts) {
      const indices = wordGroups(/** @type {any} */ (words)).flatMap(group => group.words.map(word => word.index))
      expect(indices).toEqual(Array.from({ length: words.length }, (_, i) => i + 1))
    }
  })
  test('a cell is placed by row and column', () => {
    const sheet = { src: '', w: 400, h: 300 }
    expect(cellAt(sheet, 0)).toEqual({ size: '400% 300%', position: '0% 0%' })
    expect(cellAt(sheet, 7)).toEqual({ size: '400% 300%', position: '100% 50%' })
  })
})
