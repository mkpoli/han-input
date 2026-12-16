// Each row represents one analysis of a Unicode character. The source's explicit
// roles take precedence, including in characters with a phonetic on the outside.
import { readFileSync } from 'node:fs'
import { fetchOnce, sha256 } from '../lib.mjs'
import { isHan } from '../../src/fold.js'

import { revision, ROLE_SOURCE } from '../../src/role-source.js'

/** @typedef {{type:string, semantic?:string, phonetic?:string}} Analysis */
/** @typedef {Map<string,Map<string,string>>} Fields */
/** @typedef {{char:string, semantic:string, phonetic:string, evidence:string, ids:string}} Pair */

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

/** @param {Fields} fields @param {string} char @param {string} part */
function sharedSound(fields, char, part) {
  for (const key of ['kMandarin','kHanyuPinyin','cns-zhuyin','kCantonese','kVietnamese','kJapaneseOn','kKorean','kZhuang','kPhonetic']) {
    const source = fields.get(key)
    const target = source?.get(char), component = source?.get(part)
    if (!target || !component) continue
    const values = readings(key,component)
    if (readings(key,target).some(v => v && values.includes(v))) return key
  }
  return ''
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

/** @param {Fields} fields @param {Map<string,{text:string}[]>} descriptions @param {Map<string,Analysis>} analyses */
export function componentPairs(fields, descriptions, analyses) {
  const rs = fields.get('kRSUnicode')
  /** @type {Map<string,Pair>} */
  const pairs = new Map()
  for (const [char, row] of analyses) {
    const {phonetic, semantic} = row
    if (row.type !== 'pictophonetic' || !phonetic || !semantic || phonetic === semantic || char === phonetic || char === semantic || !isHan(phonetic) || !isHan(semantic)) continue
    const ids = descriptions.get(char)?.find(({text}) => [...text].length === 3 && (text.endsWith(phonetic+semantic) || text.endsWith(semantic+phonetic)))?.text ?? ''
    pairs.set(char, {char, semantic, phonetic, evidence:ROLE_SOURCE.id, ids})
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
    for (const {text:ids} of rows) {
      const [op,a,b,...extra] = [...ids]
      if (extra.length || !'⿰⿱⿴⿵⿶⿷⿸⿹⿺⿼⿽'.includes(op) || !a || !b || a === b || a === char || b === char || !isHan(a) || !isHan(b)) continue
      for (const [semantic,phonetic] of [[a,b],[b,a]]) {
        if (analysis?.semantic && analysis.semantic !== semantic || analysis?.phonetic && analysis.phonetic !== phonetic) continue
        const forms = rs?.get(semantic)?.split(/\s+/).filter(v => v.endsWith('.0')) ?? []
        if (!forms.some(v => own.includes(radicals(v)[0]))) continue
        const evidence = sharedSound(fields,char,phonetic)
        if (evidence && (evidence !== 'kPhonetic' || known.has(phonetic))) candidates.push({char,semantic,phonetic,evidence,ids})
      }
    }
    const pair = resolvePair(candidates)
    if (pair) pairs.set(char, pair)
  }
  return pairs
}

// Keep the original reading and its language. Normalized syllables only serve
// as comparisons. A Casey class number is never a reading.
/** @type {Record<string,string>} */
const languages = { kMandarin:'cmn', kHanyuPinyin:'cmn', 'cns-zhuyin':'cmn-Bopo', kCantonese:'yue', kVietnamese:'vi', kJapaneseOn:'ja', kKorean:'ko', kZhuang:'za' }

/** @param {Fields} fields @param {Map<string,{text:string}[]>} descriptions */
export async function roleRows(fields, descriptions) {
  const pairs = componentPairs(fields, descriptions, await dictionaryRoles())
  return [...pairs.values()].map(({char,semantic,phonetic,evidence,ids}) => {
    const source = languages[evidence] ? evidence : Object.keys(languages).find(key => fields.get(key)?.has(char))
    const raw = source ? fields.get(source)?.get(char) ?? '' : ''
    const value = source === 'kHanyuPinyin' ? raw.replace(/\d+\.\d+:/g, '').replaceAll(',', ' ') : raw
    return [char,semantic,phonetic,evidence,ids,source ? languages[source] : '',value]
  })
}
