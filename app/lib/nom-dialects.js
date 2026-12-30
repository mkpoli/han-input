import { fold } from '../../src/fold.js'
import { hasIdsOperator, matchesIdsText, splitNomMark } from './ids-query.js'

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
 * @param {import('./ids-query.js').IdsMatchMap} [idsMatches]
 */
export function findNomDialects(words, text, group = 'all', idsMatches = new Map()) {
  const base = group === 'all' ? words : words.filter(w => w.group === group)
  const terms = text.split(/[\s,，、;；]+/u).filter(Boolean)
  if (!terms.length) return base
  return base.filter(word => {
    const raw = haystack(word)
    const folded = norm(raw)
    return terms.some(term => {
      if (hasIdsOperator(term)) {
        const { base } = splitNomMark(term)
        if (word.rows.some(row => (row.chars ?? []).some(c => Boolean(c.ids && matchesIdsText(c.ids, base))))) return true
        const resolved = idsMatches.get(base)
        if (!resolved) return false
        return word.rows.some(row => (row.chars ?? []).some(c => Boolean(c.char && (resolved.described.has(c.char) || resolved.contains.has(c.char)))))
      }
      return /\p{Script=Han}/u.test(term) ? raw.includes(term) : folded.includes(norm(term))
    })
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

/**
 * A single plotted point on the dialect-split map for one word.
 * @typedef {{
 *   spotId: 'north' | 'south' | 'jing' | 'phongnha' | 'hoabinh' | 'bi' | 'sonla' | 'thanhhoa' | 'northCentral' | 'central',
 *   kind: 'north' | 'south' | 'jing' | 'phongnha' | 'muong' | 'dialect-d',
 *   reading: string,
 *   source?: string,
 * }} DialectMapPoint
 */

/** Shortens parenthetical glosses for crisp SVG map labels while keeping IPA/readings intact. @param {string} text */
const compactReading = text => text.replace(/（[^）]*）/g, '').split('；')[0].trim()

/**
 * Derives geographic plot points for one dialect word from its attested rows.
 * Only rows with an attested reading (or Mường site reading) are plotted.
 * @param {DialectWord} word
 * @returns {DialectMapPoint[]}
 */
export function mapPointsOf(word) {
  /** @type {DialectMapPoint[]} */
  const points = []
  for (const row of word.rows) {
    if (row.kind === 'north' && row.reading) {
      points.push({ spotId: 'north', kind: 'north', reading: compactReading(row.reading), source: row.source })
    } else if (row.kind === 'south' && row.reading) {
      points.push({ spotId: 'south', kind: 'south', reading: compactReading(row.reading), source: row.source })
    } else if (row.kind === 'jing' && row.reading) {
      points.push({ spotId: 'jing', kind: 'jing', reading: compactReading(row.reading), source: row.source })
    } else if (row.kind === 'phongnha' && row.reading) {
      points.push({ spotId: 'phongnha', kind: 'phongnha', reading: compactReading(row.reading), source: row.source })
    } else if (row.kind === 'dialect-d' && row.reading) {
      const spotId = row.source?.includes('中北') ? 'northCentral' : 'central'
      points.push({ spotId, kind: 'dialect-d', reading: compactReading(row.reading), source: row.source })
    } else if (row.kind === 'muong' && row.muong) {
      for (const site of /** @type {const} */ (['hoabinh', 'bi', 'sonla', 'thanhhoa'])) {
        const val = row.muong[site]
        if (val) points.push({ spotId: site, kind: 'muong', reading: compactReading(val), source: row.source })
      }
    }
  }
  return points
}
