import { MAP, SPOTS, project } from '../scripts/sources/sawndip-map.mjs'
import { expect, test } from 'bun:test'
import places from '../data/sawndip-places.json'
import { AREAS, PLACES, SENSES, buildSawndipPlaces, initialOf, quocNgu } from '../scripts/sources/sawndip-places.mjs'
import { findSawndip, joinSawndip } from '../app/lib/sawndip.js'

const row = (Language_ID, Parameter_ID, Form) => ({ Language_ID, Parameter_ID, Form })
const eye = (rows, bouyei = [], tay = []) => buildSawndipPlaces(rows, () => undefined, bouyei, tay).find(sense => sense.word === 'da')

test('initials stop at a vowel, a nasal vowel included', () => {
  expect(['kɣau3', 'phjɔ:m2', 'ha1', 'thã2'].map(initialOf)).toEqual(['kɣ', 'phj', 'h', 'th'])
})

test('places are grouped by initial, and an initial without a phonetic gets a line of its own', () => {
  const { lines } = eye([row('837', '45_eye', 'ta1'), row('839', '45_eye', 'ta1'), row('842', '45_eye', 'ha1'), row('842', '15_bone', 'duk7')])
  expect(lines.find(line => line.at.includes('t')).readings).toEqual([['ta1', ['837', '839', 'weiya']]])
  expect(lines.find(line => line.at.includes('h'))).toEqual({ at: ['h'], readings: [['ha1', ['842']]], by: [] })
})

test('Bouyei characters follow the spelling and Tày ones the entry', () => {
  const sense = eye([row('731', '45_eye', 'lək42 ta24')], [['dal.0', '𭾚'], ['dalx.0', '大']], [{ id: 2274, chars: '𱲬', reading: 'THA', url: 'a' }, { id: 2275, chars: '他', reading: 'THA', url: 'b' }])
  expect(sense.bouyei).toEqual({ word: 'dal', said: ['lək42 ta24'], forms: ['𭾚'] })
  expect(sense.tay).toEqual([{ word: 'tha', entries: [['𱲬', 'a'], ['他', 'b']] }])
})

test('the committed file covers every judged sense', () => {
  expect(places.map(sense => sense.word)).toEqual(Object.entries(SENSES).flatMap(([word, senses]) => senses.map(() => word)))
  expect(places.every(sense => sense.lines.some(line => line.readings.length))).toBe(true)
})

test('a word with places keeps its characters', () => {
  const [entry] = joinSawndip([{ code: 'da', chars: ['他'] }], [], [places.find(sense => sense.word === 'da')])
  expect(entry.senses).toHaveLength(1)
  expect(entry.forms.map(item => item.form)).toEqual(['他'])
})

test('Bouyei and Tày characters beside the readings are found, after the characters of the word', () => {
  const rows = joinSawndip([{ code: 'da', chars: ['他'] }, { code: 'dah', chars: ['𱲬'] }], [], [places.find(sense => sense.word === 'da')])
  expect(findSawndip(rows, '𱲬').map(({ row }) => row.word)).toEqual(['dah', 'da'])
})

test('Weiya stands among the Zhuang places with the page of its source', () => {
  const sense = places.find(item => item.word === 'dai')
  expect(sense.lines.find(line => line.at.includes('t')).readings[0][1]).toContain('weiya')
  expect(sense.pages).toEqual({ weiya: 41 })
})

test('the map has a sign for each initial of a word', async () => {
  const map = await Bun.file(new URL('../app/ui/SawndipMap.svelte', import.meta.url)).text()
  const signs = new Set(map.match(/data-sign='\d'/g)).size
  expect(Math.max(...places.map(sense => sense.lines.length))).toBeLessThanOrEqual(signs)
})

test('Sino-Vietnamese keystrokes become Quốc ngữ', () => {
  expect(['phaamr', 'thoon', 'luwowng', 'lieeux', 'giowis', 'ddaij', 'gias', 'cuwur', 'truwx', 'nhaapj'].map(quocNgu)).toEqual(['phẩm', 'thôn', 'lương', 'liễu', 'giới', 'đại', 'giá', 'cửu', 'trữ', 'nhập'].map(text => text.normalize('NFC')))
})

test('every place belongs to a vernacular', () => {
  expect(Object.values(PLACES).filter(place => !AREAS[place.area])).toEqual([])
})

test('every place stands inside the map', () => {
  for (const id of [...Object.keys(PLACES), '731', '689', 'caoLan', 'giay', 'jinlong', 'haLang', 'langSon']) {
    const [x, y] = project(...SPOTS[id].at)
    expect(x > 0 && x < MAP.width && y > 0 && y < MAP.height).toBe(true)
  }
})
