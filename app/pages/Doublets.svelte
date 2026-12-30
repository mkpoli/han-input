<script>
  import Wiki from '../ui/Wiki.svelte'
  import {
    DOUBLET_COLUMNS,
    DOUBLET_SOURCES,
    DOUBLETS,
    columnCounts,
    filterDoublets,
    glossKey,
  } from '../../src/doublets.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { open, route, setQuery } from '../lib/route.svelte.js'

  /** @typedef {import('../../src/doublets.js').DoubletColumn} DoubletColumn */
  /** @typedef {import('../../src/doublets.js').DoubletReading} DoubletReading */

  const query = $derived(route.q)
  /** @type {'all' | DoubletColumn} */
  let column = $state('all')

  const counts = columnCounts(DOUBLETS)
  const locale = $derived(i18n.locale)
  const gKey = $derived(glossKey(locale))
  const isEnglish = $derived(locale === 'en')
  const filtered = $derived(filterDoublets(DOUBLETS, { query, column }))

  /** @param {DoubletReading} r @returns {boolean} */
  function isUniformStratum(r) {
    return r.parts.length > 0 && r.parts.every(p => p.s === r.parts[0].s)
  }

  /** @param {DoubletReading} r @returns {string} */
  function stratumBreakdown(r) {
    return r.parts.map(p => `${p.k}(${p.r}:${t(`doublets.morpheme.${p.s}`)})`).join(' + ')
  }
</script>

<div class="ui-page doublets-page" data-width="wide">
  <header class="ui-page-head">
    <div class="ui-page-title-row">
      <h1 class="ui-page-title">{t('doublets.title')}</h1>
      <div class="ui-page-actions">
        <span class="ui-count">{filtered.length} / {DOUBLETS.length}</span>
        <Wiki />
      </div>
    </div>
    <p class="ui-page-intro">{t('doublets.intro')}</p>
  </header>

  <div class="ui-filter-bar">
    <div class="ui-legend" aria-label={t('doublets.legendLabel')}>
      <span class="ui-legend-item"><span class="ui-dot" data-tone="indigo"></span>{t('doublets.col.go')}</span>
      <span class="ui-legend-item"><span class="ui-dot" data-tone="vermilion"></span>{t('doublets.col.kan')}</span>
      <span class="ui-legend-item"><span class="ui-dot" data-tone="jade"></span>{t('doublets.col.to')}</span>
      <span class="ui-legend-item"><span class="ui-dot" data-tone="slate"></span>{t('doublets.morpheme.kanyo')}</span>
    </div>

    <div class="ui-filter-row">
      <div class="ui-chip-row" role="group" aria-label={t('doublets.filterLabel')}>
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
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    tabindex="0"
    role="region"
    aria-labelledby="doublets-table-caption"
    class="ui-table-wrap table-wrapper"
    style={`--label-go:${JSON.stringify(t('doublets.col.go'))};--label-kan:${JSON.stringify(t('doublets.col.kan'))};--label-mixed:${JSON.stringify(t('doublets.col.mixed'))};--label-to:${JSON.stringify(t('doublets.col.to'))}`}
  >
    <table class="ui-table">
      <caption id="doublets-table-caption" class="ui-visually-hidden">{t('doublets.title')}</caption>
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

  <section class="ui-sources" aria-labelledby="doublets-sources-heading">
    <h2 id="doublets-sources-heading" class="ui-label">{t('doublets.sourcesHeading')}</h2>
    <ul class="ui-sources-list">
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
    --st-go-fg: var(--ui-tint-indigo-ink);
    --st-go-bg: var(--ui-tint-indigo-bg);
    --st-go-bd: var(--ui-tint-indigo-border);

    --st-kan-fg: var(--ui-tint-vermilion-ink);
    --st-kan-bg: var(--ui-tint-vermilion-bg);
    --st-kan-bd: var(--ui-tint-vermilion-border);

    --st-to-fg: var(--ui-tint-jade-ink);
    --st-to-bg: var(--ui-tint-jade-bg);
    --st-to-bd: var(--ui-tint-jade-border);

    --st-kanyo-fg: var(--ui-tint-slate-ink);
    --st-kanyo-bg: var(--ui-tint-slate-bg);
    --st-kanyo-bd: var(--ui-tint-slate-border);
  }

  .search-input {
    width: 240px;
    margin-inline-start: auto;
  }

  .table-wrapper {
    overflow: clip;
    container: doublets-table / inline-size;
  }
  thead th[data-stratum='go'] { color: var(--st-go-fg); border-bottom-color: var(--st-go-bd); }
  thead th[data-stratum='kan'] { color: var(--st-kan-fg); border-bottom-color: var(--st-kan-bd); }
  thead th[data-stratum='to'] { color: var(--st-to-fg); border-bottom-color: var(--st-to-bd); }

  .word-cell {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    width: 88px;
    min-width: 80px;
    background: var(--ui-color-surface);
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

  .src-work {
    font-weight: 600;
    color: var(--ui-color-ink);
    margin-inline-end: 6px;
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
