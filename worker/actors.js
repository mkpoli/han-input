// Wiki revision actors stay opaque in public history. Signed-in edits use a stable per-person
// actor, and a legacy browser actor can be claimed when its cookie is presented alongside a session.

const encoder = new TextEncoder()
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/

/** @param {string} value */
export async function actorOf(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
  return Array.from(bytes.subarray(0, 6), byte => byte.toString(16).padStart(2, '0')).join('')
}

/** @param {string} sub */
export const accountActor = sub => actorOf(`account:${sub}`)

/** @param {URL} url */
export const legacyCookieName = url => url.protocol === 'https:' ? '__Host-han' : 'han'

/** @param {URL} url */
export const expiredLegacyCookie = url =>
  `${legacyCookieName(url)}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${url.protocol === 'https:' ? '; Secure' : ''}`

/** @param {string} token */
export const legacyActorOf = async token => uuid.test(token) ? actorOf(token) : null

/** @param {unknown} value */
const text = value => typeof value === 'string' ? value : ''

/**
 * Whether an opaque actor is already bound to an account.
 * @param {{ DB?: import('@cloudflare/workers-types').D1Database }} env
 * @param {string} actor
 * @returns {Promise<'claimed' | 'unclaimed' | 'error'>}
 */
export async function actorClaimed(env, actor) {
  if (!env.DB) return 'unclaimed'
  try {
    const row = await env.DB.prepare('SELECT 1 AS claimed FROM actor_accounts WHERE actor = ?1').bind(actor).first()
    return row ? 'claimed' : 'unclaimed'
  } catch {
    return 'error'
  }
}

/**
 * Tie an opaque actor to a person. A legacy browser actor keeps its first owner; a second browser
 * actor for the same person is claimed separately.
 * @param {{ DB?: import('@cloudflare/workers-types').D1Database }} env
 * @param {string} actor
 * @param {string} sub
 * @param {number} [at]
 * @returns {Promise<'claimed' | 'same' | 'other' | 'error'>}
 */
export async function claimActor(env, actor, sub, at = Date.now()) {
  if (!env.DB) return 'error'
  try {
    const done = await env.DB.prepare('INSERT OR IGNORE INTO actor_accounts (actor, sub, created_at) VALUES (?1, ?2, ?3)')
      .bind(actor, sub, at).run()
    if (done.meta?.changes) return 'claimed'
    const row = await env.DB.prepare('SELECT sub FROM actor_accounts WHERE actor = ?1').bind(actor).first()
    const owner = text(row?.sub)
    return owner ? (owner === sub ? 'same' : 'other') : 'error'
  } catch {
    return 'error'
  }
}
