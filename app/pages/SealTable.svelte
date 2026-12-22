<script>
  import Wiki from '../ui/Wiki.svelte'
  // Full Small Seal comparison table: all 11,328 Unicode 18.0 characters across Sealie,
  // the four Shuowen editions (THX, CCZ, QJZ, DYC), and aligned CODH Tensho books.
  import { onMount } from 'svelte'
  import { loadSealCuts } from '../lib/data.js'
  import { t } from '../lib/i18n.svelte.js'
  import { open, route } from '../lib/route.svelte.js'
  import {
    SEAL_CUT_EDITIONS,
    filterSealRows,
    sealSheetUrl,
    variantPeersOf,
  } from '../../src/seal-cuts.js'

  const CHUNK = 60

  let index = $state(/** @type {import('../../src/seal-cuts.js').SealCutIndex | null} */ (null))
  let loading = $state(true)
  let query = $state(route.q || '')
  let radicalIdx = $state(-1)
  let coverage = $state('all')
  let cellSize = $state(96)
  let rendered = $state(CHUNK)
  let hiddenCols = $state(/** @type {Record<string, boolean>} */ ({}))

  /** @type {HTMLDivElement | undefined} */
  let scrollerEl = $state()
  /** @type {HTMLDivElement | undefined} */
  let sentinelEl = $state()

  onMount(() => {
    let alive = true
    void loadSealCuts().then(loaded => {
      if (!alive) return
      index = loaded
      loading = false
    })
    return () => { alive = false }
  })

  $effect(() => {
    if (route.page === 'seal' && route.q && route.q !== query) {
      query = route.q
    }
  })

  const radicalCounts = $derived.by(() => {
    /** @type {Map<number, number>} */
    const counts = new Map()
    if (!index) return counts
    for (const row of index.rows) {
      counts.set(row.radicalIdx, (counts.get(row.radicalIdx) ?? 0) + 1)
    }
    return counts
  })

  const filtered = $derived(
    index ? filterSealRows(index, { query, radicalIdx, coverage }) : [],
  )
  const queryPeers = $derived(index && query.trim() ? variantPeersOf(index, query) : new Set())

  const visibleRows = $derived(filtered.slice(0, rendered))
  const colCount = $derived(index?.cols ?? SEAL_CUT_EDITIONS.length)

  $effect(() => {
    void filtered
    rendered = CHUNK
    if (scrollerEl) scrollerEl.scrollTop = 0
  })

  $effect(() => {
    if (!scrollerEl || !sentinelEl || !index) return
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting) && rendered < filtered.length) {
          rendered = Math.min(filtered.length, rendered + CHUNK)
        }
      },
      { root: scrollerEl, rootMargin: '600px' },
    )
    observer.observe(sentinelEl)
    return () => observer.disconnect()
  })

  /** @param {string} id */
  function toggleCol(id) {
    hiddenCols = { ...hiddenCols, [id]: !hiddenCols[id] }
  }
</script>

<div class="seal-page">
  <header class="page-head">
    <div class="title-row">
      <h1>{t('seal.title')}</h1>
      <Wiki />
      {#if index}
        <span class="ui-count count-pill">{filtered.length.toLocaleString()} / {index.total.toLocaleString()}</span>
      {/if}
    </div>

    <div class="toolbar">
      <input
        class="ui-input search-input"
        type="search"
        data-primary
        bind:value={query}
        placeholder={t('seal.searchPlaceholder')}
        aria-label={t('seal.searchPlaceholder')}
      />
      <select
        class="ui-select"
        aria-label={t('seal.radicalLabel')}
        value={String(radicalIdx)}
        onchange={e => { radicalIdx = Number(e.currentTarget.value) }}
      >
        <option value="-1">{t('seal.allRadicals')}</option>
        {#if index}
          {#each index.radicals as rad, idx (rad.cp)}
            <option value={String(idx)}>{rad.num}. {rad.han} ({radicalCounts.get(idx) ?? 0})</option>
          {/each}
        {/if}
      </select>
      <select
        class="ui-select"
        aria-label={t('seal.coverageLabel')}
        bind:value={coverage}
      >
        <option value="all">{t('seal.cov.all')}</option>
        <option value="all4">{t('seal.cov.all4')}</option>
        <option value="miss4">{t('seal.cov.miss4')}</option>
        <option value="te00039">{t('seal.cov.te00039')}</option>
        <option value="shinsen">{t('seal.cov.shinsen')}</option>
        <option value="renju">{t('seal.cov.renju')}</option>
        <option value="tang">{t('seal.cov.tang')}</option>
        <option value="hanjian">{t('seal.cov.hanjian')}</option>
        <option value="guwen">{t('seal.cov.guwen')}</option>
        <option value="unencoded">{t('seal.cov.unencoded')}</option>
        <option value="all7">{t('seal.cov.all7')}</option>
      </select>
      <div class="size-group" role="group" aria-label={t('seal.cellSize')}>
        {#each [[72, 'S'], [96, 'M'], [132, 'L'], [160, 'XL']] as [px, lbl] (px)}
          <button
            type="button"
            aria-pressed={cellSize === px}
            onclick={() => { cellSize = Number(px) }}
          >{lbl}</button>
        {/each}
      </div>
    </div>

    <div class="col-toggles" role="group" aria-label={t('seal.columnsLabel')}>
      <label class="col-chip">
        <input type="checkbox" checked={!hiddenCols.sealie} onchange={() => toggleCol('sealie')} />
        Sealie
      </label>
      {#each SEAL_CUT_EDITIONS as ed (ed.id)}
        <label class="col-chip">
          <input type="checkbox" checked={!hiddenCols[ed.id]} onchange={() => toggleCol(ed.id)} />
          {t(ed.labelKey)}
        </label>
      {/each}
    </div>
  </header>

  {#if loading}
    <p class="status-msg">{t('seal.loading')}</p>
  {:else if !index}
    <p class="status-msg">{t('seal.unavailable')}</p>
  {:else}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      bind:this={scrollerEl}
      tabindex="0"
      role="region"
      aria-labelledby="seal-table-caption"
      class="table-wrapper"
      style={`--seal-cell:${cellSize}px`}
    >
      <table>
        <caption id="seal-table-caption" class="sr-only">{t('seal.title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('seal.colChar')}</th>
            {#if !hiddenCols.sealie}
              <th scope="col">Sealie<span class="col-sub ui-mono">Font</span></th>
            {/if}
            {#each SEAL_CUT_EDITIONS as ed (ed.id)}
              {#if !hiddenCols[ed.id]}
                <th scope="col">{t(ed.labelKey)}<span class="col-sub ui-mono">{ed.code}</span></th>
              {/if}
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each visibleRows as rec (rec.cp || `u-${rec.han}`)}
            {@const url = sealSheetUrl(rec.sheetIdx)}
            {@const rad = rec.radicalIdx >= 0 ? index.radicals[rec.radicalIdx] : null}
            {@const targetChar = rec.char || rec.han}
            <tr
              class:selected={Boolean(targetChar) && route.c === targetChar}
              class:unencoded-row={rec.unencoded}
              onclick={() => { if (targetChar) open(targetChar) }}
            >
              <th scope="row">
                {#if rec.unencoded}
                  <span class="row-han row-han-primary" lang="zh-Hant">
                    {rec.han || '—'}
                    {#if query.trim() && queryPeers.has(rec.han) && !rec.han.includes(query.trim())}
                      <span class="var-badge">{t('seal.variantHit')}</span>
                    {/if}
                  </span>
                  <span class="row-cp ui-mono unencoded-tag">{t('seal.unencoded')}{#if rec.hanCp} · U+{rec.hanCp}{/if}</span>
                {:else}
                  <span class="row-cp ui-mono">U+{rec.cp}</span>
                  <span class="row-han" lang="zh-Hant">
                    {rec.han || '—'}
                    {#if query.trim() && queryPeers.has(rec.han) && !rec.han.includes(query.trim())}
                      <span class="var-badge">{t('seal.variantHit')}</span>
                    {/if}
                  </span>
                  {#if rad}
                    <span class="row-rad">{rad.num}. {rad.han}</span>
                  {/if}
                {/if}
              </th>
              {#if !hiddenCols.sealie}
                <td class="font-cell" class:empty={!rec.char}>
                  {#if rec.char}
                    <div class="glyph-font ui-script" lang="und-Hani">{rec.char}</div>
                  {/if}
                </td>
              {/if}
              {#each SEAL_CUT_EDITIONS as ed (ed.id)}
                {#if !hiddenCols[ed.id]}
                  {@const has = (rec.bits & (1 << ed.bit)) !== 0}
                  <td class:empty={!has}>
                    {#if has}
                      <div
                        class="glyph-box"
                        style={`background-image:url(${url});background-size:calc(${colCount} * var(--seal-cell)) auto;background-position:calc(${-ed.col} * var(--seal-cell)) calc(${-rec.rowInSheet} * var(--seal-cell))`}
                        aria-hidden="true"
                      ></div>
                      {#if ed.id === 'shinsen' && rec.shinsenVol}
                        <span class="vol-tag ui-mono">{rec.shinsenVol}</span>
                      {/if}
                    {/if}
                  </td>
                {/if}
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
      <div bind:this={sentinelEl} class="sentinel ui-mono">
        {#if !filtered.length}
          {t('seal.empty')}
        {:else if rendered < filtered.length}
          {rendered.toLocaleString()} / {filtered.length.toLocaleString()}…
        {:else}
          {filtered.length.toLocaleString()}
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  .seal-page {
    display: flex;
    flex-direction: column;
    block-size: 100%;
    min-block-size: 0;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
  .page-head {
    display: grid;
    gap: 8px;
    padding: var(--ui-space-md) var(--ui-space-lg) var(--ui-space-sm);
    border-bottom: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface);
  }
  .title-row {
    display: flex;
    align-items: baseline;
    gap: 10px;
  }
  h1 {
    margin: 0;
    font-size: var(--ui-text-lg, 1.2rem);
    line-height: 1.25;
  }
  .count-pill { margin-inline-start: auto; font-variant-numeric: tabular-nums; }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
  }
  .search-input { width: 190px; }
  .toolbar select { max-width: 190px; }
  .size-group {
    display: inline-flex;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm, 6px);
    overflow: hidden;
  }
  .size-group button {
    border: 0;
    border-inline-end: 1px solid var(--ui-color-border);
    padding: 4px 8px;
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    font-size: var(--ui-text-2xs);
    cursor: pointer;
  }
  .size-group button:last-child { border-inline-end: 0; }
  .size-group button[aria-pressed='true'] {
    background: var(--ui-color-accent);
    color: #fff;
  }
  .col-toggles {
    display: flex;
    flex-wrap: wrap;
    gap: 4px 6px;
  }
  .col-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 6px;
    font-size: var(--ui-text-2xs);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm, 5px);
    background: var(--ui-color-canvas);
    cursor: pointer;
    user-select: none;
  }
  .status-msg {
    padding: var(--ui-space-lg);
    color: var(--ui-color-ink-muted);
  }

  .table-wrapper {
    flex: 1 1 auto;
    min-block-size: 0;
    overflow: auto;
    max-inline-size: 100%;
    container-type: inline-size;
    background: var(--ui-color-canvas);
  }
  .table-wrapper:focus-visible {
    outline: 2px solid var(--ui-color-accent);
    outline-offset: -2px;
  }

  table {
    border-collapse: separate;
    border-spacing: 0;
    width: max-content;
    min-width: 100%;
  }
  thead {
    position: sticky;
    inset-block-start: 0;
    z-index: 3;
  }
  thead th {
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    border-bottom: 1px solid var(--ui-color-border);
    border-right: 1px solid var(--ui-color-border);
    padding: 7px 6px;
    text-align: center;
    font-size: var(--ui-text-xs);
    font-weight: 600;
    white-space: nowrap;
  }
  thead th:first-child {
    position: sticky;
    inset-inline-start: 0;
    z-index: 4;
    width: 108px;
    min-width: 108px;
    text-align: left;
    padding-inline: 10px;
  }
  .col-sub {
    display: block;
    font-size: 0.65rem;
    font-weight: 400;
    color: var(--ui-color-ink-muted);
    margin-top: 1px;
  }

  tbody tr { cursor: pointer; }
  tbody tr:hover th,
  tbody tr.selected th {
    background: var(--ui-color-canvas);
  }
  tbody tr.selected th {
    box-shadow: inset 3px 0 0 var(--ui-color-accent);
  }
  tbody th {
    position: sticky;
    inset-inline-start: 0;
    z-index: 2;
    width: 108px;
    min-width: 108px;
    background: var(--ui-color-surface);
    border-bottom: 1px solid var(--ui-color-border);
    border-right: 1px solid var(--ui-color-border);
    padding: 6px 8px;
    text-align: left;
    vertical-align: middle;
    font-weight: 400;
  }
  .row-cp {
    display: block;
    font-size: 0.72rem;
    color: var(--ui-color-ink-muted);
  }
  .row-han {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.2;
  }
  .var-badge {
    font-size: 0.62rem;
    font-weight: 500;
    padding: 1px 4px;
    border-radius: 4px;
    border: 1px solid var(--ui-color-border);
    color: var(--ui-color-ink-muted);
    background: var(--ui-color-canvas);
  }
  .row-rad {
    display: block;
    font-size: 0.68rem;
    color: var(--ui-color-ink-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  tbody td {
    padding: 4px;
    width: calc(var(--seal-cell) + 8px);
    min-width: calc(var(--seal-cell) + 8px);
    border-bottom: 1px solid var(--ui-color-border);
    border-right: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface);
    text-align: center;
    vertical-align: middle;
    position: relative;
  }
  .glyph-font {
    width: var(--seal-cell);
    height: var(--seal-cell);
    margin: 0 auto;
    display: grid;
    place-items: center;
    font-size: calc(var(--seal-cell) * 0.72);
    line-height: 1;
    color: var(--ui-color-ink);
  }
  .glyph-box {
    width: var(--seal-cell);
    height: var(--seal-cell);
    margin: 0 auto;
    background-repeat: no-repeat;
    mix-blend-mode: multiply;
  }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .glyph-box {
      filter: invert(1) brightness(0.92);
      mix-blend-mode: screen;
    }
  }
  :global(:root[data-theme='dark']) .glyph-box {
    filter: invert(1) brightness(0.92);
    mix-blend-mode: screen;
  }
  tbody td.empty {
    background: var(--ui-color-surface);
  }
  tbody td.empty::after {
    content: '—';
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--ui-color-border);
    font-size: 0.85rem;
  }
  .vol-tag {
    position: absolute;
    right: 4px;
    bottom: 2px;
    font-size: 0.58rem;
    color: var(--ui-color-ink-muted);
    pointer-events: none;
  }
  .sentinel {
    padding: 14px;
    text-align: center;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }

  @container (width < 640px) {
    thead th:first-child,
    tbody th {
      width: 84px;
      min-width: 84px;
      padding-inline: 6px;
    }
    .row-han { font-size: 1.05rem; }
  }
</style>
