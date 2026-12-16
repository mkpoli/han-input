import { tick } from 'svelte'
import { close, link, route, setQuery } from './route.svelte.js'
import { ui } from './ui.svelte.js'
import { listQuery } from './tradition-list.js'
import { traditionView } from './traditions.js'

/** @param {string} focus @param {string} [view] */
export async function selectTradition(focus, view = traditionView(route.q).view) {
  const state = traditionView(route.q)
  const query = view === 'list' ? listQuery(focus, focus ? state.filter ?? '' : '', focus ? state.category : '')
    : focus ? view + ':' + focus : view === 'genealogy' ? '' : view
  await navigate(query, focus, view)
}

/** @param {string} category @param {string} [focus] */
function categoryQuery(category, focus = '') {
  return listQuery(focus, traditionView(route.q).filter ?? '', category)
}

/** @param {string} category @param {string} [focus] */
export function categoryHref(category, focus = '') {
  return link('traditions', { q: categoryQuery(category, focus) })
}

/** @param {string} category @param {string} [focus] @param {MouseEvent} [event] */
export async function browseCategory(category, focus = '', event) {
  if (event) {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
  }
  await navigate(categoryQuery(category, focus), focus, 'list', true)
}

/** @param {string} query @param {string} focus @param {string} view */
async function navigate(query, focus, view, browsing = false) {
  const active = document.activeElement
  // A new selection takes the desktop card back from the character inspector.
  ui.record = null
  if (route.q === query) close()
  else {
    route.c = ''
    const sameView = view === traditionView(route.q).view
    const tables = sameView && view === 'list' ? route.tables : undefined
    setQuery(query, { push: true, reset: !focus || !sameView, tables })
  }
  await tick()
  const evidence = document.getElementById('tradition-evidence')
  // Replaced example chips lose keyboard focus. Leave persistent graph buttons alone.
  if (active && !active.isConnected && document.activeElement === document.body) {
    const target = browsing ? document.getElementById('tradition-category') : evidence?.querySelector('h2')
    target?.focus({ preventScroll:true })
  }
  if (browsing && focus) {
    const selected = document.querySelector('.list .entry.selected')
    selected?.scrollIntoView({ block:'nearest' })
    selected?.querySelector('button')?.focus({ preventScroll:true })
  }
  const card = evidence?.closest('.card')
  if (card) {
    card.scrollTo({ top: 0 })
    if (focus && view === 'genealogy') {
      document.querySelector('.lineage [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
    }
  } else if (focus) {
    const target = view === 'list' ? evidence?.previousElementSibling : evidence
    target?.scrollIntoView({ block: 'start' })
  }
}
