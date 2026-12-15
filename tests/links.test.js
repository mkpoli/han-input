import { describe, expect, test } from 'bun:test'
import { LINKS, linksFor } from '../app/lib/links.js'

describe('character reference links', () => {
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
})
