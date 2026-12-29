// Deploys the site: a clean build of merged main, uploaded with wrangler.
//   bun run deploy                 build the site (syncing R2 data only when inputs change), then upload
//   bun run deploy --dry-run       build, and let wrangler check the upload without making it
//   bun run deploy --rebuild-data  force rebuilding data even when the cache digest matches
//   bun run deploy --sync-data     force syncing cached data to R2 even when the synced digest matches
//   bun run deploy --local-checks  run tests, type checks, and i18n here instead of reading CI
// Merged main has already passed CI, so the deploy reads CI's verdict for the commit rather than
// repeating the checks; it waits for a run still in progress and refuses a failed one.
// The built site carries the commit it was built from at /data/build.json (served from ASSETS).
// Static `/data/*` shards (~26,000 files, ~330 MB) live in the `han-input-data` R2 bucket and are
// synced via `rclone` only when data inputs change, keeping `wrangler deploy` down to ~200 assets.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { CACHE } from './lib.mjs'

const ROOT = join(import.meta.dirname, '..')
const SITE = 'https://han.mkpo.li'
const WRANGLER = 'wrangler@4.156.0'
const REPO = 'mkpoli/han-input'
const CI_CHECK = 'verify'
const CI_WAIT_MS = 15 * 60_000
const R2_REMOTE = 'r2:han-input-data'
/** How long the bucket keeps a version of the data after it was last served, for pages opened before a later deploy. */
const VERSION_KEPT_MS = 7 * 24 * 3600 * 1000
const DATA = join(ROOT, 'app', 'public', 'data')
/** The exit code of `build_abbreviation_glyphs.mjs` when the Rare Character Compendium does not answer. */
export const NO_RECORDS = 75
const ABBREVIATION_FILES = ['abbreviation-rows.json', 'abbreviation-glyphs.json'].map(name => join(ROOT, 'app', 'lib', name))
const IGNORED_CACHE_DIRS = new Set(['.built-data', '.r2-versions', 'scratch', 'sealie', 'lxgw-seal', 'jigmo', 'noto', 'cns', 'dictionary-q', 'seal-cuts', 'variation-sequences'])
/** How many finished data builds stay in the cache, so switching back to recent inputs needs no rebuild. */
const KEPT_BUILDS = 3
const IGNORED_DATA_FILES = new Set(['dictionary-graph.json'])

/**
 * Why this checkout may not be uploaded, or null when it is merged main as it stands.
 * @param {{ head: string, main: string, dirty: string[] }} state
 */
export function deployProblem({ head, main, dirty }) {
  if (dirty.length) return `the checkout has uncommitted changes: ${dirty.slice(0, 3).join(', ')}${dirty.length > 3 ? ', …' : ''}`
  if (head !== main) return `HEAD ${head.slice(0, 9)} is not origin/main ${main.slice(0, 9)}`
  return null
}

/**
 * What the command was asked to do. An argument it does not know is refused, so a mistyped
 * `--dry-run` does not upload.
 * @param {string[]} args
 * @returns {{ dry: boolean, rebuildData?: boolean, syncData?: boolean, localChecks?: boolean } | { unknown: string }}
 */
export function optionsOf(args) {
  const known = ['--dry-run', '--rebuild-data', '--sync-data', '--local-checks']
  const unknown = args.find(arg => !known.includes(arg))
  if (unknown !== undefined) return { unknown }
  return {
    dry: args.includes('--dry-run'),
    ...(args.includes('--rebuild-data') ? { rebuildData: true } : {}),
    ...(args.includes('--sync-data') ? { syncData: true } : {}),
    ...(args.includes('--local-checks') ? { localChecks: true } : {}),
  }
}

/**
 * CI's verdict on a commit from its GitHub check runs: `success`, `failure`, `pending`, or
 * `missing` when the workflow has not reported yet.
 * Only runs from GitHub Actions count, so another app's check of the same name cannot stand in.
 * @param {Array<{ name: string, status: string, conclusion: string | null, app?: { slug?: string } | null }>} runs
 */
export function ciVerdict(runs) {
  const verify = runs.filter(run => run.name === CI_CHECK && run.app?.slug === 'github-actions')
  if (!verify.length) return 'missing'
  if (verify.some(run => run.status !== 'completed')) return 'pending'
  return verify.every(run => run.conclusion === 'success') ? 'success' : 'failure'
}

/** @param {string} commit */
async function checkRuns(commit) {
  const response = await fetch(`https://api.github.com/repos/${REPO}/commits/${commit}/check-runs?per_page=100`, {
    headers: { accept: 'application/vnd.github+json', 'user-agent': 'han-input-deploy' },
  }).catch(() => null)
  // The unauthenticated limit will not lift within the wait, so a refusal comes at once.
  if (response && [403, 429].includes(response.status)) return 'limited'
  if (!response?.ok) return null
  const body = /** @type {{ check_runs: Array<{ name: string, status: string, conclusion: string | null, app?: { slug?: string } | null }> }} */ (await response.json())
  return body.check_runs
}

/** Waits for CI on a commit and stops the deploy unless it passed. @param {string} commit */
async function requireCi(commit) {
  const until = Date.now() + CI_WAIT_MS
  let said = ''
  for (;;) {
    const runs = await checkRuns(commit)
    if (runs === 'limited') { console.error('\ndeploy refused: the GitHub API rate limit is reached; rerun with --local-checks'); process.exit(1) }
    const verdict = runs ? ciVerdict(runs) : 'unreachable'
    if (verdict === 'success') { console.log(`
CI ${CI_CHECK} passed for ${commit.slice(0, 9)}`); return }
    if (verdict === 'failure') { console.error(`
deploy refused: CI ${CI_CHECK} failed for ${commit.slice(0, 9)}`); process.exit(1) }
    if (Date.now() > until) {
      console.error(`
deploy refused: CI ${CI_CHECK} is ${verdict} for ${commit.slice(0, 9)}; rerun with --local-checks to check here`)
      process.exit(1)
    }
    if (verdict !== said) { console.log(`
waiting for CI ${CI_CHECK} (${verdict})`); said = verdict }
    await new Promise(resolve => setTimeout(resolve, 20_000))
  }
}

/**
 * Recursively hardlinks files from `src` into `dest`, falling back to `cpSync` across filesystems.
 * @param {string} src @param {string} dest
 */
export function linkOrCopyTree(src, dest) {
  mkdirSync(dest, { recursive: true })
  for (const entry of readdirSync(src, { withFileTypes: true })) {
    if (entry.name === '.complete') continue
    const from = join(src, entry.name)
    const to = join(dest, entry.name)
    if (entry.isDirectory()) {
      linkOrCopyTree(from, to)
    } else {
      rmSync(to, { force: true })
      try { linkSync(from, to) } catch { cpSync(from, to) }
    }
  }
}

/** @param {number} pid */
function isRunning(pid) {
  try { process.kill(pid, 0); return true } catch (error) { return /** @type {NodeJS.ErrnoException} */ (error).code === 'EPERM' }
}

/**
 * Removes the data builds used longest ago, beyond the newest `keep`, and the staging directories
 * of deploys that no longer run. The build named by `current` always stays.
 * @param {string} cache
 * @param {string} current
 * @param {{ keep?: number, running?: (pid: number) => boolean }} [options]
 * @returns {string[]} the removed paths, relative to the cache
 */
export function pruneBuilds(cache, current, { keep = KEPT_BUILDS, running = isRunning } = {}) {
  const names = (/** @type {string} */ dir) => existsSync(join(cache, dir)) ? readdirSync(join(cache, dir)) : []
  const abandoned = (/** @type {string} */ name, /** @type {RegExp} */ staging) => {
    const pid = staging.exec(name)?.[1]
    return pid !== undefined && !running(Number(pid))
  }
  // Another deploy may remove or reuse a build meanwhile, so a mark can be gone or newer at any read.
  const lastUsed = (/** @type {string} */ name) => statSync(join(cache, '.built-data', name, '.complete'), { throwIfNoEntry: false })?.mtimeMs
  const finished = names('.built-data')
    .filter(name => name !== current && /^[0-9a-f]+$/.test(name))
    .flatMap(name => { const used = lastUsed(name); return used === undefined ? [] : [{ name, used }] })
    .sort((a, b) => b.used - a.used)
  /** @type {string[]} */
  const removed = []
  const remove = (/** @type {string} */ path) => {
    rmSync(join(cache, path), { recursive: true, force: true })
    removed.push(path)
  }
  for (const { name, used } of finished.slice(Math.max(keep - 1, 0))) {
    if (lastUsed(name) === used) remove(join('.built-data', name))
  }
  for (const name of names('.built-data')) if (abandoned(name, /\.tmp-(\d+)$/)) remove(join('.built-data', name))
  for (const name of names('scratch')) if (abandoned(name, /^r2-stage-(\d+)$/)) remove(join('scratch', name))
  return removed
}

/** @param {string} dir @param {Set<string>} [skip] @returns {string[]} */
function walkFiles(dir, skip = new Set()) {
  if (!existsSync(dir)) return []
  /** @type {string[]} */
  const out = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (skip.has(entry.name)) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...walkFiles(full))
    else if (entry.isFile()) out.push(full)
  }
  return out.sort()
}

/**
 * Content digest of every repository file and cache input that feeds `build.mjs` and `build_readings.mjs`.
 * @param {string} root @param {string} cacheDir
 */
export function dataInputDigest(root, cacheDir) {
  const hash = createHash('sha256')
  const repoFiles = [
    ...['package.json', 'scripts/build.mjs', 'scripts/build_readings.mjs', 'scripts/build_phonetic_candidates.mjs', 'scripts/lib.mjs', 'src/fold.js', 'src/role-source.js']
      .map(rel => join(root, rel))
      .filter(existsSync),
    ...walkFiles(join(root, 'scripts', 'sources')),
    ...walkFiles(join(root, 'data'), IGNORED_DATA_FILES),
  ].sort()
  for (const file of repoFiles) {
    hash.update(`repo:${relative(root, file)}\0`)
    hash.update(readFileSync(file))
    hash.update('\0')
  }
  for (const file of walkFiles(cacheDir, IGNORED_CACHE_DIRS)) {
    const info = statSync(file)
    hash.update(`cache:${relative(cacheDir, file)}\0${info.size}\0${Math.trunc(info.mtimeMs)}\0`)
  }
  return hash.digest('hex').slice(0, 24)
}

/**
 * Combined digest for the R2 data bucket: `buildDigest` plus the metadata of `dictionary-q`, `seal-cuts` and `variation-sequences`,
 * so updating prebuilt shards triggers an R2 sync without invalidating the `build.mjs` cache.
 * @param {string} buildDigest @param {string} cacheDir
 */
export function r2DataDigest(buildDigest, cacheDir) {
  const hash = createHash('sha256')
  hash.update(`build:${buildDigest}\0`)
  for (const sub of ['dictionary-q', 'seal-cuts', 'variation-sequences']) {
    for (const file of walkFiles(join(cacheDir, sub))) {
      if (file.startsWith(join(cacheDir, 'variation-sequences', 'sources'))) continue
      const info = statSync(file)
      hash.update(`${relative(cacheDir, file)}\0${info.size}\0${Math.trunc(info.mtimeMs)}\0`)
    }
  }
  return hash.digest('hex').slice(0, 24)
}

/**
 * Lays a staged `/data` directory out as the bucket holds it: each file once as `o/<digest of its bytes>`, and the list of the
 * version's files as `v/<version>.json`. Builds with the same data share the version, so the copies browsers hold stay good.
 * @param {string} dir @param {string} dest @returns {string} the version
 */
export function layOutData(dir, dest) {
  mkdirSync(join(dest, 'o'), { recursive: true })
  mkdirSync(join(dest, 'v'), { recursive: true })
  /** @type {Record<string, string>} */
  const files = {}
  for (const file of walkFiles(dir).map(file => relative(dir, file)).filter(file => !file.startsWith('.')).sort()) {
    const digest = createHash('sha256').update(readFileSync(join(dir, file))).digest('hex').slice(0, 32)
    files[file] = digest
    const to = join(dest, 'o', digest)
    if (existsSync(to)) continue
    try { linkSync(join(dir, file), to) } catch { cpSync(join(dir, file), to) }
  }
  const list = JSON.stringify(files)
  const version = createHash('sha256').update(list).digest('hex').slice(0, 12)
  writeFileSync(join(dest, 'v', `${version}.json`), list)
  return version
}

/**
 * What the bucket no longer needs: the lists of the versions not to keep, and the files that only those name.
 * @param {Record<string, Record<string, string>>} lists the file list of each version in the bucket
 * @param {string[]} keep
 */
export function outdatedData(lists, keep) {
  const old = Object.keys(lists).filter(version => !keep.includes(version))
  const used = new Set(keep.flatMap(version => Object.values(lists[version] ?? {})))
  const files = new Set(old.flatMap(version => Object.values(lists[version] ?? {})).filter(digest => !used.has(digest)))
  return [...old.map(version => `v/${version}.json`), ...[...files].map(digest => `o/${digest}`)]
}

/** The versions to keep once `present` is live. @param {Record<string, number>} used when each was last served @param {string} present @param {number} now */
export function versionsToKeep(used, present, now) {
  return Object.keys(used).filter(version => version === present || now - used[version] < VERSION_KEPT_MS)
}

/**
 * Copies prebuilt dictionary trace and Glyph Atlas scan shards (`*.gz`) from the cache into
 * `app/public/data/q`, or returns an error string when the cache is missing them.
 * @param {string} cacheDir @param {string} dataDir
 */
export function copyDictionaryShards(cacheDir, dataDir) {
  const src = join(cacheDir, 'dictionary-q')
  if (!existsSync(src)) return `dictionary shards are missing from cache: ${src}`
  const files = readdirSync(src).filter(name => name.endsWith('.gz'))
  if (!files.length) return `dictionary shards directory has no .gz files: ${src}`
  const dest = join(dataDir, 'q')
  mkdirSync(dest, { recursive: true })
  for (const name of files) {
    const from = join(src, name), to = join(dest, name)
    rmSync(to, { force: true })
    try { linkSync(from, to) } catch { cpSync(from, to) }
  }
  return null
}

/**
 * Copies prebuilt Small Seal cut index (`seal-cuts.json.gz`) and sprite sheets (`seal-sheets/*.webp`)
 * from the cache into `app/public/data`, or returns an error string when missing.
 * @param {string} cacheDir @param {string} dataDir
 */
export function copySealCuts(cacheDir, dataDir) {
  const src = join(cacheDir, 'seal-cuts')
  const indexSrc = join(src, 'seal-cuts.json.gz')
  const sheetsSrc = join(src, 'seal-sheets')
  if (!existsSync(indexSrc)) return `Small Seal cut index is missing from cache: ${indexSrc}`
  if (!existsSync(sheetsSrc)) return `Small Seal sheets are missing from cache: ${sheetsSrc}`
  const sheets = readdirSync(sheetsSrc).filter(name => name.endsWith('.webp'))
  if (!sheets.length) return `Small Seal sheets directory has no .webp files: ${sheetsSrc}`
  const indexDest = join(dataDir, 'seal-cuts.json.gz')
  rmSync(indexDest, { force: true })
  try { linkSync(indexSrc, indexDest) } catch { cpSync(indexSrc, indexDest) }
  const sheetsDest = join(dataDir, 'seal-sheets')
  mkdirSync(sheetsDest, { recursive: true })
  for (const name of sheets) {
    const from = join(sheetsSrc, name), to = join(sheetsDest, name)
    rmSync(to, { force: true })
    try { linkSync(from, to) } catch { cpSync(from, to) }
  }
  return null
}

/**
 * Copies the prebuilt table of variation sequences from the cache into `app/public/data/vs`, or
 * returns an error string when it is missing or was built from other descriptions or drawings than
 * the installed ones. `scripts/build_variation_sequences.py` builds it.
 * @param {string} cacheDir @param {string} dataDir @param {string[]} inputs paths of the installed descriptions and of the drawings
 */
export function copyVariationSequences(cacheDir, dataDir, inputs) {
  const src = join(cacheDir, 'variation-sequences')
  if (!existsSync(join(src, 'index.json.gz'))) return `table of variation sequences is missing from cache: ${src}`
  const files = existsSync(join(src, 'f')) ? readdirSync(join(src, 'f')).filter(name => name.endsWith('.gz')) : []
  if (!files.length) return `table of variation sequences has no blocks: ${join(src, 'f')}`
  const stamp = join(src, 'inputs.sha256')
  const built = existsSync(stamp) ? readFileSync(stamp, 'utf8').trim() : ''
  if (built !== createHash('sha256').update(Buffer.concat(inputs.map(path => readFileSync(path)))).digest('hex'))
    return 'table of variation sequences was built from other descriptions or drawings: run scripts/build_variation_sequences.py'
  const dest = join(dataDir, 'vs')
  mkdirSync(join(dest, 'f'), { recursive: true })
  for (const name of ['index.json.gz', ...files.map(file => join('f', file))]) {
    const from = join(src, name), to = join(dest, name)
    rmSync(to, { force: true })
    try { linkSync(from, to) } catch { cpSync(from, to) }
  }
  return null
}

/**
 * What is wrong with a staged `/data` directory for R2, or null when methods, varieties,
 * dictionary shards, Small Seal cuts, and variation sequences are all present.
 * @param {string} dataDir
 */
export function dataProblem(dataDir) {
  for (const file of ['methods.json', 'varieties.json']) {
    if (!existsSync(join(dataDir, file))) return `data/${file} is missing`
    const list = JSON.parse(readFileSync(join(dataDir, file), 'utf8'))
    if (!Array.isArray(list) || !list.length) return `data/${file} lists nothing`
  }
  const qDir = join(dataDir, 'q')
  if (!existsSync(qDir) || !readdirSync(qDir).some(name => name.endsWith('.gz'))) return 'data/q has no dictionary shards'
  if (!existsSync(join(dataDir, 'seal-cuts.json.gz'))) return 'data/seal-cuts.json.gz is missing'
  const sealDir = join(dataDir, 'seal-sheets')
  if (!existsSync(sealDir) || !readdirSync(sealDir).some(name => name.endsWith('.webp'))) return 'data/seal-sheets has no sheets'
  if (!existsSync(join(dataDir, 'vs', 'index.json.gz'))) return 'data/vs/index.json.gz is missing'
  const blocks = join(dataDir, 'vs', 'f')
  if (!existsSync(blocks) || !readdirSync(blocks).some(name => name.endsWith('.gz'))) return 'data/vs/f has no blocks'
  if (!existsSync(join(dataDir, 'roles.tsv.gz'))) return 'data/roles.tsv.gz is missing'
  return null
}

/**
 * What is wrong with a built site, or null: the page, the commit mark it was built from, and the version of the data its scripts ask for.
 * @param {string} dist @param {string} commit @param {string} version
 */
export function distProblem(dist, commit, version) {
  if (!existsSync(join(dist, 'index.html'))) return 'dist/index.html is missing'
  if (!existsSync(join(dist, 'data/build.json'))) return 'dist/data/build.json is missing'
  if (JSON.parse(readFileSync(join(dist, 'data/build.json'), 'utf8')).commit !== commit) return 'dist/data/build.json names another commit'
  const assets = join(dist, 'assets')
  if (!existsSync(assets) || !readdirSync(assets).some(name => name.endsWith('.js') && readFileSync(join(assets, name), 'utf8').includes(`?v=${version}`))) return `no script in dist/assets asks for version ${version} of the data`
  return null
}

/** Whether wrangler's listing leaves a migration to apply; any answer but its plain "none" counts as one. @param {string} listing */
export function migrationsWait(listing) {
  return !listing.includes('No migrations to apply')
}

/** @param {string} command @param {string[]} args @param {Record<string, string>} [env] variables for this command alone */
function run(command, args, env = {}) {
  console.log(`\n$ ${command} ${args.join(' ')}`)
  const { status } = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ...env } })
  if (status !== 0) { console.error(`\ndeploy stopped: ${command} ${args[0]} failed`); process.exit(status ?? 1) }
}

/**
 * Brings the stored list of /abbreviations up to the compendium's present records, and checks it. False when the compendium
 * does not answer, so that its outage does not hold this site; any other failure stops the deploy.
 * @param {(args: string[]) => number | null} [script] runs the build script and gives its exit code
 */
export function renewAbbreviations(script = args => spawnSync('bun', ['scripts/build_abbreviation_glyphs.mjs', ...args], { cwd: ROOT, stdio: 'inherit' }).status) {
  for (const args of [[], ['--check']]) {
    const status = script(args)
    if (status === NO_RECORDS) return false
    if (status !== 0) throw new Error('the records were read, but the stored list of /abbreviations could not be brought up to date')
  }
  return true
}

/** @param {Array<[string, string[]]>} commands */
async function runParallel(commands) {
  const results = await Promise.all(commands.map(([command, args]) => new Promise(resolve => {
    console.log(`\n$ ${command} ${args.join(' ')}`)
    const child = spawn(command, args, { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    child.stdout.on('data', chunk => { out += chunk })
    child.stderr.on('data', chunk => { out += chunk })
    child.on('close', code => resolve({ command, args, code: code ?? 1, out }))
  })))
  for (const res of results) {
    if (res.code !== 0) {
      if (res.out) process.stderr.write(res.out)
      console.error(`\ndeploy stopped: ${res.command} ${res.args.join(' ')} failed`)
      process.exit(res.code)
    }
  }
}
const git = (/** @type {string[]} */ ...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trimEnd()

if (import.meta.main) {
  const options = optionsOf(process.argv.slice(2))
  if ('unknown' in options) { console.error(`deploy refused: ${options.unknown} is not an option; --dry-run, --rebuild-data, --sync-data, and --local-checks are the only ones`); process.exit(2) }
  const dry = options.dry
  const rebuildData = Boolean(options.rebuildData)
  const syncData = Boolean(options.syncData)
  run('git', ['fetch', '--quiet', 'origin', 'main'])
  const head = git('rev-parse', 'HEAD'), main = git('rev-parse', 'origin/main')
  const problem = deployProblem({ head, main, dirty: git('status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean) })
  console.log(`${dry ? 'dry run of' : 'deploying'} ${head.slice(0, 9)} ${git('log', '-1', '--format=%s')}`)
  if (problem && !dry) { console.error(`deploy refused: ${problem}`); process.exit(1) }
  if (problem) console.log(`not uploadable as it stands: ${problem}`)

  run('bun', ['install', '--frozen-lockfile'])
  // CI has not seen a dry run of unmerged or uncommitted work, so that is checked here.
  if (options.localChecks || problem) {
    await runParallel([
      ['bun', ['run', 'test', '--timeout', '60000']],
      ['bun', ['run', 'check']],
      ['bun', ['run', 'i18n']],
    ])
  } else {
    await requireCi(head)
  }

  // Build static data once per input digest and sync to R2 only when inputs change.
  const digest = dataInputDigest(ROOT, CACHE)
  const r2Digest = r2DataDigest(digest, CACHE)
  const cachedData = join(CACHE, '.built-data', digest)
  const cachedReady = join(cachedData, '.complete')
  // The versions in the bucket: which build the newest was made from, which one the site is known to serve, when each was last served, and their file lists.
  const versionsDir = join(CACHE, '.r2-versions')
  mkdirSync(versionsDir, { recursive: true })
  const stateFile = join(versionsDir, 'state.json')
  /** @returns {{ digest: string, version: string, live: string, used: Record<string, number> }} */
  const readState = () => existsSync(stateFile) ? JSON.parse(readFileSync(stateFile, 'utf8')) : { digest: '', version: '', live: '', used: {} }
  // Read again before each change, since another deploy may have written it.
  const note = (/** @type {Partial<ReturnType<typeof readState>>} */ change) => {
    const now = readState()
    // The version served until now counts as used too: its week starts when it is replaced.
    const next = { ...now, ...change, used: { ...now.used, ...(state.live && { [state.live]: Date.now() }), [version]: Date.now() } }
    writeFileSync(`${stateFile}.${process.pid}`, JSON.stringify(next))
    renameSync(`${stateFile}.${process.pid}`, stateFile)
    return next
  }
  const state = readState()
  let version = state.version
  rmSync(DATA, { recursive: true, force: true })
  if (rebuildData || !existsSync(cachedReady)) {
    mkdirSync(DATA, { recursive: true })
    run('bun', ['scripts/build.mjs'])
    run('bun', ['scripts/build_readings.mjs'])
    run('bun', ['scripts/build_phonetic_candidates.mjs'])
    const staging = `${cachedData}.tmp-${process.pid}`
    rmSync(staging, { recursive: true, force: true })
    linkOrCopyTree(DATA, staging)
    writeFileSync(join(staging, '.complete'), `${digest}\n`)
    rmSync(cachedData, { recursive: true, force: true })
    renameSync(staging, cachedData)
    rmSync(DATA, { recursive: true, force: true })
  } else {
    // The mark's time is when the build was last used, which decides what stays in the cache.
    utimesSync(cachedReady, new Date(), new Date())
    console.log(`\nreusing cached data build ${digest}`)
  }
  const pruned = pruneBuilds(CACHE, digest)
  if (pruned.length) console.log(`\nremoved ${pruned.length} old data builds and staging directories`)

  const r2Stage = join(CACHE, 'scratch', `r2-stage-${process.pid}`)
  const r2Layout = `${r2Stage}-layout`
  const sync = syncData || rebuildData || state.digest !== r2Digest
  if (sync) {
    const clear = () => { for (const dir of [r2Stage, r2Layout]) rmSync(dir, { recursive: true, force: true }) }
    clear()
    process.on('exit', clear)
    linkOrCopyTree(cachedData, r2Stage)
    const shardProblem = copyDictionaryShards(CACHE, r2Stage)
    if (shardProblem) { console.error(`deploy stopped: ${shardProblem}`); process.exit(1) }
    const sealProblem = copySealCuts(CACHE, r2Stage)
    if (sealProblem) { console.error(`deploy stopped: ${sealProblem}`); process.exit(1) }
    const sequencesProblem = copyVariationSequences(CACHE, r2Stage, [join(ROOT, 'node_modules/ids-input/data/variant-descriptions.tsv.gz'), join(ROOT, 'data/variation-drawings.json.gz')])
    if (sequencesProblem) { console.error(`deploy stopped: ${sequencesProblem}`); process.exit(1) }
    const stageProblem = dataProblem(r2Stage)
    if (stageProblem) { console.error(`deploy stopped: ${stageProblem}`); process.exit(1) }
    version = layOutData(r2Stage, r2Layout)
  } else {
    console.log(`\nR2 data bucket already synced for digest ${r2Digest}`)
  }

  // The site carries the compendium's records as of now, with a drawing for each new form. The checkout gets its own files back.
  const kept = ABBREVIATION_FILES.map(file => /** @type {const} */ ([file, readFileSync(file)]))
  const restore = () => { for (const [file, body] of kept) writeFileSync(file, body) }
  process.on('exit', restore)
  // A signal ends the process without an exit event unless it is handled.
  for (const signal of /** @type {const} */ (['SIGINT', 'SIGTERM', 'SIGHUP'])) process.on(signal, () => process.exit(1))
  let renewed = false
  try { renewed = renewAbbreviations() } catch (error) { console.error(`\ndeploy stopped: ${/** @type {Error} */ (error).message}`); process.exit(1) }
  const outage = `\n${'!'.repeat(80)}\nWARNING: the Rare Character Compendium did not answer. /abbreviations goes out with the\nlist stored on ${JSON.parse(readFileSync(ABBREVIATION_FILES[0], 'utf8')).date}. Deploy again once it answers.\n${'!'.repeat(80)}`
  if (!renewed) console.error(outage)
  run('bun', ['run', 'build'], { HAN_INPUT_DATA_VERSION: version })
  restore()
  process.off('exit', restore)
  const distData = join(ROOT, 'dist', 'data')
  mkdirSync(distData, { recursive: true })
  writeFileSync(join(distData, 'build.json'), JSON.stringify({ commit: head }))
  const broken = distProblem(join(ROOT, 'dist'), head, version)
  if (broken) { console.error(`deploy stopped: ${broken}`); process.exit(1) }
  // The schema goes first, so the new worker never meets a table it does not know. With nothing waiting, no write is asked for.
  const listing = [WRANGLER, 'd1', 'migrations', 'list', 'DB', '--remote']
  console.log(`\n$ bunx ${listing.join(' ')}`)
  const listed = spawnSync('bunx', listing, { cwd: ROOT, encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'] })
  process.stdout.write(listed.stdout ?? '')
  if (listed.status !== 0) { console.error('\ndeploy stopped: the waiting migrations could not be listed'); process.exit(listed.status ?? 1) }
  if (!dry && migrationsWait(listed.stdout)) run('bunx', [WRANGLER, 'd1', 'migrations', 'apply', 'DB', '--remote'])
  // The files of the versions in use stay as they are, so the pages still served are not touched by the upload.
  if (sync && dry) console.log(`\ndry run: would copy ${r2Layout} to ${R2_REMOTE} (digest ${r2Digest}, version ${version})`)
  if (sync && !dry) {
    // Noted before the upload, so that the clean-up of a deploy running beside this one leaves these files alone.
    cpSync(join(r2Layout, 'v', `${version}.json`), join(versionsDir, `${version}.json`))
    note({})
    // The list goes up after its files, so that no worker meets a list whose files are missing.
    for (const part of ['o', 'v']) run('rclone', ['copy', join(r2Layout, part), `${R2_REMOTE}/${part}`, '--checksum', '--transfers', '32', '--checkers', '32', '--fast-list', '--stats', '15s'])
    note({ digest: r2Digest, version })
  }
  if (!sync && !dry) note({})
  run('bunx', [WRANGLER, 'deploy', '--var', `DATA_VERSION:${version}`, ...(dry ? ['--dry-run'] : [])])
  if (dry) { console.log(`\ndry run finished: ${head.slice(0, 9)} builds; nothing was uploaded`); process.exit(0) }

  /** Takes the outdated versions out of the bucket. The site is live by then, so a failure only leaves them for the next deploy. */
  const clearBucket = () => {
    const lists = Object.fromEntries(readdirSync(versionsDir).filter(name => /^[0-9a-f]{12}\.json$/.test(name)).map(name => [name.slice(0, 12), JSON.parse(readFileSync(join(versionsDir, name), 'utf8'))]))
    const keep = versionsToKeep(note({ live: version }).used, version, Date.now())
    const outdated = outdatedData(lists, keep)
    if (!outdated.length) return
    const listing = join(versionsDir, 'outdated.txt')
    writeFileSync(listing, `${outdated.join('\n')}\n`)
    const { status } = spawnSync('rclone', ['delete', R2_REMOTE, '--files-from-raw', listing, '--no-traverse', '--checkers', '32'], { stdio: 'inherit' })
    if (status !== 0) { console.error(`\n${outdated.length} outdated data files stay in the bucket until the next deploy`); return }
    for (const version of Object.keys(lists)) if (!keep.includes(version)) rmSync(join(versionsDir, `${version}.json`))
    console.log(`\nremoved ${outdated.length} outdated data files from the bucket`)
  }

  // The upload is live when the site serves this commit's mark.
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(`${SITE}/data/build.json?${Date.now()}`).catch(() => null)
    const live = response?.ok ? await response.json().catch(() => null) : null
    if (live?.commit === head) {
      clearBucket()
      if (!renewed) console.error(outage)
      console.log(`\ndeployed ${head.slice(0, 9)} to ${SITE}`)
      process.exit(0)
    }
    await new Promise(resolve => setTimeout(resolve, 3000))
  }
  console.error(`\nuploaded, but ${SITE}/data/build.json does not name ${head.slice(0, 9)} yet`)
  process.exit(1)
}
