import { describe, expect, test } from 'bun:test'
import worker from '../worker/index.js'
import { isAppPath, pageOf } from '../app/lib/paths.js'
import ja from '../messages/ja.json' with { type: 'json' }

const HTML = `<!doctype html><html lang="en"><head>
<title>Han Input — Find a character</title>
<meta name="description" content="Find a Chinese character.">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://han.mkpo.li/">
<link rel="alternate" hreflang="en" href="https://han.mkpo.li/">
<link rel="alternate" hreflang="x-default" href="https://han.mkpo.li/">
<meta property="og:locale" content="en">
<meta property="og:title" content="Han Input — Find a character">
<meta property="og:description" content="Find a Chinese character.">
<meta property="og:url" content="https://han.mkpo.li/">
<meta name="twitter:title" content="Han Input — Find a character">
<meta name="twitter:description" content="Find a Chinese character.">
</head><body>app</body></html>`
const env = {
  ASSETS: {
    /** @param {Request} request */
    async fetch(request) {
      const url = new URL(request.url)
      if (url.pathname === '/index.html') return new Response(null, { status: 307, headers: { location: '/' } })
      if (url.pathname === '/') {
        if (request.headers.get('if-none-match') === '"index"') return new Response(null, { status: 304 })
        return new Response(request.method === 'HEAD' ? null : HTML, { status: 200, headers: { 'content-type': 'text/html', etag: '"index"' } })
      }
      return new Response('missing', { status: 404, headers: { 'content-type': 'text/plain' } })
    },
  },
}

/** @param {string} path @param {RequestInit} [init] */
const fetch = (path, init) => worker.fetch(new Request(`https://han.mkpo.li${path}`, init), env)

describe('app paths', () => {
  test('accepts every route the app renders', () => {
    for (const path of ['/', '/methods', '/methods/', '/readings', '/series', '/rhymes', '/dictionaries', '/traditions', '/seal', '/radicals', '/dialects', '/hun', '/convert', '/composition', '/about', '/m/cangjie5', '/v/16', '/v/16/', '//methods', '//m/cangjie5']) {
      expect(isAppPath(path), path).toBe(true)
    }
  })
  test('leaves a mistyped path to the 404', () => {
    for (const path of ['/nope', '/methods/extra', '/m', '/m/', '/v', '/v/', '/data/missing.json']) {
      expect(isAppPath(path), path).toBe(false)
    }
  })
  test('names the page a path belongs to', () => {
    expect(pageOf('/')).toBe('')
    expect(pageOf('/methods')).toBe('methods')
    expect(pageOf('/m/cangjie5')).toBe('m')
    expect(pageOf('/v/16')).toBe('v')
    expect(pageOf('/nope')).toBe('notfound')
  })
})

describe('worker', () => {
  test('limits account reads with their own quota', async () => {
    const keys = []
    const account = { limit: async (/** @type {{ key: string }} */ request) => { keys.push(request.key); return { success: true } } }
    const deny = { limit: async () => ({ success: false }) }
    const readEnv = { ...env, ACCOUNT_READS: account }
    for (const path of ['/api/session', '/auth/sign-in', '/auth/callback']) {
      const response = await worker.fetch(new Request(`https://han.mkpo.li${path}`, { headers: { 'cf-connecting-ip': '203.0.113.7' } }), readEnv)
      expect(response.status).not.toBe(429)
    }
    expect(keys).toEqual(['203.0.113.7', '203.0.113.7', '203.0.113.7'])
    for (const path of ['/api/session', '/auth/sign-in', '/auth/callback']) {
      const response = await worker.fetch(new Request(`https://han.mkpo.li${path}`, { headers: { 'cf-connecting-ip': '203.0.113.7' } }), { ...readEnv, ACCOUNT_READS: deny })
      expect(response.status).toBe(429)
    }
  })
  test('serves a known app path with its own head and hreflang cluster', async () => {
    const response = await fetch('/methods', { headers: { accept: 'text/html' } })
    expect(response.status).toBe(200)
    const html = await response.text()
    expect(html).toContain('<html lang="en">')
    expect(html).toContain('<title>Every way in — Han Input</title>')
    expect(html).toContain('<link rel="canonical" href="https://han.mkpo.li/methods">')
    expect(html).toContain('<link rel="alternate" hreflang="ja" href="https://han.mkpo.li/methods?lang=ja">')
    expect(html).toContain('<link rel="alternate" hreflang="x-default" href="https://han.mkpo.li/methods">')
    expect(html).toContain('<meta property="og:url" content="https://han.mkpo.li/methods">')
  })
  test('localizes / and subpages for ?lang= and strips ?lang=en from canonical', async () => {
    const homeJa = await (await fetch('/?lang=ja', { headers: { accept: 'text/html' } })).text()
    expect(homeJa).toContain('<html lang="ja">')
    expect(homeJa).toContain(`<title>${ja['app.name']} — ${ja['find.seoTitle']}</title>`)
    expect(homeJa).toContain('<link rel="canonical" href="https://han.mkpo.li/?lang=ja">')
    expect(homeJa).toContain('<meta property="og:locale" content="ja">')
    expect(homeJa).toContain('<link rel="alternate" hreflang="ko" href="https://han.mkpo.li/?lang=ko">')

    const methodsJa = await (await fetch('/methods?lang=ja', { headers: { accept: 'text/html' } })).text()
    expect(methodsJa).toContain(`<title>${ja['methods.title']} — ${ja['app.name']}</title>`)
    expect(methodsJa).toContain('<link rel="canonical" href="https://han.mkpo.li/methods?lang=ja">')

    const methodsEn = await (await fetch('/methods?lang=en', { headers: { accept: 'text/html' } })).text()
    expect(methodsEn).toContain('<link rel="canonical" href="https://han.mkpo.li/methods">')

    const methodsBad = await (await fetch('/methods?lang=xx', { headers: { accept: 'text/html' } })).text()
    expect(methodsBad).toContain('<html lang="en">')
    expect(methodsBad).toContain('<link rel="canonical" href="https://han.mkpo.li/methods">')
  })
  test('keeps a detail route’s own address under its page’s head', async () => {
    const html = await (await fetch('/m/cangjie5', { headers: { accept: 'text/html' } })).text()
    expect(html).toContain('<title>Every way in — Han Input</title>')
    expect(html).toContain('<link rel="canonical" href="https://han.mkpo.li/m/cangjie5">')
    expect(html).toContain('<link rel="alternate" hreflang="ja" href="https://han.mkpo.li/m/cangjie5?lang=ja">')
  })
  test('serves an unknown page as a noindex 404 without hreflang alternates', async () => {
    const response = await fetch('/nope', { headers: { accept: 'text/html' } })
    expect(response.status).toBe(404)
    const html = await response.text()
    expect(html).toContain('<title>Page not found — Han Input</title>')
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">')
    expect(html).not.toContain('hreflang=')
  })
  test('does not let a matching ETag turn the 404 view or / into 304', async () => {
    const headers = { accept: 'text/html', 'if-none-match': '"index"' }
    const missing = await fetch('/nope', { headers })
    expect(missing.status).toBe(404)
    expect(await missing.text()).toContain('Page not found')
    const home = await fetch('/?lang=ja', { headers })
    expect(home.status).toBe(200)
  })
  test('keeps a non-page miss as a plain 404', async () => {
    const response = await fetch('/nope', { headers: { accept: 'application/json' } })
    expect(response.status).toBe(404)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe('missing')
  })
  test('answers HEAD for a known path and a missing page', async () => {
    const known = await fetch('/methods', { method: 'HEAD', headers: { accept: 'text/html' } })
    expect(known.status).toBe(200)
    expect(await known.text()).toBe('')
    const missing = await fetch('/nope', { method: 'HEAD', headers: { accept: 'text/html' } })
    expect(missing.status).toBe(404)
  })
  test('treats a doubled leading slash like the app does', async () => {
    const response = await fetch('//methods', { headers: { accept: 'text/html' } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('<link rel="canonical" href="https://han.mkpo.li/methods">')
  })
  /** A bucket as `scripts/deploy.mjs` fills it. @param {Record<string, Record<string, string>>} versions the text of each file */
  const bucketOf = versions => {
    /** @type {Map<string, string>} */
    const objects = new Map()
    for (const [version, files] of Object.entries(versions)) {
      objects.set(`v/${version}.json`, JSON.stringify(Object.fromEntries(Object.entries(files).map(([path, body]) => [path, `d-${body}`]))))
      for (const body of Object.values(files)) objects.set(`o/d-${body}`, body)
    }
    const read = async (/** @type {string} */ key) => {
      const body = objects.get(key)
      return body === undefined ? null : { body, size: body.length, text: async () => body }
    }
    return { get: read, head: read }
  }
  const dataAt = (/** @type {string} */ path, /** @type {object} */ bindings, /** @type {RequestInit} */ init = {}) =>
    worker.fetch(new Request(`https://han.mkpo.li/data/${path}`, init), /** @type {any} */ ({ ...env, ...bindings }))

  test('a page gets the files of its own version of the data, before and after a deploy', async () => {
    /** @type {Map<string, Response>} */
    const kept = new Map()
    const before = Object.getOwnPropertyDescriptor(globalThis, 'caches')
    Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: {
      /** @param {Request} request */
      async match(request) { return kept.get(request.url)?.clone() },
      /** @param {Request} request @param {Response} response */
      async put(request, response) { kept.set(request.url, response) },
    } } })
    try {
      const [v1, v2] = ['aaaaaaaaaaa1', 'aaaaaaaaaaa2']
      const DATA = bucketOf({ [v1]: { 'a.gz': 'first', 'gone.gz': 'gone' }, [v2]: { 'a.gz': 'second' } })
      // The second turn is answered from the edge cache.
      for (const turn of [1, 2]) for (const DATA_VERSION of [v1, v2]) {
        const older = await dataAt(`a.gz?v=${v1}`, { DATA, DATA_VERSION })
        expect([turn, await older.text(), older.headers.get('cache-control')]).toEqual([turn, 'first', 'public, max-age=31536000, immutable'])
        expect(await (await dataAt(`a.gz?v=${v2}`, { DATA, DATA_VERSION })).text()).toBe('second')
        expect((await dataAt(`gone.gz?v=${v1}`, { DATA, DATA_VERSION })).status).toBe(200)
        expect((await dataAt(`gone.gz?v=${v2}`, { DATA, DATA_VERSION })).status).toBe(404)
      }
      // Without a version, or with one the bucket has dropped, a page gets the present data and asks again next time.
      for (const path of ['a.gz', 'a.gz?v=aaaaaaaaaaa0', 'a.gz?v=../x']) {
        const present = await dataAt(path, { DATA, DATA_VERSION: v2 })
        expect([await present.text(), present.headers.get('cache-control')]).toEqual(['second', 'no-cache'])
      }
      expect([...kept.keys()].every(key => /\?v=aaaaaaaaaaa[12]$/.test(key))).toBe(true)
    } finally {
      if (before) Object.defineProperty(globalThis, 'caches', before)
      else Reflect.deleteProperty(globalThis, 'caches')
    }
  })
  test('a version dropped from the bucket after its list was read gives way to the present data', async () => {
    const bucket = bucketOf({ ccccccccccc1: { 'a.gz': 'one' }, ccccccccccc2: { 'a.gz': 'two' } })
    const bindings = { DATA: { ...bucket, get: async (/** @type {string} */ key) => key === 'o/d-one' ? null : bucket.get(key) }, DATA_VERSION: 'ccccccccccc2' }
    const response = await dataAt('a.gz?v=ccccccccccc1', bindings)
    expect([await response.text(), response.headers.get('cache-control')]).toEqual(['two', 'no-cache'])
  })
  test('serves /data/* from R2 when the worker has a version of the data and keeps /data/build.json on ASSETS', async () => {
    const r2Env = {
      ASSETS: {
        /** @param {Request} request */
        async fetch(request) {
          if (new URL(request.url).pathname === '/data/build.json') {
            return new Response('{"commit":"abc"}', { status: 200, headers: { 'content-type': 'application/json' } })
          }
          return env.ASSETS.fetch(request)
        },
      },
      DATA: bucketOf({ bbbbbbbbbbb1: { 'methods.json': 'methods', 'q/a7.gz': 'gz-bytes' } }),
      DATA_VERSION: 'bbbbbbbbbbb1',
    }
    const methods = await dataAt('methods.json?v=bbbbbbbbbbb1', r2Env)
    expect(methods.status).toBe(200)
    expect(methods.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(methods.headers.get('etag')).toBe('"d-methods"')
    expect(await methods.text()).toBe('methods')
    for (const tag of ['"old", "d-methods"', '*']) {
      const same = await dataAt('methods.json', r2Env, { headers: { 'if-none-match': tag } })
      expect(same.status).toBe(304)
      expect(same.headers.get('cache-control')).toBe('no-cache')
    }
    const head = await dataAt('q/a7.gz', r2Env, { method: 'HEAD' })
    expect(head.status).toBe(200)
    expect(head.headers.get('content-type')).toBe('application/gzip')
    expect(head.headers.get('content-length')).toBe('8')
    expect(await head.text()).toBe('')
    for (const path of ['nope.gz', '%E0%A4%A', 'v/bbbbbbbbbbb1.json']) expect((await dataAt(path, r2Env)).status).toBe(404)

    const build = await worker.fetch(new Request('https://han.mkpo.li/data/build.json'), r2Env)
    expect(build.status).toBe(200)
    expect(await build.text()).toBe('{"commit":"abc"}')
  })
  test('caches data shards at the edge and never the list of Glyph Atlas images', async () => {
    const stored = new Map()
    const before = Object.getOwnPropertyDescriptor(globalThis, 'caches')
    Object.defineProperty(globalThis, 'caches', { configurable: true, value: { default: {
      /** @param {Request} request */
      async match(request) { return stored.get(request.url)?.clone() },
      /** @param {Request} request @param {Response} response */
      async put(request, response) { stored.set(request.url, response) },
    } } })
    try {
      const objects = new Set(['v/eeeeeeeeeee1.json', 'o/d1', 'atlas-images-0a.txt.gz'])
      const r2Env = { ...env, DATA_VERSION: 'eeeeeeeeeee1', DATA: {
        /** @param {string} key */
        async get(key) { return objects.has(key) ? { body: 'gz', size: 2, text: async () => '{"q/a7.gz":"d1"}' } : null },
        async head() { return null },
      } }
      const get = (/** @type {string} */ key) => worker.fetch(new Request(`https://han.mkpo.li/data/${key}`), r2Env)
      await get('q/a7.gz?v=eeeeeeeeeee1')
      const list = await get('atlas-images-0a.txt.gz')
      expect(list.headers.get('cache-control')).toBe('no-store')
      expect(list.headers.get('content-encoding')).toBe(null)
      expect([...stored.keys()]).toEqual(['https://han.mkpo.li/data/q/a7.gz?v=eeeeeeeeeee1'])
      objects.clear()
      expect((await get('q/a7.gz?v=eeeeeeeeeee1')).status).toBe(200)
      expect((await get('atlas-images-0a.txt.gz')).status).toBe(404)
    } finally {
      if (before) Object.defineProperty(globalThis, 'caches', before)
      else Reflect.deleteProperty(globalThis, 'caches')
    }
  })
})
