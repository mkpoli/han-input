import { expect, test } from 'bun:test'
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { dropWithdrawn, goneImages, withdrawnKeys } from '../scripts/withdrawn-images.mjs'

const key = (/** @type {string} */ digit) => digit.repeat(64)
const line = (/** @type {string} */ digit) => JSON.stringify({ key: key(digit), book: 'gy', at: '2026-12-26T00:00:00Z', publish: 'x', shown_by: null })
/** Answers 404 for these images, an error for `down`, and 200 for the rest. */
const site = (/** @type {string[]} */ gone, down = '') => /** @type {any} */ (async (/** @type {string} */ url) => {
  if (down && url.includes(key(down))) return new Response(null, { status: 503 })
  return new Response(null, { status: gone.some(digit => url.endsWith(`/${key(digit)}.webp`)) ? 404 : 200 })
})

test('reads the list packed, unpacked, or not there yet', () => {
  const text = `${line('a')}\n${line('b')}\n${line('a')}\n`
  expect([...withdrawnKeys(gzipSync(text))]).toEqual([key('a'), key('b')])
  expect([...withdrawnKeys(Buffer.from(text))]).toEqual([key('a'), key('b')])
  expect(withdrawnKeys(new Uint8Array()).size).toBe(0)
  expect(() => withdrawnKeys(Buffer.from('{"key":"short"}'))).toThrow('no image key')
})

test('counts an image as gone only when its address answers 404', async () => {
  expect([...await goneImages([key('a'), key('b'), key('c')], site(['a'], 'b'))]).toEqual([key('a')])
  const offline = /** @type {any} */ (async () => { throw new Error('offline') })
  expect((await goneImages([key('a')], offline)).size).toBe(0)
})

test('drops gone scans from the staged shards and leaves the cache as it was', async () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-withdrawn-'))
  try {
    mkdirSync(join(root, 'cache')); mkdirSync(join(root, 'stage', 'q'), { recursive: true })
    const shard = {
      東: { guangyun: [['東', '春方也']], _ga: {
        guangyun: [[key('1'), key('2'), 'gy-song', [0, 0, 0.5, 0.5]], [key('3'), key('4'), 'gy-ioc', [0, 0, 0.5, 0.5]]],
        kangxi: [[key('5'), key('6'), 'kx-wul']],
      } },
      江: { jiyun: [['江', '水名']], _ga: { jiyun: [[key('7'), key('8'), 'jy-song']] } },
    }
    const packed = gzipSync(JSON.stringify(shard))
    for (const name of ['a7.gz', 'b8.gz']) {
      writeFileSync(join(root, 'cache', name), name === 'a7.gz' ? packed : gzipSync('{}'))
      linkSync(join(root, 'cache', name), join(root, 'stage', 'q', name))
    }
    const stage = join(root, 'stage')
    const read = () => JSON.parse(gunzipSync(readFileSync(join(stage, 'q', 'a7.gz'))).toString())
    // 1 loses its scan, 4 its context, 7 the only scan; 5 is listed and back at its address, 9 is not shown.
    const withdrawn = new Set(['1', '4', '5', '7', '9'].map(key))
    expect(await dropWithdrawn(stage, new Set(), site([]))).toEqual({ scans: 0, contexts: 0, bare: 0, asked: 0 })
    expect(await dropWithdrawn(stage, withdrawn, site([]))).toEqual({ scans: 0, contexts: 0, bare: 0, asked: 4 })
    expect(read()).toEqual(shard)
    expect(await dropWithdrawn(stage, withdrawn, site(['1', '4', '7', '9']))).toEqual({ scans: 2, contexts: 1, bare: 1, asked: 4 })
    expect(read()).toEqual({
      東: { guangyun: [['東', '春方也']], _ga: { guangyun: [[key('3'), '', 'gy-ioc']], kangxi: [[key('5'), key('6'), 'kx-wul']] } },
      江: { jiyun: [['江', '水名']] },
    })
    expect(readFileSync(join(root, 'cache', 'a7.gz')).equals(packed)).toBe(true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
