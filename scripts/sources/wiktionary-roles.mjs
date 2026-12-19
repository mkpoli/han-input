// The meaning and sound parts that Wiktionary names for a Chữ Nôm or Sawndip character,
// read from the {{Han compound}} template that wiktextract keeps with each entry.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CACHE } from '../lib.mjs'
import { isHan } from '../../src/fold.js'

/** The single meaning part and single sound part of each two-part phono-semantic
 * {{Han compound}} in the entry's own language.
 * @param {{ word?: string, lang_code?: string, etymology_templates?: { name: string, args?: Record<string, string> }[] }} entry
 * @returns {[string, string][]} */
export function compoundRoles(entry) {
  const word = entry.word ?? ''
  if ([...word].length !== 1 || !isHan(word)) return []
  /** @type {[string, string][]} */
  const out = []
  for (const { name, args = {} } of entry.etymology_templates ?? []) {
    if (name !== 'Han compound' || args.lang !== entry.lang_code || args.ls !== 'psc') continue
    const parts = Object.keys(args).filter(key => /^\d+$/.test(key) && args[key].trim()).sort((a, b) => Number(a) - Number(b))
    if (parts.length !== 2) continue
    const semantic = parts.find(key => args[`c${key}`] === 's'), phonetic = parts.find(key => args[`c${key}`] === 'p')
    if (!semantic || !phonetic) continue
    const [s, p] = [args[semantic], args[phonetic]]
    if ([...s].length === 1 && [...p].length === 1 && isHan(s) && isHan(p) && s !== p && s !== word && p !== word) out.push([s, p])
  }
  return out
}

/** The analyses build_wiktionary.mjs wrote, one per character. A character analysed
 * differently in two languages keeps neither.
 * @param {string} [file]
 * @returns {Map<string, {semantic: string, phonetic: string, language: string}>} */
export function readCompoundRoles(file = join(CACHE, 'wikt-compounds.tsv')) {
  /** @type {Map<string, {semantic: string, phonetic: string, language: string}>} */
  const roles = new Map()
  const conflicts = new Set()
  if (!existsSync(file)) return roles
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [language, char, semantic, phonetic] = line.split('\t')
    if (!phonetic) continue
    const seen = roles.get(char)
    if (seen && (seen.semantic !== semantic || seen.phonetic !== phonetic)) conflicts.add(char)
    else if (!seen) roles.set(char, { semantic, phonetic, language })
  }
  for (const char of conflicts) roles.delete(char)
  return roles
}
