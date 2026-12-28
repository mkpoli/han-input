import { isHan } from '../../src/fold.js'
import { explicitRoles } from '../../src/role-source.js'
import { seriesHead } from './merged-phonetics.js'
import { communityHierarchyChildren, communityHierarchyParents, isHierarchyUnlinked } from './phonetic-hierarchy.js'
import { cleanIds } from './rcc.js'
import { twoPhoneticComposition } from './two-phonetics.js'

// The catalogue aligns roles and optional functions with its own ordered parts.
// A part may itself be an IDS. A missing role carries no implication about its neighbours.
/** @typedef {'phonetic' | 'semantic' | 'symbol'} Role */
/** @typedef {{ part: string, role: Role | null, label: string, note: string, inferred: boolean }} Component */
/** @typedef {{ ids: string, formation: string, parts: Component[], evidence?: string, match?: string }} Composition */
/** @typedef {{ role: Role, part: string }} RoleClue */
/** @typedef {{ id:string, mappedChar:string, code:string, ids:string, composition:Composition, readings:import('./rcc-data.js').RccReading[] }} UnicodeEntry */
/** @typedef {import('./series.js').Tradition} Tradition */
/** @typedef {(import('./rcc-data.js').RccEntry | UnicodeEntry) & {tradition?:Tradition}} Entry */
/** @typedef {'all' | 'listed' | 'inferred'} Evidence */
/** @typedef {'all' | 'shared' | 'shared-chars'} Comparison */

const roles = /** @type {const} */ (['phonetic', 'semantic', 'symbol'])
/** @type {Map<string, Role>} */
const aliases = new Map([
  ['聲旁','phonetic'], ['声旁','phonetic'], ['形旁','semantic'], ['符號','symbol'], ['符号','symbol'],
  ['声符','phonetic'], ['意符','semantic'], ['記号','symbol'],
  ['성부','phonetic'], ['의부','semantic'], ['기호','symbol'],
  // phonetic: is already the scoped Unihan kPhonetic method.
  ['phonophore','phonetic'], ['semantic','semantic'], ['symbol','symbol'],
])

/** @param {unknown} s */
const text = s => typeof s === 'string' ? s.trim() : ''

/** @param {string} ids @param {unknown} data @returns {Composition | null} */
export function parseComposition(ids, data) {
  if (!data || typeof data !== 'object') return null
  const row = /** @type {Record<string,unknown>} */ (data)
  const { parts, roles: labels, functions } = row
  if (!Array.isArray(parts) || (!parts.length && !text(row.formation)) || !Array.isArray(labels) || parts.length !== labels.length) return null
  if (parts.some(p => !text(p))) return null
  return {
    ids, formation: text(row.formation),
    parts: parts.map((part, i) => {
      const label = text(labels[i])
      const note = Array.isArray(functions) ? text(functions[i]) : ''
      const role = label === 'phonetic' ? label : aliases.get(label.replace(/^疑似/u, '')) ?? null
      return { part: cleanIds(text(part)), role, label, note, inferred: text(row.formation).startsWith('疑似') || label.startsWith('疑似') || note.startsWith('疑似') }
    }),
  }
}

/** @param {string} token @returns {RoleClue | null} */
export function roleClue(token) {
  const match = /^([^：:]+)[：:](.*)$/u.exec(token)
  const role = match && aliases.get(match[1].toLowerCase())
  return role && match ? { role, part:match[2] } : null
}

/** @param {string} query */
export function splitRoleQuery(query) {
  const clues = []
  const rest = []
  const tokens = query.trim().split(/\s+/u).filter(Boolean)
  for (const token of tokens) {
    const clue = roleClue(token)
    if (clue) clues.push(clue)
    else rest.push(token)
  }
  if (!clues.length) return null
  // A phonetic clue defines the series regardless of the order of the search terms.
  clues.sort((a,b) => roles.indexOf(a.role) - roles.indexOf(b.role))
  return { clues, rest }
}

/** @param {Role} role @param {string} part @param {string} locale */
export function roleSearch(role, part = '', locale = 'zh-Hant') {
  const prefixes = locale === 'en' ? ['phonophore','semantic','symbol']
    : locale === 'ja' ? ['声符','意符','記号']
    : locale === 'ko' ? ['성부','의부','기호']
    : locale === 'zh-Hans' ? ['声旁','形旁','符号'] : ['聲旁','形旁','符號']
  return prefixes[roles.indexOf(role)] + ':' + part
}

/** @param {string} query @param {Role} role @param {string} part */
export function focusPart(query, role, part) {
  return query.split(/(\s+)/u).map(token => {
    const clue = roleClue(token)
    return clue?.role === role && !clue.part ? token + part : token
  }).join('')
}

/** The query with its phonetic clues replaced by one other phonetic.
 * @param {string} query @param {string} part @param {string} locale */
export function replacePhonetic(query, part, locale) {
  const rest = query.trim().split(/\s+/u).filter(token => token && roleClue(token)?.role !== 'phonetic')
  return [...rest, roleSearch('phonetic', part, locale)].join(' ')
}

/** @typedef {{entry: Entry, inferred: boolean, others: string[], values: Set<string>}} Member */
/** @typedef {{tradition?:Tradition, hasReading:boolean, language:string, layer:string, rhyme:string, members:Map<number|string,Member>}} Bucket */
/** @typedef {{part:string, ids:Set<number|string>, buckets:Map<string,Bucket>}} Series */

/** Intersect one phonetic group after evidence and role filtering. Preserve
 * every reading bucket for the surviving characters in each tradition.
 * @param {Series} group @param {Tradition[]} traditions @returns {Series | undefined} */
function sharedCharacters(group, traditions) {
  const rows = [...group.buckets.values()]
  const ids = new Set(group.ids)
  for (const tradition of traditions) {
    const matches = rows.filter(b => b.tradition === tradition)
    for (const id of ids) {
      if (!matches.some(b => b.members.has(id))) ids.delete(id)
    }
    if (!ids.size) return
  }
  const buckets = new Map()
  for (const [key,bucket] of group.buckets) {
    const members = new Map([...bucket.members].filter(([id]) => ids.has(id)))
    if (members.size) buckets.set(key, {...bucket,members})
  }
  return {part:group.part,ids,buckets}
}

/** Attested semantic-reading (訓讀) series where a component supplies a native
 * non-Sino reading as phonetic in extended sinographies.
 * 黑 "black" -> Zhuang ndaem / ndaep, Bouyei ndaml.
 * @type {ReadonlyMap<string, ReadonlyMap<string, RegExp>>} */
const semanticReadingSeries = new Map([
  ['黑', new Map([
    ['za', /^ndae(?:m[zjxhq]?|p)$/u],
    ['pcc', /^ndam[lzxsctqh]?$/u],
  ])],
])

/** @param {string} part @param {string} language @param {string} value @param {ReadonlyMap<string, ReadonlySet<string>>} [kunReadings] */
export function semanticReadingLayer(part, language, value, kunReadings) {
  if (language === 'ja' && kunReadings?.get(part)?.has(value)) return 'semantic-reading'
  const normalized = language === '布依語' ? 'pcc' : language
  const pattern = semanticReadingSeries.get(part)?.get(normalized)
  return pattern?.test(value) ? 'semantic-reading' : ''
}

/** Merged phonetic components share the series of their head.
 * @param {string | null} role @param {string} part */
const head = (role, part) => role === 'phonetic' ? seriesHead(part) : part

/**
 * Group only readings attached to the entry. A component's own readings and
 * translated names in free text cannot establish a reading of the whole form.
 * @param {Entry[]} entries @param {RoleClue[]} clues @param {Evidence} evidence @param {{comparison?:Comparison, traditions?:Tradition[], byCharacter?:boolean, kunReadings?:ReadonlyMap<string, ReadonlySet<string>>, phoneticLevels?:ReadonlyMap<string, number>}} [options]
 */
export function roleGroups(entries, clues, evidence, {comparison = 'all', traditions = [], byCharacter = false, kunReadings, phoneticLevels} = {}) {
  /** @type {Map<string,Series>} */
  const groups = new Map()
  // Find keeps separate catalogue records unless the same character is
  // already in the Unicode results. The series page always counts characters.
  const mapped = byCharacter ? null : new Set(entries.filter(e => typeof e.id === 'string').map(e => e.mappedChar))
  for (const entry of entries) {
    const baseParts = entry.composition?.parts ?? []
    const extraParents = communityHierarchyParents(entry.mappedChar)
    if ((!baseParts.length && !extraParents.length) || !clues.length) continue
    const effectiveParts = extraParents.length || baseParts.some(p => p.role === 'phonetic' && isHierarchyUnlinked(entry.mappedChar, p.part))
      ? [
        ...baseParts.filter(p => p.role !== 'phonetic' || !isHierarchyUnlinked(entry.mappedChar, p.part)),
        ...extraParents
          .filter(parent => !baseParts.some(p => p.role === 'phonetic' && head('phonetic', p.part) === parent))
          .map(parent => ({ part: parent, role: /** @type {const} */ ('phonetic'), label: 'phonetic', note: '', inferred: false })),
      ]
      : baseParts
    if (!effectiveParts.length) continue
    const matches = clues.map(c => effectiveParts.filter(p => p.role === c.role && (
      c.role === 'phonetic' && phoneticLevels?.size
        ? phoneticLevels.has(head('phonetic', p.part))
        : (!c.part || head(c.role, c.part) === head(p.role, p.part))
    )))
    if (matches.some(list => !list.length)) continue
    // A reader's link puts the character in a further series, but no source calls that part a phonetic.
    const sourced = new Set(matches[0][0].role === 'phonetic' ? effectiveParts.filter(p => p.role === 'phonetic' && baseParts.includes(p)).map(p => head('phonetic', p.part)) : [])
    sourced.delete('')
    for (const part of new Set(matches[0].map(p => head(p.role, p.part)))) {
      const inferred = matches[0].every(p => head(p.role, p.part) !== part || p.inferred)
      if (evidence !== 'all' && inferred !== (evidence === 'inferred')) continue
      const others = sourced.has(part) ? [...sourced].filter(other => other !== part) : []
      const keyId = entry.mappedChar && (byCharacter || mapped?.has(entry.mappedChar)) ? entry.mappedChar : entry.id
      let group = groups.get(part)
      if (!group) {
        group = { part, ids:new Set(), buckets:new Map() }
        groups.set(part, group)
      }
      group.ids.add(keyId)
      const readings = clues[0].role === 'phonetic' && entry.readings.length ? entry.readings : [null]
      for (const reading of readings) {
        const language = reading?.doculect ?? ''
        const layer = reading?.layer || (reading ? semanticReadingLayer(part, language, reading.value, entry.tradition === 'ja-kun' ? kunReadings : undefined) : '')
        const rhyme = reading?.rhyme ?? ''
        const key = JSON.stringify([entry.tradition, !!reading, language, layer, rhyme])
        let bucket = group.buckets.get(key)
        if (!bucket) {
          bucket = { tradition:entry.tradition, hasReading:!!reading, language, layer, rhyme, members:new Map() }
          group.buckets.set(key, bucket)
        }
        let member = bucket.members.get(keyId)
        if (!member) {
          member = { entry, inferred, others, values:new Set() }
          bucket.members.set(keyId, member)
        } else if (others.length) member.others = [...new Set([...member.others, ...others])]
        if (member.inferred && !inferred) {
          member.entry = entry
          member.inferred = false
        }
        if (reading) member.values.add(reading.value)
      }
    }
  }
  const selected = []
  for (const group of groups.values()) {
    if (comparison === 'shared-chars') {
      const narrowed = sharedCharacters(group, traditions)
      if (narrowed) selected.push(narrowed)
    } else {
      if (comparison === 'shared') {
        const labels = new Set([...group.buckets.values()].map(bucket => bucket.tradition))
        if (!traditions.every(key => labels.has(key))) continue
      }
      selected.push(group)
    }
  }
  /** @param {Bucket} bucket */
  const order = bucket => bucket.tradition ? traditions.indexOf(bucket.tradition) : -1
  const levelOf = (/** @type {string} */ part) => phoneticLevels?.get(part) ?? 99
  return {
    count:new Set(selected.flatMap(group => [...group.ids])).size,
    series:selected.sort((a,b) => (phoneticLevels?.size ? levelOf(a.part) - levelOf(b.part) : 0) || b.ids.size - a.ids.size || a.part.localeCompare(b.part, 'zh-Hant')).map(g => ({
      part:g.part, count:g.ids.size,
      buckets:[...g.buckets.values()].sort((a,b) => order(a) - order(b) || Number(b.hasReading) - Number(a.hasReading) || a.language.localeCompare(b.language) || a.layer.localeCompare(b.layer) || a.rhyme.localeCompare(b.rhyme)),
    })),
  }
}

/** Decode the same row in a character shard and in the reverse index.
 * @param {string[]} row @returns {Composition | undefined} */
export function unicodeComposition([semantic, phonetic, evidence, ids, match]) {
  if (!semantic || !phonetic || !evidence) return
  const inferred = !explicitRoles.has(evidence)
  const meaning = { part:semantic, role:/** @type {const} */ ('semantic'), label:'semantic', note:'', inferred }
  const sound = { part:phonetic, role:/** @type {const} */ ('phonetic'), label:'phonetic', note:'', inferred }
  const soundFirst = Boolean(ids && (
    ids.endsWith(phonetic + semantic)
    || (!ids.endsWith(semantic + phonetic) && ids.endsWith(semantic) && !ids.includes(phonetic))
  ))
  const parts = soundFirst ? [sound,meaning] : [meaning,sound]
  return {ids, evidence, match, formation:inferred ? '疑似形聲' : 'phonoSemantic', parts}
}

/** @param {string[][]} rows @param {RoleClue[]} clues @returns {UnicodeEntry[]} */
export function unicodeCandidates(rows, clues) {
  const entries = []
  const linked = new Map(clues.filter(c => c.role === 'phonetic' && c.part).map(c => [c.part, communityHierarchyChildren(c.part)]))
  for (const row of rows) {
    const both = twoPhoneticComposition(row[0])
    if (clues.some(c => c.role === 'symbol' || c.part && (both
      ? !both.parts.some(p => p.role === c.role && head(c.role, p.part) === head(c.role, c.part))
      : head(c.role, c.part) !== head(c.role, row[c.role === 'semantic' ? 1 : 2]))
      && !(c.role === 'phonetic' && linked.get(c.part)?.size && linked.get(c.part)?.has(seriesHead(row[0]))))) continue
    if (!row[0] || !isHan(row[0])) continue
    const char = row[0], composition = both ?? unicodeComposition([row[1],row[2],row[3],row[4],row[7]])
    if (!composition) continue
    const code = 'U+' + char.codePointAt(0)?.toString(16).toUpperCase().padStart(4,'0')
    const readings = (row[6] ?? '').split(/\s+/).filter(Boolean).map(value => ({value, doculect:row[5]}))
    entries.push({id:char, code, mappedChar:char, ids:composition.ids, composition, readings})
  }
  return entries
}
