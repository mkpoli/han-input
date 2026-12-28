import { describe, expect, test } from 'bun:test'
import worker from '../worker/index.js'

const CRAWLER = {
  'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
  'accept-language': 'en-US,en;q=0.9',
  'sec-fetch-site': 'none',
  'sec-fetch-dest': 'document',
}
/** Counts what a request reads. Any binding other than the static files throws. */
const visit = async (/** @type {string} */ path, /** @type {Record<string, string | undefined>} */ headers = {}, method = 'GET') => {
  let reads = 0
  const env = new Proxy({}, {
    get(_, name) {
      if (name === 'DATA') return undefined
      if (name !== 'ASSETS') throw new Error(`read ${String(name)}`)
      return { fetch: async (/** @type {Request} */ request) => {
        reads++
        return new URL(request.url).pathname === '/'
          ? new Response('<html><head><title>app</title></head></html>', { headers: { 'content-type': 'text/html' } })
          : new Response('missing', { status: 404 })
      } }
    },
  })
  const sent = Object.entries({ ...CRAWLER, ...headers }).filter(entry => entry[1] !== undefined)
  const response = await worker.fetch(new Request(`https://han.mkpo.li${path}`, { method, headers: /** @type {[string, string][]} */ (sent) }), /** @type {any} */ (env))
  return { response, reads }
}

describe('direct visits of the method-page crawler', () => {
  test('get the short page without reading anything', async () => {
    for (const path of ['/m/cangjie5', '/m/gb3?q=%E4%B8%80', '/m/nope']) {
      const { response, reads } = await visit(path)
      expect(response.status, path).toBe(403)
      expect(reads, path).toBe(0)
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(response.headers.get('x-robots-tag')).toBe('noindex')
      const html = await response.text()
      expect(html).toContain('<a href="">')
      expect(html).not.toContain('<script')
    }
  })
  test('answer HEAD without a body', async () => {
    const { response } = await visit('/m/cangjie5', {}, 'HEAD')
    expect(response.status).toBe(403)
    expect(await response.text()).toBe('')
  })
  test('pass when any one sign differs', async () => {
    /** @type {Record<string, string | undefined>[]} */
    const others = [
      { 'sec-fetch-site': 'same-origin' },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-site': undefined },
      { 'sec-fetch-dest': 'empty' },
      { 'accept-language': 'en-US,en;q=0.9,ja;q=0.8' },
      { 'accept-language': 'zh-TW' },
      { 'accept-language': undefined },
      { cookie: '__Host-han.session=token' },
      { 'user-agent': CRAWLER['user-agent'].replace('159', '160') },
      { 'user-agent': CRAWLER['user-agent'].replace('X11; Linux x86_64', 'Windows NT 10.0; Win64; x64') },
      { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' },
      { 'user-agent': 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)' },
    ]
    for (const headers of others) expect((await visit('/m/cangjie5', headers)).response.status, JSON.stringify(headers)).toBe(200)
  })
  test('pass on every other page', async () => {
    for (const path of ['/', '/methods', '/readings', '/v/16', '/convert']) expect((await visit(path)).response.status, path).toBe(200)
  })
})
