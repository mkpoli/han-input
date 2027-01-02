<script>
  import { VIETNAM_ATLAS } from '../../src/place-atlas.js'
  import { t } from '../lib/i18n.svelte.js'
  import { route } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'

  /** @param {string} src */
  function sourceLabel(src) {
    if (src === 'wiktionary') return t('atlas.vietnam.src.wiktionary')
    if (src === 'wiktionary-cs') return t('atlas.vietnam.src.wiktionaryCs')
    return t('atlas.vietnam.src.unmarked')
  }

  /** @param {string} side */
  function sideLabel(side) {
    if (side === 'south') return t('atlas.vietnam.side.south')
    if (side === 'north') return t('atlas.vietnam.side.north')
    return ''
  }
  /** @param {string} cite */
  function citeLabel(cite) {
    if (cite === '法屬時期漢文資料') return t('atlas.vietnam.src.frenchColonial')
    return cite
  }
</script>

<div class="vn-atlas">
  <p class="vn-intro">{t('atlas.vietnam.intro')}</p>

  <div class="vn-grid">
    {#each VIETNAM_ATLAS.characters as item (item.char)}
      <figure class="vn-card">
        <figcaption class="vn-head">
          <button
            type="button"
            class="char-btn ui-script"
            class:active={route.c === item.char}
            lang="und-Hani"
            onclick={() => choose(item.char)}
          >{item.char}</button>
          <div class="vn-legend">
            {#each item.readings as r, ri (r.reading)}
              <div class="leg-row">
                <svg class="leg-sym" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
                  {#if ri === 0}
                    <circle cx="6" cy="6" r="4.5" class="tone-a" />
                  {:else}
                    <rect x="2" y="2" width="8" height="8" class="tone-b" />
                  {/if}
                </svg>
                <span class={ri === 0 ? 'reading-a' : 'reading-b'} lang="vi">{r.reading}</span>
                {#if r.side}
                  <span class="side-pill" data-side={r.side}>{sideLabel(r.side)}</span>
                {/if}
                <span class="leg-count">{r.totalCount}</span>
              </div>
            {/each}
          </div>
        </figcaption>

        <svg
          class="vn-svg"
          viewBox={`0 0 ${VIETNAM_ATLAS.width} ${VIETNAM_ATLAS.height}`}
          role="img"
          aria-label={`${item.char}: ${item.readings.map(r => `${r.reading} ${r.totalCount}`).join(', ')}`}
        >
          {#each VIETNAM_ATLAS.land as poly (poly.code)}
            <path d={poly.d} class={poly.vn ? 'land-vn' : 'land-nb'} />
          {/each}
          {#each item.points as pt, pi (`${item.char}-${pi}`)}
            {#if pt[2] === 0}
              <circle
                cx={pt[0]}
                cy={pt[1]}
                r={pt[3] ? 4.2 : 2.2}
                class={pt[3] ? 'pt-a pt-big' : 'pt-a pt-small'}
              ><title>{pt[4]} {pt[5]}</title></circle>
            {:else}
              {@const sz = pt[3] ? 7.6 : 4.0}
              <rect
                x={pt[0] - sz / 2}
                y={pt[1] - sz / 2}
                width={sz}
                height={sz}
                class={pt[3] ? 'pt-b pt-big' : 'pt-b pt-small'}
              ><title>{pt[4]} {pt[5]}</title></rect>
            {/if}
          {/each}
        </svg>

        <details class="vn-places">
          <summary>{t('atlas.vietnam.allPlaces')} ({item.points.length})</summary>
          <ul class="vn-place-list">
            {#each item.points as pt, pi (`${item.char}-li-${pi}`)}
              <li>
                <span class={pt[2] === 0 ? 'reading-a' : 'reading-b'}>{item.readings[pt[2]]?.reading}</span>
                {pt[4]} <span lang="vi">{pt[5]}</span>
              </li>
            {/each}
          </ul>
        </details>
      </figure>
    {/each}
  </div>

  <section class="vn-table-section" aria-labelledby="vn-table-heading">
    <div class="section-head">
      <h2 id="vn-table-heading">{t('atlas.vietnam.tableTitle')}</h2>
      <span class="ui-count">{VIETNAM_ATLAS.characters.length}</span>
    </div>

    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      tabindex="0"
      role="region"
      aria-labelledby="vn-table-heading"
      class="table-wrapper"
      style={`--l-reading:${JSON.stringify(t('atlas.vietnam.col.reading'))};--l-side:${JSON.stringify(t('atlas.vietnam.col.sideSource'))};--l-dist:${JSON.stringify(t('atlas.vietnam.col.district'))};--l-comm:${JSON.stringify(t('atlas.vietnam.col.commune'))};--l-ex:${JSON.stringify(t('atlas.vietnam.col.examples'))}`}
    >
      <table class="vn-table">
        <caption class="sr-only">{t('atlas.vietnam.tableTitle')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('atlas.vietnam.col.char')}</th>
            <th scope="col">{t('atlas.vietnam.col.reading')}</th>
            <th scope="col">{t('atlas.vietnam.col.sideSource')}</th>
            <th scope="col" class="num-col">{t('atlas.vietnam.col.district')}</th>
            <th scope="col" class="num-col">{t('atlas.vietnam.col.commune')}</th>
            <th scope="col">{t('atlas.vietnam.col.examples')}</th>
          </tr>
        </thead>
        <tbody>
          {#each VIETNAM_ATLAS.characters as item (item.char)}
            {#each item.readings as r, ri (r.reading)}
              <tr>
                {#if ri === 0}
                  <th scope="row" rowspan={item.readings.length} class="char-cell">
                    <button
                      type="button"
                      class="char-btn ui-script"
                      class:active={route.c === item.char}
                      lang="und-Hani"
                      onclick={() => choose(item.char)}
                    >{item.char}</button>
                  </th>
                {/if}
                <td class="cell-reading">
                  <span class={ri === 0 ? 'reading-a' : 'reading-b'} lang="vi">{r.reading}</span>
                  {#if r.side}
                    <span class="side-pill" data-side={r.side}>{sideLabel(r.side)}</span>
                  {/if}
                </td>
                <td class="cell-side">{sourceLabel(r.sideSource)}</td>
                <td class="cell-dist num-col">{r.districtCount}</td>
                <td class="cell-comm num-col">{r.communeCount}</td>
                <td class="cell-ex">
                  {#each r.examples as ex, ei (`${item.char}-${ri}-${ei}`)}
                    {#if ei > 0}、{/if}{ex.han} <span lang="vi">{ex.vi}</span>{#if ex.cite}<span class="cite">（{citeLabel(ex.cite)}）</span>{/if}
                  {/each}
                </td>
              </tr>
            {/each}
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="sources-box" aria-labelledby="vn-sources-head">
    <h2 id="vn-sources-head" class="ui-section-title">{t('atlas.sourcesHeading')}</h2>
    <p class="exception-note">{t('atlas.vietnam.exception')}</p>
    <p class="sources-text">{t('atlas.vietnam.sources')}</p>
  </section>
</div>

<style>
  .vn-atlas { display: grid; gap: var(--ui-space-lg); }
  .vn-intro { margin: 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-soft); line-height: 1.55; max-inline-size: 72ch; }

  .vn-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: var(--ui-space-sm);
  }
  .vn-card {
    margin: 0;
    padding: var(--ui-space-sm);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    display: grid;
    gap: var(--ui-space-xs);
  }
  .vn-head {
    display: flex;
    align-items: center;
    gap: var(--ui-space-sm);
    min-block-size: 3rem;
  }
  .char-btn {
    display: inline-grid;
    place-items: center;
    min-inline-size: 2.4rem;
    min-block-size: 2.4rem;
    padding: 0 0.25rem;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-surface-sunken);
    color: var(--ui-color-ink);
    font-size: 1.5rem;
    line-height: 1;
    cursor: pointer;
    flex-shrink: 0;
  }
  .char-btn:hover,
  .char-btn.active {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-accent);
  }
  .vn-legend { display: grid; gap: 0.15rem; font-size: var(--ui-text-xs); }
  .leg-row { display: flex; align-items: center; gap: 0.3rem; flex-wrap: wrap; }
  .leg-sym { flex-shrink: 0; }
  .leg-count { color: var(--ui-color-ink-muted); font-variant-numeric: tabular-nums; }

  .tone-a, .pt-a { fill: #00766c; }
  .tone-b, .pt-b { fill: #c21f7a; }
  .reading-a { color: #00766c; font-weight: 600; }
  .reading-b { color: #c21f7a; font-weight: 600; }
  :global([data-theme='dark']) .tone-a,
  :global([data-theme='dark']) .pt-a,
  :global([data-theme='dark']) .reading-a { fill: #2dd4bf; color: #2dd4bf; }
  :global([data-theme='dark']) .tone-b,
  :global([data-theme='dark']) .pt-b,
  :global([data-theme='dark']) .reading-b { fill: #f472b6; color: #f472b6; }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .tone-a,
    :global(:root:not([data-theme='light'])) .pt-a,
    :global(:root:not([data-theme='light'])) .reading-a { fill: #2dd4bf; color: #2dd4bf; }
    :global(:root:not([data-theme='light'])) .tone-b,
    :global(:root:not([data-theme='light'])) .pt-b,
    :global(:root:not([data-theme='light'])) .reading-b { fill: #f472b6; color: #f472b6; }
  }

  .side-pill {
    display: inline-block;
    padding: 0 0.3rem;
    border-radius: 3px;
    color: #fff;
    font-size: 0.7rem;
    line-height: 1.45;
    font-weight: 600;
  }
  .side-pill[data-side='south'] { background: #a64a16; }
  .side-pill[data-side='north'] { background: #1b57a6; }

  .vn-svg {
    display: block;
    inline-size: 100%;
    max-inline-size: 215px;
    height: auto;
    margin-inline: auto;
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-canvas);
  }
  .land-vn { fill: var(--ui-color-surface); stroke: var(--ui-color-border-strong); stroke-width: 0.8; }
  .land-nb { fill: var(--ui-color-surface-sunken); stroke: var(--ui-color-border); stroke-width: 0.5; }
  .pt-big { fill-opacity: 1; stroke: var(--ui-color-surface); stroke-width: 0.9; }
  .pt-small { fill-opacity: 0.78; stroke: var(--ui-color-surface); stroke-width: 0.3; }

  .vn-places { font-size: var(--ui-text-xs); color: var(--ui-color-ink-soft); }
  .vn-places summary { cursor: pointer; padding: 0.2rem 0; color: var(--ui-color-ink-muted); }
  .vn-places summary:hover { color: var(--ui-color-ink); }
  .vn-place-list {
    margin: 0.35rem 0 0;
    padding-inline-start: 1rem;
    max-block-size: 10rem;
    overflow-y: auto;
    display: grid;
    gap: 0.15rem;
    line-height: 1.4;
  }

  .vn-table-section { display: grid; gap: var(--ui-space-sm); }
  .section-head { display: flex; align-items: baseline; gap: var(--ui-space-sm); }
  .section-head h2 { margin: 0; font-size: var(--ui-text-lg); }

  .table-wrapper {
    overflow-x: auto;
    max-inline-size: 100%;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    container: vn-table / inline-size;
  }
  .vn-table { inline-size: 100%; border-collapse: separate; border-spacing: 0; font-size: var(--ui-text-sm); }
  .vn-table thead th {
    background: var(--ui-color-surface-sunken);
    text-align: start;
    padding: 0.55rem 0.7rem;
    border-block-end: 1px solid var(--ui-color-border);
    font-weight: 600;
    white-space: nowrap;
  }
  .vn-table tbody th,
  .vn-table tbody td {
    padding: 0.5rem 0.7rem;
    border-block-end: 1px solid var(--ui-color-border);
    vertical-align: middle;
    line-height: 1.5;
  }
  .vn-table tbody tr:last-child td,
  .vn-table tbody tr:last-child th { border-block-end: 0; }
  .char-cell { text-align: center; background: var(--ui-color-surface); }
  .cell-reading { white-space: nowrap; }
  .cell-side { white-space: nowrap; color: var(--ui-color-ink-soft); font-size: var(--ui-text-xs); }
  .num-col { text-align: end; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .cite { color: var(--ui-color-ink-muted); font-size: var(--ui-text-xs); }

  @container vn-table (width < 640px) {
    .vn-table, .vn-table thead, .vn-table tbody, .vn-table tr, .vn-table th, .vn-table td { display: block; }
    .vn-table thead { display: none; }
    .vn-table tbody tr { padding: var(--ui-space-xs) var(--ui-space-sm); border-block-end: 1px solid var(--ui-color-border); }
    .vn-table tbody th, .vn-table tbody td { padding: 0.2rem 0; border-block-end: 0; text-align: start; }
    .cell-reading::before { content: var(--l-reading) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-side::before { content: var(--l-side) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-dist::before { content: var(--l-dist) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-comm::before { content: var(--l-comm) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
    .cell-ex::before { content: var(--l-ex) ': '; font-weight: 600; color: var(--ui-color-ink-muted); }
  }

  .sources-box {
    padding: var(--ui-space-md);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface-sunken);
  }
  .exception-note { margin: 0.35rem 0 0; font-size: var(--ui-text-xs); color: var(--ui-color-ink); line-height: 1.6; }
  .sources-text { margin: 0.35rem 0 0; font-size: var(--ui-text-xs); color: var(--ui-color-ink-soft); line-height: 1.6; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
</style>
