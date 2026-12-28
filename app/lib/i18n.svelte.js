// The interface's language. Every string the interface shows is a key in `messages/<locale>.json`;
// the page picks the language from `?lang=`, then the browser, and keeps the choice.
// Each language is a file of its own: only the one in use is fetched, before the app is mounted.
import { LOCALE_KEY, firstLocale } from './locale.js'

/** @typedef {import('./locale.js').Locale} Locale */

export const LOCALES = /** @type {const} */ ([
  { key: 'en', name: 'English' },
  { key: 'ja', name: '日本語' },
  { key: 'zh-Hans', name: '简体中文' },
  { key: 'zh-Hant', name: '繁體中文' },
  { key: 'ko', name: '한국어' },
])

/** @typedef {Record<string, string>} Catalogue */
/** @type {Record<Locale, () => Promise<{ default: Catalogue }>>} */
const FILES = {
  en: () => import('../../messages/en.json'),
  ja: () => import('../../messages/ja.json'),
  'zh-Hans': () => import('../../messages/zh-Hans.json'),
  'zh-Hant': () => import('../../messages/zh-Hant.json'),
  ko: () => import('../../messages/ko.json'),
}
let catalogues = $state.raw(/** @type {Partial<Record<Locale, Catalogue>>} */ ({}))
/** @type {Map<Locale, Promise<void>>} */
const pending = new Map()

/** Fetch a language once. @param {Locale} locale @returns {Promise<void>} */
export function loadLocale(locale) {
  if (catalogues[locale]) return Promise.resolve()
  let load = pending.get(locale)
  if (!load) {
    load = FILES[locale]().then(file => { catalogues = { ...catalogues, [locale]: file.default } }).finally(() => pending.delete(locale))
    pending.set(locale, load)
  }
  return load
}

const initial = firstLocale(typeof location !== 'undefined' ? new URLSearchParams(location.search).get('lang') : null,
  typeof localStorage !== 'undefined' ? localStorage.getItem(LOCALE_KEY) : null, typeof navigator !== 'undefined' ? navigator.language : 'en')

export const i18n = $state({ locale: initial })

/** The language asked for last, so a slow file does not undo a later choice. */
let asked = initial

/** Change the language once its file has come; without it the present one stays. @param {Locale} locale @returns {Promise<void>} */
export async function setLocale(locale) {
  asked = locale
  try { await loadLocale(locale) } catch { return }
  if (asked !== locale) return
  i18n.locale = locale
  try { localStorage.setItem(LOCALE_KEY, locale) } catch { /* the choice lasts this visit */ }
  if (typeof document !== 'undefined') document.documentElement.lang = locale
}

/** Fetch the language the visit starts in. When it is missing the page loads again soon, since a new version may be on its
 * way (`deploy-gap.js`). After that it gives way to English; without that too, the keys themselves are shown. */
export async function startLocale() {
  try { await loadLocale(initial) } catch {
    if (/** @type {any} */ (globalThis).hanInputGap?.()) await new Promise(() => {})
    i18n.locale = asked = 'en'
    await loadLocale('en').catch(() => {})
  }
  if (typeof document !== 'undefined') document.documentElement.lang = i18n.locale
}

/** @param {string} key @param {Record<string, string | number>} [params] */
export function t(key, params) {
  const text = catalogues[i18n.locale]?.[key] ?? key
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (whole, name) => name in params ? String(params[name]) : whole)
}

/** A key's text in every interface language, for searches that should find a name in any of them. The first call fetches
 * the other languages; a caller that is reactive runs again when they have come. @param {string} key */
export function inEveryLocale(key) {
  if (typeof document !== 'undefined') for (const locale of LOCALES) if (!catalogues[locale.key]) loadLocale(locale.key).catch(() => {})
  return [...new Set(LOCALES.flatMap(({ key: locale }) => catalogues[locale]?.[key] ?? []))]
}

/**
 * A method's name in the reader's language: its own names are mostly Chinese, so a language with no
 * name of its own reads the traditional form.
 * @param {{ en: string, zh?: string, hans?: string, ja?: string, ko?: string }} names
 */
export function nameOf(names) {
  const { locale } = i18n
  if (locale === 'en') return names.en
  if (locale === 'zh-Hans') return names.hans ?? names.zh ?? names.en
  if (locale === 'zh-Hant') return names.zh ?? names.en
  if (locale === 'ja') return names.ja ?? names.zh ?? names.en
  return names.ko ?? names.zh ?? names.en
}
