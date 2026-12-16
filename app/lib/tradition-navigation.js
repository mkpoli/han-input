import { tick } from 'svelte'
import { close, route, setQuery } from './route.svelte.js'
import { ui } from './ui.svelte.js'
import { listQuery } from './tradition-list.js'
import { traditionView } from './traditions.js'

/** @param {string} focus @param {string} [view] */
export async function selectTradition(focus, view = traditionView(route.q).view) {
  const active = document.activeElement
  const query = view === 'list' ? listQuery(focus, focus ? traditionView(route.q).filter ?? '' : '')
    : focus ? view + ':' + focus : view === 'genealogy' ? '' : view
  // A new selection takes the desktop card back from the character inspector.
  ui.record = null
  if (route.q === query) close()
  else {
    route.c = ''
    setQuery(query, { push: true, reset: !focus || view !== traditionView(route.q).view })
  }
  await tick()
  const evidence = document.getElementById('tradition-evidence')
  // Replaced example chips lose keyboard focus. Leave persistent graph buttons alone.
  if (active && !active.isConnected && document.activeElement === document.body) {
    evidence?.querySelector('h2')?.focus({ preventScroll:true })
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
