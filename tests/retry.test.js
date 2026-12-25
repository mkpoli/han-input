import { afterEach, beforeEach, expect, jest, test } from 'bun:test'
import { retrier } from '../app/lib/retry.js'

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

const HOUR = 3_600_000

/** @param {boolean} opened */
function connection(opened) {
  const page = Object.assign(new EventTarget(), { hidden: false }), network = new EventTarget()
  const seen = { starts: 0, page, network, retry: /** @type {ReturnType<typeof retrier>} */ (/** @type {unknown} */ (null)) }
  seen.retry = retrier(() => { seen.starts++; seen.retry.again(opened) }, { page, network })
  seen.retry.first(160)
  return seen
}

test('a refused connection is asked for a few times an hour', () => {
  const seen = connection(false)
  jest.advanceTimersByTime(HOUR)
  const first = seen.starts
  jest.advanceTimersByTime(HOUR)
  expect(first).toBeLessThanOrEqual(16)
  expect(seen.starts - first).toBeLessThanOrEqual(6)
  expect(seen.starts - first).toBeGreaterThanOrEqual(5)
})

test('a dropped connection is asked for at least every half minute', () => {
  const seen = connection(true)
  jest.advanceTimersByTime(HOUR)
  expect(seen.starts).toBeGreaterThan(110)
})

test('coming back tries at once, and a closed page never does', () => {
  const seen = connection(false)
  jest.advanceTimersByTime(HOUR)
  const before = seen.starts
  seen.page.dispatchEvent(new Event('visibilitychange'))
  expect(seen.starts).toBe(before + 1)
  seen.network.dispatchEvent(new Event('online'))
  expect(seen.starts).toBe(before + 2)
  seen.page.hidden = true
  seen.page.dispatchEvent(new Event('visibilitychange'))
  expect(seen.starts).toBe(before + 2)
  seen.retry.stop()
  seen.page.hidden = false
  seen.page.dispatchEvent(new Event('visibilitychange'))
  jest.advanceTimersByTime(HOUR)
  expect(seen.starts).toBe(before + 2)
})
