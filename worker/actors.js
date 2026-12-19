// Wiki revision actors stay opaque in public history. Signed-in edits use a stable per-person
// actor, and a legacy browser actor can be claimed when its cookie is presented alongside a session.

const encoder = new TextEncoder()

/** @param {string} value */
export async function actorOf(value) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)))
  return Array.from(bytes.subarray(0, 6), byte => byte.toString(16).padStart(2, '0')).join('')
}

/** @param {string} sub */
export const accountActor = sub => actorOf(`account:${sub}`)

/** @param {unknown} value */
const text = value => typeof value === 'string' ? value : ''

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
