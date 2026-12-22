// The signed-in person, read once from the worker. Sign-in goes through Glyph Atlas and returns to
// the page it started from.

import { currentHref } from './route.svelte.js'

/** @typedef {{ sub: string, name: string }} Person */

/** @type {{ person: Person | null, session: string | null, offered: boolean, ready: boolean }} */
export const account = $state({ person: null, session: null, offered: false, ready: false })

/** @type {Promise<void> | null} */
let loading = null
let loadToken = 0

/** @param {{ force?: boolean }} [options] */
export function loadAccount(options = {}) {
  if (options.force) loading = null
  if (!loading) {
    const token = ++loadToken
    const request = fetch('/api/session', { credentials: 'same-origin' })
      .then(response => {
        if (!response.ok) throw new Error('Session unavailable')
        return response.json()
      })
      .then(body => {
        if (token !== loadToken) return
        account.person = body?.person ?? null
        account.session = body?.session ?? null
        account.offered = Boolean(body?.signIn)
        if (body?.claim) void fetch('/auth/claim', { method: 'POST', credentials: 'same-origin' }).catch(() => {})
      })
      .catch(() => { if (loading === request) loading = null })
      .finally(() => { if (token === loadToken) account.ready = true })
    loading = request
  }
  return loading
}

/** The sign-in address for the page shown now. Reads the route so a mounted caller follows navigation. */
export const signInHref = () => `/auth/sign-in?next=${encodeURIComponent(currentHref())}`

export async function signOut() {
  const response = await fetch('/auth/sign-out', {
    method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ session: account.session }),
  })
  if (response.ok) {
    account.person = null
    account.session = null
    return
  }
  if (response.status === 409) {
    loading = null
    await loadAccount()
  }
}
