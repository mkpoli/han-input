<script>
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { links, linksFor, selectedLink } from '../lib/tradition-examples.js'
  import { selectTradition } from '../lib/tradition-navigation.js'
  import { networkFocus, supportsLineage } from '../lib/tradition-lineage.js'
  import TraditionList from '../ui/TraditionList.svelte'
  import TraditionTree from '../ui/TraditionTree.svelte'
  import { proposals, traditionView } from '../lib/traditions.js'
  import TraditionNetwork from '../ui/TraditionNetwork.svelte'
  import TraditionNotes from '../ui/TraditionNotes.svelte'
  import SharedRecords from '../ui/SharedRecords.svelte'

  /** @type {{notesInCard:boolean}} */
  let { notesInCard } = $props()
  const state = $derived(traditionView(route.q))
  const related = $derived(linksFor(state.focus))
  const selected = $derived(selectedLink(state.focus))
  const nodes = $derived(proposals.map(([key, x, y, label]) => ({
    key, x, y, label, wide:(y > 6 && y < 45) || key === 'signs' || key === 'hentaigana', query: 'proposals:' + key,
    endpoint: selected?.a === key || selected?.b === key,
  })))
  const edges = $derived(links.map(row => ({
    a:row.a, b:row.b, active:!!state.focus && related.includes(row), query:'proposals:' + row.key,
    example:row.examples[0], derived:row.directed, hypothetical:row.proposed,
  })))

  /** @param {string} view */
  function switchView(view) {
    if (view === 'genealogy' || view === 'proposals') {
      const focus = ['genealogy', 'proposals'].includes(state.view) && state.view !== view ? state.focus : ''
      if (view === 'proposals') selectTradition(networkFocus(focus), view)
      else selectTradition(supportsLineage(focus) ? focus : '', view)
    } else if (view === 'list') selectTradition('', view)
    else setQuery(view, { push:true, reset:true })
  }

  // David Holm (2020), numerical lists on p. 200. The prose discrepancy is given below the chart.
  const samples = /** @type {const} */ ([
    ['Cao Bằng · Nùng', 'ritual', 73.8, 41.5],
    ['Cao Bằng · Tày', 'ritual', 71.9, 36.4],
    ['napo', 'ritual', 70.8, 54.0],
    ['tianbao', 'songs', 48.6, 30.6],
    ['Lạng Sơn · Tày', 'wedding', 34.9, 37.5],
    ['Cao Bằng · Tày', 'wedding', 29.6, 23.3],
  ])
  const percent = $derived(new Intl.NumberFormat(i18n.locale, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 }))
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('traditions.title')}</h1>
  </header>
  <div class="ui-chip-row" role="group" aria-label={t('nav.traditions')}>
    {#each ['genealogy', 'proposals', 'list', 'shared', 'manuscripts'] as key}
      <button type="button" class="ui-chip" aria-pressed={state.view === key}
        onclick={() => switchView(key)}>
        {t(`traditions.${key === 'shared' ? 'overlap' : key}`)}
      </button>
    {/each}
  </div>
  {#if state.view === 'genealogy' || state.view === 'proposals'}
    {#if state.view === 'genealogy'}
      <TraditionTree focus={state.focus} />
    {:else}
      <section class="ui-section">
        <div class="ui-section-head legend">
          <span><i></i>{t('traditions.sourceForm')}</span>
          <span><i class="dot"></i>{t('traditions.correspondence')}</span>
          <span><i class="dash"></i>{t('traditions.hypothesis')}</span>
        </div>
        <TraditionNetwork {nodes} {edges} focus={state.focus} proposed />
      </section>
    {/if}
    {#if !notesInCard}
      <TraditionNotes />
    {/if}
  {:else if state.view === 'list'}
    <TraditionList {notesInCard} />
  {:else if state.view === 'shared'}
    <SharedRecords />
  {:else}
    <section class="ui-section">
      <div class="ui-section-head">
        <h2 class="ui-label">{t('traditions.agreement')}</h2>
        <span class="ui-count">{t('traditions.words')}</span>
      </div>
      <div class="ui-chip-row">
        <span class="ui-hint">{t('traditions.reference')}</span>
        {#each ['jingxi', 'bama'] as key}
          <button class="ui-chip" type="button" aria-pressed={state.focus === key}
            onclick={() => setQuery('manuscripts:' + key, { push: true })}>{t(`traditions.${key}`)}</button>
        {/each}
      </div>
      {#each samples as [place, genre, first, second]}
        {@const value = state.focus === 'bama' ? second : first}
        <div class="sample">
          <span>{place === 'napo' || place === 'tianbao' ? t(`traditions.${place}`) : place}<br/><span class="ui-count">{t(`traditions.${genre}`)}</span></span>
          <span class="bar"><span style:width="{value}%"></span></span>
          <strong>{percent.format(value / 100)}</strong>
        </div>
      {/each}
      <a class="source" href="https://doi.org/10.1177/2513850220940044">David Holm (2020) · The Tày and Zhuang vernacular scripts: Preliminary comparisons · 197–200</a>
      <details class="ui-hint">
        <summary>{t('traditions.method')}</summary>
        <p>{t('traditions.compare')}</p>
        <p>{t('traditions.discrepancy')}</p>
      </details>
    </section>
  {/if}
  <footer class="ui-toolbar">
    <a href="/traditions/occurrences.csv" download>{t('traditions.occurrences')}</a>
    <a href="/traditions/links.csv" download>{t('traditions.links')}</a>
  </footer>
</div>

<style>
  .legend { font-size: var(--ui-text-xs); color: var(--ui-color-ink-soft); flex-wrap: wrap }
  .legend i { display:inline-block; width:20px; margin-inline-end:6px; border-top:2px solid var(--ui-color-ink); vertical-align:middle }
  .legend i.dot { border-top-style:dotted; border-color:var(--ui-color-ink-muted) }
  .legend i.dash { border-top-style:dashed; border-color:var(--ui-color-ink-muted) }
  .sample { display: grid; align-items: center; grid-template-columns: min(38%, 180px) 1fr 4.7em; gap: var(--ui-space-sm); font-size: var(--ui-text-sm) }
  .sample strong { text-align: right; font-variant-numeric: tabular-nums }
  .bar { background: var(--ui-color-surface-sunken); border-radius: var(--ui-radius-sm); overflow: hidden }
  .bar span { display: block; height: 12px; background: var(--ui-color-accent) }
  footer, .source { font-size: var(--ui-text-xs) }
  footer { border-top: 1px solid var(--ui-color-border); padding-top: var(--ui-space-md) }
</style>
