// Supplementary-plane characters are drawn by sliced faces fetched when a character needs them. A
// grid asks for hundreds at once: while the slice is missing the browser searches every installed
// font per glyph on the main thread, which freezes a large grid for seconds. Asking for the slice
// before the grid is laid out keeps that search off the page.

const TIMEOUT = 10000

/** @typedef {{ unicodeRange: string, load: () => Promise<unknown> }} Face */

/** @param {string} range a CSS unicode-range @returns {[number, number][]} */
export function parseRange(range) {
  return range.split(',').map(part => {
    const [from, to = from] = part.trim().replace(/^u\+/iu, '').split('-')
    return [parseInt(from.replaceAll('?', '0'), 16), parseInt(to.replaceAll('?', 'F'), 16)]
  })
}

/**
 * The faces that draw these characters. Where several claim a character the last one draws it, while
 * `document.fonts.load` would fetch them all: a small page font and the megabyte slice it overrides.
 * @template {{ ranges: [number, number][] }} T
 * @param {readonly T[]} faces in the order of the style sheets @param {Iterable<string>} chars @returns {Set<T>}
 */
export function facesFor(faces, chars) {
  /** @type {Set<T>} */
  const out = new Set()
  for (const char of new Set(chars)) {
    const code = char.codePointAt(0) ?? 0
    const face = faces.findLast(({ ranges }) => ranges.some(([from, to]) => code >= from && code <= to))
    if (face) out.add(face)
  }
  return out
}

/** @type {{ face: Face, ranges: [number, number][] }[] | null} */
let extension = null
function extensionFaces() {
  if (extension?.length) return extension
  extension = [...document.fonts].filter(face => face.family.replace(/["']/gu, '') === 'Han Ext')
    .map(face => ({ face, ranges: parseRange(face.unicodeRange) }))
  return extension
}

/**
 * Wait until the face that draws these characters has arrived. BMP characters are left to system
 * faces, since the site's own slices for them are close to a megabyte each, and a stalled face holds the page for no
 * longer than the timeout.
 * @param {Iterable<string>} chars
 * @returns {Promise<void>}
 */
export async function loadGlyphs(chars) {
  if (typeof document === 'undefined' || !document.fonts) return
  const text = [...chars].filter(char => (char.codePointAt(0) ?? 0) >= 0x10000).join('')
  if (!text) return
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer
  try {
    await Promise.race([
      Promise.allSettled([...facesFor(extensionFaces(), text)].map(({ face }) => face.load())),
      new Promise(resolve => { timer = setTimeout(resolve, TIMEOUT) }),
    ])
  } finally {
    clearTimeout(timer)
  }
}
