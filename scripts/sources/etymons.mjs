// Reads the Han etymon that a source states for a Vietnamese or Zhuang word.

/** @typedef {'vi' | 'za'} Lang */
/** @typedef {{ lang: Lang, word: string, pos?: string, text: string, forms: string[], glosses: string[] }} WiktionaryEntry */
/** @typedef {{ id: string, age: string, reference?: string }} WoldNote */
/**
 * `text` is Wiktionary's etymology section, and a row without one rests on WOLD alone. `alt` holds the
 * other written forms of the etymon, `pinghua` its readings in the Tingzi Pinghua of Nanning.
 * @typedef {{ lang: Lang, word: string, etymon: string, alt?: string, gloss: string, chars: string[], text?: string, unsettled?: true, wold?: WoldNote, pinghua?: string[] }} EtymonEntry
 */

// WOLD words whose etymon Wiktionary does not state. WOLD lists no characters, so each comes from the
// row of the ChuNomStandardization table that has the same word and the same meaning as WOLD; a
// homophone with another meaning is left out (đội 隊 "team" is the same character as "to carry on one's
// head", which is the sense taken here).
// `contested` marks the word whose Wiktionary entry denies the etymon.
/** @type {[word: string, etymon: string, chars: string[], contested?: 'contested'][]} */
export const WOLD_ONLY = [
  ['chồng', '丈', ['𨤯', '𥔧']],
  ['chú', '叔', ['咒', '蛀', '鑄']],
  ['rượu', '酒', ['𨢇']],
  ['đội', '戴', ['隊']],
  ['túi', '袋', ['襊']],
  ['trồng', '種', ['槞']],
  ['sắt', '鐵', ['瑟'], 'contested'],
  ['về', '回', ['𧗱']],
  ['bán', '販', ['半', '絆']],
  ['đủ', '足', ['𨇜']],
  ['súng', '槍', ['銃']],
]

const HAN = String.raw`\p{Script=Han}`
/** @param {string} text */
const oneHan = text => new RegExp(`^${HAN}$`, 'u').test(text)
/** @param {string} word */
export const normal = word => word.normalize('NFC').toLowerCase()

// A word of two or more characters is not an etymon here: the character has to end before a space,
// slash or punctuation. "Related to" names a wider family, so it is not read as an etymon either.
const STATED = new RegExp(
  String.raw`(?:reading of|\bfrom|\b(?:form|variety) of) (?:(?:Eastern Han|Early|Late) )?(?:Old |Middle )?Chinese (${HAN})(?: ?/ ?(${HAN}))?(?![\p{Script=Han}/／])`, 'giu')
const NOT_STATED = /\b(?:compare|cognate|cf\.|not|unlikely|unrelated|false|semantic loan|if)\b/i
const UNSETTLED = /\b(?:possib\w*|perhaps|probabl[ey]|likely|may|might|maybe|uncertain|unclear|propos\w*|posits?|theori[sz]ed|regarded|entertains)\b/i
const DISPUTED = /\b(?:reject\w*|disput\w*|controversial)\b/i

/**
 * The single-character etymons an etymology section states: the first one, and any the section offers
 * as an alternative in a sentence opening with "Or". A character named later explains another word.
 * Doubt is read from the words of the same sentence before the etymon, so doubt about a route or a
 * cognate does not count against it.
 * @param {string} text
 * @returns {{ etymon: string, simplified?: string, unsettled: boolean }[]}
 */
export function statedEtymons(text) {
  /** @type {{ etymon: string, simplified?: string, unsettled: boolean }[]} */
  const found = []
  for (const match of text.matchAll(STATED)) {
    const before = text.slice(0, match.index)
    const start = Math.max(before.lastIndexOf('. '), before.lastIndexOf('\n'), before.lastIndexOf(';')) + 1
    const sentence = before.slice(start) + match[0]
    if (NOT_STATED.test(sentence)) continue
    if (found.some(item => item.etymon === match[1])) continue
    if (found.length && !/^\s*Or\b/.test(sentence)) continue
    found.push({ etymon: match[1], ...(match[2] ? { simplified: match[2] } : {}), unsettled: UNSETTLED.test(before.slice(before.lastIndexOf('. ') + 1)) || DISPUTED.test(text) })
  }
  if (found.length > 1) for (const item of found) item.unsettled = true
  return found
}

/** Rows of a CSV file with quoted fields, keyed by the header. @param {string} text @returns {Record<string, string>[]} */
export function readCsv(text) {
  /** @type {string[][]} */
  const rows = [[]]
  for (const [, quoted, plain, end] of text.matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows[rows.length - 1].push(quoted === undefined ? plain : quoted.replaceAll('""', '"'))
    if (end !== ',') rows.push([])
  }
  const [head, ...body] = rows.filter(row => row.length > 1)
  return body.map(row => Object.fromEntries(head.map((name, index) => [name, row[index] ?? ''])))
}

const LINKS = ['kTraditionalVariant', 'kSimplifiedVariant', 'kZVariant']

/** The written forms Unihan links to a character. @param {string} text @returns {(char: string) => string} */
export function otherForms(text) {
  /** @type {Map<string, Set<string>>} */
  const forms = new Map()
  /** @param {string} code */
  const char = code => String.fromCodePoint(parseInt(code.slice(2), 16))
  for (const line of text.split('\n')) {
    const [from, field, to] = line.split('\t')
    if (!to || !LINKS.includes(field)) continue
    for (const [code] of to.matchAll(/U\+[0-9A-F]+/g)) {
      for (const [a, b] of [[char(from), char(code)], [char(code), char(from)]]) {
        if (a === b) continue
        const held = forms.get(a) ?? new Set()
        forms.set(a, held.add(b))
      }
    }
  }
  return char => [...forms.get(char) ?? []].join('')
}

/** The Vietnamese loans WOLD traces to one Chinese character. @param {string} forms @param {string} borrowings */
export function readWold(forms, borrowings) {
  const words = new Map(readCsv(forms).filter(row => row.Language_ID === 'Vietnamese').map(row => [row.ID, row]))
  return readCsv(borrowings).flatMap(row => {
    const word = words.get(row.Target_Form_ID)
    const etymon = row.Source_word.match(/\p{Script=Han}+/u)?.[0] ?? ''
    if (!word || !/Chinese/.test(row.Source_languoid) || !oneHan(etymon) || /[\s_]/.test(word.Form)) return []
    return [{ id: word.Word_ID, word: normal(word.Form), etymon, age: word.Age, reference: word.reference.trim().replace(/^Own data$/, ''), meaning: row.Source_meaning, unsettled: Number(word.Borrowed_score) < 0.75 || row.Source_certain !== 'yes' }]
  })
}

/**
 * @param {{ entries: WiktionaryEntry[], forms: string, borrowings: string, variants: string, pinghua: Map<string, string[]> }} input
 */
export function buildEtymons({ entries, forms, borrowings, variants, pinghua }) {
  const others = otherForms(variants)
  /** @param {string} a @param {string} b */
  const same = (a, b) => a === b || others(a).includes(b)
  const wold = readWold(forms, borrowings)
  /** @param {string} etymon */
  const altOf = etymon => others(etymon) ? { alt: others(etymon) } : {}
  /** @param {(typeof wold)[number]} loan @returns {WoldNote} */
  const noteOf = loan => ({ id: loan.id, age: loan.age, ...(loan.reference ? { reference: loan.reference } : {}) })
  /** @type {Map<string, EtymonEntry>} */
  const rows = new Map()
  /** @type {WiktionaryEntry[]} */
  const skipped = []
  for (const entry of entries) {
    if (/\s/.test(entry.word)) continue
    const written = entry.forms.filter(oneHan)
    if (!written.length) continue
    const stated = statedEtymons(entry.text)
    if (!stated.length) skipped.push(entry)
    for (const { etymon, simplified, unsettled } of stated) {
      const chars = written.filter(char => char !== simplified && !same(char, etymon))
      if (!chars.length) continue
      const word = entry.word.normalize('NFC')
      const key = [entry.lang, word, etymon, entry.text].join('\t')
      const held = rows.get(key)
      if (held) { held.chars = [...new Set([...held.chars, ...chars])]; continue }
      const dated = entry.lang === 'vi' ? wold.find(loan => loan.word === normal(word) && same(loan.etymon, etymon)) : undefined
      rows.set(key, {
        lang: entry.lang, word, etymon, ...altOf(etymon), gloss: entry.glosses[0] ?? '', chars: [...new Set(chars)], text: entry.text,
        ...(unsettled ? { unsettled: true } : {}),
        ...(dated ? { wold: noteOf(dated) } : {}),
        ...(entry.lang === 'za' && pinghua.has(etymon) ? { pinghua: pinghua.get(etymon) } : {}),
      })
    }
  }
  for (const [word, etymon, chars, contested] of WOLD_ONLY) {
    const loan = wold.find(item => item.word === word && item.etymon === etymon)
    if (!loan) throw new Error(`WOLD no longer derives ${word} from ${etymon}`)
    rows.set(`wold\t${word}\t${etymon}`, { lang: 'vi', word, etymon, ...altOf(etymon), gloss: loan.meaning, chars, ...(loan.unsettled || contested ? { unsettled: true } : {}), wold: noteOf(loan) })
  }
  const list = [...rows.values()].sort((a, b) => a.lang.localeCompare(b.lang) || a.word.localeCompare(b.word, 'vi') || a.etymon.localeCompare(b.etymon))
  return { entries: list, skipped }
}
