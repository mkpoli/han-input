// The community bot writes to the wiki with a bearer token, under a person of its own, so its edits
// carry its name in the page history and can be restored like any other.

/** @typedef {import('./auth.js').Person} Person */

/** @type {Person} */
export const BOT = Object.freeze({ sub: 'bot:bigfatfish', name: '大肥魚' })

/** @param {string} value */
const digest = async value => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)))

/** @param {string} a @param {string} b */
async function same(a, b) {
  const [left, right] = await Promise.all([digest(a), digest(b)])
  return left.reduce((sum, byte, i) => sum | (byte ^ right[i]), 0) === 0
}

/**
 * The bot, when the request carries its token. A request without a bearer token is a browser's: null.
 * @param {Request} request
 * @param {{ WIKI_BOT_TOKEN?: string, DB?: import('@cloudflare/workers-types').D1Database }} env
 * @returns {Promise<Person | 'refused' | 'error' | null>}
 */
export async function botOf(request, env) {
  const header = request.headers.get('authorization') ?? ''
  if (!header.startsWith('Bearer ')) return null
  if (!env.WIKI_BOT_TOKEN || !await same(header.slice(7), env.WIKI_BOT_TOKEN)) return 'refused'
  if (!env.DB) return 'error'
  try {
    await env.DB.prepare('INSERT OR IGNORE INTO people (sub, name, created_at, updated_at) VALUES (?1, ?2, ?3, ?3)')
      .bind(BOT.sub, BOT.name, Date.now()).run()
    return BOT
  } catch {
    return 'error'
  }
}
