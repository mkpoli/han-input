import { untrack } from 'svelte'
import { loadRoleRows } from './data.js'
import { loadRccDataset } from './rcc-data.js'
import { unicodeCandidates } from './roles.js'
import { traditionReadings, traditions } from './series.js'

/** @typedef {import('./series.js').Filters} Filters */
/** @typedef {import('./series.js').Tradition} Tradition */
/** @typedef {import('./roles.js').Entry} Entry */

/** The characters a series view groups: Unicode role rows, catalogue records with a
 * phonetic part, and the reading tables of the selected traditions. Construct it while a
 * component initialises; it loads what the filters need and keeps it across filter changes. */
export class SeriesSource {
  /** @type {Entry[] | null} */
  unicode = $state.raw(null)
  /** @type {import('./rcc-data.js').RccDataset | null} */
  catalogue = $state.raw(null)
  /** @type {Partial<Record<Tradition, import('./series.js').Readings>>} */
  readings = $state.raw({})
  /** @type {Partial<Record<Tradition, string[]>>} */
  missing = $state.raw({})
  unicodeFailed = $state(false)
  catalogueFailed = $state(false)
  retry = $state(0)

  /** @param {() => Filters} filters */
  constructor(filters) {
    // Keep in-flight table loads alive while a component filter changes.
    const selection = $derived(filters().traditions.join(' '))
    this.useUnicode = $derived(filters().encoding !== 'unencoded')
    const needKun = $derived(filters().traditions.includes('ja-kun'))
    // Even an unencoded member can have an encoded phonetic component.
    this.needRoles = $derived(this.useUnicode || !!filters().phonetic)
    $effect(() => {
      void this.retry
      if (untrack(() => this.catalogue)) return
      let active = true
      this.catalogueFailed = false
      loadRccDataset().then(data => {
        if (active) this.catalogue = data
      }).catch(() => { if (active) this.catalogueFailed = true })
      return () => { active = false }
    })
    $effect(() => {
      void this.retry
      if (!this.needRoles || untrack(() => this.unicode)) return
      let active = true
      this.unicodeFailed = false
      loadRoleRows().then(rows => {
        if (active) this.unicode = unicodeCandidates(rows, [])
      }).catch(() => { if (active) this.unicodeFailed = true })
      return () => { active = false }
    })
    $effect(() => {
      void this.retry
      if (!this.useUnicode && !needKun) return
      let active = true
      const selected = selection.split(' ')
      for (const key of traditions) {
        if (!selected.includes(key) || (!this.useUnicode && key !== 'ja-kun')) continue
        if (untrack(() => this.readings[key] && !this.missing[key]?.length)) continue
        traditionReadings(key).then(({index,missing:unavailable}) => {
          if (!active) return
          this.readings = {...this.readings,[key]:index}
          this.missing = {...this.missing,[key]:unavailable}
        })
      }
      return () => { active = false }
    })
    /** Reading tables of the selected traditions that failed to load, by method id. */
    this.missingTables = $derived(filters().traditions.flatMap(key => (this.useUnicode || key === 'ja-kun') ? this.missing[key] ?? [] : []))
    this.rolesLoading = $derived(this.needRoles && !this.unicode && !this.unicodeFailed)
    this.loading = $derived((!this.catalogue && !this.catalogueFailed) ||
      (this.useUnicode && this.rolesLoading) || filters().traditions.some(key => (this.useUnicode || key === 'ja-kun') && !this.readings[key]))
    /** @type {Entry[]} */
    this.entries = $derived([...(this.unicode ?? []), ...(this.catalogue?.entries.filter(e => e.composition?.parts.some(part => part.role === 'phonetic')) ?? [])])
  }
}
