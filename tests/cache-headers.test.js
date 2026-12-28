import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const PUBLIC = join(import.meta.dirname, '../app/public')
const rules = new Map([...readFileSync(join(PUBLIC, '_headers'), 'utf8').matchAll(/^(\/\S+)\n {2}Cache-Control: (.+)$/gmu)]
  .map(([, path, value]) => /** @type {[string, string]} */ ([path, value])))

describe('browser cache', () => {
  test('only the built files, named by their content, are kept for good', () => {
    expect([...rules].filter(([, value]) => value.includes('immutable')).map(([path]) => path)).toEqual(['/assets/*'])
  })
  test('every folder of files with fixed names has a rule', () => {
    const folders = readdirSync(PUBLIC, { withFileTypes: true }).filter(item => item.isDirectory() && item.name !== 'data').map(item => item.name)
    expect(folders).not.toContain('fonts')
    for (const folder of folders) expect(rules.get(`/${folder}/*`)).toContain('stale-while-revalidate')
  })
})
