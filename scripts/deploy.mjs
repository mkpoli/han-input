// Deploys the site: a clean build of merged main, uploaded with wrangler.
//   bun run deploy              build the data and the site, then upload
//   bun run deploy --dry-run    build, and let wrangler check the upload without making it
// The built site carries the commit it was built from at /data/build.json.
// An upload is refused unless the checkout is origin/main with nothing uncommitted. The data build
// reads the cache (cache/, or the directory HAN_INPUT_CACHE names): the pinned downloads, the
// database unpacked from 漢字音典's APK and the privately supplied frequency table. The data is about
// 300 MB and comes from files that are not in the repository, which is why this runs where the
// cache is and not in CI.
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CACHE } from './lib.mjs'

const ROOT = join(import.meta.dirname, '..')
const SITE = 'https://han.mkpo.li'
const WRANGLER = 'wrangler@4.156.0'
const DATA = join(ROOT, 'app', 'public', 'data')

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
 * @returns {{ dry: boolean } | { unknown: string }}
 */
export function optionsOf(args) {
  const unknown = args.find(arg => arg !== '--dry-run')
  return unknown === undefined ? { dry: args.includes('--dry-run') } : { unknown }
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
  for (const name of files) cpSync(join(src, name), join(dest, name))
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
  cpSync(indexSrc, join(dataDir, 'seal-cuts.json.gz'))
  const sheetsDest = join(dataDir, 'seal-sheets')
  mkdirSync(sheetsDest, { recursive: true })
  for (const name of sheets) cpSync(join(sheetsSrc, name), join(sheetsDest, name))
  return null
}

/**
 * What is wrong with a built site, or null: the page, the methods, varieties, dictionary
 * quotation shards, and Small Seal cuts the data builds made, and the mark of the commit it was built from.
 * @param {string} dist @param {string} commit
 */
export function distProblem(dist, commit) {
  if (!existsSync(join(dist, 'index.html'))) return 'dist/index.html is missing'
  for (const file of ['data/methods.json', 'data/varieties.json']) {
    if (!existsSync(join(dist, file))) return `dist/${file} is missing`
    const list = JSON.parse(readFileSync(join(dist, file), 'utf8'))
    if (!Array.isArray(list) || !list.length) return `dist/${file} lists nothing`
  }
  const qDir = join(dist, 'data', 'q')
  if (!existsSync(qDir) || !readdirSync(qDir).some(name => name.endsWith('.gz'))) return 'dist/data/q has no dictionary shards'
  if (!existsSync(join(dist, 'data', 'seal-cuts.json.gz'))) return 'dist/data/seal-cuts.json.gz is missing'
  const sealDir = join(dist, 'data', 'seal-sheets')
  if (!existsSync(sealDir) || !readdirSync(sealDir).some(name => name.endsWith('.webp'))) return 'dist/data/seal-sheets has no sheets'
  if (!existsSync(join(dist, 'data/build.json'))) return 'dist/data/build.json is missing'
  if (JSON.parse(readFileSync(join(dist, 'data/build.json'), 'utf8')).commit !== commit) return 'dist/data/build.json names another commit'
  return null
}

/** @param {string} command @param {string[]} args */
function run(command, args) {
  console.log(`\n$ ${command} ${args.join(' ')}`)
  const { status } = spawnSync(command, args, { cwd: ROOT, stdio: 'inherit' })
  if (status !== 0) { console.error(`\ndeploy stopped: ${command} ${args[0]} failed`); process.exit(status ?? 1) }
}
const git = (/** @type {string[]} */ ...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trimEnd()

if (import.meta.main) {
  const options = optionsOf(process.argv.slice(2))
  if ('unknown' in options) { console.error(`deploy refused: ${options.unknown} is not an option; --dry-run is the only one`); process.exit(2) }
  const dry = options.dry
  run('git', ['fetch', '--quiet', 'origin', 'main'])
  const head = git('rev-parse', 'HEAD'), main = git('rev-parse', 'origin/main')
  const problem = deployProblem({ head, main, dirty: git('status', '--porcelain', '--untracked-files=all').split('\n').filter(Boolean) })
  console.log(`${dry ? 'dry run of' : 'deploying'} ${head.slice(0, 9)} ${git('log', '-1', '--format=%s')}`)
  if (problem && !dry) { console.error(`deploy refused: ${problem}`); process.exit(1) }
  if (problem) console.log(`not uploadable as it stands: ${problem}`)

  run('bun', ['install', '--frozen-lockfile'])
  // The slowest test runs close to bun's five seconds on a busy machine; a deploy waits for it.
  run('bun', ['run', 'test', '--timeout', '60000'])
  run('bun', ['run', 'check'])
  run('bun', ['run', 'i18n'])
  // The data directory is not tracked, so what an earlier build left there would be uploaded unseen:
  // it is emptied, and holds only what these two builds write and the mark of this commit.
  rmSync(DATA, { recursive: true, force: true })
  mkdirSync(DATA, { recursive: true })
  run('bun', ['scripts/build.mjs'])
  run('bun', ['scripts/build_readings.mjs'])
  const shardProblem = copyDictionaryShards(CACHE, DATA)
  if (shardProblem) { console.error(`deploy stopped: ${shardProblem}`); process.exit(1) }
  const sealProblem = copySealCuts(CACHE, DATA)
  if (sealProblem) { console.error(`deploy stopped: ${sealProblem}`); process.exit(1) }
  writeFileSync(join(DATA, 'build.json'), JSON.stringify({ commit: head }))
  run('bun', ['run', 'build'])
  const broken = distProblem(join(ROOT, 'dist'), head)
  if (broken) { console.error(`deploy stopped: ${broken}`); process.exit(1) }
  run('bunx', [WRANGLER, 'deploy', ...(dry ? ['--dry-run'] : [])])
  if (dry) { console.log(`\ndry run finished: ${head.slice(0, 9)} builds; nothing was uploaded`); process.exit(0) }

  // The upload is live when the site serves this commit's mark.
  for (let attempt = 0; attempt < 20; attempt++) {
    const response = await fetch(`${SITE}/data/build.json?${Date.now()}`).catch(() => null)
    const live = response?.ok ? await response.json().catch(() => null) : null
    if (live?.commit === head) { console.log(`\ndeployed ${head.slice(0, 9)} to ${SITE}`); process.exit(0) }
    await new Promise(resolve => setTimeout(resolve, 3000))
  }
  console.error(`\nuploaded, but ${SITE}/data/build.json does not name ${head.slice(0, 9)} yet`)
  process.exit(1)
}
