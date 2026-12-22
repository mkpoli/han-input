// Resolve Taiwan T-source codes (TC-/TD-/TE-, CNS 11643) to 字統 (zi.tools) IDS entries.
// Each CNS plane table at zi.tools/api/ma/ma/<plane>.json maps 4-digit decimal ku-ten positions
// to either an IDS (unencoded) or a Unicode character (encoded).

const T_SOURCE_RE = /\b(T[0-9A-F]+)-([0-9A-F]{2})([0-9A-F]{2})\b/i
const IDC_RE = /[\u2FF0-\u2FFF\u31EF]/u

/** @param {string | null | undefined} source */
export function parseTSourceCode(source) {
  if (typeof source !== 'string') return null
  const match = source.match(T_SOURCE_RE)
  if (!match) return null
  const hi = parseInt(match[2], 16)
  const lo = parseInt(match[3], 16)
  if (hi < 0x21 || hi > 0x7e || lo < 0x21 || lo > 0x7e) return null
  const ku = String(hi - 0x20).padStart(2, '0')
  const ten = String(lo - 0x20).padStart(2, '0')
  const prefix = match[1].toUpperCase()
  return {
    code: `${prefix}-${match[2].toUpperCase()}${match[3].toUpperCase()}`,
    plane: prefix.toLowerCase(),
    kuten: `${ku}${ten}`,
  }
}

/** @param {string} value */
export function isIdsString(value) {
  return typeof value === 'string' && IDC_RE.test(value)
}

/** @param {number} cp */
function isPrivateUse(cp) {
  return (cp >= 0xe000 && cp <= 0xf8ff) || (cp >= 0xf0000 && cp <= 0xffffd) || (cp >= 0x100000 && cp <= 0x10fffd)
}

/**
 * Pick one IDS sequence from a BabelStone IDS.TXT value cell such as `⿰月皇(G) ⿰⺼皇(T)`.
 * Prefers sequences tagged with `preferredRegion` (default `T`), then the first valid IDS.
 * @param {string} cell
 * @param {string} [preferredRegion]
 * @returns {string | null}
 */
export function pickBabelStoneIds(cell, preferredRegion = 'T') {
  if (typeof cell !== 'string' || !cell.trim()) return null
  /** @type {{ ids: string, regions: string }[]} */
  const candidates = []
  for (const token of cell.trim().split(/\s+/)) {
    const match = token.match(/^([^\s(]+)(?:\(([^)]*)\))?$/)
    if (!match) continue
    const ids = match[1]
    if (!isIdsString(ids)) continue
    candidates.push({ ids, regions: match[2] ?? '' })
  }
  if (!candidates.length) return null
  const clean = candidates.filter(c => !c.ids.includes('{'))
  const pool = clean.length ? clean : candidates
  const regional = pool.find(c => c.regions.includes(preferredRegion))
  return (regional ?? pool[0]).ids
}

/**
 * Build a ku-ten → glyph/IDS lookup map from a zi.tools/api/ma/ma/<plane>.json payload.
 * @param {{ rows?: unknown[] }} payload
 * @returns {Map<string, string>}
 */
export function indexZitongPlane(payload) {
  /** @type {Map<string, string>} */
  const map = new Map()
  for (const row of payload?.rows ?? []) {
    if (!Array.isArray(row) || typeof row[0] !== 'string' || typeof row[1] !== 'string') continue
    if (!map.has(row[0])) map.set(row[0], row[1])
  }
  return map
}

/**
 * Resolve a record's T-source code against 字統 plane tables.
 * When 字統 maps the T-source directly to an IDS, returns `{ ids, idsSource: 'zi.tools' }`.
 * When 字統 maps it to an encoded Unicode character, resolves that character's IDS via
 * `encodedIds` (preferring yi-bai-ids, then BabelStone T-region) and keeps `idsEntry` for the
 * zi.tools page link.
 * @param {string | null | undefined} source
 * @param {Map<string, Map<string, string>>} planes
 * @param {{ zitools?: Map<string, string>, babelstone?: Map<string, string> }} [encodedIds]
 * @returns {{ ids: string, idsSource: 'zi.tools', idsEntry?: string } | null}
 */
export function resolveTSourceIds(source, planes, encodedIds = {}) {
  const parsed = parseTSourceCode(source)
  if (!parsed) return null
  const entry = planes.get(parsed.plane)?.get(parsed.kuten)
  if (!entry) return null
  if (isIdsString(entry)) return { ids: entry, idsSource: 'zi.tools' }
  const chars = [...entry]
  if (chars.length === 1 && !isPrivateUse(chars[0].codePointAt(0) ?? 0)) {
    const ch = chars[0]
    const ids = encodedIds.zitools?.get(ch) ?? encodedIds.babelstone?.get(ch) ?? null
    if (ids && isIdsString(ids)) return { ids, idsSource: 'zi.tools', idsEntry: ch }
  }
  return null
}

/**
 * Apply 字統 IDS to every matching T-source record in place, removing han2ids `guess` on matched
 * records while keeping `guess` untouched on records without a T-source match.
 * @param {Record<string, any>[]} records
 * @param {Map<string, Map<string, string>>} planes
 * @param {{ zitools?: Map<string, string>, babelstone?: Map<string, string> }} [encodedIds]
 */
export function applyTSourceIdsToRecords(records, planes, encodedIds = {}) {
  let matched = 0
  let replacedGuess = 0
  let keptGuess = 0
  for (const record of records) {
    if (record.kind === 'ids') continue
    const resolved = resolveTSourceIds(record.source, planes, encodedIds)
    if (resolved) {
      record.ids = resolved.ids
      record.idsSource = resolved.idsSource
      if (resolved.idsEntry) record.idsEntry = resolved.idsEntry
      else delete record.idsEntry
      if (record.guess) {
        delete record.guess
        replacedGuess++
      }
      matched++
    } else if (record.guess) {
      keptGuess++
    }
  }
  return { matched, replacedGuess, keptGuess }
}
