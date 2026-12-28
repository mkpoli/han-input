import { inEveryLocale } from './i18n.svelte.js'
import { route } from './route.svelte.js'
import { traditionView } from './traditions.js'
import { indexTraditions } from './tradition-list.js'

const search = $derived(indexTraditions(key => inEveryLocale('traditions.' + key)))
const state = $derived(traditionView(route.q))
const rows = $derived(search(state.filter ?? '', state.category))
const chosen = $derived(rows.find(item => item.row.key === state.focus))

// The list and the evidence card share the selection even on a filtered URL.
export const directory = {
  get category() { return state.category ?? '' },
  get rows() { return rows },
  get selected() { return chosen ?? rows[0] },
  get chosen() { return chosen },
  get filter() { return state.filter ?? '' },
}
