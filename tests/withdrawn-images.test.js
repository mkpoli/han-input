import { expect, test } from 'bun:test'
import { linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'
import { buildCharacterTrace } from '../src/dictionary-trace.js'
import { dropWithdrawn, goneImages, withdrawnKeys } from '../scripts/withdrawn-images.mjs'

const key = (/** @type {string} */ digit) => digit.repeat(64)
const line = (/** @type {string} */ digit) => JSON.stringify({ key: key(digit), book: 'gy', at: '2026-12-26T00:00:00Z', publish: 'x', shown_by: null })
/** Writes image maps that hold every asked prefix with one other image, and these. @param {string[]} present */
const maps = present => (/** @type {string[]} */ prefixes, /** @type {string} */ dir) => {
  for (const prefix of prefixes) {
    const keys = { ['0'.repeat(61)]: [0, 0, 1], ...(present.includes(prefix[0]) ? { [prefix[0].repeat(61)]: [0, 1, 1] } : {}) }
    writeFileSync(join(dir, `${prefix}.json.gz`), gzipSync(JSON.stringify({ objects: ['p'], keys })))
  }
}
const lookUp = (/** @type {string[]} */ present) => (/** @type {string[]} */ keys) => goneImages(keys, maps(present))

test('reads the list packed, unpacked, or not there yet', () => {
  const text = `${line('a')}\n${line('b')}\n${line('a')}\n`
  expect([...withdrawnKeys(gzipSync(text))]).toEqual([key('a'), key('b')])
  expect([...withdrawnKeys(Buffer.from(text))]).toEqual([key('a'), key('b')])
  expect(withdrawnKeys(new Uint8Array()).size).toBe(0)
  expect(() => withdrawnKeys(Buffer.from('{"key":"short"}'))).toThrow('no image key')
})

test('counts an image as gone only when a readable map no longer holds it', () => {
  expect(goneImages([key('a'), key('b')], maps(['b']))).toEqual({ gone: new Set([key('a')]), unknown: 0 })
  // Missing, damaged, and empty maps say nothing.
  for (const write of [null, 'broken', '{"keys":{}}', '{"keys":["a"]}', '{}']) {
    const copy = (/** @type {string[]} */ prefixes, /** @type {string} */ dir) => { if (write !== null) writeFileSync(join(dir, `${prefixes[0]}.json.gz`), write) }
    expect(goneImages([key('a')], copy)).toEqual({ gone: new Set(), unknown: 1 })
  }
})

test('drops gone scans from the staged shards and leaves the cache as it was',  () => {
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
    // 1 loses its scan, 4 its context, 7 the only scan; 5 is listed and back in the map, 9 is not shown.
    const withdrawn = new Set(['1', '4', '5', '7', '9'].map(key))
    expect(dropWithdrawn(stage, new Set(), lookUp([]))).toEqual({ scans: 0, contexts: 0, bare: 0, named: 0, unknown: 0 })
    expect(dropWithdrawn(stage, withdrawn, lookUp(['1', '4', '5', '7']))).toEqual({ scans: 0, contexts: 0, bare: 0, named: 4, unknown: 0 })
    expect(read()).toEqual(shard)
    expect(dropWithdrawn(stage, withdrawn, lookUp(['5']))).toEqual({ scans: 2, contexts: 1, bare: 1, named: 4, unknown: 0 })
    expect(read()).toEqual({
      東: { guangyun: [['東', '春方也']], _ga: { guangyun: [[key('3'), '', 'gy-ioc']], kangxi: [[key('5'), key('6'), 'kx-wul']] } },
      江: { jiyun: [['江', '水名']] },
    })
    expect(readFileSync(join(root, 'cache', 'a7.gz')).equals(packed)).toBe(true)
    expect(readdirSync(join(stage, 'q')).sort()).toEqual(['a7.gz', 'b8.gz'])
    // The page reads what is left: a scan without its context, and a character with no scan or no entry at all.
    const graph = /** @type {any} */ ({ books: [{ id: 'guangyun', title: '廣韻', year: 1008 }, { id: 'jiyun', title: '集韻', year: 1039 }], edges: [] })
    const east = buildCharacterTrace('東', read()['東'], graph)
    expect(east.witnesses[0].cuts).toEqual([expect.objectContaining({ headUrl: `https://glyphatlas.org/atlas/media/${key('3')}.webp`, contextUrl: '', relBox: null })])
    expect(buildCharacterTrace('江', read()['江'], graph).witnesses.map(w => w.cuts.length)).toEqual([0])
    expect(buildCharacterTrace('空', {}, graph).witnesses).toEqual([])
  } finally { rmSync(root, { recursive: true, force: true }) }
})
