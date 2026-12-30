import { fold } from '../../src/fold.js'

/** @typedef {'bl' | 'ml' | 's' | 'tl' | 'nh-d'} DialectGroupId */
/** @typedef {'ambiguous-l' | 'dual-ngwu' | 'dual-analogy' | 'jing-ngwu' | 'nh-d-shared'} DialectCharNote */
/** @typedef {{ char?: string, ids?: string, phonetic: string, note?: DialectCharNote }} DialectChar */
/** @typedef {{ hoabinh?: string, bi?: string, sonla?: string, thanhhoa?: string }} MuongReadings */
/** @typedef {{
 *   kind: 'old' | 'old-l' | 'old-nh' | 'old-d' | 'south' | 'north' | 'standard' | 'dialect-d' | 'phongnha' | 'jing' | 'muong',
 *   label: string,
 *   reading?: string,
 *   muong?: MuongReadings,
 *   source?: string,
 *   chars?: DialectChar[],
 * }} DialectRow */
/** @typedef {{
 *   id: string,
 *   group: DialectGroupId,
 *   gloss: Record<string, string>,
 *   rows: DialectRow[],
 * }} DialectWord */
/** @typedef {{ id: DialectGroupId, formula: string }} DialectGroup */
/** @typedef {{ viet: string, wiki?: string, wikiKey?: string, survey?: string, surveyKey?: string, examples: string }} JingInitialRow */
/** @typedef {{
 *   groups: DialectGroup[],
 *   jingInitials: JingInitialRow[],
 *   words: DialectWord[],
 * }} NomDialectsTable */

/** @type {Promise<NomDialectsTable> | undefined} */
let pending

/** Lazy-loads the Nôm dialect-split comparison table. */
export const loadNomDialects = () => (pending ??= import('../../data/nom-dialects.json')
  .then(file => /** @type {NomDialectsTable} */ (/** @type {unknown} */ (file.default)))
  .catch(error => { pending = undefined; throw error }))

/** Normalizes a Latin/Vietnamese string for accent-insensitive search. @param {string} value */
const norm = value => fold(value.toLowerCase()).replace(/đ/g, 'd')

/** Collects all searchable text for one dialect word. @param {DialectWord} word */
function haystack(word) {
  const parts = [word.id, word.group, ...Object.values(word.gloss)]
  for (const row of word.rows) {
    if (row.reading) parts.push(row.reading)
    if (row.source) parts.push(row.source)
    if (row.muong) parts.push(...Object.values(row.muong))
    for (const c of row.chars ?? []) {
      if (c.char) parts.push(c.char)
      if (c.ids) parts.push(c.ids)
      parts.push(c.phonetic)
    }
  }
  return parts.join(' ')
}

/**
 * Filters dialect words by search text and optional group.
 * Matches Han characters, IDS, glosses in any locale, and Vietnamese/Middle/Jing/Mường readings.
 * @param {DialectWord[]} words
 * @param {string} text
 * @param {DialectGroupId | 'all'} [group]
 */
export function findNomDialects(words, text, group = 'all') {
  const base = group === 'all' ? words : words.filter(w => w.group === group)
  const terms = text.split(/[\s,，、;；]+/u).filter(Boolean)
  if (!terms.length) return base
  return base.filter(word => {
    const raw = haystack(word)
    const folded = norm(raw)
    return terms.some(term => (/\p{Script=Han}/u.test(term) ? raw.includes(term) : folded.includes(norm(term))))
  })
}

/** Returns all unique single Han characters referenced in a dialect word list for font preloading. @param {DialectWord[]} words */
export function dialectGlyphs(words) {
  /** @type {string[]} */
  const out = []
  for (const word of words) {
    for (const row of word.rows) {
      for (const c of row.chars ?? []) {
        if (c.char) out.push(c.char)
      }
    }
  }
  return out
}
