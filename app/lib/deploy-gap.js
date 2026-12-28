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

/** The script for the head. Once the first page is shown (`hanInputShown`, set in `pages.svelte.js`) it no longer reloads,
 * since the reader may have typed something; a reload already planned is dropped then. Only a missing style file reloads the
 * shown page, because that page is unreadable. */
export const deployGapScript = () => `${reloadSoon};(()=>{let soon,style=false;window.hanInputGap=()=>window.hanInputShown?false:soon??=reloadSoon({storage:sessionStorage,now:Date.now(),wait:setTimeout,reload:()=>{if(style||!window.hanInputShown)location.reload()},most:${RELOADS},gap:${GAP}});addEventListener('error',e=>{const f=e.target?.src??e.target?.href;if(typeof f==='string'&&f.startsWith(location.origin+'/assets/')){if(e.target.rel==='stylesheet'&&!window.hanInputShown)style=true;window.hanInputGap()}},true)})()`
