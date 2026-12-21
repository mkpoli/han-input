import { describe, expect, test } from 'bun:test'
import { LINKS, linksFor } from '../app/lib/links.js'

describe('character card links', () => {
  test('links Small Seal characters to their Glyph Atlas character page', () => {
    const sites = linksFor('\u{3D01E}')
    const glyphAtlas = sites.find(site => site.key === 'glyphatlas')
    expect(glyphAtlas?.url('\u{3D01E}')).toBe('https://glyphatlas.org/character/U+3D01E')
    expect(sites.map(site => site.key)).toEqual(['wikt-en', 'wikt-zh', 'wikt-ja', 'glyphatlas', 'unicode'])
  })

  test('links Han characters to their Glyph Atlas character page and Han dictionaries', () => {
    const sites = linksFor('字')
    const glyphAtlas = sites.find(site => site.key === 'glyphatlas')
    expect(glyphAtlas?.url('字')).toBe('https://glyphatlas.org/character/U+5B57')
    const hans = sites.find(site => site.key === 'hans')
    expect(hans?.name).toBe('簡化字譜')
    expect(hans?.deep).toBe(true)
    expect(hans?.url('字', 'zh-Hant')).toBe('https://hans.glyphatlas.org/zh-Hant/char/%E5%AD%97')
    expect(hans?.url('字', 'unknown')).toBe('https://hans.glyphatlas.org/en/char/%E5%AD%97')
    expect(sites.some(site => site.key === 'zitools')).toBe(true)
    expect(sites.some(site => site.key === 'unihan')).toBe(true)
  })

  test('includes 切韻諸本輯覽 alongside Web韻圖 for Han characters only', () => {
    const entry = LINKS.find(site => site.key === 'qieyun-shohon')
    expect(entry).toBeDefined()
    expect(entry?.name).toBe('切韻諸本輯覽')
    expect(entry?.kind).toBe('sound')
    expect(entry?.deep).toBe(false)
    expect(entry?.url('字')).toBe('https://suzukish.sakura.ne.jp/search/qieyun/index.php')

    expect(linksFor('字').some(site => site.key === 'qieyun-shohon')).toBe(true)
    expect(linksFor('あ').some(site => site.key === 'qieyun-shohon')).toBe(false)
  })

  test('keeps Nüshu off Glyph Atlas', () => {
    const sites = linksFor('\u{1B170}')
    expect(sites.some(site => site.key === 'glyphatlas')).toBe(false)
    expect(sites.map(site => site.key)).toEqual(['wikt-en', 'wikt-zh', 'wikt-ja', 'unicode'])
  })
})
