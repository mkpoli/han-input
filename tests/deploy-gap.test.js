import { expect, test } from 'bun:test'
import { GAP, RELOADS, deployGapScript, reloadSoon } from '../app/lib/deploy-gap.js'

/** @param {number} now */
const run = (now, kept = new Map()) => {
  /** @type {number[]} */
  const waits = []
  const on = { storage: { getItem: (/** @type {string} */ key) => kept.get(key) ?? null, setItem: (/** @type {string} */ key, /** @type {string} */ value) => { kept.set(key, value) } },
    now, wait: (/** @type {() => void} */ _, /** @type {number} */ ms) => { waits.push(ms) }, reload() {}, most: RELOADS, gap: GAP }
  return { soon: reloadSoon(on), waits, kept }
}

test('a missing file reloads the page a few times, later each time, then leaves it', () => {
  let at = 1_000_000
  let step = run(at)
  const waits = [...step.waits]
  for (let i = 1; i < RELOADS; i++) { step = run(at += 5000, step.kept); expect(step.soon).toBe(true); waits.push(...step.waits) }
  expect(waits).toEqual([1500, 3000, 4500, 6000])
  expect(run(at + 5000, step.kept).soon).toBe(false)
  expect(run(1_000_000 + GAP, step.kept).soon).toBe(true)
})
test('without storage it never reloads, since it could not stop', () => {
  expect(reloadSoon({ storage: { getItem() { throw new Error('blocked') }, setItem() {} }, now: 1, wait() { throw new Error('reloaded') }, reload() {}, most: 4, gap: 1 })).toBe(false)
})
test('the head script is valid by itself', () => { expect(() => new Function(deployGapScript())).not.toThrow() })
