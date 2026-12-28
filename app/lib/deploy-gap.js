// While a new version spreads over the servers, some of them name a file that others do not have yet. A page opened in
// those seconds could stay without its script, its style or its words.

/** The longest run of reloads for one such gap, and how long after it a new one may start. */
export const RELOADS = 4
export const GAP = 120_000

/**
 * Reload in a moment, a little later each time. The build writes this function into the head, where it must work without
 * anything else of the app, so it uses nothing from outside itself.
 * @param {{ storage: Pick<Storage, 'getItem' | 'setItem'>, now: number, wait: (run: () => void, ms: number) => void, reload: () => void, most: number, gap: number }} on
 * @returns {boolean} whether a reload is on its way; false once the reloads are used up
 */
export function reloadSoon({ storage, now, wait, reload, most, gap }) {
  const key = 'han-input:deploy-gap'
  try {
    const [start = 0, done = 0] = (storage.getItem(key) ?? '').split(' ').map(Number)
    const again = now - start < gap
    const count = again ? done : 0
    if (count >= most) return false
    storage.setItem(key, `${again ? start : now} ${count + 1}`)
    wait(reload, 1500 * (count + 1))
    return true
  } catch { return false }
}

/** The script for the head. Once the app is on the page it no longer reloads: the reader may have typed something. */
export const deployGapScript = () => `${reloadSoon};(()=>{let soon;window.hanInputGap=()=>soon??=document.getElementById('app')?.childElementCount?false:reloadSoon({storage:sessionStorage,now:Date.now(),wait:setTimeout,reload:()=>location.reload(),most:${RELOADS},gap:${GAP}});addEventListener('error',e=>{const f=e.target?.src??e.target?.href;if(typeof f==='string'&&f.startsWith(location.origin+'/assets/'))window.hanInputGap()},true)})()`
