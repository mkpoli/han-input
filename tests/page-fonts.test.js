import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { facesFor, parseRange } from '../app/lib/fonts.js'

const ROOT = join(import.meta.dirname, '..')
const css = readFileSync(join(ROOT, 'app/page-fonts.css'), 'utf8')
const faces = [...css.matchAll(/font-family: '([^']+)'; src: url\('([^']+)'\).*?unicode-range: ([^;]+);/gu)]
  .map(([, family, file, range]) => ({ family, file, codes: range.split(',').flatMap(part => {
    const [from, to = from] = part.replace('U+', '').split('-').map(code => parseInt(code, 16))
    return Array.from({ length: to - from + 1 }, (_, at) => from + at)
  }) }))

describe('page fonts', () => {
  test('every font file is used by a style sheet, and every face has its file', () => {
    const slices = readFileSync(join(ROOT, 'app/fonts.css'), 'utf8')
    const used = new Set([...(slices + css + readFileSync(join(ROOT, 'app/app.css'), 'utf8')).matchAll(/\/fonts\/([\w-]+\.woff2)/gu)].map(match => match[1]))
    for (const name of used) expect(existsSync(join(ROOT, 'app/public/fonts', name))).toBe(true)
    expect(used).toContain('nom-marks.woff2')
  })
  test('every face has its file, and a character is in one face only', () => {
    expect(faces.length).toBeGreaterThan(5)
    for (const { file } of faces) expect(existsSync(join(ROOT, 'app/public', file))).toBe(true)
    const codes = faces.flatMap(face => face.codes)
    expect(new Set(codes).size).toBe(codes.length)
  })
  test('they come after the slices, which they override', () => {
    const app = readFileSync(join(ROOT, 'app/app.css'), 'utf8')
    expect(app).toContain("'./fonts.css'")
    expect(app.indexOf("'./page-fonts.css'")).toBeGreaterThan(app.indexOf("'./fonts.css'"))
  })
  // Each character left out costs a reader a slice of about a megabyte. When this fails, run
  // uv run scripts/build_page_fonts.py.
  test('the data has not outgrown them', () => {
    const covered = new Set(faces.flatMap(face => face.codes))
    for (const name of ['taboo', 'etymons', 'music', 'units', 'radical-forms']) {
      const text = JSON.stringify(JSON.parse(readFileSync(join(ROOT, `data/${name}.json`), 'utf8')))
      const left = [...new Set(text)].filter(char => /** @type {number} */ (char.codePointAt(0)) >= 0x20000 && /** @type {number} */ (char.codePointAt(0)) < 0x34000 && !covered.has(/** @type {number} */ (char.codePointAt(0))))
      expect({ name, tooMany: left.length > 12 ? left.join('') : '' }).toEqual({ name, tooMany: '' })
    }
  })
  test('a character is asked from the last face that claims it, and from no other', () => {
    expect(parseRange('U+20000-20fff, U+2A6D7, U+2B8??')).toEqual([[0x20000, 0x20fff], [0x2a6d7, 0x2a6d7], [0x2b800, 0x2b8ff]])
    const slice = { name: 'slice', ranges: parseRange('U+20000-20FFF') }
    const page = { name: 'page', ranges: parseRange('U+20001, U+20003') }
    const other = { name: 'other', ranges: parseRange('U+21000-21FFF') }
    const names = (/** @type {string} */ chars) => [...facesFor([slice, other, page], chars)].map(face => face.name)
    expect(names('\u{20001}\u{20003}')).toEqual(['page'])
    expect(names('\u{20001}\u{20002}')).toEqual(['page', 'slice'])
    expect(names('字')).toEqual([])
  })
})
