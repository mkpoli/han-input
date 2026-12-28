// The title and description of each page in every language, for the worker to write into the head. The app has them in
// the reader's language already, so it does not load this file.
import en from '../../messages/en.json' with { type: 'json' }
import ja from '../../messages/ja.json' with { type: 'json' }
import zhHans from '../../messages/zh-Hans.json' with { type: 'json' }
import zhHant from '../../messages/zh-Hant.json' with { type: 'json' }
import ko from '../../messages/ko.json' with { type: 'json' }
import { localeOf, localizedUrl } from './seo.js'
import { pageMetadata } from './title.js'

/** @type {Record<import('./seo.js').SeoLocale, Record<string, string>>} */
const CATALOGUES = { en, ja, 'zh-Hans': zhHans, 'zh-Hant': zhHant, ko }

/** The title and description for a page in a given locale (English by default). @param {string} page @param {string | null} [lang] */
export function localizedSeo(page, lang = null) {
  const locale = localeOf(lang) ?? 'en'
  const messages = CATALOGUES[locale]
  const { title, description } = pageMetadata(page)
  const appName = messages['app.name'] ?? CATALOGUES.en['app.name']
  const pageTitle = messages[title] ?? CATALOGUES.en[title]
  return {
    title: title === 'find.seoTitle' ? `${appName} — ${pageTitle}` : `${pageTitle} — ${appName}`,
    description: messages[description] ?? CATALOGUES.en[description],
  }
}

/** The English title and description a crawler that runs no script reads. @param {string} page */
export function englishSeo(page) {
  return localizedSeo(page, 'en')
}

/** The title, description, canonical address and locale of a page. @param {string} page @param {string} [path] @param {string | null} [lang] */
export function seoOf(page, path = page ? `/${page}` : '/', lang = null) {
  const locale = localeOf(lang) ?? 'en'
  return { ...localizedSeo(page, locale), url: localizedUrl(path, locale), locale }
}
