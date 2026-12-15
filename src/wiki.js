import { isHan } from './fold.js'

/**
 * @typedef {{kind:'post', field:string, text:string, source:string, original?:string}} Post
 * @typedef {{kind:'dialect', key:string, sets:string[], readings:[string,string][], def:string, note:string, source:string}} Usage
 * @typedef {{kind:'hun'} & import('../app/lib/hun.js').Reading} Hun
 * @typedef {Post | Usage | Hun} Content
 * @typedef {{id:string, rev:number, base:number, action:string, actor:string, time:number, data:Content, suggestion:number}} Revision
 * @typedef {{id:string, base:number, action:string, data?:Content, target?:number}} Change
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

/** Source files have no row IDs. Key a sense by glyph and varieties, then by
 * occurrence among that glyph's senses in those varieties. Changes to a gloss,
 * reading or citation leave the identity intact.
 * @template {{char:string,ids?:string,sets:string[]}} T
 * @param {T[]} rows */
export function identifyRows(rows) {
  const seen = new Map()
  return rows.map(row => {
    const key = [...(row.char || row.ids || '')].map(part => part.codePointAt(0)?.toString(16)).join('-')
    const group = row.sets.map(id => id.slice('dialect_'.length)).sort().join('-')
    const base = 'row-' + key + '-' + group
    const occurrence = (seen.get(base) ?? 0) + 1
    seen.set(base, occurrence)
    return { ...row, id: base + '-' + occurrence }
  })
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
