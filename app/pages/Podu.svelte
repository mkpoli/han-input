<script>
  import Wiki from '../ui/Wiki.svelte'
  import {
    PODU_ENTRIES,
    PODU_POLARITIES,
    PODU_SOURCES,
    PODU_TYPES,
    dictKindOf,
    filterPodu,
    groupPodu,
    polarityCounts,
    typeCounts,
  } from '../../src/podu.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { open, route, setQuery } from '../lib/route.svelte.js'

  /** @typedef {import('../../src/podu.js').PoduType} PoduType */
  /** @typedef {import('../../src/podu.js').PoduPolarity} PoduPolarity */
  /** @typedef {import('../../src/podu.js').PoduEntry} PoduEntry */

  const query = $derived(route.q)
  const isEnglish = $derived(i18n.locale === 'en')

  /** @type {'all' | PoduType} */
  let selectedType = $state('all')
  /** @type {'all' | PoduPolarity} */
  let selectedPolarity = $state('all')
  let featuredOnly = $state(false)
  /** @type {'type' | 'polarity'} */
  let groupBy = $state('type')
  /** @type {'tupa' | 'baxter'} */
  let mcScheme = $state('tupa')

  /** Track expanded family IDs; default the featured chart sets open. */
  let openIds = $state(new Set(PODU_ENTRIES.filter(e => e.featured).map(e => e.id)))

  const tCounts = typeCounts(PODU_ENTRIES)
  const pCounts = polarityCounts(PODU_ENTRIES)
  const featuredCount = PODU_ENTRIES.filter(e => e.featured).length
  const totalReadings = PODU_ENTRIES.reduce((n, e) => n + e.readings.length, 0)

  const filtered = $derived(
    filterPodu(PODU_ENTRIES, {
      type: selectedType,
      polarity: selectedPolarity,
      featuredOnly,
      query,
    }),
  )
  const groups = $derived(groupPodu(filtered, groupBy))
  const allExpanded = $derived(filtered.length > 0 && filtered.every(e => openIds.has(e.id)))

  function toggleAll() {
    const next = new Set(openIds)
    if (allExpanded) {
      for (const e of filtered) next.delete(e.id)
    } else {
      for (const e of filtered) next.add(e.id)
    }
    openIds = next
  }

  /** @param {string} id @param {Event} event */
  function handleToggle(id, event) {
    const el = /** @type {HTMLDetailsElement} */ (event.currentTarget)
    const next = new Set(openIds)
    if (el.open) next.add(id)
    else next.delete(id)
    openIds = next
  }

  /** @param {string} id */
  function jumpToEntry(id) {
    const next = new Set(openIds)
    next.add(id)
    openIds = next
    const el = document.getElementById(`podu-entry-${id}`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  /** @param {PoduEntry} entry */
  function summaryText(entry) {
    return isEnglish ? entry.summaryEn : entry.summaryZh
  }

  /** @param {PoduEntry} entry */
  function imageNoteText(entry) {
    return isEnglish ? (entry.imageNoteEn ?? '') : (entry.imageNoteZh ?? '')
  }

  /** @param {string} type */
  function typeLabel(type) {
    return t(`podu.type.${type}`)
  }

  /** @param {string} polarity */
  function polarityLabel(polarity) {
    return t(`podu.polarity.${polarity}`)
  }

  /** @param {string} key */
  function groupHeading(key) {
    return groupBy === 'polarity' ? polarityLabel(key) : typeLabel(key)
  }

  /** @param {string} key */
  function groupFormula(key) {
    return groupBy === 'polarity' ? t(`podu.polarityFormula.${key}`) : t(`podu.typeFormula.${key}`)
  }
</script>

<div class="podu-page">
  <header class="page-head">
    <div class="title-row">
      <div class="title-main">
        <h1>{t('podu.title')}</h1>
        <span class="ui-count count-pill">{filtered.length} / {PODU_ENTRIES.length}</span>
        <span class="ui-count count-pill readings-pill">{t('podu.readingCount', { count: totalReadings })}</span>
      </div>
      <div class="title-actions">
        <Wiki />
      </div>
    </div>

    <p class="intro">{t('podu.intro')}</p>

    <div class="legend-strip" aria-label={t('podu.legendLabel')}>
      <div class="legend-group">
        <span class="legend-item"><span class="swatch" data-type="voicing"></span>{t('podu.type.voicing')}</span>
        <span class="legend-item"><span class="swatch" data-type="tone"></span>{t('podu.type.tone')}</span>
        <span class="legend-item"><span class="swatch" data-type="both"></span>{t('podu.type.both')}</span>
      </div>
      <div class="legend-group dict-legend">
        <span class="dict-pill" data-dict="guangyun">廣韻</span>
        <span class="dict-pill" data-dict="jiyun">集韻</span>
        <span class="dict-pill" data-dict="qunjing">羣經音辨</span>
        <span class="dict-pill" data-dict="shiwen">經典釋文</span>
        <span class="dict-pill" data-dict="shuowen">說文</span>
      </div>
    </div>

    <div class="controls">
      <div class="filter-row">
        <span class="filter-label">{t('podu.filter.mechanism')}</span>
        <div class="ui-chip-row filter-chips" role="group" aria-label={t('podu.filterLabel')}>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={selectedType === 'all' && !featuredOnly}
            onclick={() => { selectedType = 'all'; featuredOnly = false }}
          >{t('podu.filter.all')} <span class="ui-count">{PODU_ENTRIES.length}</span></button>
          {#each PODU_TYPES as kind (kind)}
            <button
              type="button"
              class="ui-chip"
              data-type={kind}
              aria-pressed={selectedType === kind}
              onclick={() => { selectedType = kind; featuredOnly = false }}
            >{typeLabel(kind)} <span class="ui-count">{tCounts.get(kind) ?? 0}</span></button>
          {/each}
          <button
            type="button"
            class="ui-chip"
            aria-pressed={featuredOnly}
            onclick={() => { featuredOnly = !featuredOnly; if (featuredOnly) { selectedType = 'all'; selectedPolarity = 'all' } }}
          >{t('podu.filter.featured')} <span class="ui-count">{featuredCount}</span></button>
        </div>
      </div>

      <div class="filter-row">
        <span class="filter-label">{t('podu.filter.polarity')}</span>
        <div class="ui-chip-row filter-chips" role="group" aria-label={t('podu.polarityLabel')}>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={selectedPolarity === 'all'}
            onclick={() => { selectedPolarity = 'all' }}
          >{t('podu.filter.all')}</button>
          {#each PODU_POLARITIES as pol (pol)}
            <button
              type="button"
              class="ui-chip"
              aria-pressed={selectedPolarity === pol}
              onclick={() => { selectedPolarity = pol; featuredOnly = false }}
            >{polarityLabel(pol)} <span class="ui-count">{pCounts.get(pol) ?? 0}</span></button>
          {/each}
        </div>
      </div>

      <div class="search-bar">
        <input
          class="ui-input search-input"
          type="search"
          data-primary
          value={query}
          oninput={e => setQuery(e.currentTarget.value)}
          placeholder={t('podu.searchPlaceholder')}
          aria-label={t('podu.searchPlaceholder')}
        />
        <div class="ui-chip-row" role="group" aria-label={t('podu.groupByLabel')}>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={groupBy === 'type'}
            onclick={() => { groupBy = 'type' }}
          >{t('podu.groupBy.type')}</button>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={groupBy === 'polarity'}
            onclick={() => { groupBy = 'polarity' }}
          >{t('podu.groupBy.polarity')}</button>
        </div>
        <div class="ui-chip-row mc-scheme-toggle" role="group" aria-label={t('podu.mcSchemeLabel')}>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={mcScheme === 'tupa'}
            onclick={() => { mcScheme = 'tupa' }}
          >{t('podu.mcScheme.tupa')}</button>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={mcScheme === 'baxter'}
            onclick={() => { mcScheme = 'baxter' }}
          >{t('podu.mcScheme.baxter')}</button>
        </div>
        <button
          type="button"
          class="ui-chip toggle-all"
          aria-expanded={allExpanded}
          onclick={toggleAll}
        >{allExpanded ? t('podu.collapseAll') : t('podu.expandAll')}</button>
      </div>
    </div>
  </header>

  {#if groups.length === 0}
    <p class="empty">{t('podu.empty')}</p>
  {:else}
    {#each groups as group (group.key)}
      <section class="group-section" data-group={group.key} aria-labelledby={`podu-group-${group.key}`}>
        <div class="group-header">
          <div class="group-title-row">
            <h2 id={`podu-group-${group.key}`}>
              {#if groupBy === 'type'}<span class="swatch" data-type={group.key}></span>{/if}
              {groupHeading(group.key)}
            </h2>
            <span class="ui-count">{group.entries.length}</span>
            <span class="group-formula">{groupFormula(group.key)}</span>
          </div>
          <nav class="quick-jump" aria-label={`${groupHeading(group.key)} ${t('podu.quickJump')}`}>
            {#each group.entries as entry (entry.id)}
              <button
                type="button"
                class="jump-pill"
                class:is-featured={entry.featured}
                lang="zh-Hant"
                onclick={() => jumpToEntry(entry.id)}
              >{entry.head}</button>
            {/each}
          </nav>
        </div>

        <div class="accordion">
          {#each group.entries as entry (entry.id)}
            <details
              id={`podu-entry-${entry.id}`}
              class="entry-card"
              data-type={entry.type}
              open={openIds.has(entry.id)}
              ontoggle={e => handleToggle(entry.id, e)}
            >
              <summary class="entry-summary">
                <span class="entry-head" lang="zh-Hant">{entry.head}</span>
                <span class="entry-meta">
                  <span class="badge" data-type={entry.type}>{typeLabel(entry.type)}</span>
                  <span class="badge badge-polarity">{polarityLabel(entry.polarity)}</span>
                  {#if entry.featured}
                    <span class="badge badge-featured">{t('podu.badge.featured')}</span>
                  {/if}
                  <span class="subtype">{entry.subtype}</span>
                </span>
                <span class="entry-preview">
                  {#each entry.readings as r, idx}
                    {#if idx > 0}<span class="sep">／</span>{/if}
                    <span class="preview-item">
                      <code class="preview-mc">{mcScheme === 'tupa' ? r.mc.tupa : r.mc.baxter}</code>
                      <span class="fanqie">{r.mc.fanqie}</span>
                      <span class="mandarin">{r.dialects.mandarin}</span>
                    </span>
                  {/each}
                </span>
              </summary>

              <div class="entry-body">
                <div class="entry-top">
                  <p class="entry-summary-text">{summaryText(entry)}</p>
                  <div class="char-links" role="group" aria-label={t('podu.openChar')}>
                    {#each entry.chars as ch (ch)}
                      <button
                        type="button"
                        class="char-btn"
                        lang="zh-Hant"
                        onclick={() => open(ch)}
                        title={t('podu.openCharTitle', { char: ch })}
                      >{ch}</button>
                    {/each}
                  </div>
                </div>

                {#if imageNoteText(entry)}
                  <aside class="image-note" role="note">
                    <strong class="image-note-label">{t('podu.imageNoteLabel')}</strong>
                    <span>{imageNoteText(entry)}</span>
                  </aside>
                {/if}

                <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                <div
                  tabindex="0"
                  role="region"
                  aria-labelledby={`podu-table-${entry.id}`}
                  class="table-wrapper"
                  style={`--label-oc:${JSON.stringify(t('podu.col.oc'))};--label-mc:${JSON.stringify(t('podu.col.mc'))};--label-gloss:${JSON.stringify(t('podu.col.gloss'))};--label-dialects:${JSON.stringify(t('podu.col.dialects'))};--label-sinoxenic:${JSON.stringify(t('podu.col.sinoxenic'))}`}
                >
                  <table class="readings-table">
                    <caption id={`podu-table-${entry.id}`} class="sr-only">{entry.head} {t('podu.tableCaption')}</caption>
                    <thead>
                      <tr>
                        <th scope="col" class="col-role">{t('podu.col.role')}</th>
                        <th scope="col" class="col-oc">{t('podu.col.oc')}</th>
                        <th scope="col" class="col-mc">{t('podu.col.mc')}</th>
                        <th scope="col" class="col-gloss">{t('podu.col.gloss')}</th>
                        <th scope="col" class="col-dialects">{t('podu.col.dialects')}</th>
                        <th scope="col" class="col-sinoxenic">{t('podu.col.sinoxenic')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {#each entry.readings as r (r.label + r.mc.fanqie)}
                        <tr>
                          <th scope="row" class="role-cell">
                            {#if r.graph}
                              <button
                                type="button"
                                class="inline-glyph"
                                lang="zh-Hant"
                                onclick={() => open(r.graph ?? entry.chars[0])}
                              >{r.graph}</button>
                            {/if}
                            <span class="role-tag">{r.label}</span>
                          </th>
                          <td class="cell-oc">
                            <div class="tier-row"><span class="tier-k">{t('podu.oc.ocm')}</span> <code class="ipa">{r.oc.ocm}</code></div>
                            <div class="tier-row"><span class="tier-k">B-S</span> <code class="ipa">{r.oc.bs}</code></div>
                            <div class="tier-row"><span class="tier-k">鄭張</span> <code class="ipa">{r.oc.zz}</code></div>
                          </td>
                          <td class="cell-mc">
                            <div class="mc-primary"><code class="ipa">{mcScheme === 'tupa' ? r.mc.tupa : r.mc.baxter}</code></div>
                            <div class="mc-fq">{r.mc.fanqie}</div>
                            <div class="mc-meta">{r.mc.status}</div>
                          </td>
                          <td class="cell-gloss">{r.gloss}</td>
                          <td class="cell-dialects">
                            <dl class="reflex-list">
                              <div><dt>{t('podu.lang.mandarin')}</dt><dd>{r.dialects.mandarin}</dd></div>
                              <div><dt>{t('podu.lang.cantonese')}</dt><dd>{r.dialects.cantonese}</dd></div>
                              {#if r.dialects.wu}<div><dt>{t('podu.lang.wu')}</dt><dd>{r.dialects.wu}</dd></div>{/if}
                              {#if r.dialects.minnan}<div><dt>{t('podu.lang.minnan')}</dt><dd>{r.dialects.minnan}</dd></div>{/if}
                              {#if r.dialects.hakka}<div><dt>{t('podu.lang.hakka')}</dt><dd>{r.dialects.hakka}</dd></div>{/if}
                            </dl>
                          </td>
                          <td class="cell-sinoxenic">
                            <dl class="reflex-list">
                              {#if r.sinoxenic.goon}<div><dt>{t('podu.lang.goon')}</dt><dd>{r.sinoxenic.goon}</dd></div>{/if}
                              {#if r.sinoxenic.kanon}<div><dt>{t('podu.lang.kanon')}</dt><dd>{r.sinoxenic.kanon}</dd></div>{/if}
                              {#if r.sinoxenic.korean}<div><dt>{t('podu.lang.korean')}</dt><dd>{r.sinoxenic.korean}</dd></div>{/if}
                              {#if r.sinoxenic.vietnamese}<div><dt>{t('podu.lang.vietnamese')}</dt><dd>{r.sinoxenic.vietnamese}</dd></div>{/if}
                            </dl>
                          </td>
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                </div>

                <div class="evidence-grid">
                  {#each entry.readings as r (r.label + r.mc.fanqie + '-ev')}
                    <div class="evidence-col">
                      <div class="evidence-head">
                        <span class="role-tag">{r.graph ? `${r.graph}・` : ''}{r.label}</span>
                        <span class="ev-reading">
                          <code class="ipa">{mcScheme === 'tupa' ? r.mc.tupa : r.mc.baxter}</code>
                          <span class="muted">{r.mc.fanqie}</span>
                        </span>
                      </div>
                      <div class="evidence-block">
                        <span class="ev-kicker">{t('podu.evidence.dicts')}</span>
                        <div class="dict-cards">
                          {#each r.dicts as d}
                            <div class="dict-card" data-dict={dictKindOf(d.work)}>
                              <span class="dict-pill" data-dict={dictKindOf(d.work)}>{d.work.replace(/[《》]/g, '')}</span>
                              <span class="dict-quote">{d.quote}</span>
                            </div>
                          {/each}
                        </div>
                      </div>
                      <div class="evidence-block">
                        <span class="ev-kicker">{t('podu.evidence.corpus')}</span>
                        <ul class="corpus-list">
                          {#each r.corpus as c}
                            <li>
                              <cite>{c.source}</cite>：「{c.text}」
                              {#if c.note}<span class="ev-note">{c.note}</span>{/if}
                            </li>
                          {/each}
                        </ul>
                      </div>
                    </div>
                  {/each}
                </div>
              </div>
            </details>
          {/each}
        </div>
      </section>
    {/each}
  {/if}

  <footer class="sources-footer">
    <h2>{t('podu.sourcesTitle')}</h2>
    <ul class="sources-list">
      {#each PODU_SOURCES as src (src.id)}
        <li>
          <strong>{src.title}</strong>（{src.author}，{src.year}）— <span class="muted">{src.note}</span>
        </li>
      {/each}
    </ul>
  </footer>
</div>

<style>
  .podu-page {
    --podu-voicing: #0d7a6f;
    --podu-tone: #9a4a12;
    --podu-both: #6b3fa0;
    --podu-featured-bg: color-mix(in oklab, var(--ui-color-accent) 12%, var(--ui-color-surface));
    --dict-guangyun: #1d4ed8;
    --dict-jiyun: #0369a1;
    --dict-qunjing: #047857;
    --dict-shiwen: #b45309;
    --dict-shuowen: #b91c1c;
    --dict-other: #52525b;
    max-inline-size: 78rem;
    margin-inline: auto;
    padding: var(--ui-space-lg) var(--ui-space-lg) var(--ui-space-2xl);
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-lg);
  }

  :global([data-theme='dark']) .podu-page {
    --podu-voicing: #4fd1c5;
    --podu-tone: #f6ad55;
    --podu-both: #c4a1ff;
    --dict-guangyun: #93c5fd;
    --dict-jiyun: #7dd3fc;
    --dict-qunjing: #6ee7b7;
    --dict-shiwen: #fcd34d;
    --dict-shuowen: #fca5a5;
    --dict-other: #a1a1aa;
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
    gap: var(--ui-space-md);
    flex-wrap: wrap;
  }

  .title-main {
    display: flex;
    align-items: baseline;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }

  h1 {
    margin: 0;
    font-size: var(--ui-text-xl);
    line-height: 1.25;
  }

  .intro {
    margin: 0;
    color: var(--ui-color-muted);
    font-size: var(--ui-text-sm);
    max-inline-size: 68ch;
    line-height: 1.55;
  }

  .legend-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-md);
    flex-wrap: wrap;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-muted);
  }

  .legend-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.65rem;
  }

  .legend-item {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
  }

  .swatch {
    inline-size: 0.65rem;
    block-size: 0.65rem;
    border-radius: 999px;
    display: inline-block;
    flex-shrink: 0;
  }

  .swatch[data-type='voicing'] { background: var(--podu-voicing); }
  .swatch[data-type='tone'] { background: var(--podu-tone); }
  .swatch[data-type='both'] { background: var(--podu-both); }

  .controls {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    margin-block-start: var(--ui-space-xs);
    padding: var(--ui-space-sm) var(--ui-space-md);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: color-mix(in oklab, var(--ui-color-ink) 2%, var(--ui-color-surface));
  }

  .filter-row {
    display: flex;
    align-items: center;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }

  .filter-label {
    font-size: var(--ui-text-xs);
    font-weight: 600;
    color: var(--ui-color-muted);
    min-inline-size: 4.5rem;
  }

  .search-bar {
    display: flex;
    align-items: center;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
    padding-block-start: 0.25rem;
    border-block-start: 1px solid var(--ui-color-border);
  }

  .search-input {
    flex: 1 1 16rem;
    min-inline-size: 0;
  }

  .toggle-all {
    flex-shrink: 0;
  }

  .group-section {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-sm);
  }

  .group-header {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    padding: var(--ui-space-sm) var(--ui-space-md);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: color-mix(in oklab, var(--ui-color-ink) 3%, var(--ui-color-surface));
  }

  .group-title-row {
    display: flex;
    align-items: baseline;
    gap: 0.55rem;
    flex-wrap: wrap;
  }

  .group-title-row h2 {
    margin: 0;
    font-size: var(--ui-text-base);
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }

  .group-formula {
    font-size: var(--ui-text-xs);
    color: var(--ui-color-muted);
  }

  .quick-jump {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }

  .jump-pill {
    font-family: var(--ui-font-script);
    font-size: 0.95rem;
    line-height: 1.1;
    padding: 0.2rem 0.45rem;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    cursor: pointer;
  }

  .jump-pill:hover {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-accent);
  }

  .jump-pill.is-featured {
    background: var(--podu-featured-bg);
    border-color: color-mix(in oklab, var(--ui-color-accent) 45%, var(--ui-color-border));
    font-weight: 600;
  }

  .accordion {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .empty {
    margin: var(--ui-space-lg) 0;
    color: var(--ui-color-muted);
    text-align: center;
  }

  .entry-card {
    border: 1px solid var(--ui-color-border);
    border-inline-start: 3px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    scroll-margin-block-start: var(--ui-space-md);
  }

  .entry-card[data-type='voicing'] { border-inline-start-color: var(--podu-voicing); }
  .entry-card[data-type='tone'] { border-inline-start-color: var(--podu-tone); }
  .entry-card[data-type='both'] { border-inline-start-color: var(--podu-both); }

  .entry-summary {
    list-style: none;
    cursor: pointer;
    padding: var(--ui-space-sm) var(--ui-space-md);
    display: flex;
    align-items: center;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
    user-select: none;
  }

  .entry-summary::-webkit-details-marker {
    display: none;
  }

  .entry-summary::before {
    content: "";
    inline-size: 0.5rem;
    block-size: 0.5rem;
    flex-shrink: 0;
    border-inline-end: 2px solid currentColor;
    border-block-end: 2px solid currentColor;
    transform: rotate(-45deg);
    opacity: 0.65;
    margin-inline-end: 0.15rem;
  }

  .entry-card[open] > .entry-summary::before {
    transform: rotate(45deg);
  }

  @media (prefers-reduced-motion: no-preference) {
    .entry-summary::before {
      transition: transform 0.2s ease;
    }

    .entry-card::details-content {
      transition: block-size 0.25s ease, content-visibility 0.25s ease, display 0.25s ease;
      transition-behavior: allow-discrete;
    }
  }

  .entry-card::details-content {
    interpolate-size: allow-keywords;
    overflow: clip;
    contain: layout;
  }

  .entry-card:not([open])::details-content {
    block-size: 0;
  }

  .entry-summary:hover {
    background: color-mix(in oklab, var(--ui-color-ink) 4%, transparent);
  }

  .entry-head {
    font-family: var(--ui-font-script);
    font-size: 1.45rem;
    line-height: 1.1;
    font-weight: 600;
    min-inline-size: 2.2rem;
  }

  .entry-meta {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    flex-wrap: wrap;
  }

  .badge {
    font-size: var(--ui-text-xs);
    padding: 0.08rem 0.42rem;
    border-radius: 999px;
    border: 1px solid currentColor;
    line-height: 1.4;
    font-weight: 500;
  }

  .badge[data-type='voicing'] { color: var(--podu-voicing); }
  .badge[data-type='tone'] { color: var(--podu-tone); }
  .badge[data-type='both'] { color: var(--podu-both); }

  .badge-polarity {
    color: var(--ui-color-muted);
    border-color: var(--ui-color-border);
    background: color-mix(in oklab, var(--ui-color-ink) 4%, var(--ui-color-surface));
  }

  .badge-featured {
    color: var(--ui-color-accent);
    background: var(--podu-featured-bg);
    border-color: color-mix(in oklab, var(--ui-color-accent) 40%, transparent);
  }

  .subtype {
    font-size: var(--ui-text-xs);
    color: var(--ui-color-muted);
  }

  .entry-preview {
    margin-inline-start: auto;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    flex-wrap: wrap;
    font-size: var(--ui-text-xs);
  }

  .preview-item {
    display: inline-flex;
    align-items: baseline;
    gap: 0.3rem;
  }

  .preview-mc {
    font-family: var(--ui-font-mono);
    font-weight: 600;
  }

  .fanqie {
    font-weight: 500;
  }

  .mandarin {
    color: var(--ui-color-muted);
    font-family: var(--ui-font-mono);
  }

  .sep {
    color: var(--ui-color-muted);
    opacity: 0.6;
  }

  .entry-body {
    border-top: 1px solid var(--ui-color-border);
    padding: var(--ui-space-md);
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-md);
  }

  .entry-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--ui-space-md);
    flex-wrap: wrap;
  }

  .entry-summary-text {
    margin: 0;
    font-size: var(--ui-text-sm);
    line-height: 1.6;
    flex: 1 1 24rem;
  }

  .char-links {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
  }

  .char-btn {
    font-family: var(--ui-font-script);
    font-size: 1.15rem;
    line-height: 1;
    padding: 0.35rem 0.55rem;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    cursor: pointer;
  }

  .char-btn:hover {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-accent);
  }

  .image-note {
    padding: var(--ui-space-sm) var(--ui-space-md);
    border-radius: var(--ui-radius-sm);
    background: var(--podu-featured-bg);
    border: 1px solid color-mix(in oklab, var(--ui-color-accent) 30%, var(--ui-color-border));
    font-size: var(--ui-text-xs);
    line-height: 1.55;
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
  }

  .image-note-label {
    color: var(--ui-color-accent);
    flex-shrink: 0;
  }

  .table-wrapper {
    overflow: auto;
    max-inline-size: 100%;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    container-type: inline-size;
  }

  .readings-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    font-size: var(--ui-text-xs);
    line-height: 1.5;
  }

  .readings-table thead {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
  }

  .readings-table th,
  .readings-table td {
    padding: 0.55rem 0.65rem;
    text-align: start;
    vertical-align: top;
    border-block-end: 1px solid var(--ui-color-border);
  }

  .readings-table thead th {
    background: color-mix(in oklab, var(--ui-color-ink) 5%, var(--ui-color-surface));
    font-weight: 600;
    color: var(--ui-color-muted);
    white-space: nowrap;
  }

  .readings-table tbody tr:last-child th,
  .readings-table tbody tr:last-child td {
    border-block-end: 0;
  }

  .readings-table tbody th {
    position: sticky;
    inset-inline-start: 0;
    background: var(--ui-color-surface);
    font-weight: 600;
    min-inline-size: 7.5rem;
  }

  .inline-glyph {
    font-family: var(--ui-font-script);
    font-size: 1.15rem;
    background: none;
    border: 0;
    padding: 0;
    margin-inline-end: 0.35rem;
    color: var(--ui-color-accent);
    cursor: pointer;
  }

  .role-tag {
    font-weight: 600;
  }

  .tier-row {
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    white-space: nowrap;
  }

  .tier-k {
    font-size: 0.7rem;
    color: var(--ui-color-muted);
    min-inline-size: 2rem;
  }

  .ipa {
    font-family: var(--ui-font-mono);
    font-size: 0.78rem;
  }

  .mc-primary {
    font-weight: 600;
    white-space: nowrap;
  }

  .mc-fq {
    color: var(--ui-color-ink);
    white-space: nowrap;
  }

  .mc-meta {
    color: var(--ui-color-muted);
    white-space: nowrap;
  }

  .muted {
    color: var(--ui-color-muted);
  }

  .reflex-list {
    margin: 0;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.1rem 0.45rem;
  }

  .reflex-list > div {
    display: contents;
  }

  .reflex-list dt {
    color: var(--ui-color-muted);
    white-space: nowrap;
  }

  .reflex-list dd {
    margin: 0;
    font-family: var(--ui-font-mono);
    white-space: nowrap;
  }

  @container (width < 600px) {
    .readings-table,
    .readings-table thead,
    .readings-table tbody,
    .readings-table tr,
    .readings-table th,
    .readings-table td {
      display: block;
    }

    .readings-table thead {
      display: none;
    }

    .readings-table tr {
      border-block-end: 2px solid var(--ui-color-border);
      padding-block-end: 0.4rem;
    }

    .readings-table tbody th {
      position: sticky;
      inset-block-start: 0;
      z-index: 2;
      background: color-mix(in oklab, var(--ui-color-ink) 5%, var(--ui-color-surface));
    }

    .readings-table td::before {
      display: block;
      font-weight: 600;
      color: var(--ui-color-muted);
      margin-block-end: 0.15rem;
    }

    .readings-table td.cell-oc::before { content: var(--label-oc); }
    .readings-table td.cell-mc::before { content: var(--label-mc); }
    .readings-table td.cell-gloss::before { content: var(--label-gloss); }
    .readings-table td.cell-dialects::before { content: var(--label-dialects); }
    .readings-table td.cell-sinoxenic::before { content: var(--label-sinoxenic); }
  }

  .evidence-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr));
    gap: var(--ui-space-sm);
  }

  .evidence-col {
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    padding: var(--ui-space-sm) var(--ui-space-md);
    background: color-mix(in oklab, var(--ui-color-ink) 2%, var(--ui-color-surface));
    display: flex;
    flex-direction: column;
    gap: 0.55rem;
    font-size: var(--ui-text-xs);
    line-height: 1.55;
  }

  .evidence-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.5rem;
    border-block-end: 1px solid var(--ui-color-border);
    padding-block-end: 0.35rem;
  }

  .ev-reading {
    display: inline-flex;
    align-items: baseline;
    gap: 0.4rem;
  }

  .ev-kicker {
    display: block;
    font-weight: 600;
    color: var(--ui-color-muted);
    margin-block-end: 0.3rem;
    letter-spacing: 0.02em;
  }

  .dict-cards {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .dict-card {
    --d-color: var(--dict-other);
    display: flex;
    align-items: baseline;
    gap: 0.5rem;
    padding: 0.35rem 0.55rem;
    border-radius: var(--ui-radius-sm);
    border-inline-start: 3px solid var(--d-color);
    background: color-mix(in oklab, var(--d-color) 8%, var(--ui-color-surface));
  }

  .dict-card[data-dict='guangyun'], .dict-pill[data-dict='guangyun'] { --d-color: var(--dict-guangyun); }
  .dict-card[data-dict='jiyun'], .dict-pill[data-dict='jiyun'] { --d-color: var(--dict-jiyun); }
  .dict-card[data-dict='qunjing'], .dict-pill[data-dict='qunjing'] { --d-color: var(--dict-qunjing); }
  .dict-card[data-dict='shiwen'], .dict-pill[data-dict='shiwen'] { --d-color: var(--dict-shiwen); }
  .dict-card[data-dict='shuowen'], .dict-pill[data-dict='shuowen'] { --d-color: var(--dict-shuowen); }

  .dict-pill {
    --d-color: var(--dict-other);
    display: inline-block;
    flex-shrink: 0;
    font-size: 0.72rem;
    font-weight: 600;
    line-height: 1.3;
    padding: 0.1rem 0.42rem;
    border-radius: 4px;
    color: var(--d-color);
    background: color-mix(in oklab, var(--d-color) 14%, var(--ui-color-surface));
    border: 1px solid color-mix(in oklab, var(--d-color) 35%, transparent);
    white-space: nowrap;
  }

  .dict-quote {
    color: var(--ui-color-ink);
  }

  .corpus-list {
    margin: 0;
    padding-inline-start: 1.1rem;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .corpus-list cite {
    font-style: normal;
    font-weight: 600;
  }

  .ev-note {
    display: block;
    color: var(--ui-color-muted);
    margin-block-start: 0.1rem;
  }

  .sources-footer {
    border-top: 1px solid var(--ui-color-border);
    padding-block-start: var(--ui-space-md);
  }

  .sources-footer h2 {
    margin: 0 0 var(--ui-space-sm);
    font-size: var(--ui-text-sm);
    color: var(--ui-color-muted);
  }

  .sources-list {
    margin: 0;
    padding-inline-start: 1.2rem;
    font-size: var(--ui-text-xs);
    line-height: 1.6;
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
  }

  .sr-only {
    position: absolute;
    inline-size: 1px;
    block-size: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
