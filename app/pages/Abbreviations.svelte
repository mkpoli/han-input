<script>
  import spellingsUrl from 'ids-input/data/custom-forms.tsv?url'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { descriptionsOf } from '../lib/data.js'
  import { loadRccDataset } from '../lib/rcc-data.js'
  import { rccEntryUrl } from '../lib/rcc.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import {
    NO_REGION, REGIONS, abbreviationEntries, abbreviationFilters, abbreviationQuery, abbreviationRows,
    correspondences, filterRows, parseSpellings, samePart, targetsOf,
  } from '../lib/abbreviations.js'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import Pager from '../ui/Pager.svelte'

  /** @typedef {import('../lib/abbreviations.js').Filters} Filters */
  /** @typedef {import('../lib/abbreviations.js').Row} Row */
  const PAGE_SIZE = 60
  const kinds = /** @type {const} */ (['all', 'component', 'whole'])

  const filters = $derived(abbreviationFilters(route.q))
  let rows = $state.raw(/** @type {Row[] | null} */ (null))
  let spellings = $state.raw(/** @type {import('../lib/abbreviations.js').Spellings} */ (new Map()))
  let failed = $state(false)
  // Some characters' descriptions could not be read, so their correspondences are missing.
  let incomplete = $state(false)
  let retry = $state(0)
  let page = $state(1)
  let partLimit = $state(24)

  $effect(() => {
    void retry
    let active = true
    failed = false
    Promise.all([
      loadRccDataset(),
      fetch(spellingsUrl).then(response => {
        if (!response.ok) throw new Error(`Spellings unavailable: ${response.status}`)
        return response.text()
      }),
    ]).then(async ([dataset, body]) => {
      const entries = abbreviationEntries(dataset.entries)
      const chars = [...new Set(entries.flatMap(entry => targetsOf(entry).map(item => item.char)))]
      const found = await Promise.all(chars.map(char => descriptionsOf(char).then(list => list.map(item => item.notation)).catch(() => null)))
      if (!active) return
      const known = parseSpellings(body)
      spellings = known
      incomplete = found.includes(null)
      rows = abbreviationRows(entries, new Map(chars.map((char, at) => [char, found[at] ?? []])), known)
    }).catch(() => { if (active) failed = true })
    return () => { active = false }
  })

  const shown = $derived(rows ? filterRows(rows, filters, spellings) : [])
  const pages = $derived(Math.max(1, Math.ceil(shown.length / PAGE_SIZE)))
  const visible = $derived(shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE))
  $effect(() => { void route.q; page = 1; partLimit = 24 })
  // The region and kind filters narrow the parts on offer; the part itself does not.
  const offered = $derived(rows ? correspondences(filterRows(rows, {...filters, part: ''}, spellings), spellings, filters.part) : {parts: [], full: []})
  const visibleParts = $derived.by(() => {
    const slice = offered.parts.slice(0, partLimit)
    const active = filters.part && !slice.some(item => pressed(item.part)) && offered.parts.find(item => pressed(item.part))
    return active ? [active, ...slice] : slice
  })
  const regionCounts = $derived.by(() => {
    /** @type {Map<string, number>} */
    const counts = new Map()
    for (const row of rows ? filterRows(rows, {...filters, region: ''}, spellings) : []) {
      for (const region of row.regions.length ? row.regions : [NO_REGION]) counts.set(region, (counts.get(region) ?? 0) + 1)
    }
    return counts
  })
  $effect(() => {
    void loadGlyphs([...visibleParts, ...offered.full].flatMap(item => [...item.part]))
    void loadGlyphs(visible.flatMap(row => row.targets.flatMap(item => [...item.char, ...(item.alignment?.pairs.flatMap(pair => [...pair.abbr, ...pair.full]) ?? [])])))
  })

  /** @param {Partial<Filters>} change @param {boolean} [push] */
  function update(change, push = true) {
    setQuery(abbreviationQuery({...filters, ...change}), {push})
  }
  /** @param {string} part */
  const pressed = part => !!filters.part && samePart(part, filters.part, spellings)
  /** A part never holds a colon, which would read as a filter. @param {string} value */
  const typed = value => value.replace(/[\s:：]+/gu, '')
  /** @param {string} part */
  const partHref = part => link('abbreviations', {q: abbreviationQuery({...filters, part}), c: route.c})
  /** A part that one character writes is shown as text; a description is drawn. @param {string} part */
  const plain = part => [...part].length === 1
  /** @param {string} id */
  const regionLabel = id => t(id === NO_REGION ? 'abbreviations.noRegion' : `abbreviations.region.${id}`)
</script>

{#snippet part(/** @type {string} */ text)}
  {#if plain(text)}<span class="ui-script" lang="und-Hani">{text}</span>{:else}<span class="drawn" title={text}><RccGlyph ids={text} size="sm" /></span>{/if}
{/snippet}

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('nav.abbreviations')}</h1>
      <button type="button" class="ui-button" data-size="sm" disabled={!route.q} onclick={() => setQuery('', {push: true})}>{t('series.reset')}</button>
    </div>
  </header>
  <section class="controls" aria-label={t('abbreviations.seo')}>
    <div class="row" role="group" aria-label={t('abbreviations.region')}>
      <span class="ui-label">{t('abbreviations.region')}</span>
      <div class="ui-chip-row">
        <button type="button" class="ui-chip" aria-pressed={!filters.region} onclick={() => filters.region && update({region: ''})}>{t('roles.all')}</button>
        {#each [...REGIONS.map(([id]) => id), NO_REGION] as id}
          {#if regionCounts.get(id) || filters.region === id}
            <button type="button" class="ui-chip" aria-pressed={filters.region === id} onclick={() => update({region: filters.region === id ? '' : id})}>
              {regionLabel(id)} <span class="ui-count">{regionCounts.get(id) ?? 0}</span>
            </button>
          {/if}
        {/each}
      </div>
    </div>
    <div class="row" role="group" aria-label={t('abbreviations.kind')}>
      <span class="ui-label">{t('abbreviations.kind')}</span>
      <div class="ui-chip-row">
        {#each kinds as key}
          <button type="button" class="ui-chip" aria-pressed={filters.kind === key} onclick={() => key !== filters.kind && update({kind: key})}>
            {key === 'all' ? t('roles.all') : t(`abbreviations.${key}`)}
          </button>
        {/each}
      </div>
    </div>
    <label class="search"><span class="ui-label">{t('abbreviations.part')}</span>
      <input class="ui-input" data-primary type="search" placeholder={t('roles.all')} spellcheck="false" autocapitalize="off" autocomplete="off" value={filters.part}
        oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) update({part: typed(event.currentTarget.value)}, false) }}
        oncompositionend={event => update({part: typed(event.currentTarget.value)}, false)} />
    </label>
    {#if offered.parts.length}
      <div class="row" role="group" aria-label={t('abbreviations.parts')}>
        <span class="ui-label">{t('abbreviations.parts')}</span>
        <div class="ui-chip-row">
          {#each visibleParts as item (item.part)}
            <button type="button" class="ui-chip" aria-pressed={pressed(item.part)}
              onclick={() => update({part: pressed(item.part) ? '' : item.part})}>
              {@render part(item.part)} <span class="ui-count">{item.count}</span>
            </button>
          {/each}
          {#if offered.parts.length > visibleParts.length}
            <button type="button" class="ui-button" data-size="sm" onclick={() => partLimit += 48}>＋ {Math.min(48, offered.parts.length - visibleParts.length)}</button>
          {/if}
        </div>
      </div>
    {/if}
    {#if offered.full.length}
      <div class="row" role="group" aria-label={t('abbreviations.fullParts')}>
        <span class="ui-label">{t('abbreviations.fullParts')}</span>
        <div class="ui-chip-row">
          {#each offered.full as item (item.part)}
            <a class="ui-chip" href={partHref(item.part)} onclick={event => follow(event, () => update({part: item.part}))}>
              {@render part(item.part)} <span class="ui-count">{item.count}</span>
            </a>
          {/each}
        </div>
      </div>
    {/if}
    <details class="ui-hint">
      <summary>{t('traditions.source')}</summary>
      <p>{t('abbreviations.basis')}</p>
      <p>{t('abbreviations.derived')}</p>
      <div class="ui-chip-row">
        <a href="https://rare.glyphatlas.org/">{t('rcc.name')}</a>
        <a href="https://ids.mkpo.li/unencoded">IDS Workshop</a>
      </div>
    </details>
  </section>
  {#if failed}
    <div role="status" class="ui-hint">{t('charset.error')}
      <button type="button" class="ui-button" data-size="sm" onclick={() => retry++}>{t('charset.retry')}</button>
    </div>
  {:else if !rows}
    <p class="ui-hint" role="status">{t('charset.loading')}</p>
  {/if}
  {#if rows && incomplete && !failed}
    <div role="status" class="ui-hint">{t('abbreviations.incomplete')}
      <button type="button" class="ui-button" data-size="sm" onclick={() => retry++}>{t('charset.retry')}</button>
    </div>
  {/if}
  {#if rows && !failed}
  {#if !shown.length}
    <p class="ui-hint" role="status">{t('abbreviations.empty')}</p>
  {:else}
    <p class="ui-hint total">{t('abbreviations.count', {count: shown.length})}</p>
    <ul class="list">
      {#each visible as row (row.entry.id)}
        <li class="item">
          <a class="ui-tile tile" href={rccEntryUrl(row.entry.id, i18n.locale)} target="_blank" rel="noopener noreferrer" title={t('rcc.entryLabel', {code: row.entry.code})}>
            <span class="glyph-box"><RccGlyph ids={row.entry.ids} mappedChar={row.entry.mappedChar} /></span>
            <span class="ui-tile-note ui-mono">{row.entry.code}<span aria-hidden="true">↗</span></span>
          </a>
          <div class="body">
            {#each row.targets as item (item.char + item.kind)}
              <div class="target">
                <span class="arrow" aria-hidden="true">→</span>
                <button type="button" class="ui-tile char" title={item.evidence || t(`abbreviations.relation.${item.kind}`)} onclick={() => choose(item.char)}>
                  <span class="ui-script" lang="und-Hani">{item.char}</span>
                </button>
                {#if item.alignment?.kind === 'component'}
                  <span class="pairs" title={t('abbreviations.derived')}>
                    {#each item.alignment.pairs as pair}
                      <span class="pair">{@render part(pair.abbr)}<span aria-hidden="true">＝</span>{@render part(pair.full)}</span>
                    {/each}
                  </span>
                {:else if item.alignment?.kind === 'whole'}
                  <span class="tag" title={t('abbreviations.derived')}>{t('abbreviations.whole')}</span>
                {/if}
              </div>
            {:else}
              <span class="ui-hint">{row.entry.description ?? t('abbreviations.noTarget')}</span>
            {/each}
          </div>
          <div class="regions">
            {#each row.regions as id}<span class="tag">{regionLabel(id)}</span>{/each}
          </div>
        </li>
      {/each}
    </ul>
    {#if pages > 1}<Pager {page} {pages} onchange={next => { page = next }} />{/if}
  {/if}
  {/if}
</div>

<style>
  .controls{display:grid;gap:var(--ui-space-md);padding:var(--ui-space-md);background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .row{display:grid;grid-template-columns:11rem 1fr;align-items:center;gap:var(--ui-space-xs)}
  .search{display:grid;gap:var(--ui-space-xs);max-width:24rem}
  input[type=search]{width:100%;min-width:0}
  summary{cursor:pointer}
  details a{margin-right:var(--ui-space-sm)}
  a.ui-chip{text-decoration:none}
  .drawn{display:inline-grid;place-items:center;inline-size:1.4em;block-size:1.4em;vertical-align:middle}
  .total{margin-block:var(--ui-space-md) var(--ui-space-xs)}
  .list{display:grid;grid-template-columns:repeat(auto-fill,minmax(20rem,1fr));gap:var(--ui-space-xs);list-style:none;margin:0;padding:0}
  .item{display:grid;grid-template-columns:auto 1fr;grid-template-rows:1fr auto;column-gap:var(--ui-space-sm);row-gap:var(--ui-space-2xs);padding:var(--ui-space-xs);background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .tile{grid-row:1/3;display:grid;grid-template-rows:1fr auto;place-items:center;inline-size:74px;block-size:84px;padding:4px;text-decoration:none;color:var(--ui-color-ink)}
  .tile:hover{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft)}
  .tile .ui-tile-note{font-size:10px;line-height:1.2;color:var(--ui-color-accent-ink);white-space:nowrap}
  .glyph-box{display:grid;place-items:center;inline-size:100%;block-size:100%;min-inline-size:0;min-block-size:0;overflow:hidden}
  .body{display:grid;align-content:start;gap:var(--ui-space-2xs);min-width:0}
  .target{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-xs)}
  .arrow{color:var(--ui-color-ink-muted)}
  .char{display:inline-grid;place-items:center;inline-size:2.2rem;block-size:2.2rem;padding:0;font-size:1.4rem;color:var(--ui-color-ink)}
  .pairs{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .pair{display:inline-flex;align-items:center;gap:2px;padding:0 var(--ui-space-2xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);font-size:1.05rem}
  .tag{justify-self:start;padding:0 var(--ui-space-xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .regions{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs);align-self:end}
  @media(max-width:650px){.row{grid-template-columns:1fr}.list{grid-template-columns:1fr}}
</style>
