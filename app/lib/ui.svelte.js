// The few view states that are not worth an address: the phone's card sheet and the theme.
import { backDetailOr, onPopState, open, pushDetailSheet, pushPanel, route } from './route.svelte.js'
import { dialectHues } from '../../src/wiki.js'
import { isSingleHanQuery } from '../../src/dictionary-trace.js'
import { isRestoringHistory } from './scroll.js'
import { insert } from './text.svelte.js'
import { say, toast } from './clip.svelte.js'
import { t } from './i18n.svelte.js'

const THEME = 'han-input:theme'
const MAX_PANEL_HISTORY = 64

/** @typedef {{ kind: 'record', record: import('./charsets.js').ProposalRecord, document: import('./charsets.js').ProposalDocument } | { kind: 'dialect', key: string }} PanelEntry */
/** @type {Map<number, PanelEntry>} */
const panelHistory = new Map()
let nextPanelId = 0

/** @param {PanelEntry} entry */
function rememberPanel(entry) {
  const id = ++nextPanelId
  panelHistory.set(id, entry)
  if (panelHistory.size > MAX_PANEL_HISTORY) {
    const oldest = panelHistory.keys().next().value
    if (oldest !== undefined) panelHistory.delete(oldest)
  }
  return id
}

export const ui = $state({
  sheet: false,
  /** The last notice rendered in the sheet. */
  sheetNoticeId: 0,
  /** @type {'auto' | 'light' | 'dark'} */
  theme: /** @type {'auto' | 'light' | 'dark'} */ ((typeof localStorage !== 'undefined' && localStorage.getItem(THEME)) || 'auto'),
  /** A printed proposal record shown in place of the character card, with its document. */
  record: /** @type {{ record: import('./charsets.js').ProposalRecord, document: import('./charsets.js').ProposalDocument } | null} */ (null),
  /** A dialect-list row with no character, picked on the dialect page; it names its IDS. */
  dialect: '',
})

/** @param {string} char */
export function choose(char) {
  ui.record = null
  ui.dialect = ''
  const pushed = open(char)
  if (matchMedia('(max-width: 900px)').matches) {
    if (!pushed && !ui.sheet) pushDetailSheet()
    ui.sheet = true
  }
}

/** Hover preview for candidate lists: updates the desktop card without pushing browser history. @param {string} char */
export function preview(char) {
  if (matchMedia('(max-width: 900px)').matches) return
  ui.record = null
  ui.dialect = ''
  open(char, { replace: true })
}

/**
 * @param {import('./charsets.js').ProposalRecord} record
 * @param {import('./charsets.js').ProposalDocument} document
 * @param {{ replace?: boolean }} [mode]
 */
export function showRecord(record, document, mode = {}) {
  const mobile = matchMedia('(max-width: 900px)').matches
  const same = !route.c && ui.record?.record === record
  ui.dialect = ''
  ui.record = { record, document }
  if (mode.replace) {
    const current = history.state?.__panel
    if (typeof current === 'number' && panelHistory.has(current)) {
      panelHistory.set(current, { kind: 'record', record, document })
    }
  } else if (!same || (mobile && !ui.sheet)) {
    pushPanel(rememberPanel({ kind: 'record', record, document }))
  }
  if (mobile) ui.sheet = true
}

/** Open an IDS-only dialect row in the detail card and push history so Browser Back closes it. @param {string} key */
export function showDialect(key) {
  const mobile = matchMedia('(max-width: 900px)').matches
  const same = !route.c && !ui.record && ui.dialect === key
  ui.record = null
  ui.dialect = key
  if (!same || (mobile && !ui.sheet)) {
    pushPanel(rememberPanel({ kind: 'dialect', key }))
  }
  if (mobile) ui.sheet = true
}

export function hideSheet() {
  if (ui.sheet && ui.sheetNoticeId === toast.id) toast.message = ''
  ui.sheet = false
}

// Keep non-URL detail cards and the mobile detail sheet synced on browser Back/Forward.
onPopState(() => {
  const panelId = history.state?.__panel
  const panel = typeof panelId === 'number' ? panelHistory.get(panelId) : undefined
  if (panel?.kind === 'record') {
    ui.record = { record: panel.record, document: panel.document }
    ui.dialect = ''
    if (matchMedia('(max-width: 900px)').matches) ui.sheet = true
    return
  }
  if (panel?.kind === 'dialect' && (route.page === 'dialects' || Object.hasOwn(dialectHues, route.set))) {
    ui.record = null
    ui.dialect = panel.key
    if (matchMedia('(max-width: 900px)').matches) ui.sheet = true
    return
  }
  ui.record = null
  ui.dialect = ''
  if (!route.c) {
    hideSheet()
  } else if (matchMedia('(max-width: 900px)').matches) {
    const onTrace = route.page === 'dictionaries' && isSingleHanQuery(route.q)
    ui.sheet = !onTrace && Boolean(history.state?.__detail)
  }
})

export function closeRecord() {
  ui.record = null
  hideSheet()
}

export function closeDialect() {
  if (typeof history !== 'undefined' && typeof history.state?.__panel === 'number') {
    backDetailOr(() => { ui.dialect = ''; hideSheet() })
  } else {
    ui.dialect = ''
    hideSheet()
  }
}

/** @param {string} char */
export function put(char) {
  insert(char)
  say(t('toast.added', { char }))
}

/** @param {'auto' | 'light' | 'dark'} theme */
export function setTheme(theme) {
  ui.theme = theme
  applyTheme()
  try { localStorage.setItem(THEME, theme) } catch { /* the choice lasts this visit */ }
}

export function applyTheme() {
  if (ui.theme === 'auto') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = ui.theme
}

/** @param {HTMLElement} node */
export function autofocus(node) {
  if (!matchMedia('(pointer: coarse)').matches) queueMicrotask(() => {
    if (!isRestoringHistory() && node.isConnected) node.focus({ preventScroll: true })
  })
}
