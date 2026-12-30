<script>
  import Wiki from '../ui/Wiki.svelte'
  import {
    ATTEST_SOURCE_BY_ID,
    KR_RHYME_BOOKS,
    KR_RHYME_ENTRIES,
    KR_RHYME_FEATURES,
    KR_RHYME_GROUPS,
    filterKrRhymes,
    groupCounts,
    rowReadingColors,
  } from '../../src/kr-rhymes.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'

  /** @typedef {import('../../src/kr-rhymes.js').KrRhymeGroup} KrRhymeGroup */
  /** @typedef {import('../../src/kr-rhymes.js').KrRhymeFeature} KrRhymeFeature */

  const query = $derived(route.q)
  /** @type {'all' | KrRhymeGroup} */
  let group = $state('all')
  /** @type {'all' | KrRhymeFeature} */
  let feature = $state('all')

  const counts = groupCounts(KR_RHYME_ENTRIES)
  const isEnglish = $derived(i18n.locale === 'en')
  const filtered = $derived(filterKrRhymes(KR_RHYME_ENTRIES, { group, feature, query }))
</script>

<div class="ui-page kr-rhymes-page" data-width="wide">
  <header class="ui-page-head">
    <div class="ui-page-title-row">
      <h1 class="ui-page-title">{t('krRhymes.title')}</h1>
      <div class="ui-page-actions">
        <span class="ui-count">{filtered.length} / {KR_RHYME_ENTRIES.length}</span>
        <Wiki />
      </div>
    </div>
    <p class="ui-page-intro">{t('krRhymes.intro')}</p>
  </header>

  <div class="ui-filter-bar">
    <div class="ui-chip-row" role="group" aria-label={t('krRhymes.groupLabel')}>
      <button
        type="button"
        class="ui-chip"
        aria-pressed={group === 'all'}
        onclick={() => { group = 'all' }}
      >{t('krRhymes.filter.all')} <span class="ui-count">{KR_RHYME_ENTRIES.length}</span></button>
      {#each KR_RHYME_GROUPS as g (g)}
        <button
          type="button"
          class="ui-chip"
          aria-pressed={group === g}
          onclick={() => { group = g }}
        >{t(`krRhymes.group.${g}`)} <span class="ui-count">{counts.get(g) ?? 0}</span></button>
      {/each}
    </div>

    <div class="ui-filter-row">
      <input
        class="ui-input search-input"
        type="search"
        data-primary
        value={query}
        oninput={e => setQuery(e.currentTarget.value)}
        placeholder={t('krRhymes.searchPlaceholder')}
        aria-label={t('krRhymes.searchPlaceholder')}
      />
      <span class="ui-select-wrap">
        <select class="ui-select" aria-label={t('krRhymes.featureLabel')} bind:value={feature}>
          <option value="all">{t('krRhymes.feature.all')}</option>
          {#each KR_RHYME_FEATURES as f (f)}
            <option value={f}>{t(`krRhymes.feature.${f}`)}</option>
          {/each}
        </select>
      </span>
    </div>
  </div>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    tabindex="0"
    role="region"
    aria-labelledby="kr-rhymes-caption"
    class="ui-table-wrap table-wrapper"
    style={`--l-dgju:${JSON.stringify(t('krRhymes.col.dgju'))};--l-hdje:${JSON.stringify(t('krRhymes.col.hdje'))};--l-sush:${JSON.stringify(t('krRhymes.col.sush'))};--l-gjju:${JSON.stringify(t('krRhymes.col.gjju'))};--l-attest:${JSON.stringify(t('krRhymes.col.attest'))}`}
  >
    <table class="ui-table">
      <caption id="kr-rhymes-caption" class="ui-visually-hidden">{t('krRhymes.title')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('krRhymes.col.char')}</th>
          <th scope="col">{t('krRhymes.col.dgju')}</th>
          <th scope="col">{t('krRhymes.col.hdje')}</th>
          <th scope="col">{t('krRhymes.col.sush')}</th>
          <th scope="col">{t('krRhymes.col.gjju')}</th>
          <th scope="col">{t('krRhymes.col.attest')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filtered as entry (entry.char)}
          {@const colors = rowReadingColors(entry)}
          <tr>
            <th scope="row" class="char-cell">
              <div class="char-head">
                <button
                  type="button"
                  class="char-btn"
                  class:active={route.c === entry.char}
                  lang="zh-Hant"
                  onclick={() => choose(entry.char)}
                >{entry.char}</button>
                <span class="meta">{entry.meta}</span>
              </div>
            </th>
            <td class="rd-cell" data-col="dgju" data-empty={!entry.dgju ? 'true' : undefined}>
              {#if entry.dgju}
                <span class="pill" data-c={colors.get(entry.dgju)} lang="ko">{entry.dgju}</span>
              {:else}
                <span class="dash" aria-hidden="true">—</span>
              {/if}
            </td>
            <td class="rd-cell" data-col="hdje" data-empty={!entry.hdje && !entry.hdjeSok ? 'true' : undefined}>
              {#if entry.hdje || entry.hdjeSok}
                <div class="rd-stack">
                  {#if entry.hdje}
                    <span class="pill" data-c={colors.get(entry.hdje)} lang="ko">{entry.hdje}</span>
                  {/if}
                  {#if entry.hdjeSok}
                    <span class="sok-wrap"><span class="sok-tag">{t('krRhymes.sokTag')}</span><span class="pill" data-c={colors.get(entry.hdjeSok)} lang="ko">{entry.hdjeSok}</span></span>
                  {/if}
                </div>
              {:else}
                <span class="dash" aria-hidden="true">—</span>
              {/if}
            </td>
            <td class="rd-cell" data-col="sush" data-empty={!entry.sush ? 'true' : undefined}>
              {#if entry.sush}
                <span class="pill" data-c={colors.get(entry.sush)} lang="ko">{entry.sush}</span>
              {:else}
                <span class="dash" aria-hidden="true">—</span>
              {/if}
            </td>
            <td class="rd-cell" data-col="gjju" data-empty={!entry.gjju ? 'true' : undefined}>
              {#if entry.gjju}
                <span class="pill" data-c={colors.get(entry.gjju)} lang="ko">{entry.gjju}</span>
              {:else}
                <span class="dash" aria-hidden="true">—</span>
              {/if}
            </td>
            <td class="attest-cell" data-col="attest" data-empty={entry.attest.length === 0 ? 'true' : undefined}>
              {#if entry.attest.length}
                <ul class="attest-list">
                  {#each entry.attest as a, idx (`${entry.char}-${a.src}-${idx}`)}
                    {@const src = ATTEST_SOURCE_BY_ID.get(a.src)}
                    <li>
                      <span class="att-year">{src?.year ?? a.src}</span>
                      <span class="att-work">{isEnglish ? src?.workEn : src?.work}</span>
                      <span class="att-form" lang="ko">{a.form}</span>
                      <span class="att-gloss">({a.gloss})</span>
                    </li>
                  {/each}
                </ul>
              {:else}
                <span class="dash" aria-hidden="true">—</span>
              {/if}
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="6" class="empty-msg">{t('krRhymes.empty')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <section class="ui-sources" aria-labelledby="kr-rhymes-sources">
    <h2 id="kr-rhymes-sources" class="ui-label">{t('krRhymes.sourcesHeading')}</h2>
    <ul class="ui-sources-list">
      {#each KR_RHYME_BOOKS as b (b.id)}
        <li>
          <span class="src-year">{b.year}</span>
          <span class="src-title">{isEnglish ? `${b.titleEn} (${b.title})` : `《${b.title}》`}</span>
          <span class="src-meta">{b.author} · {isEnglish ? `${b.scopeEn} — ${b.noteEn}` : `${b.scope} — ${b.note}`}</span>
        </li>
      {/each}
    </ul>
  </section>
</div>

<style>
  .kr-rhymes-page {
    --p0-fg: var(--ui-tint-jade-ink); --p0-bg: var(--ui-tint-jade-bg); --p0-bd: var(--ui-tint-jade-border);
    --p1-fg: var(--ui-tint-vermilion-ink); --p1-bg: var(--ui-tint-vermilion-bg); --p1-bd: var(--ui-tint-vermilion-border);
    --p2-fg: var(--ui-tint-indigo-ink); --p2-bg: var(--ui-tint-indigo-bg); --p2-bd: var(--ui-tint-indigo-border);
    --p3-fg: var(--ui-tint-plum-ink); --p3-bg: var(--ui-tint-plum-bg); --p3-bd: var(--ui-tint-plum-border);
  }
  .search-input { width: 240px; }
  .table-wrapper {
    overflow: clip;
    container: kr-rhymes-table / inline-size;
  }
  .char-cell { position: sticky; inset-inline-start: 0; z-index: 1; min-width: 68px; background: var(--ui-color-surface); }
  .char-head { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; }
  .char-btn {
    border: 1px solid transparent; border-radius: var(--ui-radius-xs); background: transparent; color: var(--ui-color-ink);
    font-family: var(--ui-font-script); font-size: 1.4rem; line-height: 1.15; font-weight: 600; padding: 1px 4px; cursor: pointer;
  }
  .char-btn:hover, .char-btn.active { border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); }
  .meta { font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); white-space: nowrap; }

  .rd-cell { min-width: 72px; }
  .rd-stack { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; }
  .sok-wrap { display: inline-flex; align-items: center; gap: 3px; }
  .sok-tag { font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); }
  .pill {
    display: inline-block; padding: 1px var(--ui-space-xs); border-radius: var(--ui-radius-xs);
    border: 1px solid var(--ui-color-border); font-size: 0.96rem; font-weight: 600; line-height: 1.35; white-space: nowrap;
  }
  .pill[data-c='0'] { color: var(--p0-fg); background: var(--p0-bg); border-color: var(--p0-bd); }
  .pill[data-c='1'] { color: var(--p1-fg); background: var(--p1-bg); border-color: var(--p1-bd); }
  .pill[data-c='2'] { color: var(--p2-fg); background: var(--p2-bg); border-color: var(--p2-bd); }
  .pill[data-c='3'] { color: var(--p3-fg); background: var(--p3-bg); border-color: var(--p3-bd); }
  .dash { color: var(--ui-color-ink-muted); opacity: 0.45; }

  .attest-cell { min-width: 180px; }
  .attest-list { margin: 0; padding: 0; list-style: none; display: grid; gap: var(--ui-space-2xs); font-size: var(--ui-text-xs); line-height: 1.45; }
  .att-year { font-weight: 600; color: var(--ui-color-accent-ink); margin-inline-end: 4px; font-variant-numeric: tabular-nums; }
  .att-work { color: var(--ui-color-ink-muted); margin-inline-end: 5px; }
  .att-form { font-weight: 600; color: var(--ui-color-ink); margin-inline-end: 4px; }
  .att-gloss { color: var(--ui-color-ink-muted); }
  .empty-msg { text-align: center; padding: var(--ui-space-xl); color: var(--ui-color-ink-muted); }

  .src-year { font-weight: 600; color: var(--ui-color-accent-ink); margin-inline-end: 6px; font-variant-numeric: tabular-nums; }
  .src-title { font-weight: 600; color: var(--ui-color-ink); margin-inline-end: 6px; }

  @container kr-rhymes-table (width < 600px) {
    table, thead, tbody, tr, th, td { display: block; }
    thead {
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
    tbody tr { border-bottom: 2px solid var(--ui-color-border); padding-bottom: 6px; }
    .char-cell {
      position: sticky; inset-block-start: 0; z-index: 2; min-width: 0;
      background: var(--ui-color-canvas); border-bottom: 1px solid var(--ui-color-border); padding: 6px 10px;
    }
    .char-head { flex-direction: row; align-items: baseline; gap: 8px; }
    .rd-cell, .attest-cell { min-width: 0; border-bottom: 0; padding: 5px 10px; overflow-wrap: anywhere; }
    .rd-cell[data-empty='true'], .attest-cell[data-empty='true'] { display: none; }
    .rd-cell[data-col='dgju']::before { content: var(--l-dgju); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 2px; }
    .rd-cell[data-col='hdje']::before { content: var(--l-hdje); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 2px; }
    .rd-cell[data-col='sush']::before { content: var(--l-sush); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 2px; }
    .rd-cell[data-col='gjju']::before { content: var(--l-gjju); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 2px; }
    .attest-cell[data-col='attest']::before { content: var(--l-attest); font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 2px; }
  }

  @media (max-width: 600px) {
    .search-input { width: 100%; max-width: none; min-width: 0; }
    .table-wrapper { overflow: visible; border: 0; border-radius: 0; background: transparent; }
    .table-wrapper tbody tr {
      border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md);
      background: var(--ui-color-surface); margin-block-end: 10px; padding-bottom: 4px;
    }
    .table-wrapper tbody tr:last-child { margin-block-end: 0; }
    .table-wrapper .char-cell { position: static; border-radius: calc(var(--ui-radius-md) - 1px) calc(var(--ui-radius-md) - 1px) 0 0; }
  }
</style>
