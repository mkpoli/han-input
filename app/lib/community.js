export const COMMUNITY_LABEL = '集字淵藪｜Glyphotheca'

const GLYPH_ATLAS_LOCALES = new Set(['en', 'ja', 'zh-Hans', 'zh-Hant', 'ko', 'vi'])

/**
 * Map the app's locale to Glyph Atlas's contact page.
 * @param {string} [locale]
 */
export function communityUrl(locale = 'en') {
  const target = GLYPH_ATLAS_LOCALES.has(locale) ? locale : 'en'
  return `https://glyphatlas.org/${target}/contact`
}
