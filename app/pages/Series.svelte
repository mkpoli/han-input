<script>
  import { untrack } from 'svelte'
  import { t, nameOf } from '../lib/i18n.svelte.js'
  import { follow, route, setQuery, link } from '../lib/route.svelte.js'
  import { choose, showRecord } from '../lib/ui.svelte.js'
  import { loadHanVariants, loadMethods, loadRoleRows, loadVariants } from '../lib/data.js'
  import { characterVariants } from '../../src/variants.js'
  import { seriesVariantLinks } from '../lib/series-links.js'
  import { loadRccDataset, rccEntryToProposal } from '../lib/rcc-data.js'
  import { traditionLabel } from '../lib/role-labels.js'
  import { unicodeCandidates } from '../lib/roles.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { seriesEntries, seriesFilters, seriesQuery, specialPhonetics, tables, traditions, traditionReadings } from '../lib/series.js'
  import SeriesLinks from '../ui/SeriesLinks.svelte'
  import ComponentSeries from '../ui/ComponentSeries.svelte'

  /** @typedef {import('../lib/series.js').Filters} Filters */
  /** @typedef {import('../lib/roles.js').Entry} Entry */
  const filters = $derived(seriesFilters(route.q))
  let methods = $state.raw(/** @type {import('../lib/data.js').Method[]} */ ([]))
  loadMethods().then(list => { methods = list }).catch(() => {})
  /** @param {string} id */
  function methodName(id) {
    const method = methods.find(m => m.id === id)
    return method ? nameOf(method.names) : id
  }
  const components = /** @type {const} */ (['phonetic','semantic'])
  const comparisons = /** @type {const} */ (['all','shared','shared-chars'])
  const encodings = /** @type {const} */ (['all','encoded','unencoded'])
  const clues = $derived.by(() => {
    /** @type {import('../lib/roles.js').RoleClue[]} */
    const parts = [{role:'phonetic',part:filters.phonetic}]
    if (filters.semantic) parts.push({role:'semantic',part:filters.semantic})
    return parts
  })
  let unicode = $state.raw(/** @type {Entry[] | null} */ (null))
  let catalogue = $state.raw(/** @type {import('../lib/rcc-data.js').RccDataset | null} */ (null))
  let readings = $state.raw(/** @type {Partial<Record<import('../lib/series.js').Tradition,import('../lib/series.js').Readings>>} */ ({}))
  let missing = $state.raw(/** @type {Partial<Record<import('../lib/series.js').Tradition,string[]>>} */ ({}))
  let unicodeFailed = $state(false)
  let catalogueFailed = $state(false)
  let retry = $state(0)
  // Keep in-flight table loads alive while a component filter changes.
  const selection = $derived(filters.traditions.join(' '))
  const useUnicode = $derived(filters.encoding !== 'unencoded')
  const needKun = $derived(filters.traditions.includes('ja-kun'))
  // Even an unencoded member can have an encoded phonetic component.
  const needRoles = $derived(useUnicode || !!filters.phonetic)
  $effect(() => {
    void retry
    if (untrack(() => catalogue)) return
    let active = true
    catalogueFailed = false
    loadRccDataset().then(data => {
      if (active) catalogue = data
    }).catch(() => { if (active) catalogueFailed = true })
    return () => { active = false }
  })
  $effect(() => {
    void retry
    if (!needRoles || untrack(() => unicode)) return
    let active = true
    unicodeFailed = false
    loadRoleRows().then(rows => {
      if (active) unicode = unicodeCandidates(rows, [])
    }).catch(() => { if (active) unicodeFailed = true })
    return () => { active = false }
  })
  $effect(() => {
    void retry
    if (!useUnicode && !needKun) return
    let active = true
    const selected = selection.split(' ')
    for (const key of traditions) {
      if (!selected.includes(key) || (!useUnicode && key !== 'ja-kun')) continue
      if (untrack(() => readings[key] && !missing[key]?.length)) continue
      traditionReadings(key).then(({index,missing:unavailable}) => {
        if (!active) return
        readings = {...readings,[key]:index}
        missing = {...missing,[key]:unavailable}
      })
    }
    return () => { active = false }
  })
  const relevantFailures = $derived([
    ...(catalogueFailed ? [t('rcc.name')] : []),
    ...(needRoles && unicodeFailed ? ['Unicode'] : []),
    ...filters.traditions.flatMap(key => (useUnicode || key === 'ja-kun') ? missing[key] ?? [] : []).map(methodName),
  ])
  const rolesLoading = $derived(needRoles && !unicode && !unicodeFailed)
  const loading = $derived((!catalogue && !catalogueFailed) ||
    (useUnicode && rolesLoading) || filters.traditions.some(key => (useUnicode || key === 'ja-kun') && !readings[key]))
  const source = $derived([...(unicode ?? []), ...(catalogue?.entries.filter(e => e.composition?.parts.some(part => part.role === 'phonetic')) ?? [])])
  const entries = $derived(seriesEntries(source, filters, readings))
  const specialParts = $derived(specialPhonetics(entries, filters))
  let specialLimit = $state(12)
  const visibleSpecial = $derived.by(() => {
    const slice = specialParts.slice(0, specialLimit)
    if (filters.phonetic && !slice.some(item => item.part === filters.phonetic)) {
      const active = specialParts.find(item => item.part === filters.phonetic)
      if (active) return [active, ...slice]
    }
    return slice
  })
  $effect(() => { void specialParts; specialLimit = 12 })
  $effect(() => { void loadGlyphs(visibleSpecial.flatMap(item => [...item.part])) })
  let variantTargets = $state.raw(/** @type {string[]} */ ([]))
  $effect(() => {
    const focus = filters.phonetic
    variantTargets = []
    if (!focus || [...focus].length !== 1) return
    let active = true
    Promise.all([
      loadHanVariants(focus).catch(() => []),
      loadVariants('low').catch(() => null),
    ]).then(([links, iwds]) => {
      if (!active) return
      /** @type {Set<string>} */
      const set = new Set()
      for (const item of links) if (item.target && item.target !== focus) set.add(item.target)
      if (iwds) {
        for (const row of characterVariants(focus, iwds)) if (row.char && row.char !== focus) set.add(row.char)
        for (const row of iwds.component[focus] ?? []) if (row.component && row.component !== focus) set.add(row.component)
      }
      variantTargets = [...set]
    })
    return () => { active = false }
  })
  const variantLinks = $derived(seriesVariantLinks(entries, filters, variantTargets))
  $effect(() => { void loadGlyphs(variantLinks.flatMap(item => [...item.part])) })

  /** @param {Partial<Filters>} change @param {boolean} [push] */
  function update(change, push = true) {
    setQuery(seriesQuery({...filters,...change}), {push})
  }
  /** @param {Entry} item */
  function select(item) {
    if (typeof item.id === 'string') return choose(item.mappedChar)
    const original = catalogue?.byId.get(item.id)
    if (!original) return
    const {record,document} = rccEntryToProposal(original)
    showRecord(record,document)
  }
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('roles.series')}</h1>
      <button type="button" class="ui-button" data-size="sm" disabled={!route.q} onclick={() => setQuery('',{push:true})}>{t('series.reset')}</button>
    </div>
  </header>
  <section class="controls" aria-label={t('series.seo')}>
    <div class="row" role="group" aria-label={t('nav.traditions')}>
      <span class="ui-label">{t('nav.traditions')}</span>
      <div class="ui-chip-row">
        <button type="button" class="ui-chip" aria-pressed={!filters.traditions.length}
          onclick={() => filters.traditions.length && update({traditions:[]})}>{t('find.showAllChars')}</button>
        {#each traditions as key}
          {@const active = filters.traditions.includes(key)}
          <button type="button" class="ui-chip" aria-pressed={active}
            onclick={() => update({traditions:active ? filters.traditions.filter(k => k !== key) : [...filters.traditions,key]})}>
            <span class="check" aria-hidden="true"></span>{traditionLabel(key)}
          </button>
        {/each}
        <a class="ui-button" data-size="sm" href={link('series',{q:'bouyei forms',c:route.c})}
          onclick={event => follow(event, () => setQuery('bouyei forms',{push:true,reset:true}))}>{t('series.forms')}</a>
      </div>
    </div>
    {#if filters.traditions.length >= 2}
      <div class="row" role="group" aria-label={t('series.comparison')}>
        <span class="ui-label">{t('series.comparison')}</span>
        <div class="ui-chip-row">
          {#each comparisons as key}
            <button type="button" class="ui-chip" aria-pressed={filters.comparison === key} onclick={() => key !== filters.comparison && update({comparison:key})}>
              {key === 'all' ? t('roles.all') : key === 'shared' ? t('series.shared') : t('series.sharedChars')}
            </button>
          {/each}
        </div>
      </div>
    {/if}
    <div class="row" role="group" aria-label={t('series.encoding')}>
      <span class="ui-label">{t('series.encoding')}</span>
      <div class="ui-chip-row">
        {#each encodings as key}
          <button type="button" class="ui-chip" aria-pressed={filters.encoding === key} onclick={() => key !== filters.encoding && update({encoding:key})}>
            {key === 'all' ? t('roles.all') : key === 'encoded' ? t('find.showEncoded') : t('find.showUnencoded')}
          </button>
        {/each}
      </div>
    </div>
    <div class="components">
      {#each components as key}
        <label><span class="ui-label">{t('roles.'+key)}</span>
          <input class="ui-input" data-primary={key === 'phonetic' ? '' : undefined} type="search" placeholder={t('roles.all')}
            spellcheck="false" autocapitalize="off" autocomplete="off" value={filters[key]} oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) update({[key]:event.currentTarget.value.replace(/\s+/gu,'')},false) }}
            oncompositionend={event => update({[key]:event.currentTarget.value.replace(/\s+/gu,'')},false)} />
        </label>
      {/each}
    </div>
    {#if specialParts.length && !loading && !rolesLoading}
      <div class="row" role="group" aria-label={t('series.specialPhonetics')}>
        <span class="ui-label">{t('series.specialPhonetics')}</span>
        <div class="ui-chip-row">
          {#each visibleSpecial as item (item.part)}
            <button type="button" class="ui-chip" aria-pressed={filters.phonetic === item.part}
              onclick={() => update({phonetic: filters.phonetic === item.part ? '' : item.part})}>
              <span class="ui-script" lang="und-Hani">{item.part}</span> <span class="ui-count">{item.count}</span>
            </button>
          {/each}
          {#if specialParts.length > visibleSpecial.length}
            <button type="button" class="ui-button" data-size="sm" onclick={() => specialLimit += 24}>＋ {Math.min(24, specialParts.length - visibleSpecial.length)}</button>
          {/if}
        </div>
      </div>
    {/if}
    {#if filters.phonetic && !loading && !rolesLoading}
      <SeriesLinks {source} {entries} {filters} />
      {#if variantLinks.length}
        <div class="row" role="group" aria-label={t('series.variantPhonetics')}>
          <span class="ui-label">{t('series.variantPhonetics')}</span>
          <div class="ui-chip-row">
            {#each variantLinks as item (item.part)}
              {@const q = seriesQuery({...filters, phonetic: item.part})}
              <a class="ui-chip" href={link('series', {q, c: route.c})}
                onclick={event => follow(event, () => setQuery(q, {push: true, reset: true}))}>
                <span class="ui-script" lang="und-Hani">{item.part}</span> <span class="ui-count">{item.count}</span>
              </a>
            {/each}
          </div>
        </div>
      {/if}
    {/if}
    <details class="ui-hint">
      <summary>{t('traditions.source')}</summary>
      <p>{t('series.links')}</p>
      <p>{t('series.basis')}{#if filters.comparison === 'shared-chars'} {t('traditions.noDirection')}{/if}</p>
      <p><strong>{t('series.excludeTableInferences')}</strong> · {t('series.inferenceNote')}</p>
      <div class="ui-chip-row">
        {#each traditions as key}
          {#each tables[key] as id}
            <a href={link('m',{method:id})}>{methodName(id)}</a>
          {/each}
        {/each}
        <a href="https://rare.glyphatlas.org/">{t('rcc.name')}</a>
      </div>
    </details>
  </section>
  {#if relevantFailures.length}
    <div role="status" class="ui-hint">{relevantFailures.join(' · ')} · {t('charset.error')}
      <button type="button" class="ui-button" data-size="sm" onclick={() => retry++}>{t('charset.retry')}</button>
    </div>
  {/if}
  {#if loading || rolesLoading}<p class="ui-hint" role="status">{t('charset.loading')}</p>{/if}
  {#if !loading || (entries.length && filters.traditions.every(key => readings[key]))}
    <ComponentSeries {entries} {clues} evidence={filters.evidence} comparison={filters.comparison} traditions={filters.traditions} kunReadings={readings['ja-kun']} onselect={select}
      onfocuspart={phonetic => setQuery(seriesQuery({...filters,phonetic}),{push:true,reset:true})} onevidence={evidence => update({evidence})}>
      {#snippet extraFilters()}
        <button type="button" class="ui-button" data-size="sm" aria-pressed={filters.excludeTableInferences}
          disabled={!filters.excludeTableInferences && !filters.phonetic && (filters.encoding === 'unencoded' || filters.evidence === 'listed')}
          title={t('series.inferenceNote')} onclick={() => update({excludeTableInferences:!filters.excludeTableInferences})}>
          {t('series.excludeTableInferences')}
        </button>
      {/snippet}
    </ComponentSeries>
  {/if}
</div>

<style>
  .controls{display:grid;gap:var(--ui-space-md);padding:var(--ui-space-md);background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .row{display:grid;grid-template-columns:8rem 1fr;align-items:center;gap:var(--ui-space-xs)}
  .check{display:inline-grid;place-items:center;width:.85em;height:.85em;border:1px solid currentColor;border-radius:2px}
  [aria-pressed=true] .check::after{content:'';width:.28em;height:.52em;border:solid currentColor;border-width:0 .12em .12em 0;transform:translateY(-.06em) rotate(45deg)}
  .components{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--ui-space-sm)}
  .components label{display:grid;gap:var(--ui-space-xs);min-width:0}
  input[type=search]{width:100%;min-width:0}
  summary{cursor:pointer}
  details a{margin-right:var(--ui-space-sm)}
  a.ui-chip{text-decoration:none}
  @media(max-width:650px){.row{grid-template-columns:1fr}}
</style>
