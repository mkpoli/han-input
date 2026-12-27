import { route } from './route.svelte.js'
import { currentHeads, mergeHistory, dialectHues } from '../../src/wiki.js'
import { t } from './i18n.svelte.js'
import { retrier } from './retry.js'
import { ui } from './ui.svelte.js'

/** @typedef {import('../../src/wiki.js').Revision} Revision */
/** @typedef {import('../../src/wiki.js').Change} Change */

/** @param {unknown} error */
export function wikiError(error) {
  switch (error instanceof Error ? error.message : error) {
    case 'hun.pdfFull': return t('hun.pdfFull')
    case 'hun.pdfInvalid': return t('hun.pdfInvalid')
    case 'wiki.invalid': return t('wiki.invalid')
    case 'wiki.conflict': return t('wiki.conflict')
    case 'wiki.locked': return t('wiki.locked')
    case 'wiki.signIn': return t('wiki.signIn')
    case 'wiki.limited': return t('wiki.limited')
    case 'wiki.choose': return t('wiki.choose')
    default: return t('wiki.failed')
  }
}

/** A keyboard user chooses a submit button explicitly in multi-action forms.
 * @param {KeyboardEvent} event */
export function explicitSubmit(event) {
  if (event.key === 'Enter' && !event.isComposing && event.target instanceof HTMLInputElement) event.preventDefault()
}

export class Room {
  /** @type {Revision[] | null} */
  buffer = null
  historyOpen = false
  historyRequest = 0
  snapshotRev = 0
  before = Number.MAX_SAFE_INTEGER
  ready = $state(false)
  /** @type {Set<number>} */
  reviewed = new Set()
  /** @type {Revision[]} */
  heads = $state.raw([])
  /** @type {Revision[]} */
  history = $state.raw([])
  active = $derived(this.heads.filter(row => row.action !== 'remove' && row.action !== 'suggest'))
  pending = $derived(this.heads.filter(row => row.action === 'suggest'))
  posts = $derived(this.active.filter(row => row.data.kind === 'post'))
  live = $state(false)
  failed = $state(false)
  more = $state(true)
  loading = $state(false)
  error = $state('')
  /** @param {string} topic */
  constructor(topic) {
    this.topic = topic
    this.url = '/api/wiki?topic=' + encodeURIComponent(topic)
  }
  /** @param {string} id */
  current(id) { return this.heads.find(row => row.id === id && row.action !== 'suggest') }

  /** @param {Revision} row */
  apply(row) {
    if (this.historyOpen && (this.before === Number.MAX_SAFE_INTEGER || row.rev >= this.before) && !this.history.some(old => old.rev === row.rev)) {
      this.history = mergeHistory(this.history, [row])
    }
    if (row.rev <= this.snapshotRev) return
    if (row.suggestion) this.reviewed.add(row.suggestion)
    if (this.reviewed.has(row.rev)) return
    this.buffer?.push(row)
    this.heads = currentHeads([...this.heads, row])
  }

  /** @param {string} suffix @param {AbortSignal} [signal] @returns {Promise<{ rows: Revision[], revision:number }>} */
  async read(suffix, signal) {
    const response = await fetch(this.url + suffix, { signal })
    if (!response.ok) throw new Error('wiki.failed')
    return { rows:await response.json(), revision:Number(response.headers.get('x-wiki-revision')) }
  }

  /** @param {boolean} [reset] */
  async older(reset = false) {
    this.historyOpen = true
    if (this.loading && !reset) return
    const request = ++this.historyRequest
    this.loading = true
    this.error = ''
    try {
      const before = reset ? Number.MAX_SAFE_INTEGER : this.before
      const { rows } = await this.read('&before=' + before)
      if (request !== this.historyRequest) return
      this.more = rows.length === 32
      this.before = rows.at(-1)?.rev ?? before
      const latest = before === Number.MAX_SAFE_INTEGER ? this.history.filter(row => row.rev > (rows[0]?.rev ?? 0)) : this.history
      this.history = mergeHistory(latest, rows)
    } catch { if (request === this.historyRequest) this.error = 'wiki.failed' }
    finally { if (request === this.historyRequest) this.loading = false }
  }

  /** @param {Change} change @param {File} [pdf] */
  async write(change, pdf) {
    const json = JSON.stringify(change)
    const form = pdf ? new FormData() : null
    if (form && pdf) {
      form.set('change', json)
      form.set('public', 'yes')
      form.set('pdf', pdf.type ? pdf : pdf.slice(0, pdf.size, 'application/pdf'), 'evidence.pdf')
    }
    const result = await fetch(this.url, { method:'POST', body:form ?? json, headers:form ? {} : {'Content-Type':'application/json'} })
    if (pdf && result.status === 507) throw new Error('hun.pdfFull')
    if (pdf && [413,422].includes(result.status)) throw new Error('hun.pdfInvalid')
    if (result.status === 409) {
      const current = await result.json().catch(() => null)
      if (Number.isSafeInteger(current?.rev) && current.id === change.id) this.apply(current)
      throw new Error('wiki.conflict')
    }
    if (!result.ok) throw new Error(result.status === 401 ? 'wiki.signIn' : result.status === 403 ? 'wiki.locked' : result.status === 429 ? 'wiki.limited' : result.status === 400 ? 'wiki.invalid' : 'wiki.failed')
    const row = await result.json()
    this.apply(row)
  }

  connect() {
    let stopped = false
    /** @type {WebSocket | undefined} */
    let socket
    const controller = new AbortController()
    const start = () => {
      if (stopped) return
      const url = new URL(this.url, location.href)
      url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
      socket = new WebSocket(url)
      /** @type {Revision[]} */
      const queued = []
      this.buffer = queued
      let started = false
      let opened = false
      const peer = socket
      peer.onmessage = event => {
        if (!stopped && socket === peer) this.apply(JSON.parse(event.data))
      }
      // Subscribe before reading the snapshot so a write during paging cannot be missed.
      const sync = async () => {
        if (started || stopped || socket !== peer) return
        started = true
        try {
          /** @type {Revision[]} */
          const rows = []
          let revision = 0
          for (;;) {
            const { rows:batch, revision:at } = await this.read('&after=' + (rows.at(-1)?.rev ?? 0), controller.signal)
            if (stopped || socket !== peer) return
            if (!rows.length) revision = at
            rows.push(...batch)
            if (batch.length < 64) break
          }
          if (stopped || socket !== peer) return
          // A reviewed suggestion can be absent from every current head.
          // The first page covers all commits through its revision, including dismissals.
          this.snapshotRev = revision
          this.reviewed.clear()
          for (const row of queued) if (row.suggestion && row.rev > revision) this.reviewed.add(row.suggestion)
          this.heads = currentHeads([...rows.filter(row => row.action !== 'hidden'), ...queued.filter(row => row.rev > revision)])
          this.buffer = null
          this.failed = false
          this.ready = true
          this.live = peer.readyState === WebSocket.OPEN
          if (this.live) retry.worked()
          if (this.historyOpen) void this.older(true)
        } catch {
          if (!stopped && socket === peer) { this.failed = true; peer.close() }
        }
      }
      peer.onopen = () => { opened = true; void sync() }
      peer.onclose = () => {
        this.live = false
        if (stopped) return
        if (!started) void sync()
        retry.again(opened)
      }
    }
    const retry = retrier(start)
    retry.first(160)
    return () => {
      stopped = true
      retry.stop()
      this.buffer = null
      controller.abort()
      socket?.close()
    }
  }
}

const pageTopic = $derived(route.set ? 'set:' + route.set : 'page:/' + route.page + (route.method ? '/' + route.method : ''))
const page = $derived(new Room(pageTopic))
const dialectSelected = $derived(Object.hasOwn(dialectHues, route.set))
export const inDialectSet = () => dialectSelected
const sharedDialects = $derived(inDialectSet() ? new Room('page:/dialects') : null)
export const dialectRoom = () => sharedDialects ?? page

const cardTopic = $derived.by(() => {
  if (route.c) return 'char:' + route.c
  if ((route.page === 'dialects' || inDialectSet()) && ui.dialect) return 'char:' + ui.dialect
  if (route.page === 'music' && ui.music?.entry.ids) return 'char:' + ui.music.entry.ids
  const held = ui.record
  if (!held) return null
  const row = held.record
  if (row.rcc) return 'proposal:rcc/' + row.rcc.code
  return 'proposal:' + (row.key || [held.document.id, row.source || row.serial || row.ids || row.sequence || row.composition].join('/'))
})
const card = $derived(cardTopic ? new Room(cardTopic) : null)
export const pageRoom = () => page
export const cardRoom = () => card
