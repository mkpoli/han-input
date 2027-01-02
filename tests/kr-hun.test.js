import { describe, expect, test } from 'bun:test'
import { krHunCatalogue, krHunDialectKey, krHunDialects } from '../app/lib/kr-hun-catalogue.js'
import { catalogue as hunCatalogue } from '../app/lib/hun-catalogue.js'
import { draftLink, exportDrafts, indexHun, mergeKrHun, searchHun, validDraft } from '../app/lib/hun.js'
import { sanitizeDraft } from '../worker/hun-drafts.js'

const fixtureDoc = {
  source: { name: 'fixture', site: '', url: '', version: '', sha256: '', licence: '', licenceUrl: '', retrieved: '', note: '' },
  rows: [],
}

describe('Korean kun-reading page (/kr-hun, #839)', () => {
  test('holds all verified Korean historical and dialect kun-readings separately from /hun', () => {
    expect(krHunCatalogue.length).toBeGreaterThanOrEqual(45)
    expect(hunCatalogue.some(row => row.id.startsWith('kr-'))).toBe(false)
    for (const row of krHunCatalogue) expect(validDraft(row)).toBe(true)
    expect(krHunDialects.length).toBeGreaterThanOrEqual(7)
    for (const d of krHunDialects) expect(krHunDialectKey(d)).toMatch(/^krHun\.dialect\./)
  })

  test('keeps existing kr-* drafts portable while filtering Korean community edits out of /hun', () => {
    const sample = { ...krHunCatalogue[0], base: 0 }
    expect(sanitizeDraft(sample)?.id).toBe(sample.id)
    expect(draftLink(sample, 'https://han.mkpo.li', fixtureDoc)).toContain('#draft=')
    expect(exportDrafts([sample], fixtureDoc)?.count).toBe(1)
    const indexed = indexHun(fixtureDoc, [], [sample])
    expect(indexed.readings.some(row => row.id === sample.id)).toBe(false)
    const edited = { ...krHunCatalogue[0], reading: '고이' }
    expect(mergeKrHun([edited]).find(row => row.id === edited.id)?.reading).toBe('고이')
  })

  test('searches Korean kun-readings by character, reading, and dialect', () => {
    const dong = searchHun(krHunCatalogue, '洞', '').find(entry => entry.char === '洞')
    expect(dong?.rows.map(row => [row.dialect, row.reading])).toEqual([
      ['朝鮮中世語', '골'],
      ['朝鮮語（忠清・內陸方言）', '실／골'],
      ['朝鮮語（中部方言）', '마을／말'],
      ['朝鮮語（中部方言）', '골／굴'],
      ['朝鮮語（江原方言）', '말'],
      ['朝鮮語（南部方言）', '마실'],
      ['朝鮮語（北部方言）', '골'],
      ['朝鮮語（北部方言）', '말・몰・모울'],
      ['朝鮮語（濟州方言）', '모실・마슬'],
    ])
    expect(searchHun(krHunCatalogue, '谷', '朝鮮語（忠清・內陸方言）')[0]?.rows[0]?.reading).toBe('실')
    expect(searchHun(krHunCatalogue, '오름', '朝鮮語（濟州方言）')[0]?.char).toBe('岳')
    expect(searchHun(krHunCatalogue, '高伊', '高麗語（借字・方言）')[0]?.char).toBe('貓')
  })
})
