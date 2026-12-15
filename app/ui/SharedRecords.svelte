<script>
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { loadRccDataset, RCC_EXPORT_URL } from '../lib/rcc-data.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { showRecord, ui } from '../lib/ui.svelte.js'
  import { compareTraditions, sharedCsv, traditionView } from '../lib/traditions.js'
  import RccTiles from './RccTiles.svelte'
  import TraditionNetwork from './TraditionNetwork.svelte'

  let dataset = $state.raw(/** @type {import('../lib/rcc-data.js').RccDataset | null} */ (null))
  let failed = $state(false)
  function load() {
    failed = false
    loadRccDataset().then(data => { dataset = data }).catch(() => { failed = true })
  }
  load()

  const selection = $derived(traditionView(route.q))
  const combined = $derived(!!selection.combined)
  const graph = $derived(compareTraditions(dataset?.entries ?? [], combined))
  const base = $derived(combined ? 'combined' : 'shared')
  const focus = $derived(graph.coverage.find(row => row.key === selection.focus)?.key)
  const pair = $derived(graph.pairs.find(item => item.key === selection.focus))
  const selected = $derived(pair?.items ?? graph.shared.filter(row => !focus || row.keys.includes(focus)))
  const visible = $derived(selected.map(row => row.entry))
  const pairs = $derived(graph.pairs.filter(p => !focus || p.a === focus || p.b === focus))
  /** @type {Record<string,number[]>} */
  const positions = { zhuang: [50,12], nom: [84,34], bouyei: [84,66], maonan: [50,88], miao: [16,66], yao: [16,34], sawndip: [50,12] }
  /** @param {string} key */
  const query = key => selection.focus === key ? base : base + ':' + key
  const nodes = $derived(graph.coverage.map(({key, shared}) => {
    const [x, y] = combined && key === 'nom' ? [82,44] : positions[key]
    return { key, x, y, label: t('traditions.total', { n: shared }), query: query(key), endpoint: pair?.a === key || pair?.b === key }
  }))
  const edges = $derived(graph.pairs.map(({a,b,key,items}) => ({
    a, b, active: focus === a || focus === b || key === pair?.key, query: query(key), count: items.length,
  })))

  /** @param {{ id: number }} item */
  function pick(item) {
    const data = dataset?.records
    const record = data?.records.find(row => row.rcc?.id === item.id)
    if (!data || !record) return
    // Reopening the same card after a resize should take only one Back action.
    const replace = !!history.state?.__panel && ui.record?.record.key === record.key
    showRecord(record, data.documents[0], { replace })
  }

  function download() {
    const url = URL.createObjectURL(new Blob([sharedCsv({ ...graph, shared: selected }, i18n.locale)], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'shared-records.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
</script>

{#if failed}
  <p class="ui-hint" role="alert">{t('rcc.name')} · {t('charset.error')} <button type="button" class="ui-button" data-size="sm" onclick={load}>{t('charset.retry')}</button></p>
{:else if !dataset}
  <p class="ui-hint" role="status">{t('charset.loading')}</p>
{:else}
  <section class="ui-section">
    <div class="ui-toolbar">
      {#each ['shared', 'combined'] as key}
        <button class="ui-chip" type="button" aria-pressed={key === base} onclick={() => setQuery(key, { push:true })}>
          {t(key === 'shared' ? 'traditions.split' : 'traditions.combined')}
        </button>
      {/each}
      {#if visible.length}
        <button class="ui-button" type="button" data-size="sm" onclick={download}>{t('traditions.download')}</button>
      {/if}
    </div>
    {#if graph.shared.length}
      {#if combined}<span class="ui-hint">{t('traditions.ruleGrouped')}</span>{/if}
      <TraditionNetwork {nodes} {edges} focus={focus ?? ''} />
      <div class="ui-chip-row">
        {#each pairs as p}
          <button type="button" class="ui-chip" aria-pressed={pair === p} onclick={() => setQuery(query(p.key), { push: true })}>
            {t(`traditions.${p.a}`)} · {t(`traditions.${p.b}`)} <span class="ui-count">{p.items.length}</span>
          </button>
        {/each}
        {#if focus || pair}
          <button type="button" class="ui-chip" onclick={() => setQuery(base, { push: true })}>{t('dictionaries.showAll')}</button>
        {/if}
      </div>
    {/if}
    <div class="ui-section-head">
      <h2 class="ui-label">{visible.length ? t('traditions.total', { n: visible.length }) : t('traditions.empty')}</h2>
      <a class="ui-more-link" href={RCC_EXPORT_URL}>{t('rcc.name')} · {dataset.generatedAt.slice(0,10)}</a>
    </div>
    <RccTiles items={visible} compact onselect={pick} />
  </section>
  <section class="ui-section">
    <h2 class="ui-label">{t('traditions.coverage')}</h2>
    <table>
      <thead><tr><th scope="col">{t('nav.traditions')}</th><th scope="col">{t('charset.records')}</th><th scope="col">{t('traditions.both')}</th></tr></thead>
      <tbody>
        {#each graph.coverage as row}
          <tr><th scope="row">{t(`traditions.${row.key}`)}<br/><span class="ui-count">{row.names.join(' · ')}</span></th><td>{row.count}</td><td>{row.both}</td></tr>
        {/each}
      </tbody>
    </table>
    <details class="ui-hint">
      <summary>{t('traditions.method')}</summary>
      <p>{t('traditions.rule')}</p>
      <p>{t('traditions.coverageNote')}</p>
      <p>Glyph Atlas · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p>
    </details>
  </section>
{/if}

<style>
  table { border-collapse: collapse; font-variant-numeric: tabular-nums; font-size: var(--ui-text-sm) }
  th, td { padding: var(--ui-space-xs); text-align: end; border-bottom: 1px solid var(--ui-color-border) }
  th:first-child { text-align: start }
  .ui-button { margin-inline-start: auto }
</style>
