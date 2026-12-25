import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { atlasImageKeys, atlasImageList, firstShown, servedListProblem } from '../scripts/atlas-images.mjs'

const key = (/** @type {string} */ digit) => digit.repeat(64)

test('lists the images of dictionary cuts and every address written out, once and in order', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-atlas-'))
  try {
    const data = join(root, 'data'), dist = join(root, 'dist')
    mkdirSync(join(data, 'q'), { recursive: true })
    mkdirSync(join(dist, 'assets'), { recursive: true })
    writeFileSync(join(data, 'q', 'a7.gz'), gzipSync(JSON.stringify({
      東: { guangyun: [['東', '春方也']], _ga: {
        guangyun: [[key('b'), key('a'), 'gy-song', [0, 0, 0.5, 0.5]], [key('c'), '', 'gy-ioc']],
        kangxi: [[key('b'), key('d'), 'kx-wul']],
      } },
      // The page shows neither image of a cut without a valid character image.
      江: { _ga: { guangyun: [['bad', key('9'), 'gy-song']] } },
      河: { guangyun: [['歌', '水名']] },
    })))
    writeFileSync(join(data, 'notes.json.gz'), gzipSync(`{"image":"https://glyphatlas.org/atlas/media/${key('e')}.webp"}`))
    writeFileSync(join(dist, 'assets', 'app.js'), `x="https://glyphatlas.org/atlas/media/${key('f')}.webp";y="${key('8')}"`)
    writeFileSync(join(dist, 'assets', 'font.woff2'), `/atlas/media/${key('7')}.webp`)
    expect(atlasImageKeys([data, dist])).toEqual(['a', 'b', 'c', 'd', 'e', 'f'].map(key))
    writeFileSync(join(data, 'q', 'broken.gz'), 'not gzip')
    expect(() => atlasImageKeys([data])).toThrow()
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('names the list by the hash of the file served and refuses an empty one', () => {
  const { body, mark } = atlasImageList([key('a'), key('b')])
  expect(gunzipSync(body).toString()).toBe(`${key('a')}\n${key('b')}\n`)
  expect(mark).toEqual({ path: `atlas-images-${mark.sha256.slice(0, 16)}.txt.gz`, sha256: createHash('sha256').update(body).digest('hex'), count: 2 })
  expect(atlasImageList([key('a'), key('b')]).mark).toEqual(mark)
  expect(atlasImageList([key('a')]).mark.path).not.toBe(mark.path)
  expect(() => atlasImageList([])).toThrow('empty')
})

test('accepts the served list only as the raw file its mark names', () => {
  const { body, mark } = atlasImageList([key('a')])
  expect(servedListProblem({ headers: new Headers(), bytes: body }, mark)).toBe(null)
  expect(servedListProblem({ headers: new Headers({ 'content-encoding': 'gzip' }), bytes: body }, mark)).toContain('Content-Encoding gzip')
  expect(servedListProblem({ headers: new Headers(), bytes: gunzipSync(body) }, mark)).toContain('other contents')
})

test('keeps the time a list went live while the site still shows exactly that list', async () => {
  const { mark } = atlasImageList([key('a')])
  const now = new Date('2026-12-26T12:00:00Z'), since = '2026-12-20T08:00:00.000Z'
  const shown = (/** @type {unknown} */ build, listStatus = 200) => firstShown('https://site/data/', mark, {
    now, read: /** @type {any} */ (async (/** @type {string} */ url) => url.includes('build.json') ? Response.json(build) : new Response(null, { status: listStatus })),
  })
  expect(await shown({ commit: 'x', atlas_images: { ...mark, since } })).toBe(since)
  // Another list, a mark without a list, or a list withdrawn by a deploy that stopped starts the time anew.
  expect(await shown({ commit: 'x', atlas_images: { ...mark, sha256: 'other', since } })).toBe(now.toISOString())
  expect(await shown({ commit: 'x' })).toBe(now.toISOString())
  expect(await shown({ commit: 'x', atlas_images: { ...mark, since } }, 404)).toBe(now.toISOString())
  expect(await firstShown('https://site/data/', mark, { now, read: /** @type {any} */ (async () => { throw new Error('offline') }) })).toBe(now.toISOString())
})
