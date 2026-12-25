<script>
  import rawData from '../../data/music.json' with { type: 'json' }
  import jianziLetters from '../../data/music-jianzi.json' with { type: 'json' }
  import PitchTables from '../ui/PitchTables.svelte'
  import Wiki from '../ui/Wiki.svelte'
  import Citation from '../ui/Citation.svelte'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import TuningTable from '../ui/TuningTable.svelte'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { pageRoom } from '../lib/wiki.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { choose, showMusic, ui } from '../lib/ui.svelte.js'
  import {
    MUSIC_GROUPS,
    MUSIC_SUBSYSTEMS,
    codePointHex,
    countBySubsystem,
    countBySystem,
    filterMusicEntries,
    MUSIC_SYSTEM_ALIASES,
    systemsOf,
    withJianziLetters,
    withMusicRevisions,
  } from '../../src/music.js'

  const dataset = withJianziLetters(
    /** @type {import('../../src/music.js').MusicDataset} */ (rawData),
    /** @type {import('../../src/music.js').MusicEntry[]} */ (jianziLetters),
  )
  // Stored drawings of the signs without a code point: null while they load, empty if they cannot.
  /** @type {Record<string, string> | null} */
  let drawings = $state.raw(null)
  import('../lib/music-glyphs.json').then(file => { drawings = file.default }, () => { drawings = {} })
  const sourcesById = new Map(dataset.sources.map(src => [src.id, src]))
  const room = pageRoom()
  const entries = $derived(withMusicRevisions(dataset.entries, room.heads))
  const systemCounts = $derived(countBySystem(entries))

  /** @typedef {'all' | import('../../src/music.js').MusicGroup} TabId */
  const TABS = /** @type {readonly TabId[]} */ (['all', ...MUSIC_GROUPS])

  /** @type {TabId} */
  let activeTab = $state('all')
  /** The system picked within a family; a family itself stands for all of its systems. @type {string} */
  let activeSystem = $state('all')
  let activeSubsystem = $state('all')
  const VIEWS = /** @type {const} */ (['list', 'pitch'])
  /** @type {typeof VIEWS[number]} */
  let view = $state('list')
  /** @type {Record<string, HTMLButtonElement | undefined>} */
  let tabRefs = {}

  const query = $derived(route.page === 'music' ? route.q : '')
  const useZhRole = $derived(i18n.locale === 'zh-Hant' || i18n.locale === 'zh-Hans')

  const family = $derived(systemsOf(activeTab).length > 1 ? systemsOf(activeTab) : [])
  const countOf = (/** @type {string} */ tab) => systemsOf(tab).reduce((sum, system) => sum + (systemCounts.get(system) ?? 0), 0)

  const subsystems = $derived(
    MUSIC_SUBSYSTEMS[/** @type {import('../../src/music.js').MusicSystem} */ (activeSystem)] ?? [],
  )
  const subsystemCounts = $derived(
    activeSystem === 'all' ? new Map() : countBySubsystem(entries, /** @type {import('../../src/music.js').MusicSystem} */ (activeSystem)),
  )

  const filtered = $derived(
    filterMusicEntries(entries, {
      system: activeSystem,
      subsystem: activeSubsystem,
      query,
    }),
  )

  /** @param {TabId} tab */
  function selectSystem(tab) {
    activeTab = tab
    pickSystem(tab)
    tabRefs[tab]?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }

  /** @param {string} system */
  function pickSystem(system) {
    activeSystem = system
    activeSubsystem = 'all'
  }

  /** @param {KeyboardEvent} event @param {number} index */
  function onTabKeydown(event, index) {
    let next = -1
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = TABS.length - 1
    if (next < 0) return
    event.preventDefault()
    const target = TABS[next]
    selectSystem(target)
    tabRefs[target]?.focus()
  }

  /** @param {import('../../src/music.js').MusicEntry} entry */
  function signLang({ system, subsystem }) {
    if (system === 'hogaku' || subsystem === 'sho') return 'ja'
    if (system === 'lulu') return 'ko-Hani'
    return 'zh-Hant'
  }

  /** @param {import('../../src/music.js').MusicEntry} entry */
  function selectEntry(entry) {
    if (entry.char) {
      choose(entry.char)
    } else if (entry.ids) {
      const sources = [entry.sourceId, ...(entry.refs ?? [])]
        .map(id => sourcesById.get(id))
        .filter(/** @param {import('../../src/music.js').MusicSource | undefined} src @returns {src is import('../../src/music.js').MusicSource} */ src => !!src)
      showMusic(entry, sources)
    }
  }
</script>

<div class="music-page">
  <header class="page-head">
    <div class="title-row">
      <h1>{t('music.title')}</h1>
      <Wiki />
      <span class="ui-count count-pill">{filtered.length} / {entries.length}</span>
    </div>
    <p class="intro">{t('music.intro')}</p>

    <div
      class="tablist"
      role="tablist"
      aria-label={t('music.systemLabel')}
      {.../** @type {any} */ ({ focusgroup: 'tablist nomemory' })}
    >
      {#each TABS as tab, index (tab)}
        {@const count = tab === 'all' ? entries.length : countOf(tab)}
        <button
          bind:this={tabRefs[tab]}
          type="button"
          role="tab"
          id={`music-tab-${tab}`}
          title={tab !== 'all' && MUSIC_SYSTEM_ALIASES[/** @type {import('../../src/music.js').MusicSystem} */ (tab)] ? t(`music.systemAliases.${tab}`) : undefined}
          class="tab-btn"
          aria-selected={activeTab === tab}
          tabindex={activeTab === tab ? 0 : -1}
          {.../** @type {any} */ (activeTab === tab ? { focusgroupstart: '' } : {})}
          onclick={() => selectSystem(tab)}
          onkeydown={e => onTabKeydown(e, index)}
        >
          <span>{t(`music.system.${tab}`)}</span>
          <span class="tab-count">{count}</span>
        </button>
      {/each}
    </div>

    <div class="toolbar">
      <input
        class="ui-input search-input"
        type="search"
        data-primary
        value={query}
        oninput={e => setQuery(e.currentTarget.value)}
        placeholder={t('music.searchPlaceholder')}
        aria-label={t('music.searchPlaceholder')}
      />
      <div class="sub-pills" role="group" aria-label={t('music.view')}>
        {#each VIEWS as item (item)}
          <button type="button" class="ui-button" data-size="sm" aria-pressed={view === item} onclick={() => { view = item }}>{t(`music.view.${item}`)}</button>
        {/each}
      </div>
      {#if family.length}
        <div class="sub-pills" role="group" aria-label={t(`music.system.${activeTab}`)}>
          {#each [activeTab, ...family] as system (system)}
            <button
              type="button"
              class="ui-button"
              data-size="sm"
              aria-pressed={activeSystem === system}
              onclick={() => pickSystem(system)}
            >
              {system === activeTab ? t('music.system.all') : `${t(`music.system.${system}`)} (${systemCounts.get(system) ?? 0})`}
            </button>
          {/each}
        </div>
      {/if}
      {#if subsystems.length > 1}
        <div class="sub-pills" role="group" aria-label={t('music.subsystemLabel')}>
          <button
            type="button"
            class="ui-button"
            data-size="sm"
            aria-pressed={activeSubsystem === 'all'}
            onclick={() => { activeSubsystem = 'all' }}
          >
            {t('music.subsystem.all')}
          </button>
          {#each subsystems as sub (sub)}
            <button
              type="button"
              class="ui-button"
              data-size="sm"
              aria-pressed={activeSubsystem === sub}
              onclick={() => { activeSubsystem = sub }}
            >
              {t(`music.subsystem.${sub}`)} ({subsystemCounts.get(sub) ?? 0})
            </button>
          {/each}
        </div>
      {/if}
    </div>
  </header>

  <div
    role="tabpanel"
    aria-labelledby={`music-tab-${activeTab}`}
    class="panel-wrap"
  >
    {#if view === 'pitch'}
      <PitchTables entries={filtered} {drawings} langOf={signLang} onSelect={selectEntry} />
      {#if activeSystem === 'nanguan' && ['all', 'quanzhou'].includes(activeSubsystem) && !query}
        <TuningTable entries={dataset.entries} sources={sourcesById} {drawings} onSelect={selectEntry} />
      {/if}
    {:else}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div
      tabindex="0"
      role="region"
      aria-labelledby="music-table-caption"
      class="table-wrapper"
    >
      <table>
        <caption id="music-table-caption" class="sr-only">{t('music.title')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('music.col.glyph')}</th>
            <th scope="col">{t('music.col.system')}</th>
            <th scope="col">{t('music.col.pitch')}</th>
            <th scope="col">{t('music.col.role')}</th>
            <th scope="col">{t('music.col.source')}</th>
          </tr>
        </thead>
        <tbody>
          {#each filtered as entry (entry.id)}
            {@const role = useZhRole ? entry.roleZh : entry.roleEn}
            {@const lang = signLang(entry)}
            <tr
              class:selected={entry.char ? route.c === entry.char : !route.c && ui.music?.entry.id === entry.id}
              class:clickable={!!(entry.char || entry.ids)}
              onclick={() => selectEntry(entry)}
            >
              <th scope="row">
                <div class="char-cell">
                  {#if entry.char}
                    <button
                      type="button"
                      class="glyph-btn"
                      {lang}
                      onclick={e => { e.stopPropagation(); selectEntry(entry) }}
                    >
                      <span class="glyph-main">{entry.char}</span>
                      <span class="cp ui-mono">{codePointHex(entry.char)}</span>
                    </button>
                  {:else if entry.ids}
                    <button
                      type="button"
                      class="composed-link"
                      aria-label={`${entry.pitch} (${entry.ids})`}
                      onclick={e => { e.stopPropagation(); selectEntry(entry) }}
                    >
                      <span class="composed-box">
                        <RccGlyph ids={entry.ids} path={drawings && (drawings[entry.ids] ?? '')} size="sm" />
                      </span>
                      <span class="ids-chip">{entry.ids}</span>
                    </button>
                    <span class="unencoded-tag">{t('music.unencoded')}</span>
                  {/if}
                  {#if entry.variants?.length}
                    <div class="variant-row">
                      {#each entry.variants as v (v)}
                        <button
                          type="button"
                          class="var-chip"
                          {lang}
                          onclick={e => { e.stopPropagation(); choose(v) }}
                        >{v}</button>
                      {/each}
                    </div>
                  {/if}
                  {#if entry.components?.length}
                    <div class="variant-row">
                      {#each entry.components as comp (comp)}
                        <button
                          type="button"
                          class="var-chip"
                          {lang}
                          onclick={e => { e.stopPropagation(); choose(comp) }}
                        >{comp}</button>
                      {/each}
                    </div>
                  {/if}
                  {#if entry.char && entry.ids}
                    <a
                      class="ids-chip"
                      href={`https://ids.mkpo.li/${encodeURIComponent(entry.ids)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={t('music.idsLabel')}
                      onclick={e => e.stopPropagation()}
                    >{entry.ids}</a>
                  {/if}
                </div>
              </th>
              <td class="sys-cell">
                <span class="sys-badge" data-system={entry.system}>{t(`music.system.${entry.system}`)}</span>
                <span class="sub-tag">{t(`music.subsystem.${entry.subsystem}`)}</span>
              </td>
              <td class="pitch-cell">
                <span class="pitch-val">{entry.pitch}</span>
                {#if entry.reading}<span class="reading-val">{entry.reading}</span>{/if}
              </td>
              <td class="role-cell" class:blank={!role} lang={useZhRole ? 'zh-Hant' : 'en'}>{role}</td>
              <td class="source-cell">
                {#if entry.citation}<span class="src-link"><Citation source={entry.citation} /></span>{/if}
                {#each [entry.sourceId, ...(entry.refs ?? [])] as id (id)}
                  {@const src = sourcesById.get(id)}
                  {#if src?.url}
                    <a
                      class="src-link"
                      href={src.url}
                      title={src.label}
                      target="_blank"
                      rel="noopener noreferrer"
                      onclick={e => e.stopPropagation()}
                    >{src.shortLabel}</a>
                  {:else if src}
                    <span class="src-link" title={src.label}>{src.shortLabel}</span>
                  {/if}
                {/each}
              </td>
            </tr>
          {:else}
            <tr>
              <td colspan="5" class="empty-msg">{t('music.empty')}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {/if}
  </div>

  <details class="sources-box">
    <summary class="ui-label">{t('music.sourcesTitle')} ({dataset.sources.length})</summary>
    <ul>
      {#each dataset.sources as src (src.id)}
        <li>
          {#if src.url}
            <a href={src.url} target="_blank" rel="noopener noreferrer">{src.label}</a>
          {:else}
            {src.label}
          {/if}
        </li>
      {/each}
    </ul>
  </details>
</div>

<style>
  .music-page {
    display: grid;
    gap: var(--ui-space-md);
    padding: var(--ui-space-lg) var(--ui-space-lg) var(--ui-space-xl);
    max-width: 1120px;
    margin: 0 auto;
    min-width: 0;
  }
  .page-head {
    display: grid;
    gap: var(--ui-space-sm);
    min-width: 0;
  }
  .title-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: var(--ui-space-sm);
  }
  .title-row h1 {
    margin: 0;
    font-size: var(--ui-text-xl);
    font-weight: 600;
  }
  .count-pill {
    margin-inline-start: auto;
  }
  .intro {
    margin: 0;
    font-size: var(--ui-text-sm);
    color: var(--ui-color-ink-muted);
    line-height: 1.5;
  }

  .tablist {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    gap: 2px;
    border-bottom: 1px solid var(--ui-color-border);
    scrollbar-width: none;
    scroll-snap-type: inline proximity;
  }
  .tablist::-webkit-scrollbar {
    display: none;
  }
  .tab-btn {
    position: relative;
    flex: none;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 12px;
    border: 0;
    background: transparent;
    color: var(--ui-color-ink-muted);
    font: inherit;
    font-size: var(--ui-text-sm);
    cursor: pointer;
    white-space: nowrap;
    scroll-snap-align: start;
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
  .tab-count {
    font-size: var(--ui-text-2xs);
    padding: 1px 5px;
    border-radius: 999px;
    border: 1px solid var(--ui-color-border);
    color: var(--ui-color-ink-muted);
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--ui-space-xs);
  }
  .search-input {
    flex: 1 1 220px;
    min-width: 180px;
  }
  .sub-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .panel-wrap {
    min-width: 0;
  }
  .table-wrapper {
    overflow: auto;
    max-inline-size: 100%;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    container-type: inline-size;
  }
  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    text-align: start;
  }
  thead {
    position: sticky;
    inset-block-start: 0;
    z-index: 1;
  }
  thead th {
    padding: 8px 10px;
    font-size: var(--ui-text-xs);
    font-weight: 600;
    color: var(--ui-color-ink-muted);
    background: var(--ui-color-canvas);
    border-bottom: 1px solid var(--ui-color-border);
    white-space: nowrap;
  }
  tbody tr.clickable {
    cursor: pointer;
  }
  tbody tr:hover td,
  tbody tr:hover th {
    background: color-mix(in srgb, var(--ui-color-accent) 6%, transparent);
  }
  tbody tr.selected td,
  tbody tr.selected th {
    background: color-mix(in srgb, var(--ui-color-accent) 12%, transparent);
  }
  tbody th,
  tbody td {
    padding: 10px;
    vertical-align: top;
    border-bottom: 1px solid var(--ui-color-border);
  }
  tbody tr:last-child th,
  tbody tr:last-child td {
    border-bottom: 0;
  }
  tbody th {
    position: sticky;
    inset-inline-start: 0;
    background: var(--ui-color-surface);
    font-weight: 400;
    min-width: 92px;
  }

  /* Rare signs need large fonts, so a cell far from view stays unrendered and asks for none. The
     fixed width keeps the columns still as cells fill in. */
  .char-cell {
    display: grid;
    gap: 4px;
    align-content: start;
    justify-items: start;
    inline-size: 7.75rem;
    content-visibility: auto;
    contain-intrinsic-block-size: auto 104px;
    overflow-clip-margin: 4px;
  }
  .glyph-btn {
    display: grid;
    gap: 2px;
    justify-items: start;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .glyph-btn:hover .glyph-main {
    color: var(--ui-color-accent);
  }
  .glyph-btn:focus-visible {
    outline: 2px solid var(--ui-color-accent);
    outline-offset: 2px;
    border-radius: 4px;
  }
  .glyph-main {
    font-family: var(--ui-font-script);
    font-size: 2rem;
    line-height: 1.1;
    color: var(--ui-color-ink);
  }
  .composed-link {
    display: grid;
    gap: 4px;
    justify-items: start;
    padding: 0;
    border: 0;
    background: transparent;
    font: inherit;
    text-align: start;
    text-decoration: none;
    color: inherit;
    cursor: pointer;
  }
  .composed-box {
    display: block;
    inline-size: 2.75rem;
    block-size: 2.75rem;
    border: 1px solid var(--ui-color-border);
    border-radius: 6px;
    background: var(--ui-color-canvas);
  }
  .composed-link:hover .composed-box {
    border-color: var(--ui-color-accent);
  }
  .composed-link:hover .ids-chip {
    border-color: var(--ui-color-accent);
    text-decoration: underline;
  }
  .composed-link:focus-visible {
    outline: 2px solid var(--ui-color-accent);
    outline-offset: 2px;
    border-radius: 6px;
  }
  .unencoded-tag {
    font-size: 0.64rem;
    color: var(--ui-color-ink-muted);
  }
  .cp {
    font-size: 0.66rem;
    color: var(--ui-color-ink-muted);
  }
  .variant-row {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
  }
  .var-chip {
    padding: 0 5px;
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    background: var(--ui-color-canvas);
    color: var(--ui-color-ink);
    font-family: var(--ui-font-script);
    font-size: 0.92rem;
    line-height: 1.35;
    cursor: pointer;
  }
  .var-chip:hover {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-accent);
  }
  .ids-chip {
    display: inline-block;
    font-family: var(--ui-font-script);
    font-size: 0.78rem;
    line-height: 1.25;
    padding: 1px 6px;
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    background: var(--ui-color-canvas);
    color: var(--ui-color-accent);
    text-decoration: none;
    max-inline-size: 100%;
    overflow-wrap: anywhere;
  }
  .ids-chip:hover {
    border-color: var(--ui-color-accent);
    text-decoration: underline;
  }

  .sys-cell {
    min-width: 96px;
  }
  .sys-badge {
    display: inline-block;
    font-size: var(--ui-text-2xs);
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 4px;
    border: 1px solid var(--ui-color-border);
    background: var(--ui-color-canvas);
    color: var(--ui-color-ink);
    margin-bottom: 3px;
  }
  .sub-tag {
    display: block;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }

  .pitch-cell {
    min-width: 108px;
  }
  .pitch-val {
    display: block;
    font-size: var(--ui-text-sm);
    font-weight: 500;
    color: var(--ui-color-ink);
  }
  .reading-val {
    display: block;
    font-family: var(--ui-font-sans), var(--ui-font-script);
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
    margin-top: 2px;
  }

  .role-cell {
    min-width: 165px;
    font-family: var(--ui-font-sans), var(--ui-font-script);
    font-size: var(--ui-text-xs);
    line-height: 1.5;
    color: var(--ui-color-ink);
  }

  .source-cell {
    min-width: 110px;
    font-size: var(--ui-text-xs);
    line-height: 1.45;
    color: var(--ui-color-ink-muted);
  }
  .src-link {
    display: block;
  }
  a.src-link {
    color: var(--ui-color-accent);
    text-decoration: none;
  }
  .src-link:hover {
    text-decoration: underline;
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
  .sources-box ul {
    margin: 6px 0 0;
    padding-inline-start: 18px;
    display: grid;
    gap: 4px;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .sources-box a {
    color: var(--ui-color-accent);
    text-decoration: none;
  }
  .sources-box a:hover {
    text-decoration: underline;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  @container (width < 680px) {
    table, tbody {
      display: block;
    }
    thead {
      display: none;
    }
    tbody tr {
      display: grid;
      grid-template-columns: 84px minmax(0, 1fr) auto;
      grid-template-areas: 'glyph names system' 'glyph role role' 'glyph source source';
      grid-template-rows: auto auto 1fr;
      gap: 4px 12px;
      padding: 10px;
      border-bottom: 1px solid var(--ui-color-border);
      content-visibility: auto;
      contain-intrinsic-block-size: auto 96px;
    }
    tbody tr:last-child {
      border-bottom: 0;
    }
    tbody tr:hover {
      background: color-mix(in srgb, var(--ui-color-accent) 6%, transparent);
    }
    tbody tr.selected {
      background: color-mix(in srgb, var(--ui-color-accent) 12%, transparent);
    }
    tbody tr th,
    tbody tr td,
    tbody tr:hover th,
    tbody tr:hover td,
    tbody tr.selected th,
    tbody tr.selected td {
      position: static;
      min-width: 0;
      padding: 0;
      border-bottom: 0;
      background: none;
    }
    tbody th {
      grid-area: glyph;
    }
    .pitch-cell {
      grid-area: names;
    }
    .role-cell {
      grid-area: role;
    }
    .role-cell.blank {
      display: none;
    }
    .source-cell {
      grid-area: source;
      display: flex;
      flex-wrap: wrap;
      gap: 0 10px;
    }
    .sys-cell {
      grid-area: system;
      text-align: end;
    }
    .empty-msg {
      grid-column: 1 / -1;
    }
    /* The whole row is skipped here. */
    .char-cell {
      inline-size: auto;
      content-visibility: visible;
    }
  }
</style>
