import { isHan } from '../../src/fold.js'
import { loadCharset, loadCharsetCodes, loadRecords } from './charsets.js'
import { loadGlyphIdsTable } from './glyph-ids.js'
import { RCC_CHARSET_ID, mapCharsetRccOverlap } from './rcc-data.js'
import { answer, answerChars, readClue } from './search.js'

/**
 * Use the same overlap as the set browser, including records without Unicode.
 * @param {import('./rcc-data.js').RccDataset | null} data
 * @param {import('./charsets.js').Charset | null} set
 * @param {string[] | undefined} live
 * @param {string[]} rest
 * @param {import('./roles.js').UnicodeEntry[]} [unicode]
 * @param {boolean} [part] `live` holds one level of the set
 */
export async function roleCandidates(data, set, live, rest, unicode = [], part = false) {
  let recordsInSet = data?.entries ?? []
  if (set?.id === RCC_CHARSET_ID) unicode = []
  if (set && set.id !== RCC_CHARSET_ID) {
    const members = live ? live.filter(isHan) : [...await loadCharset(set.id)]
    if (data) {
      const records = live ? live.filter(key => !isHan(key)).map(source => ({ document:'ids', kind:/** @type {const} */ ('ids'), source }))
        : set.records ? (await loadRecords(set.id)).records : []
      const codes = set.codes ? await loadCharsetCodes(set.id) : undefined
      const glyphIdsTable = records.length ? await loadGlyphIdsTable() ?? undefined : undefined
      const { uniqueIds } = mapCharsetRccOverlap(data, { setId:set.id, members, codes, records, glyphIdsTable, part })
      recordsInSet = recordsInSet.filter(e => uniqueIds.has(e.id))
    }
    const allowed = new Set(members)
    unicode = unicode.filter(e => allowed.has(e.mappedChar))
  }
  /** @type {import('./roles.js').Entry[]} */
  let entries = [...unicode, ...recordsInSet]
  for (const term of rest) {
    const clue = readClue(term, false)
    if (clue.kind === 'rcc') {
      entries = entries.filter(e => e.id === clue.value)
      continue
    }
    const chars = new Set(answerChars(await answer(clue)))
    entries = entries.filter(e => {
      if (!('allIds' in e)) return chars.has(e.mappedChar)
      if (clue.kind === 'strokes' && e.strokes !== null) return e.strokes === clue.value
      if (clue.kind === 'part' && e.allIds.some(seq => seq.includes(term))) return true
      if (clue.kind === 'code' && e.readings.some(r => r.value === term)) return true
      return chars.has(e.mappedChar)
    })
  }
  return entries
}
