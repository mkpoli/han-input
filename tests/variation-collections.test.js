import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { GROUPS, NOTES, formsIn, groupCharacters } from '../src/variation-collections.js'

/** @param {string} char @returns {import('../src/variation-collections.js').Character} */
const row = char => ({ char, counts: [3, 2, 2], sequences: [
  { vs: 'E0100', in: [[0, 'CID+1']], glyph: null, path: 0 },
  { vs: 'E0103', in: [[1, 'JA1'], [2, 'MJ1']], glyph: null, path: 1 },
] })

test('each character stands in one group, and every note belongs to one of them', () => {
  const placed = GROUPS.flatMap(group => Object.keys(group.chars))
  expect(new Set(placed).size).toBe(placed.length)
  for (const char of Object.keys(NOTES)) expect(placed).toContain(char)
  for (const language of ['en', 'ja', 'ko', 'zh-Hans', 'zh-Hant']) {
    const messages = JSON.parse(readFileSync(new URL(`../messages/${language}.json`, import.meta.url), 'utf8'))
    for (const note of Object.values(NOTES)) expect(messages[`variationTopic.note.${note}`]).toBeTruthy()
    for (const id of [...GROUPS.map(group => group.id), 'other']) expect(messages[`variationTopic.group.${id}`]).toBeTruthy()
  }
})

test('shows the characters of the data, those without a group last', () => {
  const groups = groupCharacters([row('木'), row('飯'), row('逢')])
  expect(groups.map(({ id, characters }) => [id, characters.map(({ row: { char }, parts }) => [char, parts.join('')])])).toEqual([
    ['walk', [['逢', '⻌丰']]], ['two', [['飯', '飠反']]], ['other', [['木', '']]],
  ])
})

test('divides the forms by collection', () => {
  expect(formsIn(row('逢'), [0]).map(({ vs }) => vs)).toEqual(['E0100'])
  expect(formsIn(row('逢'), [1, 2]).map(({ vs }) => vs)).toEqual(['E0103'])
})
