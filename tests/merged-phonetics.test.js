import { afterEach, expect, test } from 'bun:test'
import { applyRules, currentMerges, editorialSources, mergedPhonetics, seriesHead, setCommunityRules } from '../app/lib/merged-phonetics.js'
import { deriveSimplifiedPhonetics } from '../scripts/build_simplified_phonetics.mjs'

afterEach(() => setCommunityRules([]))

const rule = (part, head, merge = true) => ({part, head, merge, source:'fixture'})

test('community decisions add merges and keep editorial pairs apart', () => {
  setCommunityRules([rule('罗','羅'), rule('𪜀','羅',false)])
  expect(seriesHead('罗')).toBe('羅')
  expect(seriesHead('𪜀')).toBe('𪜀')
  expect(seriesHead('𱺵')).toBe('羅')
  expect(currentMerges().size).toBe(mergedPhonetics.size)
})

test('simplified phonetic components merge into their Unihan traditional head by default', () => {
  expect(seriesHead('车')).toBe('車')
  expect(seriesHead('见')).toBe('見')
  expect(seriesHead('门')).toBe('門')
  // Independent characters that list themselves as a traditional variant stay separate.
  expect(seriesHead('云')).toBe('云')
  expect(seriesHead('干')).toBe('干')
  expect(seriesHead('里')).toBe('里')
  // A community keep-apart decision can override an automatic simplified merge.
  setCommunityRules([rule('车','車',false)])
  expect(seriesHead('车')).toBe('车')
})

test('deriveSimplifiedPhonetics excludes self-standing forms and ambiguous multi-head forms', () => {
  const parts = new Set(['车','車','云','雲','发','發','为','為','爲','巩'])
  const kTrad = new Map([
    ['车', 'U+8ECA'],
    ['云', 'U+4E91 U+96F2'],
    ['发', 'U+767C U+9AEE'],
    ['为', 'U+70BA U+7232'],
    ['巩', 'U+978F'],
  ])
  expect(deriveSimplifiedPhonetics(parts, kTrad)).toEqual([
    ['发', '發'],
    ['车', '車'],
  ])
})

test('a later decision on a pair wins', () => {
  expect(applyRules([rule('罗','羅'), rule('罗','羅',false)]).has('罗')).toBe(false)
  expect(applyRules([rule('罗','羅',false), rule('罗','羅')]).get('罗')).toBe('羅')
})

test('a merged head that is itself merged resolves to the final head', () => {
  setCommunityRules([rule('閅','门')])
  expect(seriesHead('閅')).toBe('門')
})

test('a merge that would close a loop is set aside, so every member keeps one head', () => {
  setCommunityRules([rule('甲','乙'), rule('乙','甲')])
  expect([seriesHead('甲'), seriesHead('乙')]).toEqual(['乙','乙'])
  setCommunityRules([rule('甲','乙'), rule('乙','丙'), rule('丙','乙')])
  expect(['甲','乙','丙'].map(seriesHead)).toEqual(['丙','丙','丙'])
  setCommunityRules([rule('羅','𪜀')])
  expect(['𪜀','𱺵','羅'].map(seriesHead)).toEqual(['羅','羅','羅'])
  setCommunityRules([rule('𪜀','羅',false), rule('羅','𪜀')])
  expect(['𪜀','𱺵','羅'].map(seriesHead)).toEqual(['𪜀','𪜀','𪜀'])
  setCommunityRules([rule('甲','乙'), rule('乙','丙'), rule('乙','甲')])
  expect(new Set(['甲','乙','丙'].map(seriesHead)).size).toBe(1)
  setCommunityRules([rule('羅','𪜀'), rule('𪜀','羅',false)])
  expect(['𪜀','𱺵','羅'].map(seriesHead)).toEqual(['𪜀','𪜀','𪜀'])
  setCommunityRules([])
})

test('each editorial pair cites the request it came from', () => {
  expect([...mergedPhonetics.keys()].every(part => editorialSources.get(part)?.startsWith('NGWU YOH'))).toBe(true)
  expect(editorialSources.get('対')).toMatch(/2026-12-19$/)
  expect(editorialSources.get('𪟽')).toMatch(/2026-12-18$/)
  expect(editorialSources.get('车')).toMatch(/Unihan 18\.0\.0 kTraditionalVariant$/)
})
