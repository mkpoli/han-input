// Puts syllables of Vietnamese and Zhuang in the order of rhyme, tone and initial.

/** @typedef {import('./etymons.mjs').Lang} Lang */

// Level, rising and departing tones, the upper register of each before the lower.
const VIETNAMESE_TONES = ['', '\u0300', '\u0309', '\u0303', '\u0301', '\u0323']
const ZHUANG_TONES = ['', 'z', 'j', 'x', 'q', 'h']
// Labials, dentals, sibilants and palatals, velars, glottals, as the initials of the Guangyun run. Spellings of one sound share a place.
const INITIALS = {
  vi: ['b', 'ph', 'p', 'm', 'v', 'đ', 't', 'th', 'n', 'l', 'd', 'gi', 'x', 's', 'ch', 'tr', 'r', 'nh', 'c k q', 'kh', 'g gh', 'ng ngh', 'h', ''],
  za: ['b', 'by', 'mb', 'm', 'my', 'f', 'v', 'd', 'nd', 'n', 'l', 's', 'c', 'y', 'ny', 'g k', 'gy', 'gv', 'ng', 'ngv', 'r', 'h', ''],
}
const VOWELS = [...'aăâeêioôơuưwy']
const VIETNAMESE = /^(ngh|ng|nh|ch|gh|gi|kh|ph|q(?=u)|th|tr|[bcdđghklmnprstvx])?([aăâeêioôơuưy]+)(ng|nh|ch|[cmnpt])?$/u
const ZHUANG = /^(ngv|mb|nd|ng|ny|gv|gy|by|my|[bcdfghklmnrsvy])?([aeiouw]+)(ng|[mnptkbdg])?([zjxqh])?$/u
const MARKS = /[\u0300\u0301\u0303\u0309\u0323]/gu

/** The vowels of a rhyme in one spelling: i for y (kị and kỵ, tiên and yên), oa for the ua after q, iê for the ê after gi.
 * @param {string} initial @param {string} written */
const vietnameseVowels = (initial, written) => (initial === 'q' ? written.replace(/^u(?=[aăe])/u, 'o')
  : initial === 'gi' ? written.replace(/^ê/u, 'iê') : written).replace(/^y/u, 'i')

/** The place of the vowel that carries the tone mark. @param {string} vowels @param {boolean} closed */
const bearer = (vowels, closed) => {
  const marked = Math.max(...[...'ăâêôơư'].map(vowel => vowels.lastIndexOf(vowel)))
  return marked >= 0 ? marked : closed ? vowels.length - 1 : vowels.length === 3 ? 1 : 0
}

/**
 * A syllable taken apart, or null for text that is no single syllable. `rhyme` is its rhyme with the tone (ổng, oengz); `key` sorts by rhyme, tone and initial.
 * @param {string} text @param {Lang} lang @returns {{ rhyme: string, key: number[] } | null}
 */
export function syllable(text, lang) {
  const parts = text.toLowerCase().normalize('NFD')
  const mark = lang === 'vi' ? parts.match(MARKS)?.join('') ?? '' : ''
  const match = (lang === 'vi' ? VIETNAMESE : ZHUANG).exec((lang === 'vi' ? parts.replace(MARKS, '') : parts).normalize('NFC'))
  if (!match) return null
  const [, onset = '', written, coda = '', letter = ''] = match
  const initial = lang === 'vi' && onset === 'g' && written.startsWith('i') ? 'gi' : onset
  const vowels = lang === 'vi' ? vietnameseVowels(initial, written) : written
  // Zhuang writes the two tones of a stopped syllable by its last letter: k is high, g low.
  const low = lang === 'za' ? 'bdg'.indexOf(coda || ' ') : -1
  const sound = low >= 0 ? 'ptk'[low] : coda
  const tone = lang === 'vi' ? VIETNAMESE_TONES.indexOf(mark) : low >= 0 ? 1 : ZHUANG_TONES.indexOf(letter)
  const at = INITIALS[lang].findIndex(group => group.split(' ').includes(initial))
  if (tone < 0 || at < 0) return null
  const order = ['', 'm', 'n', 'nh', 'ng', 'p', 't', 'ch', 'c', 'k'].indexOf(sound)
  const letters = [...vowels]
  if (mark) letters[bearer(vowels, !!coda)] += mark
  return {
    rhyme: (letters.join('') + coda + letter).normalize('NFC'),
    key: [...[0, 1, 2].map(i => VOWELS.indexOf([...vowels][i]) + 1), order, tone, at],
  }
}

/** Text that is no syllable comes last. @param {string} a @param {string} b @param {Lang} lang */
export function compareSyllables(a, b, lang) {
  const [x, y] = [syllable(a, lang)?.key, syllable(b, lang)?.key]
  if (!x || !y) return Number(!x) - Number(!y)
  return x.map((value, i) => value - y[i]).find(Boolean) ?? 0
}
