import { describe, expect, test } from 'bun:test'
import { pageMetadata } from '../app/lib/title.js'
import en from '../messages/en.json' with { type: 'json' }
import ja from '../messages/ja.json' with { type: 'json' }
import zhHans from '../messages/zh-Hans.json' with { type: 'json' }
import zhHant from '../messages/zh-Hant.json' with { type: 'json' }
import ko from '../messages/ko.json' with { type: 'json' }

const CATALOGUES = { en, ja, 'zh-Hans': zhHans, 'zh-Hant': zhHant, ko }

describe('page metadata', () => {
  test('gives every top-level route its own title and description', () => {
    expect(pageMetadata('')).toEqual({ title: 'find.seoTitle', description: 'find.seo' })
    expect(pageMetadata('methods')).toEqual({ title: 'methods.title', description: 'methods.seo' })
    expect(pageMetadata('readings')).toEqual({ title: 'readings.title', description: 'readings.seo' })
    expect(pageMetadata('series')).toEqual({ title: 'roles.series', description: 'series.seo' })
    expect(pageMetadata('rhymes')).toEqual({ title: 'rhymes.title', description: 'rhymes.seo' })
    expect(pageMetadata('dictionaries')).toEqual({ title: 'dictionaries.title', description: 'dictionaries.seo' })
    expect(pageMetadata('traditions')).toEqual({ title: 'traditions.title', description: 'traditions.proposalNote' })
    expect(pageMetadata('seal')).toEqual({ title: 'seal.title', description: 'seal.seo' })
    expect(pageMetadata('music')).toEqual({ title: 'music.title', description: 'music.seo' })
    expect(pageMetadata('radicals')).toEqual({ title: 'radicals.title', description: 'radicals.seo' })
    expect(pageMetadata('convert')).toEqual({ title: 'convert.title', description: 'convert.seo' })
    expect(pageMetadata('composition')).toEqual({ title: 'composition.title', description: 'composition.seo' })
    expect(pageMetadata('bouyei-zhuang')).toEqual({ title: 'bouyeiZhuang.title', description: 'bouyeiZhuang.seo' })
    expect(pageMetadata('hun')).toEqual({ title: 'hun.title', description: 'hun.seo' })
    expect(pageMetadata('etymons')).toEqual({ title: 'etymons.title', description: 'etymons.seo' })
    expect(pageMetadata('sawndip')).toEqual({ title: 'sawndip.title', description: 'sawndip.seo' })
    expect(pageMetadata('nom')).toEqual({ title: 'nom.title', description: 'nom.seo' })
    expect(pageMetadata('about')).toEqual({ title: 'about.title', description: 'about.seo' })
    expect(pageMetadata('notfound')).toEqual({ title: 'notfound.title', description: 'notfound.intro' })
  })
  test('borrows the page a detail route belongs to', () => {
    expect(pageMetadata('m')).toEqual(pageMetadata('methods'))
    expect(pageMetadata('v')).toEqual(pageMetadata('readings'))
  })
  test('falls back to the finder for an unknown route', () => {
    expect(pageMetadata('nope')).toEqual(pageMetadata(''))
  })
})

describe('catalogues', () => {
  test('holds every title and description key in every language', () => {
    for (const page of ['', 'methods', 'readings', 'series', 'rhymes', 'dictionaries', 'shiwen', 'traditions', 'seal', 'taboo', 'music', 'units', 'peoples', 'radicals', 'dialects', 'hun', 'convert', 'composition', 'bouyei-zhuang', 'about', 'notfound', 'm', 'v']) {
      const { title, description } = pageMetadata(page)
      for (const [locale, catalogue] of Object.entries(CATALOGUES)) {
        expect(title in catalogue, `${locale} ${title}`).toBe(true)
        expect(description in catalogue, `${locale} ${description}`).toBe(true)
      }
    }
  })
})
