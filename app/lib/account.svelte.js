// The signed-in person, read once from the worker. Sign-in goes through Glyph Atlas and returns to
// the page it started from.

/** @typedef {{ sub: string, name: string }} Person */

/** @type {{ person: Person | null, offered: boolean, ready: boolean }} */
export const account = $state({ person: null, offered: false, ready: false })

/** @type {Promise<void> | null} */
let loading = null

export function loadAccount() {
  loading ??= fetch('/api/session', { credentials: 'same-origin' })
    .then(response => response.ok ? response.json() : null)
    .then(body => {
      account.person = body?.person ?? null
      account.offered = Boolean(body?.signIn)
    })
    .catch(() => {})
    .finally(() => { account.ready = true })
  return loading
}

/** The sign-in address for the page shown now. */
export const signInHref = () => `/auth/sign-in?next=${encodeURIComponent(location.pathname + location.search)}`

export async function signOut() {
  const response = await fetch('/auth/sign-out', { method: 'POST', credentials: 'same-origin' })
  if (response.ok) account.person = null
}
