// The composer is a git dependency on han-compose, whose root is a workspace of its Python composer
// and the JavaScript package in js/. Build the package's data and put the workspace in the package's
// place, so `han-compose` resolves as it does from npm.
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const modules = join(process.cwd(), 'node_modules')

const variantBlocks = join(modules, 'han-variants', 'data', 'blocks')
const publicVariants = join(process.cwd(), 'app', 'public', 'data', 'variants')
if (existsSync(variantBlocks)) {
  mkdirSync(join(process.cwd(), 'app', 'public', 'data'), { recursive: true })
  rmSync(publicVariants, { recursive: true, force: true })
  cpSync(variantBlocks, publicVariants, { recursive: true })
}
const variantDataDir = join(modules, 'han-variants', 'data')
const publicVariantsMeta = join(process.cwd(), 'app', 'public', 'data', 'variants-meta')
if (existsSync(join(variantDataDir, 'components.tsv')) && existsSync(join(variantDataDir, 'layouts.tsv'))) {
  mkdirSync(publicVariantsMeta, { recursive: true })
  writeFileSync(join(publicVariantsMeta, 'components.tsv.gz'), gzipSync(readFileSync(join(variantDataDir, 'components.tsv'))))
  writeFileSync(join(publicVariantsMeta, 'layouts.tsv.gz'), gzipSync(readFileSync(join(variantDataDir, 'layouts.tsv'))))
}

const root = join(modules, 'han-compose')
const manifest = join(root, 'package.json')
if (!existsSync(manifest)) process.exit(0)
if (JSON.parse(readFileSync(manifest, 'utf8')).name !== 'han-compose') {
  const workspace = join(root, 'js')
  if (!existsSync(workspace)) {
    console.error('han-compose is a git checkout without its js/ package. Install a commit that has it.')
    process.exit(1)
  }

  execFileSync(process.execPath, [join(workspace, 'scripts/data.mjs')], { cwd: root, stdio: 'inherit' })
  const staged = join(modules, 'han-compose-js')
  rmSync(staged, { recursive: true, force: true })
  renameSync(workspace, staged)
  rmSync(root, { recursive: true, force: true })
  renameSync(staged, root)
}

// Git checkouts of han-compose omit generated .d.ts files referenced by its package exports.
if (!existsSync(join(root, 'types', 'index.d.ts')) && existsSync(join(root, 'tsconfig.json'))) {
  const compiler = ['tsgo', 'tsc'].map(bin => join(modules, '.bin', bin)).find(existsSync)
  if (compiler) {
    spawnSync(compiler, ['-p', 'tsconfig.json', '--noEmitOnError', 'false'], { cwd: root, stdio: 'ignore' })
    if (!existsSync(join(root, 'types', 'index.d.ts'))) {
      console.error('failed to emit TypeScript declarations for han-compose')
      process.exit(1)
    }
  }
}
