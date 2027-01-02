import { describe, expect, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { NAV, SUBPAGES } from '../app/lib/paths.js'

const APP = join(import.meta.dirname, '../app')
const list = new Map([...readFileSync(join(APP, 'lib/pages.js'), 'utf8').matchAll(/^ {2}'?([\w-]*)'?: \(\) => import\('\.\.\/(pages\/\w+\.svelte)'\),$/gmu)]
  .map(([, name, file]) => /** @type {[string, string]} */ ([name, file])))

describe('page files', () => {
  test('every page of the rail and every detail route has a file', () => {
    for (const name of [...NAV.map(entry => entry.path), 'm', 'v', 'bouyei-forms', 'notfound', ...Object.values(SUBPAGES)]) {
      expect(existsSync(join(APP, list.get(name) ?? 'none')), name).toBe(true)
    }
  })
  test('the frame loads no page by itself', () => {
    expect(readFileSync(join(APP, 'App.svelte'), 'utf8')).not.toMatch(/^\s*import .* from '\.\/pages\//mu)
  })
})
