/** The longest wait after a connection that had worked, and after one that was refused. */
export const DROPPED = 30_000
export const REFUSED = 600_000

/**
 * Calls `start` again after a connection ends, each wait twice the last. A refused connection backs
 * off further than a dropped one: a network that never lets it open would otherwise be asked for as
 * long as the page stays open. Coming back online, or back to the page, tries at once.
 * @param {() => void} start
 * @param {{ page?: EventTarget & { hidden?: boolean }, network?: EventTarget }} [on]
 */
export function retrier(start, { page = document, network = window } = {}) {
  let delay = 1000
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer
  const run = () => { timer = undefined; start() }
  const now = () => {
    if (timer === undefined || page.hidden) return
    clearTimeout(timer)
    run()
  }
  const online = () => { delay = 1000; now() }
  page.addEventListener('visibilitychange', now)
  network.addEventListener('online', online)
  return {
    /** @param {number} wait */
    first(wait) { timer = setTimeout(run, wait) },
    /** @param {boolean} opened whether the connection that ended had opened */
    again(opened) {
      const wait = Math.min(delay, opened ? DROPPED : REFUSED)
      timer = setTimeout(run, wait + Math.random() * 500)
      delay = Math.min(REFUSED, wait * 2)
    },
    worked() { delay = 1000 },
    stop() {
      clearTimeout(timer)
      timer = undefined
      page.removeEventListener('visibilitychange', now)
      network.removeEventListener('online', online)
    },
  }
}
