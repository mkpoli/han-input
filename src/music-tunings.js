// The tunings (管位) of 南管: the signs a piece in each of them uses, one place per pitch. The printed table has 22
// unlabelled columns; the pitches over them follow the staff of 吳世忠.
import data from '../data/music-tunings.json' with { type: 'json' }

/** @typedef {import('./music.js').MusicEntry} MusicEntry */
/** @typedef {{ name: string, key: string, signs: (MusicEntry | undefined)[] }} Tuning `key` is the note printed as 音調. */

/**
 * The table with its signs taken from the catalogue.
 * @param {readonly MusicEntry[]} entries @returns {{ sourceId: string, pitchSourceId: string, pitches: string[], tunings: Tuning[] }}
 */
export function tuningTable(entries) {
  const byId = new Map(entries.map(entry => [entry.id, entry]))
  return {
    ...data,
    tunings: data.tunings.map(({ name, key, signs }) => ({ name, key, signs: signs.map(id => (id ? byId.get(id) : undefined)) })),
  }
}
