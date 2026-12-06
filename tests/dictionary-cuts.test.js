import { describe, expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const testPy = path.join(path.dirname(fileURLToPath(import.meta.url)), 'test_dictionary_cuts.py')

describe('build_dictionary_graph cut decontamination', () => {
  test('passes Python unit tests for cut quality filtering, ranking, and shard refresh', () => {
    const res = spawnSync('python3', ['-m', 'unittest', '-v', testPy], { encoding: 'utf8' })
    if (res.status !== 0) {
      throw new Error(`Python tests failed:\n${res.stdout}\n${res.stderr}`)
    }
    expect(res.status).toBe(0)
  })
})
