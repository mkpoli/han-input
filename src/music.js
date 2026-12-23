// Hanzi-based East Asian musical notation catalogue: Gongche (Kunqu, Cantonese,
// Ryukyuan Kunkunshi), Nanguan Gongyi, Guqin Jianzipu, Dunhuang Pipa & Song Suzipu, Five-Tone,
// Twelve-Pitch Lülü & Korean Jeongganbo/Yuljabo, and Japanese Hōgaku (Gagaku, Koto, Shakuhachi).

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
 * }} MusicEntry
 */

/** @typedef {{ sources: MusicSource[], entries: MusicEntry[] }} MusicDataset */

// `wuyin` is labelled 宮商字譜, the name in 《清史稿》卷304 (「壇廟朝會樂章，考定宮商字譜，備載於篇」).
export const MUSIC_SYSTEMS = /** @type {const} */ ([
  'gongche',
  'nanguan',
  'jianzi',
  'suzipu',
  'wuyin',
  'lulu',
  'hogaku',
])

/** @type {Record<MusicSystem, readonly string[]>} */
export const MUSIC_SUBSYSTEMS = {
  gongche: ['core', 'cantonese', 'kunkunshi'],
  nanguan: ['low-register', 'mid-register', 'high-register'],
  jianzi: ['right-hand', 'left-hand', 'timbre', 'compound'],
  suzipu: ['dunhuang', 'song-suzipu'],
  wuyin: ['five-tones', 'bianyin', 'register'],
  lulu: ['twelve-lulu', 'yuljabo'],
  hogaku: ['sho', 'ryuteki', 'hichiriki', 'koto', 'shakuhachi'],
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
      entry.system,
      entry.subsystem,
    ]
      .join(' ')
      .toLowerCase()
    return haystack.includes(needle)
  })
}

/**
 * The structures of signs without a code point, which are shown as drawings.
 * @param {readonly MusicEntry[]} entries
 */
export const drawnSequences = entries =>
  [...new Set(entries.flatMap(entry => (!entry.char && entry.ids ? [entry.ids] : [])))]
