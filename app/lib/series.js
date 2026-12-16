import { tables as inferenceTables, languages as inferenceLanguages, readingLanguages } from '../../src/role-source.js'
import { loadSeriesTable } from './data.js'
import { roleSearch, splitRoleQuery } from './roles.js'
import { traditionTags } from './traditions.js'

const defaultTraditions = /** @type {const} */ (['zhuang','nom'])
export const traditions = /** @type {const} */ ([...defaultTraditions,'bouyei'])
// Bouyei readings supply comparison evidence only.
export const tables = {...inferenceTables, bouyei:['bouyei']}
const languages = {...inferenceLanguages, bouyei:'pcc'}

/** @typedef {typeof traditions[number]} Tradition */
/** @typedef {{traditions:Tradition[], phonetic:string, semantic:string, excludeTableInferences:boolean, encoding:'all'|'encoded'|'unencoded', evidence:import('./roles.js').Evidence, comparison:import('./roles.js').Comparison}} Filters */
/** @typedef {Map<string,Set<string>>} Readings */

/** @param {string} query @returns {Filters} */
export function seriesFilters(query) {
  const flags = new Set(query.split(/\s+/u))
  const selected = query.trim() ? traditions.filter(key => flags.has(key)) : [...defaultTraditions]
  const clues = splitRoleQuery(query)?.clues ?? []
  return {
    traditions:selected,
    phonetic:clues.find(c => c.role === 'phonetic')?.part ?? '',
    semantic:clues.find(c => c.role === 'semantic')?.part ?? '',
    excludeTableInferences:flags.has('no-table-inference'),
    encoding:flags.has('encoded') ? 'encoded' : flags.has('unencoded') ? 'unencoded' : 'all',
    evidence:flags.has('listed') ? 'listed' : flags.has('inferred') ? 'inferred' : 'all',
    comparison:selected.length < 2 ? 'all' : flags.has('shared-chars') ? 'shared-chars' : flags.has('shared') ? 'shared' : 'all',
  }
}

/** @param {Filters} filters */
export function seriesQuery(filters) {
  const {comparison,encoding,evidence,excludeTableInferences,phonetic,semantic} = filters
  const selected = traditions.filter(key => filters.traditions.includes(key))
  return [...selected, !selected.length && 'all', selected.length >= 2 && comparison !== 'all' && comparison, encoding !== 'all' && encoding,
    evidence !== 'all' && evidence, excludeTableInferences && 'no-table-inference', phonetic && roleSearch('phonetic',phonetic,'en'),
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
  return { missing, index:indexReadings(lists.flatMap(list => list.status === 'fulfilled' ? list.value : [])) }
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
        if (!traditionTags[tradition].some(tag => entry.tags.includes(tag))) continue
        // Both labels occur in catalogue claims. Keep the original claim on the card.
        const recorded = entry.readings.flatMap(r => {
          if (r.doculect === doculect) return [r]
          if (tradition === 'bouyei' && r.doculect === '布依語') return [{...r,doculect}]
          return []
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
