import { describe, expect, test } from 'bun:test'
import { COMMUNITY_LABEL, communityUrl } from '../app/lib/community.js'

describe('communityUrl', () => {
  test('maps every supported Glyph Atlas locale', () => {
    for (const locale of ['en', 'ja', 'zh-Hans', 'zh-Hant', 'ko', 'vi']) {
      expect(communityUrl(locale)).toBe(`https://glyphatlas.org/${locale}/contact`)
    }
  })

  test('defaults unsupported or missing locales to en', () => {
    expect(communityUrl()).toBe('https://glyphatlas.org/en/contact')
    expect(communityUrl('fr')).toBe('https://glyphatlas.org/en/contact')
    expect(communityUrl('')).toBe('https://glyphatlas.org/en/contact')
  })

  test('exports the community label', () => {
    expect(COMMUNITY_LABEL).toBe('集字淵藪｜Glyphotheca')
  })
})
