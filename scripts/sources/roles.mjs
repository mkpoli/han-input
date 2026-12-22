// Each row represents one analysis of a Unicode character. The source's explicit
// roles take precedence, including in characters with a phonetic on the outside.
import { readFileSync } from 'node:fs'
import { fetchOnce, sha256 } from '../lib.mjs'
import { isHan } from '../../src/fold.js'

import { revision, ROLE_SOURCE, WIKTIONARY_ROLES, readingLanguages, binaryParts } from '../../src/role-source.js'
import { readCompoundRoles } from './wiktionary-roles.mjs'

/** @typedef {{type:string, semantic?:string, phonetic?:string}} Analysis */
/** @typedef {Map<string,Map<string,string>>} Fields */
/** @typedef {{char:string, semantic:string, phonetic:string, evidence:string, ids:string, language?:string}} Pair */
/** @typedef {Map<string,{semantic:string, phonetic:string, language:string}>} Compounds */

export async function dictionaryRoles() {
  const file = await fetchOnce('https://raw.githubusercontent.com/skishore/makemeahanzi/' + revision + '/dictionary.txt', 'makemeahanzi-' + revision + '.txt')
  if (sha256(file) !== '744bb05d5b0742e9ee35c37791f94d56a173349b3367569e7ca11e510364d203') throw new Error('Make Me a Hanzi dictionary digest mismatch')
  /** @type {Map<string,Analysis>} */
  const analyses = new Map()
  for (const line of readFileSync(file,'utf8').trim().split('\n')) {
    const {character, etymology} = JSON.parse(line)
    if (etymology) analyses.set(character, etymology)
  }
  return analyses
}

/** @param {string} value */
const radicals = value => value.split(/\s+/).map(row => row.split('.')[0].replaceAll("'", ''))

// Radical component forms whose Unihan kRSUnicode does not list the radical at .0:
// 月 (74.0) and ⺼ (not in Unihan) write radical 130 肉; 阝 (170.0) writes 163 邑 on the right;
// 王 (96.-1) writes radical 96 玉; 耂 (125.-2) writes radical 125 老; plus CJK Radicals Supplement forms.
const extraRadicals = new Map([
  ['月', ['130']], ['⺼', ['130']], ['阝', ['163']], ['王', ['96']], ['耂', ['125']],
  ['⺅', ['9']], ['⺉', ['18']], ['⺓', ['52']], ['⺖', ['61']], ['⺗', ['61']], ['⺘', ['64']],
  ['⺙', ['66']], ['⺡', ['85']], ['⺣', ['86']], ['⺤', ['87']], ['⺥', ['87']], ['⺨', ['94']],
  ['⺩', ['96']], ['⺫', ['122']], ['⺮', ['118']], ['⺰', ['120']], ['⺲', ['122']], ['⺳', ['122']],
  ['⺶', ['123']], ['⺷', ['123']], ['⺹', ['125']], ['⺾', ['140']], ['⺭', ['113']], ['⻂', ['145']],
  ['⻈', ['149']], ['⻉', ['154']], ['⻊', ['157']], ['⻋', ['159']], ['⻌', ['162']], ['⻏', ['163']],
  ['⻐', ['167']], ['⻔', ['169']], ['⻖', ['170']], ['⻗', ['173']], ['⻟', ['184']], ['⻠', ['184']],
  ['⻢', ['187']], ['⻥', ['195']], ['⻦', ['196']],
])

/** Compare readings only within the same system. Retain ü and ê when removing Mandarin tones.
 * @param {string} key @param {string} raw */
function readings(key, raw) {
  if (key === 'kHanyuPinyin') raw = raw.replace(/\d+\.\d+:/g, '')
  return raw.split(/[,\s]+/).filter(Boolean).map(value => {
    if (key === 'kMandarin' || key === 'kHanyuPinyin') return value.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]|[1-5]$/gu,'')
    if (key === 'cns-zhuyin') return value.replace(/[˙ˊˇˋ]/g, '')
    if (key === 'kCantonese' || key === 'cantonese' || key === 'jyutping') return value.replace(/[1-6]$/, '')
    if (key === 'kPhonetic') return value.replace(/\*$/, '')
    return value
  })
}

/** Strip only tone markers for a local vernacular reading while preserving segmental
 * distinctions (vowel qualities ă â ê ô ơ ư, đ, and checked codas p/t/k/b/d/g).
 * @param {string} lang @param {string} value */
function tonelessLocal(lang, value) {
  const lower = value.normalize('NFC').toLowerCase()
  if (lang === 'za') return lower.replace(/[zjxhq]$/, '')
  if (lang === 'pcc') return lower.replace(/[lzxsctqh]$/, '')
  if (lang === 'vi') return lower.normalize('NFD').replace(/[\u0300\u0301\u0303\u0309\u0323]/gu, '').normalize('NFC')
  if (lang === 'yue') return lower.replace(/[1-6]$/, '')
  return lower
}

// Preserve complete readings from one table. Reject affixes, phrases and
// input codes before serializing the readings as space-separated values.
/** @param {Fields} fields @param {string} method @param {Map<string,string[]>} perChar */
export function indexRoleReadings(fields, method, perChar) {
  const lang = readingLanguages.get(method)
  if (!lang) return
  const pattern = lang === 'yue' ? /^[a-z]+[1-6]?$/u : /^\p{L}+$/u
  const index = new Map()
  for (const [char, codes] of perChar) {
    const words = codes.map(code => code.normalize('NFC')).filter(word => pattern.test(word))
    if (words.length) index.set(char, words.join(' '))
  }
  fields.set(method, index)
}

const primary = ['kMandarin','kHanyuPinyin','cns-zhuyin','kCantonese','kVietnamese','kJapaneseOn','kKorean','kZhuang','kPhonetic']
// Unihan kCantonese is already in primary; cantonese is its table mirror.
const local = [...readingLanguages.keys()].filter(key => key !== 'cantonese')

/** Unihan traditional/simplified variants of a character, for looking up a variant phonetic's reading.
 * @param {Fields} fields @param {string} part */
function unihanVariants(fields, part) {
  /** @type {string[]} */
  const out = []
  for (const key of ['kTraditionalVariant', 'kSimplifiedVariant']) {
    const raw = fields.get(key)?.get(part)
    if (!raw) continue
    for (const token of raw.split(/\s+/)) {
      if (!token.startsWith('U+')) continue
      const ch = String.fromCodePoint(parseInt(token.slice(2), 16))
      if (ch !== part && !out.includes(ch)) out.push(ch)
    }
  }
  return out
}

/** @param {Fields} fields @param {string} char @param {string} part @param {string[]} keys @param {{toneless?:boolean, variants?:boolean}} [options] */
function sharedSound(fields, char, part, keys, { toneless = false, variants = false } = {}) {
  for (const key of keys) {
    const source = fields.get(key)
    const target = source?.get(char)
    if (!target) continue
    const lang = readingLanguages.get(key)
    const parts = variants ? [part, ...unihanVariants(fields, part)] : [part]
    const useLocalComp = lang === 'vi' || lang === 'za'
    const targetRaw = useLocalComp ? nomWords(target) : readings(key, target)
    const targetVals = toneless && lang ? targetRaw.map(v => tonelessLocal(lang, v)) : targetRaw
    for (const candidate of parts) {
      const compRaw = useLocalComp ? [...localComponent(fields, key, candidate)] : readings(key, source?.get(candidate) ?? '')
      if (!compRaw.length) continue
      const compVals = toneless && lang ? compRaw.map(v => tonelessLocal(lang, v)) : compRaw
      if (targetVals.some(v => v && compVals.includes(v))) return key
    }
  }
  return ''
}

// A vernacular reading (Chữ Nôm, Sawndip, Bouyei) can identify the phonetic beside a meaning
// part that is not itself a radical (𲵗 ⿰移𡗶, 𫨰 ⿰悲去, 𬻹 ⿰个恩). These marks only flag a Nôm reading.
const nonRadicalTables = local.filter(key => ['vi', 'za', 'pcc'].includes(readingLanguages.get(key) ?? ''))
const nomMarks = new Set(['亇','丶'])

/** @param {string|undefined} value */
const nomWords = value => (value ?? '').normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean).map(w => w.replace(/\*$/, ''))

/** A component's readings in one vernacular table, plus Sino-Vietnamese (Unihan kVietnamese)
 * for Nôm tables or Unihan kZhuang for Sawndip tables, lowercased.
 * @param {Fields} fields @param {string} key @param {string} part */
function localComponent(fields, key, part) {
  const lang = readingLanguages.get(key)
  const extra = lang === 'vi' ? nomWords(fields.get('kVietnamese')?.get(part))
    : lang === 'za' ? nomWords(fields.get('kZhuang')?.get(part)) : []
  return new Set([...nomWords(fields.get(key)?.get(part)), ...extra])
}

/** The vernacular table whose reading of the character the component shares (exact or toneless, with Unihan variants).
 * @param {Fields} fields @param {string} char @param {string} part @param {{toneless?:boolean}} [options] */
function localNonRadicalSound(fields, char, part, { toneless = false } = {}) {
  const parts = [part, ...unihanVariants(fields, part)]
  return nonRadicalTables.find(key => {
    const lang = readingLanguages.get(key) ?? ''
    const target = nomWords(fields.get(key)?.get(char))
    if (!target.length) return false
    const comp = new Set(parts.flatMap(candidate => [...localComponent(fields, key, candidate)]))
    if (!comp.size) return false
    if (!toneless) return target.some(word => comp.has(word))
    const bare = new Set([...comp].map(word => tonelessLocal(lang, word)))
    return target.some(word => bare.has(tonelessLocal(lang, word)))
  }) ?? ''
}

// Alternate spellings in the BabelStone and CHISE descriptions. The first
// prefix is the positional form. Only select it when a source actually uses it.
const positionalForms = [
  ['⿰釒','⿰金'], ['⿰訁','⿰言'], ['⿰糹','⿰糸'], ['⿰礻','⿰示'],
  ['⿰牜','⿰牛'], ['⿰飠','⿰𩙿','⿰食'], ['⿱𥫗','⿱竹'], ['⿰月','⿰⺼'],
]

/** @param {Pair[]} candidates */
function resolvePair(candidates) {
  const last = candidates.at(-1)
  if (!last || candidates.length === 1) return last
  if (!candidates.every(row => row.phonetic === last.phonetic)) return
  if (candidates.every(row => row.semantic === last.semantic)) return last
  for (const forms of positionalForms) {
    const preferred = candidates.find(row => row.ids === forms[0] + last.phonetic)
    if (preferred && candidates.every(row => forms.some(prefix => row.ids === prefix + last.phonetic))) return preferred
  }
}

/** A two-part description of the character made of exactly these parts.
 * @param {Map<string,{text:string}[]>} descriptions @param {string} char @param {string} semantic @param {string} phonetic */
const pairIds = (descriptions, char, semantic, phonetic) =>
  descriptions.get(char)?.find(({text}) => [...text].length === 3 && (text.endsWith(phonetic+semantic) || text.endsWith(semantic+phonetic)))?.text ?? ''

/** @param {Fields} fields @param {Map<string,{text:string}[]>} descriptions @param {Map<string,Analysis>} analyses @param {Compounds} [compounds] */
export function componentPairs(fields, descriptions, analyses, compounds = new Map()) {
  const rs = fields.get('kRSUnicode')
  /** @type {Map<string,Pair>} */
  const pairs = new Map()
  for (const [char, row] of analyses) {
    const {phonetic, semantic} = row
    if (row.type !== 'pictophonetic' || !phonetic || !semantic || phonetic === semantic || char === phonetic || char === semantic || !isHan(phonetic) || !isHan(semantic)) continue
    pairs.set(char, {char, semantic, phonetic, evidence:ROLE_SOURCE.id, ids:pairIds(descriptions, char, semantic, phonetic)})
  }
  // Wiktionary names the parts of Chữ Nôm and Sawndip characters, which Make Me a Hanzi does not cover.
  // A description must hold both parts; it may write a radical in another form (水 as 氵), and its spelling is kept.
  /** @param {string} part */
  const radicalForms = part => new Set([
    ...(rs?.get(part) ?? '').split(/\s+/).filter(v => v.endsWith('.0')).map(v => radicals(v)[0]),
    ...(extraRadicals.get(part) ?? []),
  ])
  /** @param {string} written @param {string} named */
  const same = (written, named) => written === named || [...radicalForms(written)].some(n => radicalForms(named).has(n))
  for (const [char, {semantic, phonetic, language}] of compounds) {
    if (pairs.has(char) || analyses.has(char)) continue
    /** @type {Pair[]} */
    const found = []
    for (const {text:ids} of descriptions.get(char) ?? []) {
      const [a,b] = binaryParts(ids)
      if (!a) continue
      const fits = [[a,b],[b,a]].filter(([s,p]) => same(s,semantic) && same(p,phonetic))
      // Parts that could stand in either role leave the roles open.
      if (fits.length === 1) found.push({char, semantic:fits[0][0], phonetic:fits[0][1], evidence:WIKTIONARY_ROLES.id, ids, language})
    }
    const pair = resolvePair(found) ?? found[0]
    if (pair) pairs.set(char, pair)
  }
  // A shared Casey class alone can cover graphical lookalikes. Require a
  // phonophore already identified in a published pair before relying on it.
  const known = new Set([...pairs.values()].map(pair => pair.phonetic))
  for (const [char, rows] of descriptions) {
    const analysis = analyses.get(char)
    if (pairs.has(char) || (analysis && analysis.type !== 'pictophonetic')) continue
    const radical = rs?.get(char)
    if (!radical) continue
    const own = radicals(radical)
    // The first six Kangxi headings can be just a single stroke, so radical-based
    // inference skips them; non-radical Sawndip/Nôm/Bouyei matches still apply.
    const allowRadical = !own.every(n => Number(n) <= 6)
    /** @type {Pair[]} */
    const candidates = []
    /** @type {Pair[]} */
    const fallback = []
    /** @type {Pair[]} */
    const toneless = []
    /** @type {Pair[]} */
    const nonRadical = []
    /** @type {Pair[]} */
    const nonRadicalToneless = []
    /** @param {string} part */
    const carries = part => radicals(rs?.get(part) ?? '').some(n => own.includes(n)) || (extraRadicals.get(part) ?? []).some(n => own.includes(n))
    for (const {text:ids} of rows) {
      const [a,b] = binaryParts(ids)
      if (!a || a === char || b === char) continue
      for (const [semantic,phonetic] of [[a,b],[b,a]]) {
        if (analysis?.semantic && analysis.semantic !== semantic || analysis?.phonetic && analysis.phonetic !== phonetic) continue
        const forms = radicalForms(semantic)
        if (!allowRadical || !own.some(n => forms.has(n))) {
          // Exactly one part may share the reading. A sound part that alone carries
          // the character's radical usually matches through a meaning reading (瓦 ngói).
          if (nomMarks.has(semantic) || nomMarks.has(phonetic) || (carries(phonetic) && !carries(semantic))) continue
          if (!localNonRadicalSound(fields, char, semantic)) {
            const match = localNonRadicalSound(fields, char, phonetic)
            if (match) {
              nonRadical.push({char,semantic,phonetic,evidence:match,ids})
              continue
            }
          }
          if (!localNonRadicalSound(fields, char, semantic, { toneless: true })) {
            const loose = localNonRadicalSound(fields, char, phonetic, { toneless: true })
            if (loose) nonRadicalToneless.push({char,semantic,phonetic,evidence:loose,ids})
          }
          continue
        }
        const evidence = sharedSound(fields,char,phonetic,primary)
        if (evidence && (evidence !== 'kPhonetic' || known.has(phonetic))) {
          candidates.push({char,semantic,phonetic,evidence,ids})
        } else {
          const match = sharedSound(fields,char,phonetic,local,{variants:true})
          if (match) {
            fallback.push({char,semantic,phonetic,evidence:match,ids})
          } else {
            const loose = sharedSound(fields,char,phonetic,local,{toneless:true,variants:true})
            if (loose) toneless.push({char,semantic,phonetic,evidence:loose,ids})
          }
        }
      }
    }
    // Local readings can fill gaps. A conflict among primary candidates
    // must remain unresolved even if one has a matching local reading.
    const tier = candidates.length ? candidates
      : fallback.length ? fallback
      : toneless.length ? toneless
      : nonRadical.length ? nonRadical
      : nonRadicalToneless
    const pair = resolvePair(tier)
    if (pair) pairs.set(char, pair)
  }
  return pairs
}

// Keep the original reading and its language. Normalized syllables only serve
// as comparisons. A Casey class number is never a reading.
/** @type {Record<string,string>} */
const primaryLanguages = { kMandarin:'cmn', kHanyuPinyin:'cmn', 'cns-zhuyin':'cmn-Bopo', kCantonese:'yue', kVietnamese:'vi', kJapaneseOn:'ja', kKorean:'ko', kZhuang:'za' }

/** @param {Fields} fields @param {Pair} pair */
export function roleRow(fields, {char,semantic,phonetic,evidence,ids,language:named}) {
  const language = readingLanguages.get(evidence)
  // A named analysis keeps the reading of its own language, from a local table before Unihan.
  const own = named ? [...readingLanguages].filter(([, lang]) => lang === named).map(([key]) => key).concat(Object.keys(primaryLanguages).filter(key => primaryLanguages[key] === named)) : Object.keys(primaryLanguages)
  const source = language || primaryLanguages[evidence] ? evidence : own.find(key => fields.get(key)?.has(char))
  const raw = source ? fields.get(source)?.get(char) ?? '' : ''
  const value = source === 'kHanyuPinyin' ? raw.replace(/\d+\.\d+:/g, '').replaceAll(',', ' ') : raw
  const row = [char,semantic,phonetic,evidence,ids,language ?? named ?? (source ? primaryLanguages[source] : ''),value]
  if (language) {
    // Match exact readings first (including Sino-Vietnamese/Unihan kZhuang and Unihan variants),
    // then fall back to toneless matches for pairs inferred without tone.
    const parts = [phonetic, ...unihanVariants(fields, phonetic)]
    const exactSet = new Set(parts.flatMap(part => [...localComponent(fields, evidence, part)]))
    const codes = value.split(' ').filter(Boolean)
    const exact = codes.filter(code => exactSet.has(code.normalize('NFC').toLowerCase()))
    if (exact.length) {
      row.push(exact.join(' '))
    } else {
      const looseSet = new Set([...exactSet].map(v => tonelessLocal(language, v)))
      row.push(codes.filter(code => looseSet.has(tonelessLocal(language, code))).join(' '))
    }
  }
  return row
}

/** @param {Fields} fields @param {Map<string,{text:string}[]>} descriptions */
export async function roleRows(fields, descriptions) {
  const pairs = componentPairs(fields, descriptions, await dictionaryRoles(), readCompoundRoles())
  return [...pairs.values()].map(pair => roleRow(fields, pair))
}
