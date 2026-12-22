import { loadAllQieyunReadings, loadQieyunReadings, qieyunSchemeOf } from './qieyun.js'

/** Reactive loader for the active tshet-uinh table and on-hover detail tables on /phonetics and /series. */
export class QieyunSource {
  /** @type {import('./qieyun.js').QieyunMap} */
  readings = $state.raw(new Map())
  /** @type {import('./qieyun.js').QieyunTables} */
  all = $state.raw({})
  loading = $state(false)
  failed = $state(false)
  retry = $state(0)
  /** @type {Promise<void> | null} */
  #allPending = null

  /** @param {() => import('./qieyun.js').QieyunSchemeId} scheme */
  constructor(scheme) {
    this.scheme = $derived(qieyunSchemeOf(scheme()))
    $effect(() => {
      void this.retry
      const id = scheme()
      if (id === 'off') {
        this.readings = new Map()
        this.loading = false
        this.failed = false
        return
      }
      let active = true
      this.loading = true
      this.failed = false
      loadQieyunReadings(id).then(map => {
        if (!active) return
        this.readings = map
        this.all = { ...this.all, [id]: map }
        this.loading = false
      }).catch(() => {
        if (!active) return
        this.readings = new Map()
        this.loading = false
        this.failed = true
      })
      return () => { active = false }
    })
  }

  /** Lazily load the remaining tshet-uinh tables once when a reader hovers or focuses an item. */
  loadMore() {
    if (this.#allPending) return
    this.#allPending = loadAllQieyunReadings().then(tables => {
      this.all = { ...this.all, ...tables }
    }).catch(() => {
      this.#allPending = null
    })
  }
}
