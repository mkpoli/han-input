// The signs of the notation catalogue lined up by pitch. A source gives a pitch as a degree of the scale (1–7), as one
// of the twelve 律, or as a note name. The three are kept apart: which 律 a degree falls on depends on the mode, and
// which note 黃鐘 is depends on the period.

/** @typedef {import('./music.js').MusicEntry} MusicEntry */
/** @typedef {'degree' | 'lu' | 'note'} PitchScale */
/** @typedef {{ step: number, name: string, octave: number }} PitchPlace `step` counts semitones from 1, 黃鐘 or C. */
/** @typedef {{ entry: MusicEntry, name: string, octave: number }} PitchSign */
/** @typedef {{ id: string, system: string, subsystem: string }} PitchColumn */
/** @typedef {{ step: number, names: string[], cells: Map<string, PitchSign[]> }} PitchRow */
/** @typedef {{ scale: PitchScale, columns: PitchColumn[], rows: PitchRow[] }} PitchTable */

export const PITCH_SCALES = /** @type {const} */ (['degree', 'lu', 'note'])

export const LU_NAMES = ['黃鐘', '大呂', '太簇', '夾鐘', '姑洗', '仲呂', '蕤賓', '林鐘', '夷則', '南呂', '無射', '應鐘']
const DEGREE_STEPS = [0, 2, 4, 5, 7, 9, 11]
/** @type {Record<string, number>} */
const NOTE_STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
/** @type {Record<string, number>} */
const ACCIDENTALS = { '♯': 1, '♭': -1, '': 0 }
/** @type {Record<string, number>} */
const DOTS = { '\u0323': -1, '\u0324': -2, '\u0307': 1, '\u0308': 2 }
/** @type {Record<string, number>} */
const LU_OCTAVES = { 清: 1, 重清: 2, 倍: -1, 下倍: -2, '': 0 }

const LU = new RegExp(`^(重清|清|下倍|倍)?(${LU_NAMES.join('|')})`)

/** The octave written out as `+1 oct` or `−1 oct`. @param {string} pitch */
function writtenOctave(pitch) {
  const match = pitch.match(/([+−])(\d) oct/)
  return match ? Number(match[2]) * (match[1] === '+' ? 1 : -1) : null
}

/**
 * Where a pitch stands, or null when the source gives a string, a hole or a technique and no pitch. A sign for two
 * pitches (`太簇／大呂`, `姑洗＋南呂`) has two places.
 * @param {string} pitch @returns {{ scale: PitchScale, places: PitchPlace[] } | null}
 */
export function placePitch(pitch) {
  const parts = pitch.split(/[／＋]/).map(part => ({ match: part.match(LU), octave: writtenOctave(part) }))
  if (parts[0].match) {
    /** @type {PitchPlace[]} */
    const places = []
    for (const { match, octave } of parts) {
      if (!match) continue
      const place = { step: LU_NAMES.indexOf(match[2]), name: match[2], octave: octave ?? LU_OCTAVES[match[1] ?? ''] }
      if (!places.some(seen => seen.step === place.step && seen.octave === place.octave)) places.push(place)
    }
    return { scale: 'lu', places }
  }
  const note = pitch.match(/^([A-G])([♯♭]?)(\d)/)
  if (note) {
    const step = (NOTE_STEPS[note[1]] + ACCIDENTALS[note[2]] + 12) % 12
    return { scale: 'note', places: [{ step, name: note[1] + note[2], octave: Number(note[3]) }] }
  }
  const degree = pitch.normalize('NFD').match(/^([♯♭]?)([1-7])([\u0323\u0324\u0307\u0308]?)(?=$|[\s,])/)
  if (degree) {
    const step = (DEGREE_STEPS[Number(degree[2]) - 1] + ACCIDENTALS[degree[1]] + 12) % 12
    return { scale: 'degree', places: [{ step, name: degree[1] + degree[2], octave: writtenOctave(pitch) ?? DOTS[degree[3]] ?? 0 }] }
  }
  return null
}

/** The registers of 工乂譜 and the parts of 宮商字譜 are one notation each. @param {MusicEntry} entry @returns {PitchColumn} */
function columnOf({ system, subsystem }) {
  const whole = system === 'wuyin' || /^(low|mid|high)-register$/.test(subsystem)
  return { id: whole ? system : `${system}/${subsystem}`, system, subsystem: whole ? '' : subsystem }
}

/**
 * One table per scale: a row for each pitch, a column for each notation, and the signs of a cell from low to high.
 * @param {readonly MusicEntry[]} entries @returns {{ tables: PitchTable[], unplaced: number }}
 */
export function pitchTables(entries) {
  /** @type {Map<PitchScale, { columns: Map<string, PitchColumn>, rows: Map<number, PitchRow> }>} */
  const scales = new Map()
  let unplaced = 0
  for (const entry of entries) {
    const placed = placePitch(entry.pitch)
    if (!placed) {
      unplaced++
      continue
    }
    const table = scales.get(placed.scale) ?? { columns: new Map(), rows: new Map() }
    scales.set(placed.scale, table)
    const column = columnOf(entry)
    if (!table.columns.has(column.id)) table.columns.set(column.id, column)
    for (const { step, name, octave } of placed.places) {
      const row = table.rows.get(step) ?? { step, names: [], cells: new Map() }
      table.rows.set(step, row)
      if (!row.names.includes(name)) row.names.push(name)
      row.cells.set(column.id, [...row.cells.get(column.id) ?? [], { entry, name, octave }])
    }
  }
  const tables = PITCH_SCALES.flatMap(scale => {
    const table = scales.get(scale)
    if (!table) return []
    const rows = [...table.rows.values()].sort((a, b) => a.step - b.step)
    for (const row of rows) for (const signs of row.cells.values()) signs.sort((a, b) => a.octave - b.octave)
    return [{ scale, columns: [...table.columns.values()], rows }]
  })
  return { tables, unplaced }
}
