// Reads the Han etymon that a source states for a Vietnamese or Zhuang word.

import { compareSyllables, syllable } from './syllable-order.mjs'

/** @typedef {'vi' | 'za'} Lang */
/** @typedef {{ lang: Lang, word: string, pos?: string, text: string, forms: string[], glosses: string[] }} WiktionaryEntry */
/** @typedef {{ id: string, age: string, reference?: string }} WoldNote */
/** @typedef {'dingdeng' | 'ziyou'} ProposalId the articles in PROPOSAL_SOURCES of app/lib/etymons.js */
/**
 * `text` is Wiktionary's etymology section, and a row without one rests on WOLD alone. `alt` holds the
 * other written forms of the etymon, `pinghua` its readings in the Tingzi Pinghua of Nanning,
 * `rare` set when the table may have derived them from Middle Chinese. `proposals` names the articles whose
 * author proposes the etymon. `sv` holds the Sino-Vietnamese readings that the etymology section gives for the etymon, and
 * `rhyme` is the rhyme and tone of the word, see `syllable-order.mjs`.
 * @typedef {{ lang: Lang, word: string, etymon: string, alt?: string, gloss: string, chars: string[], text?: string, unsettled?: true, wold?: WoldNote, pinghua?: string[], rare?: true, proposals?: ProposalId[], sv?: string[], rhyme?: string }} EtymonEntry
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

// Words of one meaning for which WOLD names another etymon than Wiktionary. Both are listed.
/** @type {[word: string, wold: string, wiktionary: string][]} */
export const RIVALS = [
  ['chị', '姐', '姊'],
  ['gói', '寡', '裹'],
  ['tha', '舍', '赦'],
  ['thấy', '睇', '視'],
]

// Etymons two authors propose for characters of 《古壯字字典》, each in an article of their own. Only words
// whose 本字 the author names are taken. The character is the headword the article shows, the gloss is ours.
/** @type {[by: ProposalId, word: string, etymon: string, char: string, gloss: string][]} */
export const PROPOSED = [
  ['dingdeng', 'aep', '壓', '𱒔', 'to press; to force'],
  ['dingdeng', 'ai', '挨', '𬂼', 'to lean on'],
  ['dingdeng', 'an', '鞍', '𮪂', 'saddle'],
  ['dingdeng', 'baed', '佛', '𭀯', 'Buddha; shrine'],
  ['dingdeng', 'baeg', '蔔', '𰱿', 'radish'],
  ['dingdeng', 'baen', '分', '𭠓', 'to divide'],
  ['dingdeng', 'baengh', '憑', '倗', 'to rely on'],
  ['dingdeng', 'baet', '拂', '𰓖', 'to brush off; to pat'],
  ['dingdeng', 'baeu', '怉', '\u{32E8A}', 'to hold in the arms'],
  ['dingdeng', 'baex', '蔽', '𮮚', 'to block the light'],
  ['dingdeng', 'laih', '賴', '𪢐', 'to rely on; to accuse falsely'],
  ['ziyou', 'bauq', '抱', '㚿', 'to mate (of birds), in sauqbauq'],
  ['ziyou', 'baz', '婆', '妑', 'wife'],
  ['ziyou', 'bei', '碑', '𥑜', 'stele'],
  ['ziyou', 'beuq', '豹', '𰡜', 'leopard'],
  ['ziyou', 'bex', '憊', '𨀈', 'tired'],
  ['ziyou', 'bien', '翻', '篇', 'to turn (pages)'],
  ['ziyou', 'bienq', '變', '𱭝', 'to change'],
  ['ziyou', 'bik', '碧', '浜', 'blue'],
  ['ziyou', 'bingz', '瓶', '砰', 'bottle'],
  ['ziyou', 'biz', '肥', '𰮿', 'fat'],
  ['ziyou', 'biz', '髀', '䏢', 'thigh, in habiz'],
  ['ziyou', 'boeg', '膊', '𦘱', 'arm, in boeggen'],
  ['ziyou', 'boek', '撲', '𭻣', 'to turn over; to capsize'],
]

// Entries read by eye whose section does not give the etymon the pattern finds. The dump files the tree
// chay under the section of chay 齋 "vegetarian", and the section of rát ends by calling 烈 unlikely.
/** @type {{ word: string, pos: string, gloss: RegExp }[]} */
const MISFILED = [
  { word: 'chay', pos: 'noun', gloss: /Artocarpus/ },
  { word: 'rát', pos: 'adj', gloss: /./ },
]

const HAN = String.raw`\p{Script=Han}`
/** @param {string} text */
const oneHan = text => new RegExp(`^${HAN}$`, 'u').test(text)
/** @param {string} word */
export const normal = word => word.normalize('NFC').toLowerCase()

// A word of two or more characters is not an etymon here: the character has to end before a space,
// slash or punctuation. "Related to" names a wider family, so it is not read as an etymon either.
const STATED = new RegExp(
  String.raw`(?:reading of|\bfrom|\b(?:form|variety) of) (?:(?:Eastern Han|Early|Late) )?(?:Old |Middle )?Chinese (${HAN})(?: ?/ ?(${HAN}))?(?![\p{Script=Han}/／])(?:(?: \([^()]*(?:\([^()]*\)[^()]*)*\))* or (${HAN})(?!\p{Script=Han}))?`, 'giu')
const NOT_STATED = /\b(?:compare|cognate|cf\.|not|unlikely|unrelated|false|semantic loan|equivalent to|otherwise|if)\b/i
const UNSETTLED = /\b(?:possib\w*|perhaps|probabl[ey]|likely|may|might|maybe|uncertain|unclear|propos\w*|posits?|theori[sz]ed|regarded|entertains|considers|according to|debated)\b/i
const DISPUTED = /\b(?:reject\w*|disput\w*|debated|controversial)\b/i

/** Where the sentence holding an index starts; the full stop of an initial ("V. biết") does not end one. @param {string} before */
const sentenceStart = before => Math.max(0, ...[...before.matchAll(/(?<!\b\p{Lu})\. /gu)].map(({ index }) => index + 1))
/** Without the quoted meanings, whose words say nothing about the etymology. @param {string} text */
const unglossed = text => text.replace(/“[^”]*”/g, '')

/**
 * The single-character etymons an etymology section states: the first one, and any the section offers
 * as an alternative, after "or" or in a sentence opening with "Or". A character named later explains
 * another word. `second` is the character after a slash: a simplified form, or another alternative.
 * Doubt is read from the words of the same sentence before the etymon, so doubt about a route or a
 * cognate does not count against it.
 * @param {string} text
 * @returns {{ etymon: string, second?: string, unsettled: boolean }[]}
 */
export function statedEtymons(text) {
  /** @type {{ etymon: string, second?: string, unsettled: boolean }[]} */
  const found = []
  for (const match of text.matchAll(STATED)) {
    const before = text.slice(0, match.index)
    const start = Math.max(sentenceStart(before) - 1, before.lastIndexOf('\n'), before.lastIndexOf(';')) + 1
    const sentence = before.slice(start) + match[0]
    if (NOT_STATED.test(sentence)) continue
    if (found.some(item => item.etymon === match[1])) continue
    if (found.length && !/^\s*Or\b/.test(sentence)) continue
    found.push({ etymon: match[1], ...(match[2] ? { second: match[2] } : {}), unsettled: UNSETTLED.test(unglossed(before.slice(sentenceStart(before)))) || DISPUTED.test(unglossed(text)) })
    if (match[3]) found.push({ etymon: match[3], unsettled: true })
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

/**
 * The Vietnamese loans WOLD traces to one Chinese character, less those it sees no evidence for.
 * @param {string} forms @param {string} borrowings @param {string} meanings
 */
export function readWold(forms, borrowings, meanings) {
  const names = new Map(readCsv(meanings).map(row => [row.ID, row.Name]))
  const words = new Map(readCsv(forms).filter(row => row.Language_ID === 'Vietnamese').map(row => [row.ID, row]))
  return readCsv(borrowings).flatMap(row => {
    const word = words.get(row.Target_Form_ID)
    const etymon = row.Source_word.match(/\p{Script=Han}+/u)?.[0] ?? ''
    if (!word || !/Chinese/.test(row.Source_languoid) || !oneHan(etymon) || /[\s_]/.test(word.Form) || !Number(word.Borrowed_score)) return []
    return [{ id: word.Word_ID, word: normal(word.Form), etymon, age: word.Age, reference: word.reference.trim().replace(/^Own data$/, ''), meaning: names.get(word.Parameter_ID) ?? '', unsettled: Number(word.Borrowed_score) < 0.75 || row.Source_certain !== 'yes' }]
  })
}

/** The Sino-Vietnamese readings that the etymology section gives for the etymon, as in 風 ("wind", SV: *phong*),
 * 辮/編 (SV: *biện*) or 示 (*thị*, "altar").
 * @param {EtymonEntry} row @returns {string[]} */
export function sinoVietnamese({ word, etymon, alt = '', text = '' }) {
  if (new RegExp(`^Sino-Vietnamese word from ${etymon}`, 'u').test(text)) return [word]
  for (const { 1: given, index } of text.matchAll(/SV:?\s*([^);”]+)/gu)) {
    const named = text.slice(0, index).match(/\p{Script=Han}(?:\/\p{Script=Han})*/gu)?.at(-1) ?? ''
    if (![...etymon + alt].some(char => named.includes(char))) continue
    const readings = given.split(/[,/]| or /u).map(part => part.trim()).filter(part => syllable(part, 'vi'))
    if (readings.length) return readings
  }
  const bare = new RegExp(`${etymon} \\((\\p{Script=Latin}[\\p{Script=Latin}\\p{M}]*), “`, 'u').exec(text)?.[1]
  return bare && syllable(bare, 'vi') ? [bare] : []
}

/**
 * @param {{ entries: WiktionaryEntry[], forms: string, borrowings: string, meanings: string, variants: string, pinghua: Map<string, string[]>, common: ReadonlySet<string> }} input
 */
export function buildEtymons({ entries, forms, borrowings, meanings, variants, pinghua, common }) {
  const others = otherForms(variants)
  /** @param {string} a @param {string} b */
  const same = (a, b) => a === b || others(a).includes(b)
  const wold = readWold(forms, borrowings, meanings)
  /** @param {string} etymon */
  const altOf = etymon => others(etymon) ? { alt: others(etymon) } : {}
  /** @param {(typeof wold)[number]} loan @returns {WoldNote} */
  const noteOf = loan => ({ id: loan.id, age: loan.age, ...(loan.reference ? { reference: loan.reference } : {}) })
  /** @param {string} etymon */
  const readingOf = etymon => pinghua.has(etymon) ? { pinghua: pinghua.get(etymon), ...(common.has(etymon) ? {} : { rare: /** @type {const} */ (true) }) } : {}
  /** @type {Map<string, EtymonEntry>} */
  const rows = new Map()
  /** @type {WiktionaryEntry[]} */
  const skipped = []
  // One section can head several homophones. It explains the word of the first entry under it.
  const explained = new Set()
  for (const entry of entries) {
    if (/\s/.test(entry.word)) continue
    if (MISFILED.some(item => item.word === entry.word && item.pos === entry.pos && item.gloss.test(entry.glosses[0] ?? ''))) { skipped.push(entry); continue }
    const section = [entry.lang, entry.word, entry.text].join('\t')
    if (explained.has(section)) continue
    explained.add(section)
    const written = entry.forms.filter(oneHan)
    if (!written.length) continue
    const stated = statedEtymons(entry.text).flatMap(({ etymon, second, unsettled }) => second && !same(second, etymon)
      ? [{ etymon, unsettled: true }, { etymon: second, unsettled: true }] : [{ etymon, unsettled }])
    if (!stated.length) skipped.push(entry)
    for (const { etymon, unsettled } of stated) {
      const chars = written.filter(char => !stated.some(item => same(char, item.etymon)))
      if (!chars.length) continue
      const word = entry.word.normalize('NFC')
      const key = [entry.lang, word, etymon, entry.text].join('\t')
      const dated = entry.lang === 'vi' ? wold.find(loan => loan.word === normal(word) && same(loan.etymon, etymon)) : undefined
      rows.set(key, {
        lang: entry.lang, word, etymon, ...altOf(etymon), gloss: entry.glosses[0] ?? '', chars: [...new Set(chars)], text: entry.text,
        ...(unsettled || dated?.unsettled ? { unsettled: true } : {}),
        ...(dated ? { wold: noteOf(dated) } : {}),
        ...(entry.lang === 'za' ? readingOf(etymon) : {}),
      })
    }
  }
  for (const [word, etymon, chars, contested] of WOLD_ONLY) {
    const loan = wold.find(item => item.word === word && item.etymon === etymon)
    if (!loan) throw new Error(`WOLD no longer derives ${word} from ${etymon}`)
    rows.set(`wold\t${word}\t${etymon}`, { lang: 'vi', word, etymon, ...altOf(etymon), gloss: loan.meaning, chars, ...(loan.unsettled || contested ? { unsettled: true } : {}), wold: noteOf(loan) })
  }
  for (const [word, theirs, ours] of RIVALS) {
    const loan = wold.find(item => item.word === word && item.etymon === theirs)
    const row = [...rows.values()].find(item => item.lang === 'vi' && item.word === word && item.etymon === ours)
    if (!loan || !row) throw new Error(`${word} no longer has two etymons, ${theirs} and ${ours}`)
    row.unsettled = true
    rows.set(`wold\t${word}\t${theirs}`, { lang: 'vi', word, etymon: theirs, ...altOf(theirs), gloss: row.gloss, chars: row.chars.filter(char => !same(char, theirs)), unsettled: true, wold: noteOf(loan) })
  }
  for (const [by, word, etymon, char, gloss] of PROPOSED) {
    // The same word from the same etymon in another source: the row holds the character already.
    const row = [...rows.values()].find(item => item.lang === 'za' && item.word === word && item.etymon === etymon && item.chars.includes(char))
    if (row) { row.proposals = [...row.proposals ?? [], by]; continue }
    rows.set(`proposed\t${word}\t${etymon}`, { lang: 'za', word, etymon, ...altOf(etymon), gloss, chars: [char], ...readingOf(etymon), proposals: [by] })
  }
  const list = [...rows.values()].map(row => {
    const sv = row.lang === 'vi' ? sinoVietnamese(row) : []
    const rhyme = syllable(row.word, row.lang)?.rhyme
    if (!rhyme) throw new Error(`no rhyme for ${row.word}`)
    return { ...row, ...(sv.length ? { sv } : {}), rhyme }
  }).sort((a, b) => a.lang.localeCompare(b.lang) || compareSyllables(a.word, b.word, a.lang) || a.word.localeCompare(b.word, 'vi') || a.etymon.localeCompare(b.etymon))
  return { entries: list, skipped }
}
