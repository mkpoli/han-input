// Where the reader is: the page in the path, the open character in `?c=` (its code points in hex,
// hyphen-joined when a set member is a jamo sequence),
// the page's query in `?q=`, Find's character set in `?set=` with one of its levels in `?level=`, and the page of a browsed set in `?p=`.

import { NAV, NAV_SECTIONS, SUBPAGES, navGroupOf } from './paths.js'
import { localeOf } from './seo.js'
import { pushScroll, replaceScroll, leaveScroll, restoreScroll, cancelScroll, canGoBack, canGoBackDetail } from './scroll.js'
export { NAV, NAV_SECTIONS, navGroupOf }

/** @typedef {{ page: string, method: string, q: string, c: string, set: string, level: number, p: number, tables: string[] }} Route */

const hex = (/** @type {string} */ char) => [...char].map(part => (part.codePointAt(0) ?? 0).toString(16).toUpperCase()).join('-')

/** @returns {Route} */
function read() {
  const path = location.pathname.replace(/^\/+|\/+$/g, '')
  const pagePath = path === 'index.html' ? '' : path
  const params = new URLSearchParams(location.search)
  const c = params.get('c') ?? ''
  const q = params.get('q') ?? ''
  const p = Number.parseInt(params.get('p') ?? '', 10)
  const points = c.split('-').map(part => /^[0-9a-f]{4,6}$/i.test(part) ? parseInt(part, 16) : NaN)
  const char = points.every(cp => cp <= 0x10FFFF && (cp < 0xD800 || cp > 0xDFFF))
    ? points.map(cp => String.fromCodePoint(cp)).join('') : ''
  const level = Number.parseInt(params.get('level') ?? '', 10)
  const inner = pagePath.match(Object.hasOwn(SUBPAGES, pagePath) ? /^([\w-]+)\/([\w-]+)$/ : /^([mv])\/([\w-]+)$/)
  const known = NAV.some(entry => entry.path === pagePath)
  const page = inner ? inner[1] : known ? pagePath : pagePath ? 'notfound' : ''
  const tables = page === 'traditions' ? params.getAll('table') : []
  return { page, tables, method: inner?.[2] ?? '', q, c: char, set: page === '' ? params.get('set') ?? '' : '', level: page === '' && level > 0 ? level : 0, p: p > 1 ? p : 1 }
}

export const route = $state(read())

/** The address shown now. Reads the route so a mounted link or `$derived` follows navigation. */
export function currentHref() {
  void route.page
  void route.method
  void route.q
  void route.c
  void route.set
  void route.level
  void route.p
  void route.tables
  return location.pathname + location.search
}

/** @param {Route} next */
function href(next) {
  const params = new URLSearchParams()
  const lang = typeof location !== 'undefined' ? localeOf(new URLSearchParams(location.search).get('lang')) : null
  if (lang && lang !== 'en') params.set('lang', lang)
  if (next.q) params.set('q', next.q)
  if (next.page === 'traditions') {
    for (const table of next.tables) params.append('table', table)
  }
  if (next.c) params.set('c', hex(next.c))
  if (next.page === '' && next.set) params.set('set', next.set)
  if (next.page === '' && next.set && next.level) params.set('level', String(next.level))
  if ((next.page === 'series' || (next.page === '' && next.set && !next.q)) && next.p > 1) params.set('p', String(next.p))
  const search = params.toString()
  const path = next.method ? `${next.page}/${next.method}` : next.page
  return `/${path}${search ? `?${search}` : ''}`
}

/** @type {Set<() => void>} */
const popListeners = new Set()
/** Subscribe to browser Back/Forward navigation after `route` has been updated. @param {() => void} fn */
export function onPopState(fn) {
  popListeners.add(fn)
  return () => { popListeners.delete(fn) }
}

/** Go to a page; the open character stays open. @param {string} page @param {string} [method] */
export function go(page, method = '') {
  route.page = page
  route.tables = []
  route.method = method
  route.q = ''
  route.set = ''
  route.level = 0
  route.p = 1
  pushScroll(href(route), true)
}

/** Go to a page with a query; the open character stays open. @param {string} page @param {string} q */
export function goQuery(page, q) {
  route.page = page
  route.tables = []
  route.method = ''
  route.q = q
  route.set = ''
  route.level = 0
  route.p = 1
  pushScroll(href(route), true)
}

/** Close the open character, leaving a record card free to take its place. */
export function close() {
  if (!route.c) return
  route.c = ''
  replaceScroll(href(route))
}

/**
 * Open a character detail in the right-side card. Pushes a history entry by default so Browser Back
 * returns; pass `{ replace: true }` for hover previews so moving the pointer does not spam history.
 * Returns `true` if a new history entry was pushed.
 * @param {string} char
 * @param {{ replace?: boolean }} [mode]
 */
export function open(char, mode = {}) {
  if (route.c === char) return false
  route.c = char
  if (mode.replace) {
    replaceScroll(href(route))
    return false
  }
  pushScroll(href(route), false, { __detail: true })
  return true
}

/** Push a history entry for a non-Unicode detail panel (proposal record or dialect IDS entry). @param {number} panelId */
export function pushPanel(panelId) {
  route.c = ''
  pushScroll(href(route), false, { __detail: true, __panel: panelId })
}

/** Push a detail-sheet entry for the already-selected character so mobile Browser Back closes the sheet. */
export function pushDetailSheet() {
  pushScroll(href(route), false, { __detail: true })
}

/**
 * Update the page's query parameter. Typing in search inputs replaces history; opening a detail item
 * passes `{ push: true }` so Browser Back returns to the previous view.
 * @param {string} q
 * @param {{ push?: boolean, reset?: boolean, tables?: string[] }} [mode]
 */
export function setQuery(q, mode = {}) {
  if (route.q === q && route.p === 1 && !mode.tables) return
  route.tables = mode.tables ?? []
  if (route.q !== q) cancelScroll()
  route.q = q
  route.p = 1
  if (mode.push) pushScroll(href(route), Boolean(mode.reset))
  else replaceScroll(href(route))
}

/** Open the per-character quotation trace page on `/dictionaries` in one history entry. @param {string} char */
export function goDictionaryTrace(char) {
  if (route.page === 'dictionaries' && route.q === char && route.c === char) return
  route.page = 'dictionaries'
  route.method = ''
  route.q = char
  route.c = char
  route.set = ''
  route.level = 0
  route.p = 1
  pushScroll(href(route), true)
}

/** Go back via browser history if this entry was pushed in-app, otherwise run `fallback`. @param {() => void} fallback */
export function backOr(fallback) {
  if (canGoBack()) history.back()
  else fallback()
}

/** Go back via browser history if the top entry is an in-app detail card/sheet, otherwise run `fallback`. @param {() => void} fallback */
export function backDetailOr(fallback) {
  if (canGoBackDetail()) history.back()
  else fallback()
}

/** @param {string} id */
export function setCharset(id) {
  if (route.page !== '' || route.set === id) return
  route.set = id
  route.level = 0
  route.p = 1
  pushScroll(href(route), false)
}

/** Narrow the set to one of its levels, counted from 1; 0 is the whole set. @param {number} level */
export function setLevel(level) {
  if (route.page !== '' || !route.set || route.level === level) return
  route.level = level
  route.p = 1
  pushScroll(href(route), false)
}

/** Open Find browsed to a character set in a single history entry. @param {string} id @param {number} [level] */
export function goCharset(id, level = 0) {
  if (route.page === '' && route.method === '' && !route.q && route.set === id && route.level === level && route.p === 1) return
  route.page = ''
  route.method = ''
  route.q = ''
  route.set = id
  route.level = level
  route.p = 1
  pushScroll(href(route), true)
}

/** Show one page of a browsed set in the address, so a reload, a shared link or Back finds it.
 * @param {number} p @param {{ replace?: boolean }} [mode] */
export function setPage(p, mode = {}) {
  if ((route.page !== 'series' && (route.page !== '' || !route.set)) || !Number.isInteger(p) || p < 1 || route.p === p) return
  route.p = p
  if (mode.replace) replaceScroll(href(route))
  else pushScroll(href(route), false)
}

/** A link to one page of the current browsed set, for the pager's own anchors. @param {number} p */
export const pageHref = p => href({ ...route, p })

/** A link into the site. @param {string} page @param {{ method?: string, c?: string, q?: string, set?: string, level?: number, p?: number, tables?: string[] }} [at] */
export const link = (page, at = {}) => href({ page, tables: at.tables ?? [], method: at.method ?? '', c: at.c ?? '', q: at.q ?? '', set: at.set ?? '', level: at.level ?? 0, p: at.p ?? 1 })

addEventListener('popstate', () => {
  leaveScroll()
  Object.assign(route, read())
  for (const fn of popListeners) fn()
  void restoreScroll()
})

/** @param {MouseEvent} event @param {() => void} action */
export function follow(event, action) {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  action()
}
