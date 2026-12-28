import { describe, expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  EDITION_GROUP,
  compareEditions,
  isEncodedScalar,
  keepEditions,
  parseEditionTsv,
  readVerifiedEditionTsv,
  writeEditionSets,
} from '../scripts/sources/charsets-editions.mjs'

describe('charsets-editions', () => {
  test('classifies encoded scalars vs IDS sequences', () => {
    expect(isEncodedScalar('廣')).toBe(true)
    expect(isEncodedScalar('𠻜')).toBe(true)
    expect(isEncodedScalar('⿰口率')).toBe(false)
    expect(isEncodedScalar('')).toBe(false)
  })

  test('verifies SHA-256 digest and rejects tampered TSVs', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ed-test-'))
    try {
      const tsv = 'char\tlocator\ttier\tcrop_id\n廣\t1:1:0\treviewed\t7hs0000m\n韻\t1:1:1\tmachine\t7hs0000n\n'
      const path = join(dir, 'sample.tsv')
      writeFileSync(path, tsv)
      const sha = createHash('sha256').update(Buffer.from(tsv)).digest('hex')
      const rows = readVerifiedEditionTsv(path, sha)
      expect(rows).toHaveLength(2)
      expect(rows[0]).toEqual({ char: '廣', locator: '1:1:0', tier: 'reviewed', cropId: '7hs0000m' })
      expect(() => readVerifiedEditionTsv(path, '0'.repeat(64))).toThrow(/SHA-256 mismatch/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('a rebuild carries the editions over and stops at a damaged one', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ed-keep-'))
    try {
      expect(keepEditions(dir)).toEqual([])
      const edition = { id: 'ed_a', group: EDITION_GROUP, chars: 2 }
      writeFileSync(join(dir, 'index.json'), JSON.stringify([{ id: 'g0', group: 'G', chars: 1 }, edition]))
      writeFileSync(join(dir, 'ed_a.txt'), '廣\n韻\n')
      expect(keepEditions(dir)).toEqual([edition])
      writeFileSync(join(dir, 'ed_a.txt'), '廣\n')
      expect(() => keepEditions(dir)).toThrow(/ed_a/)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  test('computes pairwise overlap, exclusives, and local reading-order inversions', () => {
    const a = parseEditionTsv('char\tlocator\ttier\tcrop_id\n甲\t1:1:0\tm\t1\n乙\t1:1:1\tm\t2\n丙\t1:1:2\tm\t3\n丁\t1:1:3\tm\t4\n')
    const b = parseEditionTsv('char\tlocator\ttier\tcrop_id\n乙\t1:1:0\tm\t5\n甲\t1:1:1\tm\t6\n丙\t1:1:2\tm\t7\n戊\t1:1:3\tm\t8\n')
    const diff = compareEditions(a, b)
    expect(diff.sharedCount).toBe(3)
    expect(diff.onlyACount).toBe(1)
    expect(diff.onlyBCount).toBe(1)
    expect(diff.jaccard).toBe(0.6)
    expect(diff.localInversionsCount).toBe(1)
    expect(diff.localInversionsSample[0]).toEqual({ a: '甲', b: '乙' })
  })

  test('writes charset .txt, .codes.tsv, .ids.json, and catalogue entries', () => {
    const dir = mkdtempSync(join(tmpdir(), 'ed-write-'))
    const out = join(dir, 'out')
    try {
      const tsv = 'char\tlocator\ttier\tcrop_id\n廣\t1:1:0\treviewed\ta1\n⿰口率\t1:1:1\tmachine\ta2\n'
      writeFileSync(join(dir, 'gy.tsv'), tsv)
      const sha = createHash('sha256').update(Buffer.from(tsv)).digest('hex')
      const manifestPath = join(dir, 'manifest.json')
      writeFileSync(manifestPath, JSON.stringify({
        schema: 'edition-headwords/1',
        editions: [{
          id: 'guangyun-siku',
          work_id: 'guangyun',
          work_title: '廣韻',
          family: 'rhyme',
          label: '四庫全書本',
          holder: 'Test',
          licence: 'PD',
          file: 'gy.tsv',
          sha256: sha,
        }],
      }))
      const catalogue = []
      const added = writeEditionSets(catalogue, manifestPath, out)
      expect(added).toHaveLength(1)
      expect(added[0].group).toBe(EDITION_GROUP)
      expect(added[0].encoded).toBe(1)
      expect(added[0].unencoded).toBe(1)
      expect(readFileSync(join(out, 'ed_guangyun_siku.txt'), 'utf8')).toContain('廣')
      expect(readFileSync(join(out, 'ed_guangyun_siku.codes.tsv'), 'utf8')).toContain('廣\t1:1:0')
      expect(JSON.parse(readFileSync(join(out, 'ed_guangyun_siku.ids.json'), 'utf8')).records).toHaveLength(1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
