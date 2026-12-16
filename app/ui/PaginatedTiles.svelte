<script>
  // A result grid too large to draw at once: one page of tiles with the pager above and below.
  // Load the next page's fonts before changing the local or URL-backed page.
  import { tick } from 'svelte'
  import { loadGlyphs } from '../lib/fonts.js'
  import Pager from './Pager.svelte'
  import Tiles from './Tiles.svelte'

  /** @type {{ chars: string[], notes?: Map<string, string>, perPage?: number, size?: number, label?: string, currentPage?:number, onpage?:(page:number)=>void, href?:(page:number)=>string }} */
  let { chars, notes, perPage = 96, size = 56, label = '', currentPage, onpage, href } = $props()
  let local = $state(1)
  let turning = $state(false)
  /** @type {HTMLElement | null} */
  let top = $state(null)
  const pages = $derived(Math.max(1, Math.ceil(chars.length / perPage)))
  const page = $derived(Math.min(pages, Math.max(1, currentPage ?? local)))
  const shown = $derived(chars.slice((page - 1) * perPage, page * perPage))

  $effect(() => { chars; local = 1 })

  /** @param {number} next */
  async function turnTo(next) {
    if (turning) return
    next = Math.max(1, Math.min(pages, next))
    if (next === page) return
    turning = true
    const from = chars
    const previous = page
    try {
      await loadGlyphs(from.slice((next - 1) * perPage, next * perPage))
      if (chars !== from || page !== previous || !top?.isConnected) return
      if (onpage) onpage(next)
      else local = next
      await tick()
      top?.scrollIntoView({ block: 'start' })
    } finally { turning = false }
  }
</script>

<div bind:this={top}>
  <Pager {page} {pages} {href} disabled={turning} onchange={turnTo} />
  <Tiles chars={shown} {notes} {size} limit={perPage} {label} />
  <Pager {page} {pages} {href} disabled={turning} onchange={turnTo} />
</div>
