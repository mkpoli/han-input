import { tick } from 'svelte'
import { close, route, setQuery } from './route.svelte.js'
import { ui } from './ui.svelte.js'
import { traditionView } from './traditions.js'
import { selectedLink } from './tradition-examples.js'

/** @param {string} focus @param {string} [view] */
export async function selectTradition(focus, view = traditionView(route.q).view) {
  const query = focus ? view + ':' + focus : view === 'genealogy' ? '' : view
  // A new selection takes the desktop card back from the character inspector.
  ui.record = null
  if (route.q === query) close()
  else {
    route.c = ''
    setQuery(query, { push: true, reset: !focus || view !== traditionView(route.q).view })
  }
  await tick()
  const examples = document.getElementById('tradition-examples')
  const card = examples?.closest('.card')
  if (card) card.scrollTo({ top: 0 })
  else if (selectedLink(focus)) examples?.scrollIntoView({ block: 'start' })
}
