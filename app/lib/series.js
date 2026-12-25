import { isHan } from '../../src/fold.js'
import { tables as roleTables, languages as roleLanguages, readingLanguages } from '../../src/role-source.js'
import { DEFAULT_QIEYUN_SCHEME, isQieyunScheme } from './qieyun.js'
import { DEFAULT_NOM_IPA_VARIETY, isNomIpaVariety } from '../../src/vietnamese-ipa.js'
import { seriesHead } from './merged-phonetics.js'
import { loadSeriesTable } from './data.js'
import { addCuratedReadings } from './curated-roles.js'
import { roleGroups, roleSearch, splitRoleQuery } from './roles.js'
import { traditionTags } from './traditions.js'

const defaultTraditions = /** @type {const} */ (['zhuang','nom'])
// Tày and kun readings are displayed only. The build does not infer component roles from them.
export const tables = { ...roleTables, tay: ['tay-nom'], 'ja-kun': ['japanese-kun'] }
export const languages = { ...roleLanguages, tay: 'tyz', 'ja-kun': 'ja' }
export const traditions = /** @type {const} */ (['zhuang','nom','bouyei','tay','yue','ja-kun'])
const seriesTags = { ...traditionTags, tay: /** @type {string[]} */ ([]), yue: ['yue', '粵語', '粵語字'], 'ja-kun': ['日本', 'kokuji', '假名聲旁字'] }

/** @typedef {typeof traditions[number]} Tradition */
/** @typedef {1 | 2 | 3} PhoneticDepth */
/** @typedef {{traditions:Tradition[], phonetic:string, semantic:string, levels:PhoneticDepth, excludeTableInferences:boolean, encoding:'all'|'encoded'|'unencoded', evidence:import('./roles.js').Evidence, comparison:import('./roles.js').Comparison, qieyun:import('./qieyun.js').QieyunSchemeId, nomIpa:import('../../src/vietnamese-ipa.js').NomIpaVariety}} Filters */
/** @typedef {Map<string,Set<string>>} Readings */

/** @param {string} query @returns {Filters} */
export function seriesFilters(query) {
  const flags = new Set(query.split(/\s+/u))
  const selected = query.trim() ? traditions.filter(key => flags.has(key)) : [...defaultTraditions]
  const clues = splitRoleQuery(query)?.clues ?? []
  const phonetic = seriesHead(clues.find(c => c.role === 'phonetic')?.part ?? '')
  const levels = phonetic ? (flags.has('levels:3') ? 3 : flags.has('levels:2') ? 2 : 1) : 1
  const qieyunFlag = [...flags].find(flag => flag.startsWith('qieyun:'))?.slice(7) ?? ''
  const qieyun = isQieyunScheme(qieyunFlag) ? qieyunFlag : DEFAULT_QIEYUN_SCHEME
  const nomIpaFlag = [...flags].find(flag => flag.startsWith('nom-ipa:'))?.slice(8) ?? ''
  const nomIpa = isNomIpaVariety(nomIpaFlag) ? nomIpaFlag : DEFAULT_NOM_IPA_VARIETY
  return {
    traditions:selected,
    phonetic,
    semantic:clues.find(c => c.role === 'semantic')?.part ?? '',
    levels,
    excludeTableInferences:flags.has('no-table-inference'),
    encoding:flags.has('encoded') ? 'encoded' : flags.has('unencoded') ? 'unencoded' : 'all',
    evidence:flags.has('listed') ? 'listed' : flags.has('inferred') ? 'inferred' : 'all',
    comparison:selected.length < 2 ? 'all' : flags.has('shared-chars') ? 'shared-chars' : flags.has('shared') ? 'shared' : 'all',
    qieyun,
    nomIpa,
  }
}

/** @param {Filters} filters */
export function seriesQuery(filters) {
  const {comparison,encoding,evidence,excludeTableInferences,levels,nomIpa,phonetic,qieyun,semantic} = filters
  const selected = traditions.filter(key => filters.traditions.includes(key))
  return [...selected, !selected.length && 'all', selected.length >= 2 && comparison !== 'all' && comparison, encoding !== 'all' && encoding,
    evidence !== 'all' && evidence, excludeTableInferences && 'no-table-inference',
    qieyun && qieyun !== DEFAULT_QIEYUN_SCHEME && `qieyun:${qieyun}`,
    nomIpa && nomIpa !== DEFAULT_NOM_IPA_VARIETY && `nom-ipa:${nomIpa}`,
    phonetic && levels > 1 && `levels:${levels}`,
    phonetic && roleSearch('phonetic',phonetic,'en'),
    semantic && roleSearch('semantic',semantic,'en')].filter(Boolean).join(' ')
}

/** @param {Pick<import('./data.js').SchemeRow,'code'|'chars'>[]} rows */
export function indexReadings(rows) {
  /** @type {Readings} */
  const index = new Map()
  for (const {code,chars} of rows) {
    for (const char of chars) {
      let readings = index.get(char)
      if (!readings) index.set(char, readings = new Set())
      readings.add(code)
    }
  }
  return index
}

/** @param {Tradition} key */
export async function traditionReadings(key, load = loadSeriesTable) {
  const lists = await Promise.allSettled(tables[key].map(id => load(id)))
  const missing = tables[key].filter((_,i) => lists[i].status === 'rejected')
  return { missing, index:addCuratedReadings(indexReadings(lists.flatMap(list => list.status === 'fulfilled' ? list.value : [])), languages[key]) }
}

/** @param {import('./roles.js').Composition | undefined} composition */
export function isTableInference(composition) {
  return readingLanguages.has(composition?.evidence ?? '')
}

/** A catalogue tag identifies a tradition even if no reading is recorded.
 * Keep the original record for the card and isolate readings for each view.
 * @param {import('./roles.js').Entry[]} entries
 * @param {Filters} filters
 * @param {Partial<Record<Tradition,Readings>>} readings
 * @returns {import('./roles.js').Entry[]} */
export function seriesEntries(entries, filters, readings) {
  if (!filters.traditions.length && filters.encoding === 'all' && !filters.excludeTableInferences) return entries
  const result = []
  for (const entry of entries) {
    // Exclude the analysis before merging by character. A separate catalogue
    // analysis of the same character can still qualify with its own evidence.
    if (filters.excludeTableInferences && isTableInference(entry.composition)) continue
    if (filters.encoding !== 'all' && !!entry.mappedChar !== (filters.encoding === 'encoded')) continue
    if (!filters.traditions.length) {
      result.push(entry)
      continue
    }
    for (const tradition of filters.traditions) {
      const doculect = languages[tradition]
      const values = readings[tradition]?.get(entry.mappedChar)
      if ('tags' in entry) {
        if (!seriesTags[tradition].some(tag => entry.tags.includes(tag))) continue
        // Both labels occur in catalogue claims. Keep the original claim on the card.
        const recorded = entry.readings.flatMap(r => {
          const match = r.doculect === doculect
            || (tradition === 'bouyei' && r.doculect === '布依語')
            || (tradition === 'yue' && (r.doculect === '粵語' || r.doculect === '粤语' || r.doculect === '粵'))
            || (tradition === 'ja-kun' && (r.doculect === 'ja-kun' || r.doculect === '日語'))
          return match ? [{...r, doculect}] : []
        })
        if (recorded.length || !values) {
          result.push({...entry, tradition, readings:recorded})
          continue
        }
      }
      if (values) result.push({...entry, tradition, readings:[...values].map(value => ({value,doculect}))})
    }
  }
  return result
}

/** Whether a phonetic component is non-standard or hard to enter on a standard
 * IME: composite IDS, numbered/entity notation, non-Han symbols/digits (such as
 * pictographic 3), or supplementary-plane Han characters (U+10000+).
 * @param {string} part */
export function isSpecialPhonetic(part) {
  if (!part) return false
  const chars = [...part]
  if (chars.length > 1) return true
  const cp = part.codePointAt(0) ?? 0
  return cp > 0xFFFF || !isHan(part)
}

/** List special phonetic components present in the current filtered view,
 * ranking non-Han, numbered and composite IDS forms ahead of supplementary-plane
 * Han characters. Ignores filters.phonetic so the hint bar stays selectable.
 * @param {import('./roles.js').Entry[]} entries
 * @param {Filters} filters
 * @returns {{part:string, count:number}[]} */
export function specialPhonetics(entries, filters) {
  /** @type {import('./roles.js').RoleClue[]} */
  const clues = [{role:'phonetic', part:''}]
  if (filters.semantic) clues.push({role:'semantic', part:filters.semantic})
  const {series} = roleGroups(entries, clues, filters.evidence, {
    comparison:filters.comparison, traditions:filters.traditions, byCharacter:true,
  })
  /** @param {string} part */
  const tier = part => [...part].length > 1 || !isHan(part) ? 0 : 1
  return series
    .filter(group => isSpecialPhonetic(group.part))
    .sort((a,b) => tier(a.part) - tier(b.part) || b.count - a.count || a.part.localeCompare(b.part, 'zh-Hant'))
    .map(({part, count}) => ({part, count}))
}
