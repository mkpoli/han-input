import { describe, expect, test } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NO_RECORDS, renewAbbreviations, ciVerdict, copyDictionaryShards, copySealCuts, copyVariationSequences, dataInputDigest, dataProblem, deployProblem, distProblem, layOutData, linkOrCopyTree, migrationsWait, notedVersions, optionsOf, outdatedData, pruneBuilds, runLocked, sinceStands, storedImageKeys, versionsToKeep } from '../scripts/deploy.mjs'

const main = 'c4ab02f0000000000000000000000000000000ff'

test('uploads only merged main as it stands', () => {
  expect(deployProblem({ head: main, main, dirty: [] })).toBe(null)
  expect(deployProblem({ head: '7c945f1000000000000000000000000000000000', main, dirty: [] })).toBe('HEAD 7c945f100 is not origin/main c4ab02f00')
  expect(deployProblem({ head: main, main, dirty: [' M src/strokes.js', '?? notes.txt'] })).toBe('the checkout has uncommitted changes:  M src/strokes.js, ?? notes.txt')
})

test('takes --dry-run, --rebuild-data, --sync-data, and --local-checks and refuses anything else', () => {
  expect(optionsOf([])).toEqual({ dry: false })
  expect(optionsOf(['--dry-run'])).toEqual({ dry: true })
  expect(optionsOf(['--rebuild-data'])).toEqual({ dry: false, rebuildData: true })
  expect(optionsOf(['--sync-data'])).toEqual({ dry: false, syncData: true })
  expect(optionsOf(['--dry-run', '--rebuild-data', '--sync-data'])).toEqual({ dry: true, rebuildData: true, syncData: true })
  expect(optionsOf(['--local-checks'])).toEqual({ dry: false, localChecks: true })
  // A mistyped flag must not fall through to an upload.
  for (const arg of ['--dryrun', '--dry', '-n', 'main']) expect(optionsOf([arg])).toEqual({ unknown: arg })
  expect(optionsOf(['--dry-run', '--force'])).toEqual({ unknown: '--force' })
})

test('applies migrations only when the listing leaves one', () => {
  expect(migrationsWait('Resource location: remote \n\n✅ No migrations to apply!\n')).toBe(false)
  expect(migrationsWait('Migrations to be applied:\n│ 0005_new.sql │\n')).toBe(true)
  expect(migrationsWait('')).toBe(true)
})

test('reads CI as passed only when every verify run on the commit succeeded', () => {
  const run = (/** @type {string} */ status, /** @type {string | null} */ conclusion, name = 'verify', slug = 'github-actions') => ({ name, status, conclusion, app: { slug } })
  expect(ciVerdict([])).toBe('missing')
  expect(ciVerdict([run('completed', 'success', 'CodeRabbit')])).toBe('missing')
  expect(ciVerdict([run('in_progress', null)])).toBe('pending')
  expect(ciVerdict([run('completed', 'success')])).toBe('success')
  expect(ciVerdict([run('completed', 'success'), run('completed', 'failure')])).toBe('failure')
  expect(ciVerdict([run('completed', 'cancelled')])).toBe('failure')
  expect(ciVerdict([run('completed', 'success', 'verify', 'other-app')])).toBe('missing')
})

test('refuses a staged data directory without methods, varieties, dictionary shards, or Small Seal cuts', () => {
  const data = mkdtempSync(join(tmpdir(), 'han-input-data-'))
  try {
    expect(dataProblem(data)).toBe('data/methods.json is missing')
    writeFileSync(join(data, 'methods.json'), '[]')
    expect(dataProblem(data)).toBe('data/methods.json lists nothing')
    writeFileSync(join(data, 'methods.json'), '[{"id":"cns-stroke-order"}]')
    expect(dataProblem(data)).toBe('data/varieties.json is missing')
    writeFileSync(join(data, 'varieties.json'), '[{"id":0}]')
    expect(dataProblem(data)).toBe('data/q has no dictionary shards')
    mkdirSync(join(data, 'q'))
    expect(dataProblem(data)).toBe('data/q has no dictionary shards')
    writeFileSync(join(data, 'q', 'a7.gz'), '')
    expect(dataProblem(data)).toBe('data/seal-cuts.json.gz is missing')
    writeFileSync(join(data, 'seal-cuts.json.gz'), '')
    expect(dataProblem(data)).toBe('data/seal-sheets has no sheets')
    mkdirSync(join(data, 'seal-sheets'))
    writeFileSync(join(data, 'seal-sheets', 'sheet-000.webp'), '')
    expect(dataProblem(data)).toBe('data/vs/index.json.gz is missing')
    mkdirSync(join(data, 'vs'))
    writeFileSync(join(data, 'vs', 'index.json.gz'), '')
    expect(dataProblem(data)).toBe('data/vs/f has no blocks')
    mkdirSync(join(data, 'vs', 'f'))
    writeFileSync(join(data, 'vs', 'f', '8f.json.gz'), '')
    expect(dataProblem(data)).toBe('data/roles.tsv.gz is missing')
    writeFileSync(join(data, 'roles.tsv.gz'), 'pairs')
    expect(dataProblem(data)).toBe(null)
  } finally { rmSync(data, { recursive: true, force: true }) }
})

test('refuses a built site without its page or the mark of its commit', () => {
  const dist = mkdtempSync(join(tmpdir(), 'han-input-dist-'))
  try {
    expect(distProblem(dist, main, 'aaaaaaaaaaa1')).toBe('dist/index.html is missing')
    writeFileSync(join(dist, 'index.html'), '<!doctype html>')
    mkdirSync(join(dist, 'data'))
    expect(distProblem(dist, main, 'aaaaaaaaaaa1')).toBe('dist/data/build.json is missing')
    // A mark left by a build of another commit is not this one's.
    writeFileSync(join(dist, 'data', 'build.json'), '{"commit":"7c945f1000000000000000000000000000000000"}')
    expect(distProblem(dist, main, 'aaaaaaaaaaa1')).toBe('dist/data/build.json names another commit')
    writeFileSync(join(dist, 'data', 'build.json'), JSON.stringify({ commit: main }))
    expect(distProblem(dist, main, 'aaaaaaaaaaa1')).toBe('dist/data/build.json names no list of Glyph Atlas images')
    writeFileSync(join(dist, 'data', 'build.json'), JSON.stringify({ commit: main, atlas_images: { path: 'atlas-images-0.txt.gz', sha256: '0', count: 2 } }))
    // A site built without the version of its data would ask for whatever is present.
    mkdirSync(join(dist, 'assets'))
    writeFileSync(join(dist, 'assets', 'index.js'), 'fetch(`/data/${e}`)')
    expect(distProblem(dist, main, 'aaaaaaaaaaa1')).toContain('asks for version aaaaaaaaaaa1')
    writeFileSync(join(dist, 'assets', 'index.js'), 'fetch(`/data/${e}?v=aaaaaaaaaaa1`)')
    expect(distProblem(dist, main, 'aaaaaaaaaaa1')).toBe(null)
  } finally { rmSync(dist, { recursive: true, force: true }) }
})

test('copies only .gz dictionary shards from cache and rejects an empty or missing cache', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-shards-'))
  const cache = join(root, 'cache')
  const data = join(root, 'data')
  try {
    expect(copyDictionaryShards(cache, data)).toContain('dictionary shards are missing from cache')
    mkdirSync(join(cache, 'dictionary-q'), { recursive: true })
    expect(copyDictionaryShards(cache, data)).toContain('has no .gz files')
    writeFileSync(join(cache, 'dictionary-q', 'a7.gz'), 'shard')
    writeFileSync(join(cache, 'dictionary-q', 'README.txt'), 'ignored')
    expect(copyDictionaryShards(cache, data)).toBe(null)
    expect(existsSync(join(data, 'q', 'a7.gz'))).toBe(true)
    expect(existsSync(join(data, 'q', 'README.txt'))).toBe(false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('copies Small Seal cut index and .webp sheets from cache and rejects missing or empty cache', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-seal-'))
  const cache = join(root, 'cache')
  const data = join(root, 'data')
  try {
    expect(copySealCuts(cache, data)).toContain('Small Seal cut index is missing')
    mkdirSync(join(cache, 'seal-cuts'), { recursive: true })
    writeFileSync(join(cache, 'seal-cuts', 'seal-cuts.json.gz'), 'idx')
    expect(copySealCuts(cache, data)).toContain('Small Seal sheets are missing')
    mkdirSync(join(cache, 'seal-cuts', 'seal-sheets'), { recursive: true })
    expect(copySealCuts(cache, data)).toContain('has no .webp files')
    writeFileSync(join(cache, 'seal-cuts', 'seal-sheets', 'sheet-000.webp'), 'img')
    writeFileSync(join(cache, 'seal-cuts', 'seal-sheets', 'README.txt'), 'ignored')
    mkdirSync(data, { recursive: true })
    expect(copySealCuts(cache, data)).toBe(null)
    expect(existsSync(join(data, 'seal-cuts.json.gz'))).toBe(true)
    expect(existsSync(join(data, 'seal-sheets', 'sheet-000.webp'))).toBe(true)
    expect(existsSync(join(data, 'seal-sheets', 'README.txt'))).toBe(false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('dataInputDigest changes when data inputs change and ignores font/built caches', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-digest-'))
  const repo = join(root, 'repo')
  const cache = join(root, 'cache')
  try {
    mkdirSync(join(repo, 'scripts', 'sources'), { recursive: true })
    mkdirSync(join(repo, 'data'), { recursive: true })
    mkdirSync(join(cache, 'sealie'), { recursive: true })
    mkdirSync(join(cache, '.built-data', 'old'), { recursive: true })
    writeFileSync(join(repo, 'scripts', 'build.mjs'), 'v1')
    writeFileSync(join(repo, 'data', 'variants.json'), '{}')
    writeFileSync(join(cache, 'Unihan.zip'), 'abc')
    const base = dataInputDigest(repo, cache)
    // Font, built-data, deploy lock, R2 version notes, and Vite-only data/dictionary-graph.json
    // do not affect build.mjs / build_readings.mjs outputs.
    writeFileSync(join(cache, 'sealie', 'Sealie-Regular.ttf'), 'new-font')
    writeFileSync(join(cache, '.built-data', 'old', '.complete'), 'x')
    writeFileSync(join(cache, '.deploy-lock'), '1')
    mkdirSync(join(cache, '.r2-versions'))
    writeFileSync(join(cache, '.r2-versions', 'state.json'), 'abc')
    writeFileSync(join(repo, 'data', 'dictionary-graph.json'), '{"books":[]}')
    expect(dataInputDigest(repo, cache)).toBe(base)
    // Editing a build script or cache input invalidates the digest.
    writeFileSync(join(repo, 'scripts', 'build.mjs'), 'v2')
    expect(dataInputDigest(repo, cache)).not.toBe(base)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('the bucket holds each file once and a list for each version', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-version-'))
  const dir = join(root, 'data')
  try {
    mkdirSync(join(dir, 's'), { recursive: true })
    writeFileSync(join(dir, 'methods.json'), '[1]')
    writeFileSync(join(dir, 's', 'a.gz'), 'gz')
    writeFileSync(join(dir, 's', 'b.gz'), 'gz')
    const first = layOutData(dir, join(root, 'one'))
    const list = JSON.parse(readFileSync(join(root, 'one', 'v', `${first}.json`), 'utf8'))
    expect(first).toMatch(/^[0-9a-f]{12}$/)
    expect(Object.keys(list)).toEqual(['methods.json', 's/a.gz', 's/b.gz'])
    expect(list['s/a.gz']).toBe(list['s/b.gz'])
    expect(readdirSync(join(root, 'one', 'o')).sort()).toEqual([...new Set(Object.values(list))].sort())
    // The time of a file and the mark of a finished build do not make a new version.
    writeFileSync(join(dir, '.complete'), 'x')
    utimesSync(join(dir, 'methods.json'), 1, 1)
    expect(layOutData(dir, join(root, 'two'))).toBe(first)
    writeFileSync(join(dir, 's', 'a.gz'), 'g2')
    expect(layOutData(dir, join(root, 'three'))).not.toBe(first)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('files that a kept version names stay in the bucket', () => {
  const lists = { new: { a: '1', b: '3' }, old: { a: '1', b: '2' }, gone: { a: '0', b: '2', c: '1' } }
  expect(outdatedData(lists, ['new', 'old'])).toEqual(['v/gone.json', 'o/0'])
  expect(outdatedData(lists, ['new', 'old', 'gone'])).toEqual([])
})

test('the versions noted are those with a file list', () => {
  const dir = mkdtempSync(join(tmpdir(), 'han-input-versions-'))
  try {
    for (const name of ['state.json', 'outdated.txt', '13d24ba77876.json', '13d24ba77876.images.gz', 'aaaaaaaaaaa1.images.gz']) writeFileSync(join(dir, name), '')
    expect(notedVersions(dir)).toEqual(['13d24ba77876'])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('a version stays for a week after it was last served, and the present one always', () => {
  const day = 24 * 3600 * 1000
  expect(versionsToKeep({ a: 0, b: 2 * day, c: 9 * day }, 'c', 9 * day - 1)).toEqual(['b', 'c'])
  expect(versionsToKeep({ a: 0, b: day }, 'a', 30 * day)).toEqual(['a'])
})

test('the data goes up after the build and before the worker, which gets its version', () => {
  const source = readFileSync(join(import.meta.dirname, '../scripts/deploy.mjs'), 'utf8')
  const places = ["run('bun', ['run', 'build'], { HAN_INPUT_DATA_VERSION: version })", "run('rclone', ['copyto', listFile", "for (const part of ['o', 'v']) run('rclone'", "'deploy', '--var'", 'clearBucket()'].map(part => source.indexOf(part))
  expect(places).not.toContain(-1)
  expect([...places].sort((a, b) => a - b)).toEqual(places)
})

test('linkOrCopyTree links nested files and skips .complete markers', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-link-'))
  const src = join(root, 'src')
  const dest = join(root, 'dest')
  try {
    mkdirSync(join(src, 's'), { recursive: true })
    writeFileSync(join(src, '.complete'), 'ok')
    writeFileSync(join(src, 'methods.json'), '[1]')
    writeFileSync(join(src, 's', 'a.tsv.gz'), 'gz')
    linkOrCopyTree(src, dest)
    expect(existsSync(join(dest, '.complete'))).toBe(false)
    expect(existsSync(join(dest, 'methods.json'))).toBe(true)
    expect(existsSync(join(dest, 's', 'a.tsv.gz'))).toBe(true)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('keeps the recently used data builds and the staging of running deploys', () => {
  const cache = mkdtempSync(join(tmpdir(), 'han-input-prune-'))
  try {
    expect(pruneBuilds(cache, 'aa')).toEqual([])
    // Marks run from the oldest, aa, to the newest, ee.
    for (const [index, name] of ['aa', 'bb', 'cc', 'dd', 'ee'].entries()) {
      const mark = join(cache, '.built-data', name, '.complete')
      mkdirSync(join(cache, '.built-data', name), { recursive: true })
      writeFileSync(mark, name)
      utimesSync(mark, 1000 + index, 1000 + index)
    }
    for (const dir of ['.built-data/ff.tmp-11', '.built-data/ff.tmp-22', 'scratch/r2-stage-11', 'scratch/r2-stage-22', 'scratch/other']) mkdirSync(join(cache, dir), { recursive: true })
    const removed = pruneBuilds(cache, 'aa', { keep: 3, running: pid => pid === 22 })
    expect(removed.sort()).toEqual(['.built-data/bb', '.built-data/cc', '.built-data/ff.tmp-11', 'scratch/r2-stage-11'])
    expect(readdirSync(join(cache, '.built-data')).sort()).toEqual(['aa', 'dd', 'ee', 'ff.tmp-22'])
    expect(readdirSync(join(cache, 'scratch')).sort()).toEqual(['other', 'r2-stage-22'])
  } finally {
    rmSync(cache, { recursive: true, force: true })
  }
})

// The deploy needs flock (util-linux); a machine without it can still run the other tests.
test.skipIf(!Bun.which('flock'))('lets one deploy hold the cache at a time and frees it when the holder is gone', async () => {
  const cache = mkdtempSync(join(tmpdir(), 'han-input-lock-'))
  try {
    expect(runLocked(cache, ['true'])).toBe(0)
    expect(runLocked(cache, ['sh', '-c', 'exit 3'])).toBe(3)
    const holder = Bun.spawn(['flock', '--no-fork', join(cache, '.deploy-lock'), 'sh', '-c', 'echo held; exec sleep 30'], { stdout: 'pipe' })
    await holder.stdout.getReader().read()
    expect(runLocked(cache, ['true'])).toBe(null)
    // A deploy that is killed leaves the file, and the lock with it is gone.
    holder.kill('SIGKILL')
    await holder.exited
    expect(existsSync(join(cache, '.deploy-lock'))).toBe(true)
    expect(runLocked(cache, ['true'])).toBe(0)
  } finally { rmSync(cache, { recursive: true, force: true }) }
})

test('reads the images of an older version of the data from the files the bucket holds', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-stored-'))
  try {
    const data = join(root, 'data'), bucket = join(root, 'bucket'), key = 'ab'.repeat(32)
    mkdirSync(join(data, 'q'), { recursive: true })
    writeFileSync(join(data, 'q', 'a7.gz'), Bun.gzipSync(JSON.stringify({ 東: { _ga: { guangyun: [[key, '', 'gy-song']] } } })))
    writeFileSync(join(data, 'font.woff2'), 'x')
    const version = layOutData(data, bucket)
    const files = JSON.parse(readFileSync(join(bucket, 'v', `${version}.json`), 'utf8'))
    const copy = (/** @type {string} */ list) => {
      expect(readFileSync(list, 'utf8')).toBe(`o/${files['q/a7.gz']}\n`)
      linkOrCopyTree(join(bucket, 'o'), join(root, 'work', 'o'))
    }
    expect(storedImageKeys(files, join(root, 'work'), copy)).toEqual([key])
    // A removal that broke off halfway leaves the list naming files that are gone, and the deploy still goes on.
    expect(storedImageKeys({ ...files, 'q/b0.gz': 'gone' }, join(root, 'work2'), () => linkOrCopyTree(join(bucket, 'o'), join(root, 'work2', 'o')))).toEqual([key])
    expect(storedImageKeys({ 'q/b0.gz': 'gone' }, join(root, 'work3'), () => {})).toEqual([])
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('stops a deploy that hung after it dated its image list', () => {
  const started = Date.parse('2026-12-26T00:00:00Z'), hour = 60 * 60_000
  const own = '2026-12-26T00:05:00Z'
  expect(sinceStands(own, started, started + hour)).toBe(true)
  expect(sinceStands(own, started, started + 5 * hour)).toBe(false)
  // The time of an unchanged list comes from an earlier deploy and stands.
  expect(sinceStands('2026-12-01T00:00:00Z', started, started + 5 * hour)).toBe(true)
})

test('the table of variation sequences is staged whole, or the deploy stops', () => {
  const root = mkdtempSync(join(tmpdir(), 'han-input-vs-'))
  const cache = join(root, 'cache'), data = join(root, 'data'), src = join(cache, 'variation-sequences')
  const descriptions = join(root, 'variant-descriptions.tsv.gz')
  const script = join(root, 'build.py')
  writeFileSync(descriptions, 'new')
  writeFileSync(script, 'script')
  try {
    expect(copyVariationSequences(cache, data, descriptions, script)).toContain('missing from cache')
    mkdirSync(join(src, 'f'), { recursive: true })
    writeFileSync(join(src, 'index.json.gz'), 'index')
    writeFileSync(join(src, 'collections.json.gz'), 'collections')
    expect(copyVariationSequences(cache, data, descriptions, script)).toContain('has no blocks')
    writeFileSync(join(src, 'f', '8f.json.gz'), 'block')
    // No stamp, or the stamp of older descriptions or of an older script: the table is out of date.
    expect(copyVariationSequences(cache, data, descriptions, script)).toContain('another version of its script or of ids-input')
    writeFileSync(join(src, 'built-from.sha256'), new Bun.CryptoHasher('sha256').update('oldscript').digest('hex') + '\n')
    expect(copyVariationSequences(cache, data, descriptions, script)).toContain('another version of its script or of ids-input')
    expect(existsSync(join(data, 'vs'))).toBe(false)
    writeFileSync(join(src, 'built-from.sha256'), new Bun.CryptoHasher('sha256').update('newscript').digest('hex') + '\n')
    expect(copyVariationSequences(cache, data, descriptions, script)).toBe(null)
    expect(readFileSync(join(data, 'vs', 'index.json.gz'), 'utf8')).toBe('index')
    expect(readFileSync(join(data, 'vs', 'collections.json.gz'), 'utf8')).toBe('collections')
    expect(readFileSync(join(data, 'vs', 'f', '8f.json.gz'), 'utf8')).toBe('block')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

describe('the stored list of abbreviations', () => {
  const codes = (/** @type {number[]} */ ...given) => () => given.shift() ?? null
  test('is renewed and checked', () => { expect(renewAbbreviations(codes(0, 0))).toBe(true) })
  test('stays as it is while the compendium does not answer, at either step', () => {
    expect(renewAbbreviations(codes(NO_RECORDS))).toBe(false)
    expect(renewAbbreviations(codes(0, NO_RECORDS))).toBe(false)
  })
  test('stops the deploy when the records were read and it is not up to date', () => {
    expect(() => renewAbbreviations(codes(1))).toThrow()
    expect(() => renewAbbreviations(codes(0, 1))).toThrow()
    expect(() => renewAbbreviations(() => null)).toThrow()
  })
})
