import { ipaSchemeOf, loadIpaReadings } from './ipa.js'

/** Reactive loader for the active IPA phonological table on /phonetics and /series. */
export class IpaSource {
  /** @type {import('./ipa.js').IpaMap} */
  readings = $state.raw(new Map())
  loading = $state(false)
  failed = $state(false)
  retry = $state(0)

  /** @param {() => import('./ipa.js').IpaSchemeId} scheme */
  constructor(scheme) {
    this.scheme = $derived(ipaSchemeOf(scheme()))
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
      loadIpaReadings(id).then(map => {
        if (!active) return
        this.readings = map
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
}
