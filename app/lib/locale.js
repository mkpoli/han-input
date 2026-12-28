// The languages of the interface, and which one a visit starts in.

/** @typedef {'en' | 'ja' | 'zh-Hans' | 'zh-Hant' | 'ko'} Locale */

export const LOCALE_KEY = 'han-input:locale'

/**
 * The language asked for in the address, then the one chosen before, then the browser's. The build also writes this
 * function into the head, to fetch the language ahead, so it must not use anything from outside itself.
 * @param {string | null} asked @param {string | null} kept @param {string} browser @returns {Locale}
 */
export function firstLocale(asked, kept, browser) {
  const known = ['en', 'ja', 'zh-Hans', 'zh-Hant', 'ko']
  for (const choice of [asked, kept]) if (choice && known.includes(choice)) return /** @type {Locale} */ (choice)
  const tag = browser.toLowerCase()
  if (tag.startsWith('zh')) return /hant|tw|hk|mo/.test(tag) ? 'zh-Hant' : 'zh-Hans'
  return tag.startsWith('ja') ? 'ja' : tag.startsWith('ko') ? 'ko' : 'en'
}
