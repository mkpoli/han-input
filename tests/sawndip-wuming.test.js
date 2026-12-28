import { expect, test } from 'bun:test'
import wuming from '../data/sawndip-wuming.json'
import words from '../data/sawndip-words.json'
import { findSawndip, joinSawndip } from '../app/lib/sawndip.js'

test('each reading has a tone of the six, a page of the paper and an entry with a meaning', () => {
  const known = new Map(words.map(item => [item.word, item]))
  for (const [word, sound, tone, zh, page] of wuming) {
    expect(sound).toMatch(/^\p{L}+$/u)
    expect(tone >= 1 && tone <= 6 && page >= 293 && page <= 303 && zh.length > 0).toBe(true)
    const entry = known.get(word)
    expect([word, (entry?.zh?.length ?? 0) + (entry?.en?.length ?? 0) > 0]).toEqual([word, true])
  }
  expect(new Set(wuming.map(([word]) => word)).size).toBe(wuming.length)
})

test('tones agree with the standard spelling', () => {
  const tones = { z: 2, j: 3, x: 4, q: 5, h: 6 }
  for (const [word, , tone] of wuming) {
    if (/[ptk]$/.test(word)) expect([3, 5]).toContain(tone)
    else if (/[bdg]$/.test(word)) expect(tone).toBe(6)
    else expect([word, tone]).toEqual([word, tones[word.at(-1)] ?? 1])
  }
})

test('the reading stands beside the entry and its meaning is found', () => {
  const rows = joinSawndip([{ code: 'naengh', chars: ['𬼶'] }], [], [], wuming)
  expect(rows).toHaveLength(1)
  expect(rows[0].wuming).toEqual([{ sound: 'nɑŋ', tone: 6, zh: '坐', page: 294 }])
  expect(findSawndip(rows, '坐')).toHaveLength(1)
})
