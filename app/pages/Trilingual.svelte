<script>
  import Wiki from '../ui/Wiki.svelte'
  import {
    TRILINGUAL_ENTRIES,
    TRILINGUAL_FILTERS,
    filterTrilingual,
    trilingualCounts,
  } from '../../src/trilingual.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'

  /** @typedef {import('../../src/trilingual.js').TrilingualFilter} TrilingualFilter */

  const query = $derived(route.q)
  /** @type {TrilingualFilter} */
  let activeFilter = $state('all')

  const counts = trilingualCounts(TRILINGUAL_ENTRIES)
  const isZh = $derived(i18n.locale.startsWith('zh'))
  const filtered = $derived(filterTrilingual(TRILINGUAL_ENTRIES, { filter: activeFilter, query }))

  /** @param {'en' | 'zh'} edition @param {string} word */
  function wiktUrl(edition, word) {
    const encoded = encodeURIComponent(word)
    return edition === 'zh'
      ? `https://zh.wiktionary.org/wiki/${encoded}`
      : `https://en.wiktionary.org/wiki/${encoded}#Zhuang`
  }

  /** @param {string} kind */
  function dialectLabel(kind) {
    if (kind === 'old') return t('trilingual.dialect.old')
    if (kind === 'north') return t('trilingual.dialect.north')
    if (kind === 'south') return t('trilingual.dialect.south')
    return t('trilingual.dialect.jing')
  }

  const SOURCE_KEYS = /** @type {const} */ (['sanqianzi', 'pinghua', 'vietnamese', 'wiktionary', 'surveys'])
</script>

<div class="trilingual-page">
  <header class="page-head">
    <div class="title-row">
      <div class="title-main">
        <h1>{t('trilingual.title')}</h1>
        <span class="ui-count count-pill">{filtered.length} / {TRILINGUAL_ENTRIES.length}</span>
      </div>
      <div class="title-actions">
        <Wiki />
      </div>
    </div>
    <p class="intro">{t('trilingual.intro')}</p>

    <div class="controls">
      <div class="ui-chip-row filter-chips" role="group" aria-label={t('trilingual.filterLabel')}>
        {#each TRILINGUAL_FILTERS as f (f)}
          <button
            type="button"
            class="ui-chip"
            aria-pressed={activeFilter === f}
            onclick={() => { activeFilter = f }}
          >{t(`trilingual.filter.${f}`)} <span class="ui-count">{counts[f]}</span></button>
        {/each}
      </div>

      <div class="toolbar">
        <input
          class="ui-input search-input"
          type="search"
          data-primary
          value={query}
          oninput={e => setQuery(e.currentTarget.value)}
          placeholder={t('trilingual.searchPlaceholder')}
          aria-label={t('trilingual.searchPlaceholder')}
        />
      </div>
    </div>
  </header>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    tabindex="0"
    role="region"
    aria-labelledby="trilingual-caption"
    class="table-wrapper"
    style={`--l-pinghua:${JSON.stringify(t('trilingual.col.pinghua'))};--l-vi:${JSON.stringify(t('trilingual.col.vi'))};--l-zhuang:${JSON.stringify(t('trilingual.col.zhuang'))};--l-surveys:${JSON.stringify(t('trilingual.col.surveys'))}`}
  >
    <table>
      <caption id="trilingual-caption" class="sr-only">{t('trilingual.title')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('trilingual.col.char')}</th>
          <th scope="col">{t('trilingual.col.pinghua')}</th>
          <th scope="col">{t('trilingual.col.vi')}</th>
          <th scope="col">{t('trilingual.col.zhuang')}</th>
          <th scope="col">{t('trilingual.col.surveys')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filtered as entry (`${entry.index}-${entry.char}`)}
          <tr>
            <th scope="row" class="char-cell">
              <div class="char-head">
                <span class="idx">#{entry.index}</span>
                <button
                  type="button"
                  class="char-btn"
                  class:active={route.c === entry.char}
                  lang="zh-Hant"
                  onclick={() => choose(entry.char)}
                >{entry.char}</button>
                <span class="gloss">{entry.en}</span>
                {#if entry.vi.rhyme}
                  <span class="rhyme-tag" title={t('trilingual.rhymeTitle')}>{entry.vi.rhyme}</span>
                {/if}
              </div>
            </th>

            <td class="ph-cell" data-col="pinghua">
              <div class="rd-list">
                {#each entry.pinghua.readings as rd (rd)}
                  <span class="ipa-pill" lang="und-fonipa">{rd}</span>
                {/each}
              </div>
              {#if entry.pinghua.derived}
                <span class="derived-tag">{t('trilingual.pinghuaDerived')}</span>
              {/if}
            </td>

            <td class="vi-cell" data-col="vi">
              <div class="vi-line">
                <span class="sub-label">{t('trilingual.svLabel')}</span>
                <strong lang="vi">{entry.vi.sv}</strong>
                <span class="ipa" lang="und-fonipa">/{entry.vi.svIpa}/</span>
              </div>
              <div class="vi-line">
                <span class="sub-label">{t('trilingual.nomLabel')}</span>
                <strong class="vi-vern" lang="vi">{entry.vi.word}</strong>
                {#if entry.vi.nom?.length}
                  <span class="glyph-row" lang="vi-Hani">
                    {#each entry.vi.nom as ch (ch)}
                      <button type="button" class="mini-char" onclick={() => choose(ch)}>{ch}</button>
                    {/each}
                  </span>
                {/if}
              </div>
              <div class="ipa-pair" lang="und-fonipa">
                <span title={t('trilingual.hanoi')}>{t('trilingual.hanoiShort')} /{entry.vi.ipaHanoi}/</span>
                {#if entry.vi.ipaSaigon && entry.vi.ipaSaigon !== entry.vi.ipaHanoi}
                  <span class="sep">·</span>
                  <span title={t('trilingual.saigon')}>{t('trilingual.saigonShort')} /{entry.vi.ipaSaigon}/</span>
                {/if}
              </div>
              {#if entry.vi.noteKey}
                <p class="cell-note">{t(entry.vi.noteKey)}</p>
              {/if}
              {#if entry.vi.dialects?.length}
                <ul class="sub-list">
                  {#each entry.vi.dialects as d (`${d.kind}-${d.reading}`)}
                    <li>
                      <span class="tag tag-vi">{dialectLabel(d.kind)}</span>
                      <span class="sub-val" lang="vi">{d.reading}</span>
                      {#if d.source}<span class="sub-src">{d.source}</span>{/if}
                    </li>
                  {/each}
                </ul>
              {/if}
            </td>

            <td class="za-cell" data-col="zhuang" data-empty={!entry.zhuang.length ? 'true' : undefined}>
              {#if entry.zhuang.length}
                <div class="za-stack">
                  {#each entry.zhuang as z (`${z.word}-${z.senseEn ?? ''}`)}
                    <div class="za-item">
                      <div class="za-head">
                        <strong lang="za">{z.word}</strong>
                        <span class="ipa" lang="und-fonipa">/{z.ipa}/</span>
                        {#if z.forms?.length}
                          <span class="glyph-row" lang="za-Hani">
                            {#each z.forms as f (f)}
                              {#if [...f].length === 1}
                                <button type="button" class="mini-char" onclick={() => choose(f)}>{f}</button>
                              {:else}
                                <span class="ids-form">{f}</span>
                              {/if}
                            {/each}
                          </span>
                        {/if}
                      </div>
                      {#if entry.zhuang.length > 1 || z.multiWord || z.dialectal}
                        <div class="za-sense">
                          <span>{isZh ? (z.senseZh ?? z.senseEn) : (z.senseEn ?? z.senseZh)}</span>
                          {#if z.multiWord}<span class="tag">{t('trilingual.multiWord')}</span>{/if}
                        </div>
                      {/if}
                      <span class="wikt-badge" title={t('trilingual.wiktBadgeTitle')}>
                        <a href={wiktUrl(z.wiktEdition, z.word)} target="_blank" rel="noopener noreferrer">{z.wiktEdition === 'zh' ? 'zh.wiktionary' : 'en.wiktionary'}</a>
                        ·
                        <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>
                      </span>
                    </div>
                  {/each}
                </div>
              {:else}
                <span class="dash" aria-label={t('trilingual.unattested')}>—</span>
              {/if}
            </td>

            <td class="survey-cell" data-col="surveys" data-empty={!entry.surveys?.length ? 'true' : undefined}>
              {#if entry.surveys?.length}
                <ul class="sub-list">
                  {#each entry.surveys as s (`${s.group}-${s.place}-${s.reading}`)}
                    <li>
                      <span class="tag" data-g={s.group}>{s.place}</span>
                      <span class="sub-val" lang="und-fonipa">{s.reading}</span>
                      {#if s.forms?.length}
                        <span class="glyph-inline" lang="za-Hani">{s.forms.join(' ')}</span>
                      {/if}
                      <span class="sub-src">{s.source}</span>
                    </li>
                  {/each}
                </ul>
              {:else}
                <span class="dash" aria-label={t('trilingual.unattested')}>—</span>
              {/if}
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="5" class="empty-msg">{t('trilingual.empty')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <section class="sources-box" aria-labelledby="trilingual-sources">
    <h2 id="trilingual-sources" class="ui-section-title">{t('trilingual.sourcesHeading')}</h2>
    <ul class="sources-list">
      {#each SOURCE_KEYS as key (key)}
        <li>
          <span class="src-label">{t(`trilingual.source.${key}`)}</span>
          <span class="src-text">{t(`trilingual.sourceDesc.${key}`)}</span>
        </li>
      {/each}
    </ul>
  </section>
</div>

<style>
  .trilingual-page {
    --tag-za-fg: #136f45; --tag-za-bg: #eaf7f0; --tag-za-bd: #b7e2cb;
    --tag-by-fg: #344ec9; --tag-by-bg: #eef2ff; --tag-by-bd: #c7d2fe;
    --tag-ty-fg: #8c3f14; --tag-ty-bg: #fff3eb; --tag-ty-bd: #f5cfb8;
    --tag-ot-fg: #6d3492; --tag-ot-bg: #f5ebfc; --tag-ot-bd: #dfc3f2;
    --wikt-fg: #7a4b00; --wikt-bg: #fff8e6; --wikt-bd: #ebd08c;
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-md);
  }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .trilingual-page {
      --tag-za-fg: #7ce0b0; --tag-za-bg: rgba(25, 135, 84, 0.2); --tag-za-bd: rgba(124, 224, 176, 0.36);
      --tag-by-fg: #a5b8ff; --tag-by-bg: rgba(92, 124, 250, 0.16); --tag-by-bd: rgba(145, 167, 255, 0.36);
      --tag-ty-fg: #ffb185; --tag-ty-bg: rgba(232, 89, 12, 0.18); --tag-ty-bd: rgba(255, 177, 133, 0.36);
      --tag-ot-fg: #d7a6ff; --tag-ot-bg: rgba(147, 51, 234, 0.18); --tag-ot-bd: rgba(215, 166, 255, 0.36);
      --wikt-fg: #f3c96b; --wikt-bg: rgba(217, 155, 24, 0.16); --wikt-bd: rgba(243, 201, 107, 0.34);
    }
  }
  :global(:root[data-theme='dark']) .trilingual-page {
    --tag-za-fg: #7ce0b0; --tag-za-bg: rgba(25, 135, 84, 0.2); --tag-za-bd: rgba(124, 224, 176, 0.36);
    --tag-by-fg: #a5b8ff; --tag-by-bg: rgba(92, 124, 250, 0.16); --tag-by-bd: rgba(145, 167, 255, 0.36);
    --tag-ty-fg: #ffb185; --tag-ty-bg: rgba(232, 89, 12, 0.18); --tag-ty-bd: rgba(255, 177, 133, 0.36);
    --tag-ot-fg: #d7a6ff; --tag-ot-bg: rgba(147, 51, 234, 0.18); --tag-ot-bd: rgba(215, 166, 255, 0.36);
    --wikt-fg: #f3c96b; --wikt-bg: rgba(217, 155, 24, 0.16); --wikt-bd: rgba(243, 201, 107, 0.34);
  }

  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0;
  }
  .page-head { display: grid; gap: 8px; }
  .title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
  .title-main { display: flex; align-items: baseline; gap: 10px; flex: 1 1 auto; min-width: 0; }
  .title-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
  h1 { margin: 0; font-size: var(--ui-text-xl, 1.35rem); line-height: 1.25; }
  .count-pill { margin-inline-start: auto; white-space: nowrap; flex-shrink: 0; font-variant-numeric: tabular-nums; }
  .intro { margin: 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); max-width: 78ch; }
  .controls { display: grid; gap: 8px; }
  .filter-chips { gap: 6px; }
  .filter-chips .ui-chip { min-block-size: 28px; }
  .filter-chips .ui-chip[aria-pressed='true'] { border-color: var(--ui-color-accent); box-shadow: inset 0 0 0 1px var(--ui-color-accent); }
  .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
  .search-input { width: 280px; }

  .table-wrapper {
    overflow-x: auto;
    max-inline-size: 100%;
    container: trilingual-table / inline-size;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
  }
  .table-wrapper:focus-visible { outline: 2px solid var(--ui-color-accent); outline-offset: -2px; }
  table { border-collapse: separate; border-spacing: 0; width: 100%; font-size: var(--ui-text-sm); }
  thead { position: sticky; inset-block-start: 0; z-index: 2; }
  thead th {
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    border-bottom: 2px solid var(--ui-color-border);
    padding: 8px 10px;
    text-align: left;
    font-size: var(--ui-text-xs);
    font-weight: 600;
    white-space: nowrap;
  }
  tbody th, tbody td {
    border-bottom: 1px solid var(--ui-color-border);
    padding: 8px 10px;
    vertical-align: top;
    background: var(--ui-color-surface);
  }
  tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }
  tbody tr:hover th, tbody tr:hover td { background: var(--ui-color-canvas); }

  .char-cell { position: sticky; inset-inline-start: 0; z-index: 1; min-width: 70px; text-align: left; font-weight: 400; }
  .char-head { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
  .idx { font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); font-variant-numeric: tabular-nums; }
  .char-btn {
    border: 1px solid transparent; border-radius: 4px; background: transparent; color: var(--ui-color-ink);
    font-family: var(--ui-font-script); font-size: 1.5rem; line-height: 1.15; font-weight: 600; padding: 1px 4px; cursor: pointer;
  }
  .char-btn:hover, .char-btn.active { border-color: var(--ui-color-accent); background: var(--ui-color-canvas); }
  .gloss { font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); line-height: 1.3; }
  .rhyme-tag {
    display: inline-block; margin-top: 2px; padding: 0 5px; border-radius: 3px;
    font-size: 0.68rem; font-weight: 600;
    color: var(--tag-by-fg); background: var(--tag-by-bg); border: 1px solid var(--tag-by-bd);
  }

  .ph-cell { min-width: 76px; }
  .rd-list { display: flex; flex-wrap: wrap; gap: 4px; }
  .ipa-pill {
    display: inline-block; padding: 1px 6px; border-radius: 4px;
    background: var(--ui-color-canvas); border: 1px solid var(--ui-color-border);
    font-family: var(--ui-font-mono, ui-monospace, monospace); font-size: var(--ui-text-xs);
  }
  .derived-tag {
    display: inline-block; margin-top: 4px; padding: 0 5px; border-radius: 3px;
    font-size: 0.68rem; color: var(--wikt-fg); background: var(--wikt-bg); border: 1px solid var(--wikt-bd);
  }

  .vi-cell { min-width: 160px; }
  .vi-line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 6px; line-height: 1.45; }
  .sub-label { font-size: 0.68rem; color: var(--ui-color-ink-muted); min-width: 2.2em; }
  .vi-vern { color: var(--ui-color-ink); }
  .ipa { font-family: var(--ui-font-mono, ui-monospace, monospace); font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .ipa-pair { font-family: var(--ui-font-mono, ui-monospace, monospace); font-size: 0.72rem; color: var(--ui-color-ink-muted); margin-top: 2px; }
  .sep { margin-inline: 4px; opacity: 0.5; }
  .cell-note { margin: 4px 0 0; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); line-height: 1.35; }

  .glyph-row { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px; }
  .mini-char {
    border: 1px solid var(--ui-color-border); border-radius: 3px; background: var(--ui-color-canvas);
    color: var(--ui-color-ink); font-family: var(--ui-font-script); font-size: 1.05rem; line-height: 1.15;
    padding: 0 4px; cursor: pointer;
  }
  .mini-char:hover { border-color: var(--ui-color-accent); }
  .ids-form { font-family: var(--ui-font-script); font-size: 0.85rem; color: var(--ui-color-ink-muted); padding: 0 3px; }
  .glyph-inline { font-family: var(--ui-font-script); font-size: 0.92rem; color: var(--ui-color-ink); margin-inline-start: 4px; }

  .za-cell { min-width: 156px; }
  .za-stack { display: grid; gap: 6px; }
  .za-item { display: grid; gap: 2px; }
  .za-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 6px; line-height: 1.4; }
  .za-sense { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); }
  .wikt-badge {
    justify-self: start; display: inline-flex; flex-wrap: wrap; align-items: center; gap: 3px;
    padding: 1px 6px; border-radius: 3px;
    font-size: 0.66rem; font-weight: 600; letter-spacing: 0.01em;
    color: var(--wikt-fg); background: var(--wikt-bg); border: 1px solid var(--wikt-bd);
  }
  .wikt-badge a { color: inherit; text-decoration: underline; text-underline-offset: 2px; }

  .survey-cell { min-width: 160px; }
  .sub-list { margin: 4px 0 0; padding: 0; list-style: none; display: grid; gap: 4px; font-size: var(--ui-text-xs); line-height: 1.4; }
  .survey-cell .sub-list { margin-top: 0; }
  .sub-list li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 5px; }
  .tag {
    display: inline-block; padding: 0 5px; border-radius: 3px; font-size: 0.68rem; font-weight: 600;
    border: 1px solid var(--ui-color-border); background: var(--ui-color-canvas); color: var(--ui-color-ink-muted);
  }
  .tag-vi { color: var(--tag-by-fg); background: var(--tag-by-bg); border-color: var(--tag-by-bd); }
  .tag[data-g='zhuang-survey'] { color: var(--tag-za-fg); background: var(--tag-za-bg); border-color: var(--tag-za-bd); }
  .tag[data-g='bouyei'] { color: var(--tag-by-fg); background: var(--tag-by-bg); border-color: var(--tag-by-bd); }
  .tag[data-g='tay'] { color: var(--tag-ty-fg); background: var(--tag-ty-bg); border-color: var(--tag-ty-bd); }
  .tag[data-g='nung'], .tag[data-g='caolan'], .tag[data-g='giay'] { color: var(--tag-ot-fg); background: var(--tag-ot-bg); border-color: var(--tag-ot-bd); }
  .sub-val { font-weight: 600; color: var(--ui-color-ink); }
  .sub-src { font-size: 0.68rem; color: var(--ui-color-ink-muted); }
  .dash { color: var(--ui-color-ink-muted); opacity: 0.45; }
  .empty-msg { text-align: center; padding: var(--ui-space-xl); color: var(--ui-color-ink-muted); }

  .sources-box { display: grid; gap: 6px; padding-top: var(--ui-space-xs); }
  .sources-box h2 { margin: 0; }
  .sources-list { margin: 0; padding-inline-start: 18px; display: grid; gap: 4px; font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); line-height: 1.5; }
  .src-label { font-weight: 600; color: var(--ui-color-ink); margin-inline-end: 6px; }

  @container trilingual-table (width < 620px) {
    table, thead, tbody, tr, th, td { display: block; }
    thead { display: none; }
    tbody tr { border-bottom: 2px solid var(--ui-color-border); padding-bottom: 6px; }
    .char-cell {
      position: sticky; inset-block-start: 0; z-index: 2; min-width: 0;
      background: var(--ui-color-canvas); border-bottom: 1px solid var(--ui-color-border); padding: 6px 10px;
    }
    .char-head { flex-direction: row; flex-wrap: wrap; align-items: baseline; gap: 6px 8px; }
    .ph-cell, .vi-cell, .za-cell, .survey-cell { min-width: 0; border-bottom: 0; padding: 6px 10px; overflow-wrap: anywhere; }
    .za-cell[data-empty='true'], .survey-cell[data-empty='true'] { display: none; }
    .ph-cell::before { content: var(--l-pinghua); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 3px; }
    .vi-cell::before { content: var(--l-vi); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 3px; }
    .za-cell::before { content: var(--l-zhuang); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 3px; }
    .survey-cell::before { content: var(--l-surveys); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 3px; }
  }

  @media (max-width: 680px) {
    .trilingual-page { gap: var(--ui-space-sm); }
    .page-head { gap: 6px; }
    .title-main { flex: 1 1 100%; }
    .toolbar { display: grid; grid-template-columns: 1fr; gap: 6px; }
    .search-input { width: 100%; min-width: 0; }
    .table-wrapper { overflow: visible; border: 0; border-radius: 0; background: transparent; }
    .table-wrapper tbody tr {
      border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md);
      background: var(--ui-color-surface); margin-block-end: 10px; padding-bottom: 4px;
    }
    .table-wrapper tbody tr:last-child { margin-block-end: 0; }
    .table-wrapper .char-cell { position: static; border-radius: calc(var(--ui-radius-md) - 1px) calc(var(--ui-radius-md) - 1px) 0 0; }
  }
</style>
