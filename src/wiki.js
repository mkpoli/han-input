import { isHan } from './fold.js'

export const pdfLimit = 2 * 1024 * 1024

/** Topics that take changes from signed-in people and the community bot only. Reading stays open to all. */
export const ACCOUNT_TOPICS = new Set(['page:/music'])

/**
 * @typedef {{kind:'post', field:string, text:string, source:string, original?:string}} Post
 * @typedef {{kind:'dialect', key:string, sets:string[], readings:[string,string][], def:string, note:string, source:string}} Usage
 * @typedef {{kind:'hun', pdf?:number} & import('../app/lib/hun.js').Reading} Hun
 * @typedef {{kind:'merge', part:string, head:string, merge:boolean, source:string, note?:string}} Merge
 * @typedef {{kind:'hierarchy', part:string, parent:string, link:boolean, source:string, note?:string}} Hierarchy
 * @typedef {{kind:'taboo', id:string, char:string, tabooForm:string, altForms?:string[], ids?:string, formIds?:Record<string, string>, category?:import('./taboo.js').TabooCategory, evidence?:import('./taboo.js').TabooEvidenceTier, script?:import('./taboo.js').TabooScript, wording?:string, dynasty:import('./taboo.js').TabooDynasty, ruler:string, rulerEn:string, rule:import('./taboo.js').TabooEntry['kind'], change?:import('./taboo.js').TabooChange[], avoids?:string, omissionZh:string, omissionEn:string, source:string}} Taboo
 * @typedef {{kind:'radical', parent:number, glyph:string, split:boolean, source:string, note?:string}} Radical
 * @typedef {{kind:'music', system:import('./music.js').MusicSystem, subsystem:string, char?:string, ids?:string, variants?:string[], components?:string[], reading:string, pitch:string, roleZh:string, roleEn:string, sourceId?:string, refs?:string[], source:string}} Music
 * @typedef {Post | Usage | Hun | Merge | Hierarchy | Taboo | Radical | Music} Content
 * @typedef {{id:string, rev:number, base:number, action:string, actor:string, author?:string, time:number, data:Content, suggestion:number}} Revision
 * @typedef {{id:string, base:number, action:string, data?:Content, target?:number, removePdf?:boolean}} Change
 */

export const dialectHues = /** @type {Record<string, number>} */ ({
  dialect_guan: 250, dialect_jin: 55, dialect_wu: 150, dialect_hui: 95, dialect_gan: 30, dialect_xiang: 0,
  dialect_hakka: 120, dialect_yue: 20, dialect_min: 200, dialect_min_dong: 225, dialect_min_nan: 180,
  dialect_ping: 75, dialect_kokuji: 330, dialect_gukja: 290,
})

/** @param {string} key */
export function dialectKey(key) {
  if (isHan(key)) return true
  if (!/^[⿰-⿿㇯]/u.test(key) || key.length > 120) return false
  let slots = 1
  for (const part of key) {
    if (!slots--) return false
    if (/[⿲⿳]/u.test(part)) slots += 3
    else if (/[⿾⿿]/u.test(part)) slots++
    else if (/[⿰-⿽㇯]/u.test(part)) slots += 2
    else if (!isHan(part) && !/[㇀-㇣〇〢-〩]/u.test(part)) return false
  }
  return slots === 0
}

/** The record id of a decision on filing one phonetic component under another.
 * @param {string} part @param {string} head */
export const mergeId = (part, head) => 'merge-' + [part, head].map(char => (char.codePointAt(0) ?? 0).toString(16)).join('-')

/** The record id of a decision on filing one phonetic component as a sub-phonophore under a parent.
 * @param {string} part @param {string} parent */
export const hierarchyId = (part, parent) => 'hierarchy-' + [part, parent].map(char => (char.codePointAt(0) ?? 0).toString(16)).join('-')

/** The record id of a decision on browsing a character as a radical apart from its Kangxi radical.
 * @param {number} parent @param {string} glyph */
export const radicalId = (parent, glyph) => `radical-${parent}-${(glyph.codePointAt(0) ?? 0).toString(16)}`

/** @param {Revision[]} existing @param {Revision[]} incoming */
export function mergeHistory(existing, incoming) {
  const rows = new Map([...existing, ...incoming].map(row => [row.rev, row]))
  return [...rows.values()].sort((a, b) => b.rev - a.rev)
}

/** A head can move to a later snapshot page while it is being read. Reconcile by
 * record and revision, independent of HTTP and socket delivery order.
 * @param {Revision[]} rows */
export function currentHeads(rows) {
  /** @type {Map<string, Revision>} */
  const heads = new Map()
  const reviewed = new Set(rows.map(row => row.suggestion).filter(Boolean))
  for (const row of rows) {
    if (row.action === 'dismiss' || reviewed.has(row.rev)) continue
    const slot = row.action === 'suggest' ? '?' + row.rev : row.id
    if ((heads.get(slot)?.rev ?? 0) < row.rev) heads.set(slot, row)
  }
  return Array.from(heads.values()).sort((a,b) => b.rev - a.rev)
}
