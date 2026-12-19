import { afterEach, expect, test } from 'bun:test'
import { applyRules, currentMerges, editorialSources, mergedPhonetics, seriesHead, setCommunityRules } from '../app/lib/merged-phonetics.js'

afterEach(() => setCommunityRules([]))

const rule = (part, head, merge = true) => ({part, head, merge, source:'fixture'})

test('community decisions add merges and keep editorial pairs apart', () => {
  setCommunityRules([rule('门','門'), rule('𪜀','羅',false)])
  expect(seriesHead('门')).toBe('門')
  expect(seriesHead('𪜀')).toBe('𪜀')
  expect(seriesHead('𱺵')).toBe('羅')
  expect(currentMerges().size).toBe(mergedPhonetics.size)
})

test('a later decision on a pair wins', () => {
  expect(applyRules([rule('门','門'), rule('门','門',false)]).has('门')).toBe(false)
  expect(applyRules([rule('门','門',false), rule('门','門')]).get('门')).toBe('門')
})

test('a merged head that is itself merged resolves to the final head', () => {
  setCommunityRules([rule('閅','门'), rule('门','門')])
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
})
