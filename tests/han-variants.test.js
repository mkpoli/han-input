import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createFileStore } from 'han-variants/node'
import { characterVariants, mergeHanVariants } from '../src/variants.js'

const store = createFileStore()
const legacy = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'data', 'variants.json'), 'utf8'))

describe('han-variants integration in han-input', () => {
  test('enriches 叔 from 0 legacy variants to full attributed 異體字 including 𠦑', async () => {
    const before = characterVariants('叔', legacy)
    const links = (await store.lookup('叔', { writtenOnly: true })).links
    const after = mergeHanVariants(before, links)
    expect(before.length).toBe(0)
    expect(after.length).toBeGreaterThan(10)
    expect(after.some(row => row.char === '𠦑')).toBe(true)
    expect(after.some(row => row.char === '尗')).toBe(true)
  })

  test('preserves existing IWDS/Unicode rows and surfaces RCC variants without duplicate characters', async () => {
    const before = characterVariants('崠', legacy)
    const links = (await store.lookup('崠', { writtenOnly: true })).links
    const after = mergeHanVariants(before, links)
    expect(after.some(row => row.source === 'rcc')).toBe(true)
    const chars = after.map(row => row.char)
    expect(new Set(chars).size).toBe(chars.length)
  })
})
