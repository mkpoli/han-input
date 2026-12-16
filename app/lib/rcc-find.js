import { isHan } from '../../src/fold.js'
import { loadCharset, loadCharsetCodes, loadRecords } from './charsets.js'
import { loadGlyphIdsTable } from './glyph-ids.js'
import { RCC_CHARSET_ID, mapCharsetRccOverlap } from './rcc-data.js'
import { answer, answerChars, readClue } from './search.js'


/**
 * Use the same overlap as the set browser, including records without Unicode.
 * @param {import('./rcc-data.js').RccDataset} data
 * @param {import('./charsets.js').Charset | null} set
 * @param {string[] | undefined} live
 * @param {string[]} rest
 */
export async function roleCandidates(data, set, live, rest) {
  let entries = data.entries
  if (set && set.id !== RCC_CHARSET_ID) {
    const members = live ? live.filter(isHan) : [...await loadCharset(set.id)]
    const records = live ? live.filter(key => !isHan(key)).map(source => ({ document:'ids', kind:/** @type {const} */ ('ids'), source }))
      : set.records ? (await loadRecords(set.id)).records : []
    const codes = set.codes ? await loadCharsetCodes(set.id) : undefined
    const glyphIdsTable = records.length ? await loadGlyphIdsTable() ?? undefined : undefined
    const { uniqueIds } = mapCharsetRccOverlap(data, { setId:set.id, members, codes, records, glyphIdsTable })
    entries = entries.filter(e => uniqueIds.has(e.id))
  }
  for (const term of rest) {
    const clue = readClue(term, false)
    if (clue.kind === 'rcc') {
      entries = entries.filter(e => e.id === clue.value)
      continue
    }
    const chars = new Set(answerChars(await answer(clue)))
    entries = entries.filter(e => {
      if (clue.kind === 'strokes' && e.strokes !== null) return e.strokes === clue.value
      if (clue.kind === 'part' && e.allIds.some(seq => seq.includes(term))) return true
      if (clue.kind === 'code' && e.readings.some(r => r.value === term)) return true
      return chars.has(e.mappedChar)
    })
  }
  return entries
}
