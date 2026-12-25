<script>
  import { t, nameOf } from '../lib/i18n.svelte.js'
  import { follow, route, setQuery, link } from '../lib/route.svelte.js'
  import { choose, showRecord } from '../lib/ui.svelte.js'
  import { loadHanVariants, loadMethods, loadVariants } from '../lib/data.js'
  import { SeriesSource } from '../lib/series-source.svelte.js'
  import { followRules, hierarchyRules, mergeRules } from '../lib/merge-rules.svelte.js'
  import { characterVariants } from '../../src/variants.js'
  import { seriesDescendants, seriesVariantLinks } from '../lib/series-links.js'
  import { rccEntryToProposal } from '../lib/rcc-data.js'
  import { traditionLabel } from '../lib/role-labels.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { QieyunSource } from '../lib/qieyun.svelte.js'
  import { seriesEntries, seriesFilters, seriesQuery, specialPhonetics, tables, traditions } from '../lib/series.js'
  import QieyunSelector from '../ui/QieyunSelector.svelte'
  import NomIpaSelector from '../ui/NomIpaSelector.svelte'
  import SeriesLinks from '../ui/SeriesLinks.svelte'
  import ComponentSeries from '../ui/ComponentSeries.svelte'
  import PhoneticHierarchyEditor from '../ui/PhoneticHierarchyEditor.svelte'

  /** @typedef {import('../lib/series.js').Filters} Filters */
  /** @typedef {import('../lib/roles.js').Entry} Entry */
  /** @typedef {import('../lib/merge-rules.svelte.js').HierarchyDraft} HierarchyDraft */
  let hierarchyDraft = $state(/** @type {HierarchyDraft | null} */ (null))
  const filters = $derived((mergeRules(), seriesFilters(route.q)))
  let methods = $state.raw(/** @type {import('../lib/data.js').Method[]} */ ([]))
  loadMethods().then(list => { methods = list }).catch(() => {})
  /** @param {string} id */
  function methodName(id) {
    const method = methods.find(m => m.id === id)
    return method ? nameOf(method.names) : id
  }
  /** The works behind a tradition's reading tables, by the title that opens each source name.
   * @param {import('../lib/series.js').Tradition} key */
  const readingSources = key => tables[key].flatMap(id => {
    const source = methods.find(m => m.id === id)?.source
    return source ? [{ id, title:source.name.split(',')[0], full:source.name }] : []
  })
  const components = /** @type {const} */ (['phonetic','semantic'])
  const comparisons = /** @type {const} */ (['all','shared','shared-chars'])
  const encodings = /** @type {const} */ (['all','encoded','unencoded'])
  const depths = /** @type {const} */ ([1,2,3])
  const clues = $derived.by(() => {
    /** @type {import('../lib/roles.js').RoleClue[]} */
    const parts = [{role:'phonetic',part:filters.phonetic}]
    if (filters.semantic) parts.push({role:'semantic',part:filters.semantic})
    return parts
  })
  const data = new SeriesSource(() => filters)
  const qieyun = new QieyunSource(() => filters.qieyun)
  $effect(followRules)
  const readings = $derived(data.readings)
  const relevantFailures = $derived([
    ...(data.catalogueFailed ? [t('rcc.name')] : []),
    ...(data.needRoles && data.unicodeFailed ? ['Unicode'] : []),
    ...data.missingTables.map(methodName),
  ])
  const rolesLoading = $derived(data.rolesLoading)
  const loading = $derived(data.loading)
  const source = $derived(data.entries)
  const entries = $derived((mergeRules(), seriesEntries(source, filters, readings)))
  const phoneticLevels = $derived((mergeRules(), hierarchyRules(), filters.phonetic && filters.levels > 1 ? seriesDescendants(source, filters) : undefined))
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
      loadHanVariants(focus, { writtenOnly: true }).catch(() => []),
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
    const original = data.catalogue?.byId.get(item.id)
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
    <QieyunSelector value={filters.qieyun} failed={qieyun.failed} onselect={next => update({qieyun:next})} onretry={() => qieyun.retry++} />
    {#if !filters.traditions.length || filters.traditions.includes('nom')}
      <NomIpaSelector value={filters.nomIpa} onselect={next => update({nomIpa:next})} />
    {/if}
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
    {#if filters.phonetic}
      <div class="row" role="group" aria-label={t('series.levels')}>
        <span class="ui-label">{t('series.levels')}</span>
        <div class="ui-chip-row">
          {#each depths as depth}
            <button type="button" class="ui-chip" aria-pressed={filters.levels === depth} onclick={() => depth !== filters.levels && update({levels:depth})}>
              {depth === 1 ? t('series.levels1') : depth === 2 ? t('series.levels2') : t('series.levels3')}
            </button>
          {/each}
          <button type="button" class="ui-button" data-size="sm"
            onclick={() => hierarchyDraft = { part: filters.phonetic, parent: '', link: true, source: '', note: '' }}>＋ {t('phonetics.addParent')}</button>
          <button type="button" class="ui-button" data-size="sm" data-variant="quiet"
            onclick={() => hierarchyDraft = { part: '', parent: filters.phonetic, link: true, source: '', note: '' }}>＋ {t('phonetics.addSub')}</button>
          <button type="button" class="ui-button" data-size="sm" data-variant="quiet"
            onclick={() => hierarchyDraft = { part: '', parent: filters.phonetic, link: false, source: '', note: '' }}>✕ {t('phonetics.unlink')}</button>
        </div>
      </div>
    {/if}
    {#if filters.phonetic && !loading && !rolesLoading}
      <SeriesLinks {source} {entries} {filters} onedit={next => hierarchyDraft = next} />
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
      <p>{t('qieyun.sourceNote')}</p>
      <p>{t('series.ipaNote')}</p>
      <p>{t('nomIpa.sourceNote')}</p>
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
      <button type="button" class="ui-button" data-size="sm" onclick={() => data.retry++}>{t('charset.retry')}</button>
    </div>
  {/if}
  {#if loading || rolesLoading}<p class="ui-hint" role="status">{t('charset.loading')}</p>{/if}
  {#if !loading || (entries.length && filters.traditions.every(key => readings[key]))}
    <ComponentSeries {entries} {clues} {phoneticLevels} evidence={filters.evidence} comparison={filters.comparison} traditions={filters.traditions} {readingSources} kunReadings={readings['ja-kun']} qieyunReadings={qieyun.readings} qieyunAll={qieyun.all} qieyunKind={qieyun.scheme?.kind} onqieyunmore={() => qieyun.loadMore()} nomIpa={filters.nomIpa} onselect={select} onedit={next => hierarchyDraft = next}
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

{#if hierarchyDraft}
  <PhoneticHierarchyEditor draft={hierarchyDraft} {source} excludeTableInferences={filters.excludeTableInferences} close={() => hierarchyDraft = null} />
{/if}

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
