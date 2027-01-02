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

  /** Circled rhyme numbers ①–⑳ matching the original 《三千字》 layout. */
  const CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'
  const rhymeNumber = (() => {
    /** @type {Map<string, string>} */
    const map = new Map()
    let n = 0
    for (const entry of TRILINGUAL_ENTRIES) {
      const r = entry.vi.rhyme
      if (r && !map.has(r)) {
        map.set(r, CIRCLED[n] ?? `(${n + 1})`)
        n++
      }
    }
    return map
  })()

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
    style={`--l-sv:${JSON.stringify(t('trilingual.svLabel'))};--l-pinghua:${JSON.stringify(t('trilingual.col.pinghua'))};--l-vi:${JSON.stringify(t('trilingual.col.vi'))};--l-zhuang:${JSON.stringify(t('trilingual.col.zhuang'))};--l-surveys:${JSON.stringify(t('trilingual.col.surveys'))}`}
  >
    <table>
      <caption id="trilingual-caption" class="sr-only">{t('trilingual.title')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('trilingual.col.char')}</th>
          <th scope="col" class="kv">{t('trilingual.svLabel')}</th>
          <th scope="col">{t('trilingual.col.pinghua')}</th>
          <th scope="col" class="sep-col kv">{t('trilingual.nomLabel')}</th>
          <th scope="col" class="kv">{t('trilingual.col.vi')}</th>
          <th scope="col" class="sep-col kz">{t('trilingual.col.zhuang')}</th>
          <th scope="col" class="sep-col kz">{t('trilingual.col.surveys')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filtered as entry (`${entry.index}-${entry.char}`)}
          <tr class:couplet-end={entry.index % 2 === 0}>
            <th scope="row" class="char-cell">
              <div class="char-head">
                <button
                  type="button"
                  class="char-btn"
                  class:active={route.c === entry.char}
                  lang="zh-Hant"
                  onclick={() => choose(entry.char)}
                >{entry.char}</button>
                <span class="gloss">{entry.en}</span>
              </div>
            </th>

            <td class="sv-cell" data-col="sv">
              <strong class="reading-main" lang="vi">{entry.vi.sv}</strong>
              <small class="ipa" lang="und-fonipa">/{entry.vi.svIpa}/</small>
            </td>

            <td class="ph-cell" data-col="pinghua">
              <div class="rd-list">
                {#each entry.pinghua.readings as rd (rd)}
                  <strong class="reading-main" lang="und-fonipa">{rd}</strong>
                {/each}
              </div>
              {#if entry.pinghua.derived}
                <small class="derived-tag">{t('trilingual.pinghuaDerived')}</small>
              {/if}
            </td>

            <td class="nom-cell sep-col" data-col="nom">
              {#if entry.vi.nom?.length}
                <div class="glyph-row" lang="vi-Hani">
                  {#each entry.vi.nom as ch (ch)}
                    <button type="button" class="big-glyph" onclick={() => choose(ch)}>{ch}</button>
                  {/each}
                </div>
              {:else}
                <span class="dash" aria-label={t('trilingual.unattested')}>—</span>
              {/if}
            </td>

            <td class="vi-cell" data-col="vi">
              <div class="vi-head">
                <strong class="reading-main" lang="vi">{entry.vi.word}</strong>
                {#if entry.vi.rhyme}
                  <em class="rhyme-mark" title={`${t('trilingual.rhymeTitle')}: ${entry.vi.rhyme}`}>{rhymeNumber.get(entry.vi.rhyme) ?? entry.vi.rhyme}</em>
                {/if}
              </div>
              <small class="ipa-pair" lang="und-fonipa">
                <span title={t('trilingual.hanoi')}>{t('trilingual.hanoiShort')} /{entry.vi.ipaHanoi}/</span>
                {#if entry.vi.ipaSaigon && entry.vi.ipaSaigon !== entry.vi.ipaHanoi}
                  <span class="dot-sep">·</span>
                  <span title={t('trilingual.saigon')}>{t('trilingual.saigonShort')} /{entry.vi.ipaSaigon}/</span>
                {/if}
              </small>
              {#if entry.vi.noteKey}
                <p class="cell-note">{t(entry.vi.noteKey)}</p>
              {/if}
              {#if entry.vi.dialects?.length}
                <ul class="sub-list">
                  {#each entry.vi.dialects as d (`${d.kind}-${d.reading}`)}
                    <li>
                      <span class="sub-kind kv">{dialectLabel(d.kind)}</span>
                      <span class="sub-val" lang="vi">{d.reading}</span>
                      {#if d.source}<span class="sub-src">{d.source}</span>{/if}
                    </li>
                  {/each}
                </ul>
              {/if}
            </td>

            <td class="za-cell sep-col" data-col="zhuang" data-empty={!entry.zhuang.length ? 'true' : undefined}>
              {#if entry.zhuang.length}
                <div class="za-stack">
                  {#each entry.zhuang as z (`${z.word}-${z.senseEn ?? ''}`)}
                    <div class="za-item">
                      <div class="za-head">
                        {#if z.forms?.length}
                          <span class="glyph-row" lang="za-Hani">
                            {#each z.forms as f (f)}
                              {#if [...f].length === 1}
                                <button type="button" class="mid-glyph" onclick={() => choose(f)}>{f}</button>
                              {:else}
                                <span class="ids-form">{f}</span>
                              {/if}
                            {/each}
                          </span>
                        {/if}
                        <strong class="reading-main" lang="za">{z.word}</strong>
                        <small class="ipa" lang="und-fonipa">/{z.ipa}/</small>
                      </div>
                      {#if entry.zhuang.length > 1 || z.multiWord || z.dialectal}
                        <div class="za-sense">
                          <span>{isZh ? (z.senseZh ?? z.senseEn) : (z.senseEn ?? z.senseZh)}</span>
                          {#if z.multiWord}<span class="sub-src">({t('trilingual.multiWord')})</span>{/if}
                        </div>
                      {/if}
                      <span class="wikt-cite" title={t('trilingual.wiktBadgeTitle')}>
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

            <td class="survey-cell sep-col" data-col="surveys" data-empty={!entry.surveys?.length ? 'true' : undefined}>
              {#if entry.surveys?.length}
                <ul class="sub-list">
                  {#each entry.surveys as s (`${s.group}-${s.place}-${s.reading}`)}
                    <li>
                      <span class="sub-kind kz">{s.place}</span>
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
            <td colspan="7" class="empty-msg">{t('trilingual.empty')}</td>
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
  /* Restores the 7-column horizontal 《三千字》 layout (tri-trial/trial4) using han-input's native design tokens. */
  .trilingual-page {
    --tri-bg: var(--ui-color-canvas);
    --tri-paper: var(--ui-color-surface);
    --tri-ink: var(--ui-color-ink);
    --tri-muted: var(--ui-color-ink-muted);
    --tri-line: var(--ui-color-border);
    --tri-vi: light-dark(#9a3324, #f08a7a);
    --tri-zhg: light-dark(#1f6157, #68cfc1);
    --tri-serif: 'Source Han Serif SC', 'Noto Serif CJK TC', 'MingLiU', 'Songti SC', var(--ui-font-script, 'Han Ext', serif), serif;
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-md);
  }

  .sr-only {
    position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
    overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0;
  }
  .page-head { display: grid; gap: 8px; }
  .title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
  .title-main { display: flex; align-items: baseline; gap: 10px; flex: 1 1 auto; min-width: 0; }
  .title-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
  h1 { margin: 0; font-family: var(--tri-serif); font-size: 1.45rem; font-weight: 700; line-height: 1.25; }
  .count-pill { margin-inline-start: auto; white-space: nowrap; flex-shrink: 0; font-variant-numeric: tabular-nums; }
  .intro { margin: 0; font-size: var(--ui-text-sm); color: var(--tri-muted); max-width: 78ch; }
  .controls { display: grid; gap: 8px; }
  .filter-chips { gap: 6px; }
  .filter-chips .ui-chip { min-block-size: 28px; }
  .filter-chips .ui-chip[aria-pressed='true'] { border-color: var(--tri-vi); box-shadow: inset 0 0 0 1px var(--tri-vi); }
  .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; }
  .search-input { width: 280px; }

  .table-wrapper {
    overflow-x: auto;
    max-inline-size: 100%;
    container: trilingual-table / inline-size;
    border: 1px solid var(--tri-line);
    border-radius: 4px;
    background: var(--tri-paper);
    color: var(--tri-ink);
  }
  .table-wrapper:focus-visible { outline: 2px solid var(--tri-vi); outline-offset: -2px; }
  table { border-collapse: collapse; width: 100%; font-size: 13.5px; background: var(--tri-paper); color: var(--tri-ink); }
  thead { position: sticky; inset-block-start: 0; z-index: 2; }
  thead th {
    background: var(--tri-bg);
    color: var(--tri-muted);
    border-bottom: 1px solid var(--tri-line);
    padding: 7px 7px;
    text-align: left;
    font-size: 12px;
    font-weight: 600;
    line-height: 1.25;
    white-space: normal;
  }
  thead th.kv { color: var(--tri-vi); font-weight: 700; }
  thead th.kz { color: var(--tri-zhg); font-weight: 700; }

  tbody th, tbody td {
    border-top: 1px solid var(--tri-line);
    padding: 7px 7px;
    vertical-align: middle;
    background: var(--tri-paper);
  }
  tbody tr:first-child th, tbody tr:first-child td { border-top: 0; }
  /* Thick horizontal rule every 2 rows for 4-character couplets of 《三千字》. */
  tbody tr.couplet-end th, tbody tr.couplet-end td { border-bottom: 2.5px solid var(--tri-muted); }
  tbody tr:last-child th, tbody tr:last-child td { border-bottom: 0; }
  tbody tr:hover th, tbody tr:hover td { background: var(--tri-bg); }

  .sep-col { border-left: 1px solid var(--tri-line); }
  .kv { color: var(--tri-vi); }
  .kz { color: var(--tri-zhg); }

  .char-cell { position: sticky; inset-inline-start: 0; z-index: 1; width: 52px; min-width: 52px; text-align: left; font-weight: 400; }
  .char-head { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
  .char-btn {
    border: 1px solid transparent; border-radius: 4px; background: transparent; color: var(--tri-ink);
    font-family: var(--tri-serif); font-size: 1.9rem; line-height: 1.08; font-weight: 400; padding: 0 2px; cursor: pointer;
  }
  .char-btn:hover, .char-btn.active { border-color: var(--tri-vi); background: var(--tri-bg); }
  .gloss { font-size: 10.5px; color: var(--tri-muted); line-height: 1.2; }

  .reading-main { font-family: 'Charis SIL', 'Charis', Georgia, serif; font-size: 14.5px; font-weight: 600; color: var(--tri-ink); line-height: 1.28; }
  .sv-cell, .ph-cell { min-width: 54px; white-space: nowrap; }
  .sv-cell .reading-main { display: block; }
  .rd-list { display: flex; flex-direction: column; gap: 2px; }
  .derived-tag { display: block; font-size: 10.5px; color: var(--tri-muted); margin-top: 2px; }

  .nom-cell { min-width: 52px; }
  .glyph-row { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 3px; }
  .big-glyph {
    border: 1px solid transparent; border-radius: 4px; background: transparent; color: var(--tri-ink);
    font-family: var(--tri-serif); font-size: 1.55rem; line-height: 1.12; font-weight: 400; padding: 0 2px; cursor: pointer;
  }
  .big-glyph:hover { border-color: var(--tri-vi); background: var(--tri-bg); }
  .mid-glyph {
    border: 1px solid transparent; border-radius: 4px; background: transparent; color: var(--tri-ink);
    font-family: var(--tri-serif); font-size: 1.35rem; line-height: 1.12; font-weight: 400; padding: 0 2px; cursor: pointer;
  }
  .mid-glyph:hover { border-color: var(--tri-zhg); background: var(--tri-bg); }
  .ids-form { font-family: var(--tri-serif); font-size: 0.9rem; color: var(--tri-muted); }
  .glyph-inline { font-family: var(--tri-serif); font-size: 1rem; color: var(--tri-ink); margin-inline-start: 3px; }

  .vi-cell { min-width: 120px; }
  .vi-head { display: flex; align-items: baseline; gap: 4px; }
  .rhyme-mark { font-style: normal; font-weight: 700; font-size: 14px; color: var(--tri-vi); line-height: 1; }
  .ipa, .ipa-pair { display: block; font-family: 'Charis SIL', 'Charis', ui-monospace, monospace; font-size: 11.5px; color: var(--tri-muted); line-height: 1.3; }
  .dot-sep { margin-inline: 3px; opacity: 0.6; }
  .cell-note { margin: 3px 0 0; font-size: 11px; color: var(--tri-muted); line-height: 1.3; }

  .za-cell { min-width: 135px; }
  .za-stack { display: grid; gap: 5px; }
  .za-item { display: grid; gap: 2px; }
  .za-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 6px; }
  .za-sense { font-size: 11.5px; color: var(--tri-muted); }
  .wikt-cite { font-size: 10.5px; color: var(--tri-muted); }
  .wikt-cite a { color: inherit; text-decoration: underline dotted; text-underline-offset: 2px; }

  .survey-cell { min-width: 110px; }
  .sub-list { margin: 4px 0 0; padding: 0; list-style: none; display: grid; gap: 3px; font-size: 12.5px; line-height: 1.4; }
  .survey-cell .sub-list { margin-top: 0; }
  .sub-list li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px 6px; }
  .sub-kind { font-size: 11.5px; font-weight: 700; }
  .sub-val { font-family: 'Charis SIL', 'Charis', Georgia, serif; font-weight: 600; color: var(--tri-ink); }
  .sub-src { font-size: 11px; color: var(--tri-muted); }
  .dash { color: var(--tri-muted); opacity: 0.45; }
  .empty-msg { text-align: center; padding: var(--ui-space-xl); color: var(--tri-muted); }

  .sources-box { display: grid; gap: 6px; padding-top: var(--ui-space-xs); }
  .sources-box h2 { margin: 0; }
  .sources-list { margin: 0; padding-inline-start: 18px; display: grid; gap: 4px; font-size: 12.5px; color: var(--tri-muted); line-height: 1.55; }
  .src-label { font-weight: 600; color: var(--tri-ink); margin-inline-end: 6px; }

  @container trilingual-table (width < 560px) {
    table, thead, tbody, tr, th, td { display: block; }
    thead { display: none; }
    tbody tr { border-bottom: 2px solid var(--tri-line); padding-bottom: 6px; }
    tbody tr.couplet-end { border-bottom: 3px solid var(--tri-muted); }
    tbody th, tbody td, tbody tr.couplet-end th, tbody tr.couplet-end td { border-top: 0; border-left: 0; border-bottom: 0; }
    .char-cell {
      position: sticky; inset-block-start: 0; z-index: 2; min-width: 0;
      background: var(--tri-bg); border-bottom: 1px solid var(--tri-line); padding: 6px 10px;
    }
    .char-head { flex-direction: row; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; }
    .sv-cell, .ph-cell, .nom-cell, .vi-cell, .za-cell, .survey-cell { min-width: 0; padding: 5px 10px; overflow-wrap: anywhere; white-space: normal; }
    .za-cell[data-empty='true'], .survey-cell[data-empty='true'] { display: none; }
    .sv-cell::before { content: var(--l-sv); font-weight: 700; font-size: 11px; color: var(--tri-vi); margin-inline-end: 6px; }
    .ph-cell::before { content: var(--l-pinghua); font-weight: 700; font-size: 11px; color: var(--tri-muted); margin-inline-end: 6px; }
    .vi-cell::before { content: var(--l-vi); font-weight: 700; font-size: 11px; color: var(--tri-vi); display: block; margin-bottom: 2px; }
    .za-cell::before { content: var(--l-zhuang); font-weight: 700; font-size: 11px; color: var(--tri-zhg); display: block; margin-bottom: 2px; }
    .survey-cell::before { content: var(--l-surveys); font-weight: 700; font-size: 11px; color: var(--tri-zhg); display: block; margin-bottom: 2px; }
  }

  @media (max-width: 680px) {
    .trilingual-page { gap: var(--ui-space-sm); }
    .page-head { gap: 6px; }
    .title-main { flex: 1 1 100%; }
    .toolbar { display: grid; grid-template-columns: 1fr; gap: 6px; }
    .search-input { width: 100%; min-width: 0; }
    .table-wrapper { overflow: visible; border: 0; border-radius: 0; background: transparent; }
    .table-wrapper tbody tr {
      border: 1px solid var(--tri-line); border-radius: 8px;
      background: var(--tri-paper); margin-block-end: 10px; padding-bottom: 4px;
    }
    .table-wrapper tbody tr:last-child { margin-block-end: 0; }
    .table-wrapper .char-cell { position: static; border-radius: 7px 7px 0 0; }
  }
</style>
