<script>
  import Wiki from '../ui/Wiki.svelte'
  import PlaceAtlasMap from '../ui/PlaceAtlasMap.svelte'
  import VnPlaceAtlas from '../ui/VnPlaceAtlas.svelte'
  import {
    ATLAS_TABS,
    JAPAN_MAPS,
    JAPAN_ROWS,
    KOREA_KUN_ROWS,
    KOREA_KUN_TO_ON_ROWS,
    KOREA_MAPS,
    KR_KUN_CATEGORIES,
    filterKrKunRows,
    filterKrKunToOnRows,
    resolveAtlasTab,
  } from '../../src/place-atlas.js'
  import { t } from '../lib/i18n.svelte.js'
  import { follow, go, link, open, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'

  /** @typedef {import('../../src/place-atlas.js').AtlasTab} AtlasTab */

  const activeTab = $derived(resolveAtlasTab(route.q))
  let krCategory = $state('all')
  let krFilter = $state('')
  let k2oFilter = $state('')

  const filteredKrRows = $derived(
    filterKrKunRows(KOREA_KUN_ROWS, { category: krCategory, query: krFilter }),
  )
  const filteredK2oRows = $derived(
    filterKrKunToOnRows(KOREA_KUN_TO_ON_ROWS, k2oFilter),
  )

  /** @param {AtlasTab} tab */
  function selectTab(tab) {
    setQuery(tab === 'korea' ? '' : tab)
  }

  /** @param {KeyboardEvent} e @param {number} idx */
  function onTabKeydown(e, idx) {
    let next = -1
    if (e.key === 'ArrowRight') next = (idx + 1) % ATLAS_TABS.length
    else if (e.key === 'ArrowLeft') next = (idx - 1 + ATLAS_TABS.length) % ATLAS_TABS.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = ATLAS_TABS.length - 1
    if (next >= 0) {
      e.preventDefault()
      const el = document.getElementById(`atlas-tab-${ATLAS_TABS[next]}`)
      el?.focus()
    }
  }
</script>

<div class="atlas-page">
  <header class="page-head">
    <div class="title-row">
      <div class="title-main">
        <h1>{t('atlas.title')}</h1>
      </div>
      <div class="title-actions">
        <Wiki />
      </div>
    </div>
    <p class="intro">{t('atlas.intro')}</p>

    <div class="tablist" role="tablist" aria-label={t('atlas.tabListLabel')}>
      {#each ATLAS_TABS as tab, idx (tab)}
        <button
          type="button"
          role="tab"
          id={`atlas-tab-${tab}`}
          class="tab-btn"
          aria-selected={activeTab === tab}
          tabindex={activeTab === tab ? 0 : -1}
          onclick={() => selectTab(tab)}
          onkeydown={e => onTabKeydown(e, idx)}
        >{t(`atlas.tab.${tab}`)}</button>
      {/each}
    </div>
  </header>

  <div
    role="tabpanel"
    id="atlas-panel-korea"
    aria-labelledby="atlas-tab-korea"
    hidden={activeTab !== 'korea'}
  >
    {#if activeTab === 'korea'}
      <div class="panel-body">
        <div class="maps-grid">
          {#each KOREA_MAPS as spec (spec.id)}
            <PlaceAtlasMap {spec} />
          {/each}
        </div>

        <section class="table-section" aria-labelledby="kr-kun-heading">
          <div class="section-head">
            <h2 id="kr-kun-heading">{t('atlas.korea.tableTitle')}</h2>
            <span class="ui-count">{filteredKrRows.length} / {KOREA_KUN_ROWS.length}</span>
          </div>
          <p class="section-desc">{t('atlas.korea.tableDesc')}</p>

          <div class="controls">
            <div class="ui-chip-row" role="group" aria-label={t('atlas.korea.filterLabel')}>
              <button
                type="button"
                class="ui-chip"
                aria-pressed={krCategory === 'all'}
                onclick={() => { krCategory = 'all' }}
              >{t('atlas.filter.all')}</button>
              {#each KR_KUN_CATEGORIES as cat (cat)}
                <button
                  type="button"
                  class="ui-chip"
                  aria-pressed={krCategory === cat}
                  onclick={() => { krCategory = cat }}
                >{t(`atlas.korea.cat.${cat}`)}</button>
              {/each}
            </div>
            <input
              type="search"
              class="ui-input search-input"
              bind:value={krFilter}
              placeholder={t('atlas.korea.searchPlaceholder')}
              aria-label={t('atlas.korea.searchPlaceholder')}
            />
          </div>

          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div
            tabindex="0"
            role="region"
            aria-labelledby="kr-kun-heading"
            class="table-wrapper"
            style={`--l-ancient:${JSON.stringify(t('atlas.korea.col.ancient'))};--l-middle:${JSON.stringify(t('atlas.korea.col.middle'))};--l-modern:${JSON.stringify(t('atlas.korea.col.modern'))};--l-contemporary:${JSON.stringify(t('atlas.korea.col.contemporary'))};--l-evolution:${JSON.stringify(t('atlas.korea.col.evolution'))}`}
          >
            <table>
              <caption class="sr-only">{t('atlas.korea.tableTitle')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('atlas.korea.col.hanzi')}</th>
                  <th scope="col">{t('atlas.korea.col.ancient')}</th>
                  <th scope="col">{t('atlas.korea.col.middle')}</th>
                  <th scope="col">{t('atlas.korea.col.modern')}</th>
                  <th scope="col">{t('atlas.korea.col.contemporary')}</th>
                  <th scope="col">{t('atlas.korea.col.evolution')}</th>
                </tr>
              </thead>
              <tbody>
                {#each filteredKrRows as row (row.id)}
                  <tr>
                    <th scope="row" class="hanzi-cell">
                      <span class="cat-tag">{t(`atlas.korea.cat.${row.category}`)}</span>
                      <div class="char-row">
                        {#each row.chars as ch, ci (`${row.id}-${ci}`)}
                          <button
                            type="button"
                            class="char-btn"
                            class:active={route.c === ch}
                            onclick={() => open(ch)}
                          >{ch}</button>
                        {/each}
                        {#if row.index !== undefined}
                          <span class="sense-num">{row.index}</span>
                        {/if}
                      </div>
                    </th>
                    <td class="cell-ancient">{row.ancient || '—'}{#if row.goryeo}<div class="sub-line">{row.goryeo}</div>{/if}</td>
                    <td class="cell-middle">{row.middle || '—'}</td>
                    <td class="cell-modern">{row.modern1911 || '—'}</td>
                    <td class="cell-contemporary" lang="ko">{row.contemporary}</td>
                    <td class="cell-evolution" lang="zh-Hant">{row.evolution}</td>
                  </tr>
                {:else}
                  <tr><td colspan="6" class="empty-msg">{t('atlas.empty')}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>

        <section class="table-section" aria-labelledby="kr-k2o-heading">
          <div class="section-head">
            <h2 id="kr-k2o-heading">{t('atlas.korea.k2oTitle')}</h2>
            <span class="ui-count">{filteredK2oRows.length} / {KOREA_KUN_TO_ON_ROWS.length}</span>
          </div>
          <p class="section-desc">{t('atlas.korea.k2oDesc')}</p>

          <div class="controls">
            <input
              type="search"
              class="ui-input search-input"
              bind:value={k2oFilter}
              placeholder={t('atlas.korea.k2oSearchPlaceholder')}
              aria-label={t('atlas.korea.k2oSearchPlaceholder')}
            />
          </div>

          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div
            tabindex="0"
            role="region"
            aria-labelledby="kr-k2o-heading"
            class="table-wrapper"
            style={`--l-on:${JSON.stringify(t('atlas.korea.k2o.col.on'))};--l-kun:${JSON.stringify(t('atlas.korea.k2o.col.kun'))};--l-period:${JSON.stringify(t('atlas.korea.k2o.col.period'))};--l-source:${JSON.stringify(t('atlas.korea.k2o.col.source'))}`}
          >
            <table class="k2o-table">
              <caption class="sr-only">{t('atlas.korea.k2oTitle')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('atlas.korea.k2o.col.name')}</th>
                  <th scope="col">{t('atlas.korea.k2o.col.on')}</th>
                  <th scope="col">{t('atlas.korea.k2o.col.kun')}</th>
                  <th scope="col">{t('atlas.korea.k2o.col.period')}</th>
                  <th scope="col">{t('atlas.korea.k2o.col.source')}</th>
                </tr>
              </thead>
              <tbody>
                {#each filteredK2oRows as row (row.id)}
                  <tr>
                    <th scope="row" class="hanzi-cell">
                      <div class="char-row">
                        {#each row.chars as ch, ci (`${row.id}-${ci}`)}
                          <button
                            type="button"
                            class="char-btn"
                            class:active={route.c === ch}
                            onclick={() => choose(ch)}
                          >{ch}</button>
                        {/each}
                      </div>
                    </th>
                    <td class="cell-on" lang="ko">{row.onReading}</td>
                    <td class="cell-kun" lang="ko">{row.kunReading}</td>
                    <td class="cell-period" lang="zh-Hant">{row.period}</td>
                    <td class="cell-source" lang="zh-Hant">{row.source}</td>
                  </tr>
                {:else}
                  <tr><td colspan="5" class="empty-msg">{t('atlas.empty')}</td></tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>

        <section class="sources-box" aria-labelledby="kr-sources-head">
          <h2 id="kr-sources-head" class="ui-section-title">{t('atlas.sourcesHeading')}</h2>
          <p class="sources-text">{t('atlas.korea.sources')}</p>
        </section>
      </div>
    {/if}
  </div>

  <div
    role="tabpanel"
    id="atlas-panel-japan"
    aria-labelledby="atlas-tab-japan"
    hidden={activeTab !== 'japan'}
  >
    {#if activeTab === 'japan'}
      <div class="panel-body">
        <div class="maps-grid">
          {#each JAPAN_MAPS as spec (spec.id)}
            <PlaceAtlasMap {spec} />
          {/each}
        </div>

        <section class="table-section" aria-labelledby="jp-table-heading">
          <div class="section-head">
            <h2 id="jp-table-heading">{t('atlas.japan.tableTitle')}</h2>
          </div>

          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div
            tabindex="0"
            role="region"
            aria-labelledby="jp-table-heading"
            class="table-wrapper"
            style={`--l-east:${JSON.stringify(t('atlas.japan.col.east'))};--l-west:${JSON.stringify(t('atlas.japan.col.west'))};--l-boundary:${JSON.stringify(t('atlas.japan.col.boundary'))};--l-examples:${JSON.stringify(t('atlas.japan.col.examples'))}`}
          >
            <table class="jp-table">
              <caption class="sr-only">{t('atlas.japan.tableTitle')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('atlas.japan.col.hanzi')}</th>
                  <th scope="col">{t('atlas.japan.col.east')}</th>
                  <th scope="col">{t('atlas.japan.col.west')}</th>
                  <th scope="col">{t('atlas.japan.col.boundary')}</th>
                  <th scope="col">{t('atlas.japan.col.examples')}</th>
                </tr>
              </thead>
              <tbody>
                {#each JAPAN_ROWS as row (row.id)}
                  <tr>
                    <th scope="row" class="hanzi-cell">
                      <div class="char-row" lang="ja">
                        {#each row.chars as ch, ci (`${row.id}-${ci}`)}
                          <button
                            type="button"
                            class="char-btn"
                            class:active={route.c === ch}
                            onclick={() => open(ch)}
                          >{ch}</button>
                        {/each}
                      </div>
                    </th>
                    <td class="cell-east">{t(`atlas.japan.row.${row.id}.east`)}</td>
                    <td class="cell-west">{t(`atlas.japan.row.${row.id}.west`)}</td>
                    <td class="cell-boundary">{t(`atlas.japan.row.${row.id}.boundary`)}</td>
                    <td class="cell-examples">
                      <div>{row.examples}</div>
                      <div class="sub-line">{row.source}</div>
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>

        <section class="sources-box" aria-labelledby="jp-sources-head">
          <h2 id="jp-sources-head" class="ui-section-title">{t('atlas.sourcesHeading')}</h2>
          <p class="sources-text">{t('atlas.japan.sources')}</p>
        </section>
      </div>
    {/if}
  </div>

  <div
    role="tabpanel"
    id="atlas-panel-vietnam"
    aria-labelledby="atlas-tab-vietnam"
    hidden={activeTab !== 'vietnam'}
  >
    {#if activeTab === 'vietnam'}
      <div class="panel-body">
        <VnPlaceAtlas />
      </div>
    {/if}
  </div>

  <nav class="related-maps" aria-label={t('atlas.relatedHeading')}>
    <span class="related-label">{t('atlas.relatedHeading')}</span>
    <a href={link('nom')} onclick={e => follow(e, () => go('nom'))}>{t('nav.nom')}</a>
    <a href={link('sawndip')} onclick={e => follow(e, () => go('sawndip'))}>{t('nav.sawndip')}</a>
    <a href={link('hun')} onclick={e => follow(e, () => go('hun'))}>{t('nav.hun')}</a>
  </nav>
</div>

<style>
  .atlas-page {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-lg);
    padding-block-end: var(--ui-space-xl);
  }
  .page-head {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-sm);
  }
  .title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }
  .title-main h1 {
    margin: 0;
  }
  .intro {
    margin: 0;
    color: var(--ui-color-ink-soft);
    font-size: var(--ui-text-md);
    max-inline-size: 68ch;
  }

  /* Accessible single-row scrollable tablist per modern-web-guidance */
  .tablist {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    gap: var(--ui-space-xs);
    border-block-end: 1px solid var(--ui-color-border);
    margin-block-start: var(--ui-space-xs);
  }
  .tab-btn {
    position: relative;
    flex: none;
    padding: 0.6rem 1rem;
    border: 0;
    background: transparent;
    color: var(--ui-color-ink-soft);
    font: inherit;
    font-size: var(--ui-text-md);
    cursor: pointer;
    white-space: nowrap;
  }
  .tab-btn:hover {
    color: var(--ui-color-ink);
  }
  .tab-btn[aria-selected='true'] {
    color: var(--ui-color-accent);
  }
  .tab-btn[aria-selected='true']::after {
    content: '';
    position: absolute;
    inset: auto 0 0;
    border-block-end: 3px solid var(--ui-color-accent);
  }

  .panel-body {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-lg);
  }
  .maps-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 24rem), 1fr));
    gap: var(--ui-space-md);
  }

  .table-section {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-sm);
  }
  .section-head {
    display: flex;
    align-items: baseline;
    gap: var(--ui-space-sm);
  }
  .section-head h2 {
    margin: 0;
    font-size: var(--ui-text-lg);
  }
  .section-desc {
    margin: 0;
    font-size: var(--ui-text-sm);
    color: var(--ui-color-ink-soft);
  }
  .controls {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }
  .search-input {
    min-inline-size: 14rem;
    max-inline-size: 20rem;
    flex: 1 1 14rem;
  }

  .table-wrapper {
    overflow-x: auto;
    max-inline-size: 100%;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    container: atlas-table / inline-size;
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
  table {
    inline-size: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: var(--ui-text-sm);
  }
  thead th {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
    background: var(--ui-color-surface-sunken);
    text-align: start;
    padding: 0.6rem 0.75rem;
    border-block-end: 1px solid var(--ui-color-border);
    font-weight: 600;
    white-space: nowrap;
  }
  tbody th,
  tbody td {
    padding: 0.55rem 0.75rem;
    border-block-end: 1px solid var(--ui-color-border);
    vertical-align: top;
    line-height: 1.5;
  }
  tbody tr:last-child th,
  tbody tr:last-child td {
    border-block-end: 0;
  }
  .hanzi-cell {
    text-align: start;
    font-weight: 500;
    white-space: nowrap;
    background: var(--ui-color-surface);
  }
  .cat-tag {
    display: inline-block;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
    margin-block-end: 0.25rem;
  }
  .sense-num {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-inline-size: 1.15rem;
    block-size: 1.15rem;
    padding-inline: 0.2rem;
    border-radius: 999px;
    background: var(--ui-color-surface-sunken);
    color: var(--ui-color-ink-soft);
    font-size: var(--ui-text-xs);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    align-self: center;
  }
  .char-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }
  .k2o-table .char-row {
    flex-wrap: nowrap;
  }
  .char-btn {
    display: inline-grid;
    place-items: center;
    min-inline-size: 1.9rem;
    min-block-size: 1.9rem;
    padding: 0 0.25rem;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-surface-sunken);
    color: var(--ui-color-ink);
    font-family: var(--ui-font-script);
    font-size: 1.1rem;
    cursor: pointer;
  }
  .char-btn:hover,
  .char-btn.active {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-accent);
  }
  .sub-line {
    margin-block-start: 0.2rem;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .empty-msg {
    text-align: center;
    padding: var(--ui-space-lg);
    color: var(--ui-color-ink-muted);
  }

  @container atlas-table (width < 640px) {
    table, thead, tbody, tr, th, td {
      display: block;
    }
    thead {
      display: none;
    }
    tbody tr {
      padding: var(--ui-space-sm);
      border-block-end: 1px solid var(--ui-color-border-strong);
    }
    tbody th,
    tbody td {
      padding: 0.25rem 0;
      border-block-end: 0;
    }
    .cell-ancient::before { content: var(--l-ancient) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-middle::before { content: var(--l-middle) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-modern::before { content: var(--l-modern) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-contemporary::before { content: var(--l-contemporary) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-evolution::before { content: var(--l-evolution) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-east::before { content: var(--l-east) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-west::before { content: var(--l-west) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-boundary::before { content: var(--l-boundary) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-examples::before { content: var(--l-examples) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-on::before { content: var(--l-on) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-kun::before { content: var(--l-kun) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-period::before { content: var(--l-period) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-source::before { content: var(--l-source) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
  }

  .sources-box {
    padding: var(--ui-space-md);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface-sunken);
  }
  .sources-text {
    margin: 0.35rem 0 0;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-soft);
    line-height: 1.6;
  }

  .related-maps {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    padding-block-start: var(--ui-space-sm);
    border-block-start: 1px solid var(--ui-color-border);
    font-size: var(--ui-text-sm);
  }
  .related-label {
    color: var(--ui-color-ink-muted);
    font-weight: 600;
  }
  .related-maps a {
    color: var(--ui-color-accent);
    text-decoration: none;
  }
  .related-maps a:hover {
    text-decoration: underline;
  }
</style>
