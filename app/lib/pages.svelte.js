import { PAGE_FILES } from './pages.js'

/** The pages fetched so far; one that could not be fetched is null until it is asked for again. */
let have = $state.raw(/** @type {Record<string, import('./pages.js').Page | null>} */ ({}))
/** @type {Map<string, Promise<void>>} */
const pending = new Map()

/** The page's component, null after a failed fetch, and undefined while it is on its way. @param {string} name */
export const pageComponent = name => have[name]

/** Fetch a page once; a failed one is tried again on the next call. @param {string} name @returns {Promise<void>} */
export function loadPage(name) {
  if (have[name]) return Promise.resolve()
  const running = pending.get(name)
  if (running) return running
  const load = PAGE_FILES[name]
  if (!load) return Promise.resolve()
  const page = /** @type {{ hanInputShown?: boolean, hanInputGap?: () => boolean }} */ (globalThis)
  const next = load().then(file => { have = { ...have, [name]: file.default }; page.hanInputShown = true }, () => {
    // While the first page is missing, the visit may have met a deploy: the page loads again soon (`deploy-gap.js`).
    if (!page.hanInputGap?.()) have = { ...have, [name]: null }
  })
    .finally(() => pending.delete(name))
  pending.set(name, next)
  return next
}
