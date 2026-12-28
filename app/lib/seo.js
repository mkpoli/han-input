// What each page says about itself outside the page: the title a tab and a search result show, the
// one-line description under it, and the address the page answers at. The worker reads this to
// answer a crawler without running the app, and the app reads it to keep the head in step when a
// reader moves between finders without a page load.

/** @typedef {'en' | 'ja' | 'zh-Hans' | 'zh-Hant' | 'ko'} SeoLocale */

export const SEO_LOCALES = /** @type {const} */ (['en', 'ja', 'zh-Hans', 'zh-Hant', 'ko'])

export const SITE = {
  name: 'Han Input',
  url: 'https://han.mkpo.li',
  image: 'https://han.mkpo.li/og.png',
}

/** A pathname as an address: one leading slash, no trailing slash, no query. @param {string} path */
export function canonicalPath(path) {
  const clean = String(path).replace(/[?#].*$/, '').replace(/^\/+|\/+$/g, '')
  return clean && clean !== 'index.html' ? `/${clean}` : '/'
}

/** Recognised interface locale tag, or null when omitted or unknown. @param {string | null | undefined} lang @returns {SeoLocale | null} */
export function localeOf(lang) {
  return lang && SEO_LOCALES.includes(/** @type {any} */ (lang)) ? /** @type {SeoLocale} */ (lang) : null
}

/** Canonical address for a path in a locale; English keeps the bare path. @param {string} path @param {string | null} [lang] */
export function localizedUrl(path, lang = null) {
  const locale = localeOf(lang)
  const base = SITE.url + canonicalPath(path)
  return locale && locale !== 'en' ? `${base}?lang=${locale}` : base
}

/** Reciprocal hreflang alternates for a page, with English as x-default. @param {string} path */
export function alternatesOf(path) {
  return [
    ...SEO_LOCALES.map(locale => ({ lang: locale, href: localizedUrl(path, locale) })),
    { lang: 'x-default', href: localizedUrl(path, 'en') },
  ]
}

/**
 * Put a page's title, description and canonical address into the document, so a reader who moves
 * between finders without a page load still sees the right tab and shares the right link.
 * @param {string} page
 * @param {string} path
 * @param {{ title: string, description: string }} text in the reader's language
 * @param {string | null} [lang]
 */
export function applySeo(page, path, text, lang = null) {
  if (typeof document === 'undefined') return
  const { title, description } = text
  const active = localeOf(lang) ?? 'en'
  const url = localizedUrl(path, active)
  document.title = title
  /** @param {string} selector @param {string} value @param {string} [attribute] */
  const set = (selector, value, attribute = 'content') => {
    const element = document.head.querySelector(selector)
    if (element) element.setAttribute(attribute, value)
  }
  set('meta[name="description"]', description)
  set('link[rel="canonical"]', url, 'href')
  for (const link of document.head.querySelectorAll('link[rel="alternate"][hreflang]')) link.remove()
  if (page !== 'notfound') {
    const anchor = document.head.querySelector('link[rel="canonical"]')
    let after = anchor
    for (const { lang: code, href } of alternatesOf(path)) {
      const link = document.createElement('link')
      link.setAttribute('rel', 'alternate')
      link.setAttribute('hreflang', code)
      link.setAttribute('href', href)
      if (after?.parentNode) { after.parentNode.insertBefore(link, after.nextSibling); after = link }
      else document.head.appendChild(link)
    }
  }
  set('meta[name="robots"]', page === 'notfound' ? 'noindex, nofollow' : 'index, follow')
  set('meta[property="og:locale"]', active)
  set('meta[property="og:title"]', title)
  set('meta[property="og:description"]', description)
  set('meta[property="og:url"]', url)
  set('meta[name="twitter:title"]', title)
  set('meta[name="twitter:description"]', description)
}
