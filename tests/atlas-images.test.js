import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { atlasImageKeys, atlasImageList, readKeys, releaseMark, servedListProblem } from '../scripts/atlas-images.mjs'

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

test('reads a stored list back', () => {
  const dir = mkdtempSync(join(tmpdir(), 'han-input-keys-'))
  try {
    writeFileSync(join(dir, 'keys.gz'), atlasImageList([key('a'), key('b')]).body)
    expect(readKeys(join(dir, 'keys.gz'))).toEqual([key('a'), key('b')])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('hashes the list as the file served and refuses an empty one', () => {
  const list = atlasImageList([key('a'), key('b')])
  expect(gunzipSync(list.body).toString()).toBe(`${key('a')}\n${key('b')}\n`)
  expect(list.sha256).toBe(createHash('sha256').update(list.body).digest('hex'))
  expect(list.count).toBe(2)
  expect(atlasImageList([key('a'), key('b')]).sha256).toBe(list.sha256)
  expect(() => atlasImageList([])).toThrow('empty')
})

test('accepts the served list only as the raw file its mark names', () => {
  const { body, sha256, count } = atlasImageList([key('a')])
  const mark = { path: 'atlas-images-0.txt.gz', sha256, count, since: '' }
  expect(servedListProblem({ headers: new Headers(), bytes: body }, mark)).toBe(null)
  expect(servedListProblem({ headers: new Headers({ 'content-encoding': 'gzip' }), bytes: body }, mark)).toContain('Content-Encoding gzip')
  expect(servedListProblem({ headers: new Headers(), bytes: gunzipSync(body) }, mark)).toContain('other contents')
})

test('keeps the mark of an unchanged list and never revives a withdrawn one', async () => {
  const first = atlasImageList([key('a')]), second = atlasImageList([key('b')])
  /** @type {{ mark: import('../scripts/atlas-images.mjs').AtlasImages | null, lists: Set<string> }} */
  const site = { mark: null, lists: new Set() }
  const read = /** @type {any} */ (async (/** @type {string} */ url) => url.includes('build.json')
    ? Response.json({ commit: 'x', ...(site.mark ? { atlas_images: site.mark } : {}) })
    : new Response(null, { status: site.lists.has(url.slice('https://site/data/'.length)) ? 200 : 404 }))
  // One deploy: the new list replaces the old, and the mark follows unless the deploy stops before that.
  const deploy = async (/** @type {typeof first} */ list, /** @type {string} */ time, stops = false) => {
    const mark = await releaseMark('https://site/data/', list, { now: new Date(time), read })
    site.lists = new Set([mark.path])
    const oldMarkValid = !!site.mark && site.lists.has(site.mark.path)
    if (!stops) site.mark = mark
    return { mark, oldMarkValid }
  }
  const { mark } = await deploy(first, '2026-12-01T00:00:00Z')
  expect(mark).toEqual({ path: `atlas-images-${first.sha256.slice(0, 16)}-20261201000000000.txt.gz`, sha256: first.sha256, count: 1, since: '2026-12-01T00:00:00.000Z' })
  expect((await deploy(first, '2026-12-02T00:00:00Z')).mark).toEqual(mark)
  // Other data goes up halfway, then the first data returns, once stopping short as well.
  await deploy(second, '2026-12-03T00:00:00Z', true)
  for (const [time, stops] of /** @type {const} */ ([['2026-12-04T00:00:00Z', true], ['2026-12-05T00:00:00Z', false]])) {
    const again = await deploy(first, time, stops)
    expect(again.mark.since).toBe(new Date(time).toISOString())
    expect(again.mark.path).not.toBe(mark.path)
    expect(again.oldMarkValid).toBe(false)
  }
  const offline = /** @type {any} */ (async () => { throw new Error('offline') })
  expect((await releaseMark('https://site/data/', first, { now: new Date('2026-12-06T00:00:00Z'), read: offline })).since).toBe('2026-12-06T00:00:00.000Z')
})
