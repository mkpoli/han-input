// Client-side IDS glyph composition via han-compose, backed by the CORS-open serif export.
// Dynamically imports han-compose on first use so initial page load stays small.
// Only visible tiles ask to compose, with bounded concurrency, per-job & HTTP deadlines,
// queue cancellation on unmount, and an in-memory LRU cache.

import { tianFamily } from 'han-compose/variants'
import { composeKeepingCompatibility } from '../../src/compose-text.js'

const tianForms = tianFamily.forms.flatMap(form => [form.text, ...(form.aliases ?? [])])
/** @param {string} sequence */
const usesTian = sequence => tianForms.some(form => sequence.includes(form))

/**
 * The sequence to draw for a compendium entry, or an empty string to show its mapped character.
 * Explicit component spellings take precedence over a host's default glyph.
 * @param {string | null} ids
 * @param {string} mappedChar
 */
export function glyphSequence(ids, mappedChar) {
  const sequence = composeKeepingCompatibility(ids ?? '').replace(/\s+/gu, '')
  if (!mappedChar) return sequence
  if (tianForms.includes(mappedChar) && mappedChar !== tianFamily.reference) return mappedChar
  if (usesTian(sequence)) return sequence
  return mappedChar === tianFamily.reference ? mappedChar : ''
}

export const COMPOSER_BASE = 'https://ids-input-composer.mkpoli.workers.dev/6290a89809fd-serif-compose-layout-v4-serif-f7'

const CACHE_LIMIT = 1000
const MAX_CONCURRENT = 8
// One request may take this long; a job fetches several, and on a slow link they queue behind each
// other, so a job gets longer, and the composer's one-time start longer still.
const FETCH_TIMEOUT_MS = 15_000
const DEFAULT_TIMEOUT_MS = 30_000
const RUNTIME_TIMEOUT_MS = 60_000

/** @typedef {{ d: string, cut: string | null }} ComposedGlyph */
/** @typedef {{ compose: (source: unknown, ids: string, options?: { fontStyle?: 'sans' | 'serif' }) => Promise<{ d?: string, cut?: string | null, missing?: string[] } | null | undefined>, source: unknown }} ComposerRuntime */
/**
 * @typedef {{
 *   key: string,
 *   epoch: number,
 *   started: boolean,
 *   waiters: number,
 *   promise: Promise<ComposedGlyph | null>,
 *   resolve: (value: ComposedGlyph | null) => void,
 *   start: () => void,
 * }} QueuedJob
 */

/** @type {Promise<ComposerRuntime> | null} */
let runtimePromise = null
/** @type {Map<string, ComposedGlyph | null>} */
const cache = new Map()
/** @type {Map<string, QueuedJob>} */
const pending = new Map()
/** @type {QueuedJob[]} */
const queue = []
let active = 0
let epoch = 0

/**
 * Fetch wrapper with a hard abort deadline so stalled manifest/shard requests cannot pin
 * han-compose's internal readiness promise indefinitely.
 * @param {RequestInfo | URL} input
 * @param {RequestInit} [init]
 */
function boundedFetch(input, init = {}) {
  const controller = new AbortController()
  const upstream = init.signal
  const onAbort = () => controller.abort()
  if (upstream) {
    if (upstream.aborted) controller.abort()
    else upstream.addEventListener('abort', onAbort, { once: true })
  }
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  return fetch(input, { ...init, signal: controller.signal }).finally(() => {
    clearTimeout(timer)
    if (upstream) upstream.removeEventListener('abort', onAbort)
  })
}

function getRuntime() {
  if (!runtimePromise) {
    const myEpoch = epoch
    runtimePromise = Promise.all([
      import('han-compose/loader'), import('han-compose/local'), import('han-compose/bundled'),
    ]).then(([mod, { onlyBundled }, { bundledSource }]) => {
      // A remote layout would resize nested groups even when all outlines are local.
      const local = bundledSource({ load: async () => ({ records: {} }), matches: () => false })
      // The site has no Unicode fallback shards. Let unsupported components use their cover or IDS.
      const remote = mod.fromUrl(COMPOSER_BASE, { fetch: boundedFetch, load: async () => ({}) })
      /** @type {ComposerRuntime} */
      const runtime = {
        source: remote,
        compose: (source, ids, options) => mod.compose(
          usesTian(ids) && onlyBundled(ids, false, false, options?.fontStyle, true) ? local : source, ids, options),
      }
      return runtime
    }).catch(err => {
      if (myEpoch === epoch) runtimePromise = null
      throw err
    })
  }
  return runtimePromise
}

/** @param {string} key @param {ComposedGlyph | null} value */
function remember(key, value) {
  cache.delete(key)
  cache.set(key, value)
  if (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
}

/**
 * Race a promise against a deadline, clearing the timer as soon as the promise settles.
 * @template T
 * @param {Promise<T>} work
 * @param {number} timeoutMs
 * @returns {Promise<T>}
 */
function withTimeout(work, timeoutMs) {
  if (!(timeoutMs > 0)) return work
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Compose timeout')), timeoutMs)
    work.then(
      value => { clearTimeout(timer); resolve(value) },
      error => { clearTimeout(timer); reject(error) },
    )
  })
}

function drain() {
  while (active < MAX_CONCURRENT && queue.length) {
    const next = queue.shift()
    if (!next || next.waiters <= 0 || next.epoch !== epoch) continue
    next.start()
  }
}

/**
 * Compose an IDS description into a serif SVG path (`viewBox="0 0 1000 1000"`).
 * Returns null if the sequence is empty, unsupported, aborted while queued, timed out, or missing required components.
 * @param {string} ids
 * @param {{ signal?: AbortSignal, timeoutMs?: number, runtime?: () => Promise<ComposerRuntime> }} [options]
 * @returns {Promise<ComposedGlyph | null>}
 */
export function composeGlyph(ids, options = {}) {
  const { signal, timeoutMs = DEFAULT_TIMEOUT_MS, runtime = getRuntime } = options
  const clean = composeKeepingCompatibility(ids).replace(/\s+/gu, '')
  if (!clean || signal?.aborted) return Promise.resolve(null)
  if (cache.has(clean)) {
    const hit = cache.get(clean) ?? null
    cache.delete(clean)
    cache.set(clean, hit)
    return Promise.resolve(hit)
  }

  let job = pending.get(clean)
  if (!job) {
    const jobEpoch = epoch
    /** @type {(value: ComposedGlyph | null) => void} */
    let resolveJob = () => {}
    const promise = new Promise(resolve => { resolveJob = resolve })
    /** @type {QueuedJob} */
    const created = {
      key: clean,
      epoch: jobEpoch,
      started: false,
      waiters: 0,
      promise,
      resolve: resolveJob,
      start() {
        if (created.started || created.epoch !== epoch) return
        created.started = true
        active++
        ;(async () => {
          try {
            const { compose, source } = await withTimeout(runtime(), Math.max(timeoutMs, RUNTIME_TIMEOUT_MS))
            const drawn = await withTimeout(compose(source, clean, { fontStyle: 'serif' }), timeoutMs)
            if (created.epoch !== epoch) return null
            if (!drawn?.d || drawn.missing?.length) {
              remember(clean, null)
              return null
            }
            const result = { d: drawn.d, cut: drawn.cut || null }
            remember(clean, result)
            return result
          } catch {
            return null
          }
        })().then(result => {
          if (pending.get(clean) === created) pending.delete(clean)
          created.resolve(result)
        }).finally(() => {
          if (created.epoch === epoch) {
            active = Math.max(0, active - 1)
            drain()
          }
        })
      },
    }
    job = created
    pending.set(clean, job)
    queue.push(job)
  }

  job.waiters++
  drain()

  if (!signal) return job.promise

  return new Promise(resolve => {
    const activeJob = job
    const onAbort = () => {
      activeJob.waiters = Math.max(0, activeJob.waiters - 1)
      if (!activeJob.started && activeJob.waiters === 0) {
        const idx = queue.indexOf(activeJob)
        if (idx >= 0) queue.splice(idx, 1)
        if (pending.get(clean) === activeJob) pending.delete(clean)
        activeJob.resolve(null)
      }
      resolve(null)
    }
    if (signal.aborted) {
      onAbort()
      return
    }
    signal.addEventListener('abort', onAbort, { once: true })
    activeJob.promise.then(result => {
      signal.removeEventListener('abort', onAbort)
      resolve(result)
    })
  })
}

/** Clear cached SVG paths and settle queued jobs (intended for tests). */
export function clearComposeCache() {
  epoch++
  cache.clear()
  for (const queued of queue.splice(0)) queued.resolve(null)
  pending.clear()
  active = 0
  runtimePromise = null
}
