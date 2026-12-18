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

/** Compare readings only within the same system. Retain ü and ê when removing Mandarin tones.
 * @param {string} key @param {string} raw */
function readings(key, raw) {
  if (key === 'kHanyuPinyin') raw = raw.replace(/\d+\.\d+:/g, '')
  return raw.split(/[,\s]+/).filter(Boolean).map(value => {
    if (key === 'kMandarin' || key === 'kHanyuPinyin') return value.normalize('NFD').replace(/[\u0300\u0301\u0304\u030c]|[1-5]$/gu,'')
    if (key === 'cns-zhuyin') return value.replace(/[˙ˊˇˋ]/g, '')
    if (key === 'kCantonese') return value.replace(/[1-6]$/, '')
    if (key === 'kPhonetic') return value.replace(/\*$/, '')
    return value
  })
}

// Preserve complete readings from one table. Reject affixes, phrases and
// input codes before serializing the readings as space-separated values.
/** @param {Fields} fields @param {string} method @param {Map<string,string[]>} perChar */
export function indexRoleReadings(fields, method, perChar) {
  if (!readingLanguages.has(method)) return
  const index = new Map()
  for (const [char, codes] of perChar) {
    const words = codes.map(code => code.normalize('NFC')).filter(word => /^\p{L}+$/u.test(word))
    if (words.length) index.set(char, words.join(' '))
  }
  fields.set(method, index)
}

const primary = ['kMandarin','kHanyuPinyin','cns-zhuyin','kCantonese','kVietnamese','kJapaneseOn','kKorean','kZhuang','kPhonetic']
const local = [...readingLanguages.keys()]

/** @param {Fields} fields @param {string} char @param {string} part @param {string[]} keys */
function sharedSound(fields, char, part, keys) {
  for (const key of keys) {
    const source = fields.get(key)
    const target = source?.get(char), component = source?.get(part)
    if (!target || !component) continue
    const values = readings(key,component)
    if (readings(key,target).some(v => v && values.includes(v))) return key
  }
  return ''
}

// A Chữ Nôm reading can identify the phonetic beside a meaning part that is not
// itself a radical (𲵗 ⿰移𡗶). These marks only flag a Nôm reading.
const nomTables = local.filter(key => readingLanguages.get(key) === 'vi')
const nomMarks = new Set(['亇','丶'])

/** @param {string|undefined} value */
const nomWords = value => (value ?? '').normalize('NFC').toLowerCase().split(/\s+/).filter(Boolean)

/** A component's readings in one Nôm table together with its Sino-Vietnamese
 * reading (Unihan kVietnamese), lowercased.
 * @param {Fields} fields @param {string} key @param {string} part */
const nomComponent = (fields, key, part) =>
  new Set([...nomWords(fields.get(key)?.get(part)), ...nomWords(fields.get('kVietnamese')?.get(part))])

/** The Nôm table whose reading of the character the component shares.
 * @param {Fields} fields @param {string} char @param {string} part */
function nomSound(fields, char, part) {
  return nomTables.find(key => {
    const component = nomComponent(fields, key, part)
    return nomWords(fields.get(key)?.get(char)).some(word => component.has(word))
  }) ?? ''
}

// Alternate spellings in the BabelStone and CHISE descriptions. The first
// prefix is the positional form. Only select it when a source actually uses it.
const positionalForms = [
  ['⿰釒','⿰金'], ['⿰訁','⿰言'], ['⿰糹','⿰糸'], ['⿰礻','⿰示'],
  ['⿰牜','⿰牛'], ['⿰飠','⿰𩙿','⿰食'], ['⿱𥫗','⿱竹'],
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
  const radicalForms = part => new Set((rs?.get(part) ?? '').split(/\s+/).filter(v => v.endsWith('.0')).map(v => radicals(v)[0]))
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
    // The first six Kangxi headings can be just a single stroke.
    if (radicals(radical).every(n => Number(n) <= 6)) continue
    const own = radicals(radical)
    /** @type {Pair[]} */
    const candidates = []
    /** @type {Pair[]} */
    const fallback = []
    /** @type {Pair[]} */
    const nom = []
    /** @param {string} part */
    const carries = part => radicals(rs?.get(part) ?? '').some(n => own.includes(n))
    for (const {text:ids} of rows) {
      const [a,b] = binaryParts(ids)
      if (!a || a === char || b === char) continue
      for (const [semantic,phonetic] of [[a,b],[b,a]]) {
        if (analysis?.semantic && analysis.semantic !== semantic || analysis?.phonetic && analysis.phonetic !== phonetic) continue
        const forms = rs?.get(semantic)?.split(/\s+/).filter(v => v.endsWith('.0')) ?? []
        if (!forms.some(v => own.includes(radicals(v)[0]))) {
          // Exactly one part may share the reading. A sound part that alone carries
          // the character's radical usually matches through a meaning reading (瓦 ngói).
          if (nomMarks.has(semantic) || nomMarks.has(phonetic) || (carries(phonetic) && !carries(semantic)) || nomSound(fields,char,semantic)) continue
          const match = nomSound(fields,char,phonetic)
          if (match) nom.push({char,semantic,phonetic,evidence:match,ids})
          continue
        }
        const evidence = sharedSound(fields,char,phonetic,primary)
        if (evidence && (evidence !== 'kPhonetic' || known.has(phonetic))) {
          candidates.push({char,semantic,phonetic,evidence,ids})
        } else {
          const match = sharedSound(fields,char,phonetic,local)
          if (match) fallback.push({char,semantic,phonetic,evidence:match,ids})
        }
      }
    }
    // Local readings can fill gaps. A conflict among primary candidates
    // must remain unresolved even if one has a matching local reading.
    const pair = resolvePair(candidates.length ? candidates : fallback.length ? fallback : nom)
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
    // A Nôm pair can match regardless of case or through the Sino-Vietnamese reading.
    const vi = language === 'vi'
    const component = vi ? nomComponent(fields, evidence, phonetic) : new Set(fields.get(evidence)?.get(phonetic)?.split(' '))
    row.push(value.split(' ').filter(code => component.has(vi ? code.normalize('NFC').toLowerCase() : code)).join(' '))
  }
  return row
}

/** @param {Fields} fields @param {Map<string,{text:string}[]>} descriptions */
export async function roleRows(fields, descriptions) {
  const pairs = componentPairs(fields, descriptions, await dictionaryRoles(), readCompoundRoles())
  return [...pairs.values()].map(pair => roleRow(fields, pair))
}
