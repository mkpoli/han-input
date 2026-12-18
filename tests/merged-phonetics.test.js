import { afterEach, expect, test } from 'bun:test'
import { applyRules, currentMerges, mergedPhonetics, seriesHead, setCommunityRules } from '../app/lib/merged-phonetics.js'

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

test('a merged head that is itself merged resolves to the final head, and a cycle stops', () => {
  setCommunityRules([rule('閅','门'), rule('门','門')])
  expect(seriesHead('閅')).toBe('門')
  setCommunityRules([rule('甲','乙'), rule('乙','甲')])
  expect(['甲','乙']).toContain(seriesHead('甲'))
})
