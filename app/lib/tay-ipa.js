import { parseTayNungSyllable, tayNungToIpa, traditionReadingIpa } from '../../src/bouyei-zhuang.js'

const THOI = '˨˩˧'
const LUNG = '˩'

/** IPA of a Từ điển chữ Nôm Tày reading. The 1961 orthography has no sign for the
 * low-rising lửng tone and prints it as hỏi, so a hỏi reading gives both tones.
 * docs/materials.md cites the source.
 * @param {string} raw */
export function tayReadingIpa(raw) {
  const ipa = tayNungToIpa(raw)
  return ipa && parseTayNungSyllable(raw.trim())?.tone === 3 && ipa.endsWith(THOI) ? `${ipa}/${LUNG}` : ipa
}

/** @param {string | undefined} tradition @param {string} raw */
export const readingIpa = (tradition, raw) =>
  tradition === 'tay' || tradition === 'tyz' ? tayReadingIpa(raw) : traditionReadingIpa(tradition, raw)
