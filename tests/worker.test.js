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
  test('the edge keeps the data files of two builds apart', async () => {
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
      let body = 'first'
      const bucket = { ...env, DATA: { async get() { return { body, size: body.length, httpEtag: `"${body}"` } }, async head() { return null } } }
      const ask = async (/** @type {string} */ version, /** @type {string} */ asked) =>
        (await worker.fetch(new Request(`https://han.mkpo.li/data/a.gz?v=${asked}`), { ...bucket, DATA_VERSION: version })).text()
      expect(await ask('v1', 'v1')).toBe('first')
      body = 'second'
      // A new page meets a worker of the old build: answered from the bucket, not kept.
      expect(await ask('v1', 'v2')).toBe('second')
      expect([...kept.keys()]).toEqual(['https://han.mkpo.li/data/a.gz?v=v1'])
      expect(await ask('v2', 'v2')).toBe('second')
      // A page opened before the deploy still gets its file.
      expect(await ask('v2', 'v1')).toBe('second')
      expect([...kept.keys()]).toEqual(['https://han.mkpo.li/data/a.gz?v=v1', 'https://han.mkpo.li/data/a.gz?v=v2'])
    } finally {
      if (before) Object.defineProperty(globalThis, 'caches', before)
      else Reflect.deleteProperty(globalThis, 'caches')
    }
  })
  test('serves /data/* shards from R2 when DATA is bound and keeps /data/build.json on ASSETS', async () => {
    const objects = new Map([
      ['methods.json', { body: '[{"id":"cangjie5"}]', size: 19, httpEtag: '"m1"' }],
      ['q/a7.gz', { body: 'gz-bytes', size: 8, httpEtag: '"q1"' }],
    ])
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
      DATA: {
        /** @param {string} key */
        async get(key) { return objects.get(key) ?? null },
        /** @param {string} key */
        async head(key) {
          const obj = objects.get(key)
          return obj ? { size: obj.size, httpEtag: obj.httpEtag } : null
        },
      },
    }
    const methods = await worker.fetch(new Request('https://han.mkpo.li/data/methods.json'), r2Env)
    expect(methods.status).toBe(200)
    expect(methods.headers.get('content-type')).toBe('application/json; charset=utf-8')
    expect(methods.headers.get('etag')).toBe('"m1"')
    expect(await methods.text()).toBe('[{"id":"cangjie5"}]')

    const notModified = await worker.fetch(new Request('https://han.mkpo.li/data/methods.json', { headers: { 'if-none-match': '"old", "m1"' } }), r2Env)
    expect(notModified.status).toBe(304)

    const wildcard = await worker.fetch(new Request('https://han.mkpo.li/data/methods.json', { headers: { 'if-none-match': '*' } }), r2Env)
    expect(wildcard.status).toBe(304)

    const head = await worker.fetch(new Request('https://han.mkpo.li/data/q/a7.gz', { method: 'HEAD' }), r2Env)
    expect(head.status).toBe(200)
    expect(head.headers.get('content-type')).toBe('application/gzip')
    expect(await head.text()).toBe('')

    const missing = await worker.fetch(new Request('https://han.mkpo.li/data/nope.gz'), r2Env)
    expect(missing.status).toBe(404)

    // Only the data of the build this worker belongs to is kept; a page of another build is answered from the bucket.
    const versioned = { ...r2Env, DATA_VERSION: 'v2' }
    const own = await worker.fetch(new Request('https://han.mkpo.li/data/methods.json?v=v2'), versioned)
    expect(own.headers.get('cache-control')).toContain('max-age=3600')
    const older = await worker.fetch(new Request('https://han.mkpo.li/data/methods.json?v=v1'), versioned)
    expect(older.status).toBe(200)
    expect(older.headers.get('cache-control')).toBe('no-cache')
    expect(await older.text()).toBe('[{"id":"cangjie5"}]')
    const plain = await worker.fetch(new Request('https://han.mkpo.li/data/methods.json'), versioned)
    expect(plain.headers.get('cache-control')).toContain('max-age=3600')

    const build = await worker.fetch(new Request('https://han.mkpo.li/data/build.json'), r2Env)
    expect(build.status).toBe(200)
    expect(await build.text()).toBe('{"commit":"abc"}')
  })
})
