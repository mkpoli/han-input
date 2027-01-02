<script>
  import Wiki from '../ui/Wiki.svelte'
  import {
    DOUBLET_COLUMNS,
    DOUBLET_SOURCES,
    DOUBLETS,
    RYUKYUAN_DOUBLETS,
    columnCounts,
    filterDoublets,
    filterRyukyuanDoublets,
    glossKey,
  } from '../../src/doublets.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { open, route, setQuery } from '../lib/route.svelte.js'

  /** @typedef {import('../../src/doublets.js').DoubletColumn} DoubletColumn */
  /** @typedef {import('../../src/doublets.js').DoubletReading} DoubletReading */

  const query = $derived(route.q)
  /** @type {'sino' | 'ryukyuan'} */
  let tab = $state(
    typeof location !== 'undefined' && new URLSearchParams(location.search).get('tab') === 'ryukyuan'
      ? 'ryukyuan'
      : 'sino',
  )
  /** @type {'all' | DoubletColumn} */
  let column = $state('all')

  const counts = columnCounts(DOUBLETS)
  const locale = $derived(i18n.locale)
  const gKey = $derived(glossKey(locale))
  const isEnglish = $derived(locale === 'en')
  const filtered = $derived(filterDoublets(DOUBLETS, { query, column }))
  const filteredRyukyuan = $derived(filterRyukyuanDoublets(RYUKYUAN_DOUBLETS, query))

  /** @param {'sino' | 'ryukyuan'} next */
  function selectTab(next) {
    tab = next
    if (typeof history !== 'undefined' && typeof location !== 'undefined') {
      const url = new URL(location.href)
      if (next === 'ryukyuan') url.searchParams.set('tab', 'ryukyuan')
      else url.searchParams.delete('tab')
      history.replaceState(history.state, '', url.pathname + url.search + url.hash)
    }
  }

  /** @param {DoubletReading} r @returns {boolean} */
  function isUniformStratum(r) {
    return r.parts.length > 0 && r.parts.every(p => p.s === r.parts[0].s)
  }

  /** @param {DoubletReading} r @returns {string} */
  function stratumBreakdown(r) {
    return r.parts.map(p => `${p.k}(${p.r}:${t(`doublets.morpheme.${p.s}`)})`).join(' + ')
  }
</script>

<div class="doublets-page">
  <header class="page-head">
    <div class="title-row">
      <div class="title-main">
        <h1>{t('doublets.title')}</h1>
        <span class="ui-count count-pill">
          {tab === 'ryukyuan' ? `${filteredRyukyuan.length} / ${RYUKYUAN_DOUBLETS.length}` : `${filtered.length} / ${DOUBLETS.length}`}
        </span>
      </div>
      <div class="title-actions">
        <Wiki />
      </div>
    </div>

    <div class="ui-chip-row tab-row" role="group" aria-label={t('doublets.tabLabel')}>
      <button
        type="button"
        class="ui-chip"
        aria-pressed={tab === 'sino'}
        onclick={() => selectTab('sino')}
      >{t('doublets.tab.sino')} <span class="ui-count">{DOUBLETS.length}</span></button>
      <button
        type="button"
        class="ui-chip"
        aria-pressed={tab === 'ryukyuan'}
        onclick={() => selectTab('ryukyuan')}
      >{t('doublets.tab.ryukyuan')} <span class="ui-count">{RYUKYUAN_DOUBLETS.length}</span></button>
    </div>

    <p class="intro">{tab === 'ryukyuan' ? t('doublets.ryukyuan.intro') : t('doublets.intro')}</p>

    {#if tab === 'sino'}
      <div class="legend-row" aria-label={t('doublets.legendLabel')}>
        <span class="legend-item"><span class="swatch" data-stratum="go"></span>{t('doublets.col.go')}</span>
        <span class="legend-item"><span class="swatch" data-stratum="kan"></span>{t('doublets.col.kan')}</span>
        <span class="legend-item"><span class="swatch" data-stratum="to"></span>{t('doublets.col.to')}</span>
        <span class="legend-item"><span class="swatch" data-stratum="kanyo"></span>{t('doublets.morpheme.kanyo')}</span>
      </div>
    {:else}
      <div class="legend-row" aria-label={t('doublets.legendLabel')}>
        <span class="legend-item"><span class="swatch" data-stratum="to"></span>{t('doublets.ryukyuan.col.native')}</span>
        <span class="legend-item"><span class="swatch" data-stratum="go"></span>{t('doublets.ryukyuan.col.yamato')}</span>
      </div>
    {/if}

    <div class="controls">
      {#if tab === 'sino'}
        <div class="ui-chip-row filter-chips" role="group" aria-label={t('doublets.filterLabel')}>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={column === 'all'}
            onclick={() => { column = 'all' }}
          >{t('doublets.filter.all')} <span class="ui-count">{DOUBLETS.length}</span></button>
          {#each DOUBLET_COLUMNS as col (col)}
            <button
              type="button"
              class="ui-chip"
              data-stratum={col}
              aria-pressed={column === col}
              onclick={() => { column = col }}
            >{t(`doublets.col.${col}`)} <span class="ui-count">{counts.get(col) ?? 0}</span></button>
          {/each}
        </div>
      {/if}

      <input
        class="ui-input search-input"
        type="search"
        data-primary
        value={query}
        oninput={e => setQuery(e.currentTarget.value)}
        placeholder={t('doublets.searchPlaceholder')}
        aria-label={t('doublets.searchPlaceholder')}
      />
    </div>
  </header>

  {#if tab === 'sino'}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    tabindex="0"
    role="region"
    aria-labelledby="doublets-table-caption"
    class="table-wrapper"
    style={`--label-go:${JSON.stringify(t('doublets.col.go'))};--label-kan:${JSON.stringify(t('doublets.col.kan'))};--label-mixed:${JSON.stringify(t('doublets.col.mixed'))};--label-to:${JSON.stringify(t('doublets.col.to'))}`}
  >
    <table>
      <caption id="doublets-table-caption" class="sr-only">{t('doublets.title')}</caption>
      <thead>
        <tr>
          <th scope="col" class="col-word">{t('doublets.col.word')}</th>
          <th scope="col" class="col-stratum" data-stratum="go">{t('doublets.col.go')}</th>
          <th scope="col" class="col-stratum" data-stratum="kan">{t('doublets.col.kan')}</th>
          <th scope="col" class="col-stratum" data-stratum="mixed">{t('doublets.col.mixed')}</th>
          <th scope="col" class="col-stratum" data-stratum="to">{t('doublets.col.to')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filtered as entry (entry.word)}
          <tr>
            <th scope="row" class="word-cell">
              <div class="word-chars" lang="ja">
                {#each [...entry.word] as ch, idx (`${entry.word}-${idx}`)}
                  <button
                    type="button"
                    class="char-btn"
                    class:active={route.c === ch}
                    onclick={() => open(ch)}
                  >{ch}</button>
                {/each}
              </div>
            </th>
            {#each DOUBLET_COLUMNS as col (col)}
              {@const items = entry[col] ?? []}
              <td class="reading-cell" data-col={col} data-empty={items.length === 0 ? 'true' : undefined}>
                {#if items.length}
                  <div class="reading-list">
                    {#each items as item (item.kana)}
                      <div class="reading-item">
                        {#if isUniformStratum(item)}
                          <span
                            class="kana-pill"
                            data-stratum={item.parts[0].s}
                            lang="ja"
                            title={stratumBreakdown(item)}
                          >{item.kana}</span>
                        {:else}
                          <div class="segmented-wrap">
                            <span
                              class="kana-segmented"
                              lang="ja"
                              title={stratumBreakdown(item)}
                            >{#each item.parts as part, pi (`${item.kana}-${pi}`)}<span class="seg" data-stratum={part.s}>{part.r}</span>{/each}</span>
                            <span class="stratum-tag">{item.parts.map(p => t(`doublets.morpheme.${p.s}`)).join(' + ')}</span>
                          </div>
                        {/if}
                        <span class="gloss">{item.gloss[gKey]}</span>
                      </div>
                    {/each}
                  </div>
                {:else}
                  <span class="dash" aria-hidden="true">—</span>
                {/if}
              </td>
            {/each}
          </tr>
        {:else}
          <tr>
            <td colspan="5" class="empty-msg">{t('doublets.empty')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {:else}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    tabindex="0"
    role="region"
    aria-labelledby="ryukyuan-doublets-caption"
    class="table-wrapper ryukyuan-wrapper"
    style={`--label-native:${JSON.stringify(t('doublets.ryukyuan.col.native'))};--label-yamato:${JSON.stringify(t('doublets.ryukyuan.col.yamato'))};--label-gloss:${JSON.stringify(t('doublets.ryukyuan.col.gloss'))}`}
  >
    <table class="ryukyuan-table">
      <caption id="ryukyuan-doublets-caption" class="sr-only">{t('doublets.tab.ryukyuan')}</caption>
      <thead>
        <tr>
          <th scope="col" class="col-word">{t('doublets.ryukyuan.col.etymon')}</th>
          <th scope="col" class="col-stratum" data-stratum="to">{t('doublets.ryukyuan.col.native')}</th>
          <th scope="col" class="col-stratum" data-stratum="go">{t('doublets.ryukyuan.col.yamato')}</th>
          <th scope="col">{t('doublets.ryukyuan.col.gloss')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filteredRyukyuan as entry (entry.word)}
          <tr>
            <th scope="row" class="word-cell">
              <div class="word-chars" lang="ja">
                {#each [...entry.word] as ch, idx (`${entry.word}-${idx}`)}
                  <button
                    type="button"
                    class="char-btn"
                    class:active={route.c === ch}
                    onclick={() => open(ch)}
                  >{ch}</button>
                {/each}
              </div>
              <div class="etymon-note ui-mono">{entry.etymon}</div>
            </th>
            <td class="reading-cell" data-col="native">
              <div class="reading-item">
                <span class="kana-pill" data-stratum="to" lang="ryu">{entry.native.kana}</span>
                <span class="ryu-meta ui-mono">{entry.native.phon} · p.{entry.native.page}</span>
              </div>
            </td>
            <td class="reading-cell" data-col="yamato">
              <div class="reading-item">
                <span class="kana-pill" data-stratum="go" lang="ryu">{entry.yamato.kana}</span>
                <span class="ryu-meta ui-mono">
                  {entry.yamato.phon}{#if entry.yamato.register} ({t('doublets.ryukyuan.literary')}){/if} · p.{entry.yamato.page}
                </span>
              </div>
            </td>
            <td class="reading-cell" data-col="gloss">
              <span class="gloss">{entry.gloss[gKey]}</span>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="4" class="empty-msg">{t('doublets.empty')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  {/if}

  <section class="sources-box" aria-labelledby="doublets-sources-heading">
    <h2 id="doublets-sources-heading" class="ui-section-title">{t('doublets.sourcesHeading')}</h2>
    <ul class="sources-list">
      {#each DOUBLET_SOURCES as src (src.id)}
        <li>
          <span class="src-work" lang={isEnglish ? 'en' : 'ja'}>{isEnglish ? src.workEn : src.work}</span>
          <span class="src-meta">{src.author} · {src.publisher} ({src.year})</span>
        </li>
      {/each}
    </ul>
  </section>
</div>

<style>
  .doublets-page {
    --st-go-fg: #344ec9;
    --st-go-bg: #eef2ff;
    --st-go-bd: #c7d2fe;

    --st-kan-fg: #b43d12;
    --st-kan-bg: #fff1eb;
    --st-kan-bd: #f8cbb8;

    --st-to-fg: #136f45;
    --st-to-bg: #eaf7f0;
    --st-to-bd: #b7e2cb;

    --st-kanyo-fg: var(--ui-color-ink-muted);
    --st-kanyo-bg: var(--ui-color-canvas);
    --st-kanyo-bd: var(--ui-color-border);

    display: flex;
    flex-direction: column;
    gap: var(--ui-space-md);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .doublets-page {
      --st-go-fg: #a5b8ff;
      --st-go-bg: rgba(92, 124, 250, 0.16);
      --st-go-bd: rgba(145, 167, 255, 0.36);

      --st-kan-fg: #ffa680;
      --st-kan-bg: rgba(232, 89, 12, 0.18);
      --st-kan-bd: rgba(255, 166, 128, 0.36);

      --st-to-fg: #7ce0b0;
      --st-to-bg: rgba(25, 135, 84, 0.2);
      --st-to-bd: rgba(124, 224, 176, 0.36);
    }
  }
  :global(:root[data-theme='dark']) .doublets-page {
    --st-go-fg: #a5b8ff;
    --st-go-bg: rgba(92, 124, 250, 0.16);
    --st-go-bd: rgba(145, 167, 255, 0.36);

    --st-kan-fg: #ffa680;
    --st-kan-bg: rgba(232, 89, 12, 0.18);
    --st-kan-bd: rgba(255, 166, 128, 0.36);

    --st-to-fg: #7ce0b0;
    --st-to-bg: rgba(25, 135, 84, 0.2);
    --st-to-bd: rgba(124, 224, 176, 0.36);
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
  }
  .title-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
  }
  .title-main {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex: 1 1 auto;
    min-width: 0;
  }
  .title-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
  }
  h1 {
    margin: 0;
    font-size: var(--ui-text-xl, 1.35rem);
    line-height: 1.25;
  }
  .count-pill {
    margin-inline-start: auto;
    white-space: nowrap;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
  .intro {
    margin: 0;
    font-size: var(--ui-text-sm);
    color: var(--ui-color-ink-muted);
    max-width: 72ch;
  }

  .legend-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .swatch {
    display: inline-block;
    width: 12px;
    height: 12px;
    border-radius: 3px;
    border: 1px solid var(--ui-color-border);
  }
  .swatch[data-stratum='go'] { background: var(--st-go-bg); border-color: var(--st-go-fg); }
  .swatch[data-stratum='kan'] { background: var(--st-kan-bg); border-color: var(--st-kan-fg); }
  .swatch[data-stratum='to'] { background: var(--st-to-bg); border-color: var(--st-to-fg); }
  .swatch[data-stratum='kanyo'] { background: var(--st-kanyo-bg); border-color: var(--st-kanyo-fg); }

  .controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
  }
  .filter-chips {
    gap: 6px;
  }
  .filter-chips .ui-chip {
    min-block-size: 28px;
  }
  .filter-chips .ui-chip[aria-pressed='true'] {
    border-color: var(--ui-color-accent);
    box-shadow: inset 0 0 0 1px var(--ui-color-accent);
  }
  .search-input {
    width: 240px;
    margin-inline-start: auto;
  }

  .table-wrapper {
    overflow: clip;
    max-inline-size: 100%;
    container: doublets-table / inline-size;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
  }
  .table-wrapper:focus-visible {
    outline: 2px solid var(--ui-color-accent);
    outline-offset: -2px;
  }

  table {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
    font-size: var(--ui-text-sm);
  }
  thead {
    position: sticky;
    inset-block-start: 0;
    z-index: 2;
  }
  thead th {
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    border-bottom: 2px solid var(--ui-color-border);
    padding: 9px 10px;
    text-align: left;
    font-size: var(--ui-text-xs);
    font-weight: 600;
  }
  thead th[data-stratum='go'] { color: var(--st-go-fg); border-bottom-color: var(--st-go-bd); }
  thead th[data-stratum='kan'] { color: var(--st-kan-fg); border-bottom-color: var(--st-kan-bd); }
  thead th[data-stratum='to'] { color: var(--st-to-fg); border-bottom-color: var(--st-to-bd); }

  tbody th,
  tbody td {
    border-bottom: 1px solid var(--ui-color-border);
    padding: 8px 10px;
    vertical-align: top;
    background: var(--ui-color-surface);
  }
  tbody tr:last-child th,
  tbody tr:last-child td {
    border-bottom: 0;
  }
  tbody tr:hover th,
  tbody tr:hover td {
    background: var(--ui-color-canvas);
  }

  .word-cell {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    width: 88px;
    min-width: 80px;
    text-align: left;
    font-weight: 600;
  }
  .word-chars {
    display: inline-flex;
    align-items: center;
    gap: 1px;
  }
  .char-btn {
    border: 1px solid transparent;
    border-radius: 4px;
    background: transparent;
    color: var(--ui-color-ink);
    font-family: var(--ui-font-script);
    font-size: 1.25rem;
    line-height: 1.2;
    font-weight: 600;
    padding: 1px 3px;
    cursor: pointer;
  }
  .char-btn:hover,
  .char-btn.active {
    border-color: var(--ui-color-accent);
    background: var(--ui-color-canvas);
  }

  .reading-cell {
    min-width: 120px;
  }
  .reading-list {
    display: grid;
    gap: 6px;
  }
  .reading-item {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
  .kana-pill {
    display: inline-block;
    padding: 1px 7px;
    border-radius: 4px;
    border: 1px solid var(--ui-color-border);
    font-size: 0.92rem;
    font-weight: 600;
    line-height: 1.35;
    white-space: nowrap;
  }
  .kana-pill[data-stratum='go'] { color: var(--st-go-fg); background: var(--st-go-bg); border-color: var(--st-go-bd); }
  .kana-pill[data-stratum='kan'] { color: var(--st-kan-fg); background: var(--st-kan-bg); border-color: var(--st-kan-bd); }
  .kana-pill[data-stratum='to'] { color: var(--st-to-fg); background: var(--st-to-bg); border-color: var(--st-to-bd); }
  .kana-pill[data-stratum='kanyo'] { color: var(--st-kanyo-fg); background: var(--st-kanyo-bg); border-color: var(--st-kanyo-bd); }

  .kana-segmented {
    display: inline-flex;
    flex-wrap: wrap;
    border-radius: 4px;
    overflow: hidden;
    border: 1px solid var(--ui-color-border);
    font-size: 0.92rem;
    font-weight: 600;
    line-height: 1.35;
  }
  .kana-segmented .seg {
    padding: 1px 5px;
  }
  .kana-segmented .seg + .seg {
    border-inline-start: 1px solid var(--ui-color-border);
  }
  .kana-segmented .seg[data-stratum='go'] { color: var(--st-go-fg); background: var(--st-go-bg); }
  .kana-segmented .seg[data-stratum='kan'] { color: var(--st-kan-fg); background: var(--st-kan-bg); }
  .kana-segmented .seg[data-stratum='to'] { color: var(--st-to-fg); background: var(--st-to-bg); }
  .kana-segmented .seg[data-stratum='kanyo'] { color: var(--st-kanyo-fg); background: var(--st-kanyo-bg); }
  .segmented-wrap {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
  }
  .stratum-tag {
    font-size: 0.68rem;
    color: var(--ui-color-ink-muted);
    white-space: nowrap;
  }

  .gloss {
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
    line-height: 1.4;
  }
  .dash {
    color: var(--ui-color-ink-muted);
    opacity: 0.45;
  }
  .empty-msg {
    text-align: center;
    padding: var(--ui-space-xl);
    color: var(--ui-color-ink-muted);
  }

  .sources-box {
    display: grid;
    gap: 6px;
    padding-top: var(--ui-space-xs);
  }
  .sources-box h2 {
    margin: 0;
  }
  .tab-row {
    margin-bottom: var(--ui-space-xs);
  }
  .etymon-note {
    font-size: var(--ui-text-2xs);
    color: var(--ui-color-ink-muted);
    font-weight: 400;
    margin-top: 2px;
  }
  .ryu-meta {
    font-size: var(--ui-text-2xs);
    color: var(--ui-color-ink-muted);
  }
  .sources-list {
    margin: 0;
    padding-inline-start: 18px;
    display: grid;
    gap: 4px;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .src-work {
    font-weight: 600;
    color: var(--ui-color-ink);
    margin-inline-end: 6px;
  }

  .ryukyuan-wrapper {
    container: ryukyuan-table / inline-size;
  }
  .ryukyuan-table .reading-cell {
    min-width: 0;
  }
  .ryukyuan-table .word-cell {
    min-width: 72px;
  }

  @container ryukyuan-table (width < 520px) {
    .ryukyuan-table, .ryukyuan-table thead, .ryukyuan-table tbody, .ryukyuan-table tr, .ryukyuan-table th, .ryukyuan-table td {
      display: block;
    }
    .ryukyuan-table thead {
      display: none;
    }
    .ryukyuan-table tbody tr {
      border-bottom: 2px solid var(--ui-color-border);
      padding-bottom: 6px;
    }
    .ryukyuan-table .word-cell {
      width: auto;
      min-width: 0;
      background: var(--ui-color-canvas);
      border-bottom: 1px solid var(--ui-color-border);
      padding: 6px 10px;
    }
    .ryukyuan-table .reading-cell {
      border-bottom: 0;
      padding: 5px 10px;
    }
    .ryukyuan-table .reading-cell[data-col='native']::before { content: var(--label-native); color: var(--st-to-fg); font-weight: 600; font-size: var(--ui-text-2xs); display: block; margin-bottom: 2px; }
    .ryukyuan-table .reading-cell[data-col='yamato']::before { content: var(--label-yamato); color: var(--st-go-fg); font-weight: 600; font-size: var(--ui-text-2xs); display: block; margin-bottom: 2px; }
    .ryukyuan-table .reading-cell[data-col='gloss']::before { content: var(--label-gloss); color: var(--ui-color-ink-muted); font-weight: 600; font-size: var(--ui-text-2xs); display: block; margin-bottom: 2px; }
  }

  @container doublets-table (width < 680px) {
    table, thead, tbody, tr, th, td {
      display: block;
    }
    thead {
      display: none;
    }
    tbody tr {
      border-bottom: 2px solid var(--ui-color-border);
      padding-bottom: 6px;
    }
    .word-cell {
      position: sticky;
      inset-block-start: 0;
      z-index: 2;
      width: auto;
      min-width: 0;
      background: var(--ui-color-canvas);
      border-bottom: 1px solid var(--ui-color-border);
      padding: 6px 10px;
    }
    .reading-cell {
      min-width: 0;
      border-bottom: 0;
      padding: 5px 10px;
      overflow-wrap: anywhere;
    }
    .reading-cell[data-empty='true'] {
      display: none;
    }
    .reading-cell[data-col='go']::before { content: var(--label-go); color: var(--st-go-fg); font-weight: 600; font-size: var(--ui-text-2xs); display: block; margin-bottom: 2px; }
    .reading-cell[data-col='kan']::before { content: var(--label-kan); color: var(--st-kan-fg); font-weight: 600; font-size: var(--ui-text-2xs); display: block; margin-bottom: 2px; }
    .reading-cell[data-col='mixed']::before { content: var(--label-mixed); color: var(--ui-color-ink-muted); font-weight: 600; font-size: var(--ui-text-2xs); display: block; margin-bottom: 2px; }
    .reading-cell[data-col='to']::before { content: var(--label-to); color: var(--st-to-fg); font-weight: 600; font-size: var(--ui-text-2xs); display: block; margin-bottom: 2px; }
  }

  @media (max-width: 680px) {
    .doublets-page {
      gap: var(--ui-space-sm);
    }
    .page-head {
      gap: 6px;
    }
    .title-main {
      flex: 1 1 100%;
    }
    .search-input {
      width: 100%;
      margin-inline-start: 0;
    }
    .table-wrapper {
      overflow: visible;
      border: 0;
      border-radius: 0;
      background: transparent;
    }
    .table-wrapper tbody tr {
      border: 1px solid var(--ui-color-border);
      border-radius: var(--ui-radius-md);
      background: var(--ui-color-surface);
      margin-block-end: 10px;
      padding-bottom: 4px;
    }
    .table-wrapper tbody tr:last-child {
      margin-block-end: 0;
    }
    .table-wrapper .word-cell {
      position: static;
      border-radius: calc(var(--ui-radius-md) - 1px) calc(var(--ui-radius-md) - 1px) 0 0;
    }
  }
</style>
