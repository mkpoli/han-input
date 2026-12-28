import { describe, expect, test } from 'bun:test'
import { withCuratedRoles, curatedRoles } from '../app/lib/curated-roles.js'
import { seriesHead } from '../app/lib/merged-phonetics.js'
import { setCommunityHierarchy } from '../app/lib/phonetic-hierarchy.js'
import { replacePhonetic, roleGroups, unicodeCandidates } from '../app/lib/roles.js'
import { TWO_PHONETICS, twoPhoneticComposition, twoPhonetics, withTwoPhonetics } from '../app/lib/two-phonetics.js'

const built = [
  ['啎','午','吾','makemeahanzi','⿰午吾','cmn','wǔ'],
  ['悟','忄','吾','makemeahanzi','⿰忄吾','cmn','wù'],
]
const rows = withTwoPhonetics(withCuratedRoles(built))
/** @param {string} part */
const members = part => roleGroups(unicodeCandidates(rows, []), [{ role:'phonetic', part }], 'all', { byCharacter:true })
  .series.flatMap(g => g.buckets.flatMap(b => [...b.members].map(([char, m]) => /** @type {const} */ ([char, m]))))

describe('characters with two phonetics', () => {
  test('stand in both series, each naming the other', () => {
    for (const { char, phonetics:[a, b] } of twoPhonetics) {
      expect(new Map(members(a)).get(char)?.others).toEqual([seriesHead(b)])
      expect(new Map(members(b)).get(char)?.others).toEqual([seriesHead(a)])
    }
  })

  test('leave characters with one phonetic unmarked', () => {
    expect(new Map(members('吾')).get('悟')?.others).toEqual([])
  })

  test('are found by either phonetic and by nothing else', () => {
    /** @param {string} part @param {'phonetic'|'semantic'} [role] */
    const found = (part, role = 'phonetic') => unicodeCandidates(rows, [{ role, part }]).map(e => e.mappedChar)
    expect(found('午')).toContain('啎')
    expect(found('吾')).toEqual(['啎','悟'])
    expect(found('午', 'semantic')).not.toContain('啎')
    expect(found('韭', 'semantic')).toContain('䪢')
    // A part can carry both the meaning and the sound.
    expect(found('子', 'semantic')).toContain('孳')
    expect(found('子')).toContain('孳')
  })

  test('replace the built row once', () => {
    expect(rows.filter(row => row[0] === '啎')).toHaveLength(1)
    expect(rows.filter(row => row[0] === '竊')).toHaveLength(1)
  })

  test('name a source, and mark the uncertain one', () => {
    for (const { char, phonetics, source } of twoPhonetics) {
      const composition = twoPhoneticComposition(char)
      expect(composition?.evidence).toBe(TWO_PHONETICS)
      expect(composition?.match).toBe(source)
      expect(new Set(phonetics.map(seriesHead)).size).toBe(2)
      expect(composition?.parts.every(p => p.inferred)).toBe(char === '㠱')
    }
    expect(twoPhoneticComposition('海')).toBeUndefined()
  })

  test('do not repeat a curated analysis', () => {
    const curated = new Set(curatedRoles.map(row => row[0]))
    expect(twoPhonetics.filter(row => curated.has(row.char))).toEqual([])
  })

  test('keep the note whichever record of a character comes first', () => {
    const [one] = unicodeCandidates([['靜','爭','青','makemeahanzi','⿰青爭','cmn','jìng']], [])
    const two = { ...one, id:9, composition:{ ...one.composition, parts:['青','爭'].map(part => ({ part, role:/** @type {const} */ ('phonetic'), label:'phonetic', note:'', inferred:false })) } }
    for (const entries of [[one, two], [two, one]]) {
      const [group] = roleGroups(entries, [{ role:'phonetic', part:'青' }], 'all', { byCharacter:true }).series
      expect(group.buckets[0].members.get('靜')?.others).toEqual(['爭'])
    }
  })

  test('find a character by the phonetic a reader linked it to', () => {
    setCommunityHierarchy([{ part:'悟', parent:'午', link:true, source:'', note:'' }])
    try {
      expect(unicodeCandidates(rows, [{ role:'phonetic', part:'午' }]).map(e => e.mappedChar)).toEqual(['啎','悟'])
      for (const parts of [['吾','午'],['午','吾']]) {
        expect(unicodeCandidates(rows, parts.map(part => ({ role:/** @type {const} */ ('phonetic'), part }))).map(e => e.mappedChar)).toEqual(['啎','悟'])
      }
    } finally { setCommunityHierarchy([]) }
    expect(unicodeCandidates(rows, [{ role:'phonetic', part:'午' }]).map(e => e.mappedChar)).toEqual(['啎'])
  })

  test('a reader link without a source gives no note on either side', () => {
    setCommunityHierarchy([{ part:'悟', parent:'午', link:true, source:'', note:'' }])
    try {
      for (const part of ['吾','午']) {
        const clue = { role:/** @type {const} */ ('phonetic'), part }
        const [group] = roleGroups(unicodeCandidates(rows, [clue]), [clue], 'all', { byCharacter:true }).series
        expect(group.buckets.flatMap(bucket => [...bucket.members]).find(([char]) => char === '悟')?.[1].others).toEqual([])
        expect(group.buckets.flatMap(bucket => [...bucket.members]).find(([char]) => char === '啎')?.[1].others).toHaveLength(1)
      }
    } finally { setCommunityHierarchy([]) }
  })

  test('link to the other series in place of the current one', () => {
    expect(replacePhonetic('聲旁:午', '吾', 'zh-Hant')).toBe('聲旁:吾')
    expect(replacePhonetic('all phonophore:午 levels:2', '吾', 'en')).toBe('all levels:2 phonophore:吾')
  })
})
