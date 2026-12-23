// The five stroke classes a stroke-order method numbers 1–5 (or h/s/p/n/z in Rime stroke),
// for typing its codes from keys that show the strokes:
// 1/h horizontal, 2/s vertical, 3/p left-falling, 4/n dot, 5/z turning.

/** Each stroke class with its digit, Rime letter, and CJK stroke glyph. */
export const STROKE_KEYS = /** @type {const} */ ([
  { digit: '1', letter: 'h', stroke: '㇐' },
  { digit: '2', letter: 's', stroke: '㇑' },
  { digit: '3', letter: 'p', stroke: '㇒' },
  { digit: '4', letter: 'n', stroke: '㇔' },
  { digit: '5', letter: 'z', stroke: '㇕' },
])

/** The methods whose codes are strokes in writing order. */
export const STROKE_METHODS = new Set(['stroke', 'wubihua', 'cns-stroke-order', 'open-stroke-order'])

/** Stroke-order methods whose table codes use h/s/p/n/z instead of 1–5. */
export const LETTER_STROKE_METHODS = new Set(['stroke'])

/** @type {Record<string, string>} */
const DIGIT_TO_LETTER = { 1: 'h', 2: 's', 3: 'p', 4: 'n', 5: 'z' }
/** @type {Record<string, string>} */
const LETTER_TO_DIGIT = { h: '1', s: '2', p: '3', n: '4', z: '5' }

/**
 * The code token a stroke button inserts for `method`.
 * @param {string} method
 * @param {(typeof STROKE_KEYS)[number]} key
 */
export const strokeKeyOf = (method, key) => (LETTER_STROKE_METHODS.has(method) ? key.letter : key.digit)

/**
 * Default key-legend hint for a stroke-order method when the manifest omits `keys`.
 * @param {string} method
 */
export const strokeKeysHint = method => (LETTER_STROKE_METHODS.has(method) ? 'h, s, p, n, z / 1–5' : '1–5')

/**
 * Normalizes a folded query so both 1–5 and h/s/p/n/z work in any five-stroke method.
 * @param {string} method
 * @param {string} query
 */
export function normalizeStrokeQuery(method, query) {
  if (!STROKE_METHODS.has(method) || !query) return query
  if (LETTER_STROKE_METHODS.has(method)) return query.replace(/[1-5]/g, ch => DIGIT_TO_LETTER[ch] ?? ch)
  return query.replace(/[hspnz]/g, ch => LETTER_TO_DIGIT[ch] ?? ch)
}

/**
 * The keys some code goes on with after `typed`.
 * @param {Iterable<{ folded: string }>} rows
 * @param {string} typed
 * @returns {Set<string>}
 */
export function nextKeys(rows, typed) {
  const next = new Set()
  for (const row of rows) if (row.folded.length > typed.length && row.folded.startsWith(typed)) next.add(row.folded[typed.length])
  return next
}
