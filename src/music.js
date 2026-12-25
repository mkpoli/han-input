// Hanzi-based East Asian musical notation catalogue: Gongche (Kunqu, Cantonese,
// Ryukyuan Kunkunshi), Nanguan Gongyi, Guqin Jianzipu, Dunhuang Pipa & Song Suzipu, Five-Tone,
// Twelve-Pitch Lülü & Korean Jeongganbo/Yuljabo, and Japanese Hōgaku (Gagaku, Koto, Shakuhachi).

import { traditionalName } from './jianzi-n2645.js'

/** @typedef {'gongche' | 'nanguan' | 'jianzi' | 'suzipu' | 'wuyin' | 'lulu' | 'hogaku'} MusicSystem */

/**
 * @typedef {{
 *   id: string,
 *   shortLabel: string,
 *   label: string,
 *   url?: string,
 * }} MusicSource
 */

/**
 * @typedef {{
 *   id: string,
 *   system: MusicSystem,
 *   subsystem: string,
 *   char?: string,
 *   variants?: string[],
 *   components?: string[],
 *   ids?: string,
 *   reading: string,
 *   pitch: string,
 *   roleZh: string,
 *   roleEn: string,
 *   sourceId: string,
 *   refs?: string[],
 *   citation?: string,
 * }} MusicEntry
 */

/** @typedef {{ sources: MusicSource[], entries: MusicEntry[] }} MusicDataset */

// `wuyin` is labelled 宮商字譜, the name in 《清史稿》卷304 (source `qingshigao-304`).
export const MUSIC_SYSTEMS = /** @type {const} */ ([
  'gongche',
  'nanguan',
  'jianzi',
  'suzipu',
  'wuyin',
  'lulu',
  'hogaku',
])

/** Other names matched by search; the tab shows them through `music.systemAliases.*`. @type {Partial<Record<MusicSystem, readonly string[]>>} */
export const MUSIC_SYSTEM_ALIASES = {
  wuyin: ['宮商譜', '五音譜'],
}

/** @type {Record<MusicSystem, readonly string[]>} */
export const MUSIC_SUBSYSTEMS = {
  gongche: ['core', 'cantonese', 'beat', 'guqin', 'kunkunshi'],
  nanguan: ['low-register', 'mid-register', 'high-register'],
  jianzi: ['core-fingering', 'left-finger', 'auxiliary', 'initial', 'position', 'other-sign', 'small-sign', 'compound'],
  suzipu: ['dunhuang', 'song-suzipu'],
  wuyin: ['five-tones', 'bianyin', 'register'],
  lulu: ['twelve-lulu', 'yuljabo'],
  hogaku: ['sho', 'ryuteki', 'hichiriki', 'koto', 'shakuhachi'],
}

/**
 * The hand-kept dataset with the generated 減字譜 letters placed ahead of its 減字譜 compounds.
 * @param {MusicDataset} dataset @param {readonly MusicEntry[]} letters @returns {MusicDataset}
 */
export function withJianziLetters(dataset, letters) {
  const at = dataset.entries.findIndex(entry => entry.system === 'jianzi')
  const entries = [...dataset.entries]
  entries.splice(at < 0 ? entries.length : at, 0, ...letters)
  return { ...dataset, entries }
}

/** Format the code point(s) of a glyph string as `U+XXXX`. @param {string} [glyph] */
export function codePointHex(glyph) {
  if (!glyph) return ''
  return [...glyph]
    .map(ch => 'U+' + (ch.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0'))
    .join(' ')
}

/** Count entries per notation system. @param {readonly MusicEntry[]} entries */
export function countBySystem(entries) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const entry of entries) {
    counts.set(entry.system, (counts.get(entry.system) ?? 0) + 1)
  }
  return counts
}

/** Count entries per subsystem within a given system. @param {readonly MusicEntry[]} entries @param {MusicSystem} system */
export function countBySubsystem(entries, system) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const entry of entries) {
    if (entry.system !== system) continue
    counts.set(entry.subsystem, (counts.get(entry.subsystem) ?? 0) + 1)
  }
  return counts
}

/**
 * Filter musical notation entries by system, subsystem, and free-text query.
 * @param {readonly MusicEntry[]} entries
 * @param {{ system?: string, subsystem?: string, query?: string }} options
 */
export function filterMusicEntries(entries, { system = 'all', subsystem = 'all', query = '' } = {}) {
  const needle = query.trim().toLowerCase()
  const traditional = traditionalName(needle)
  return entries.filter(entry => {
    if (system !== 'all' && entry.system !== system) return false
    if (subsystem !== 'all' && entry.subsystem !== subsystem) return false
    if (!needle) return true
    const haystack = [
      entry.char ?? '',
      codePointHex(entry.char),
      ...(entry.variants ?? []),
      ...(entry.components ?? []),
      entry.ids ?? '',
      entry.reading,
      entry.pitch,
      entry.roleZh,
      entry.roleEn,
      entry.citation ?? '',
      entry.system,
      ...(MUSIC_SYSTEM_ALIASES[entry.system] ?? []),
      entry.subsystem,
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(needle) || haystack.includes(traditional)
  })
}

/**
 * The structures of signs without a code point, which are shown as drawings.
 * @param {readonly MusicEntry[]} entries
 */
export const drawnSequences = entries =>
  [...new Set(entries.flatMap(entry => (!entry.char && entry.ids ? [entry.ids] : [])))]

/**
 * An entry as a wiki record describes it. A record names either a listed source or a citation of its own, and
 * keeps its citation when the page no longer lists its source.
 * @param {string} id @param {import('./wiki.js').Music} data @param {ReadonlySet<string>} sourceIds @returns {MusicEntry}
 */
export function musicEntryOf(id, data, sourceIds) {
  const { kind: _, source, sourceId = '', ...fields } = data
  return sourceIds.has(sourceId) ? { ...fields, id, sourceId } : { ...fields, id, sourceId: '', citation: source }
}

/**
 * The entries with the wiki's current records laid over them. An edited entry keeps its place and an added one
 * follows its group. A removed record shows the shipped entry again.
 * @param {MusicDataset} dataset @param {readonly import('./wiki.js').Revision[]} heads @returns {MusicEntry[]}
 */
export function withMusicRevisions({ entries, sources }, heads) {
  const sourceIds = new Set(sources.map(source => source.id))
  /** @type {Map<string, MusicEntry>} */
  const edits = new Map()
  for (const { id, action, data } of heads) {
    if (!id.startsWith('music-') || action === 'suggest' || action === 'remove' || data?.kind !== 'music') continue
    edits.set(id.slice(6), musicEntryOf(id.slice(6), data, sourceIds))
  }
  if (!edits.size) return [...entries]
  const shown = entries.map(entry => edits.get(entry.id) ?? entry)
  const shipped = new Set(entries.map(entry => entry.id))
  for (const entry of [...edits.values()].filter(edit => !shipped.has(edit.id)).sort((a, b) => (a.id < b.id ? -1 : 1))) {
    let at = shown.findLastIndex(other => other.system === entry.system && other.subsystem === entry.subsystem)
    if (at < 0) at = shown.findLastIndex(other => other.system === entry.system)
    shown.splice(at < 0 ? shown.length : at + 1, 0, entry)
  }
  return shown
}
