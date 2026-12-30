<script>
  // How dated dictionaries write a Vietnamese word in Chữ Nôm, in the order of the books.
  import { MediaQuery } from 'svelte/reactivity'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import NomDialects from '../ui/NomDialects.svelte'
  import { idsQueryTerms } from '../lib/ids-query.js'
  import { findNom, loadNom, scanUrl } from '../lib/nom.js'

  let table = $state.raw(/** @type {import('../lib/nom.js').NomTable | null} */ (null))
  let failed = $state(false)
  let composing = $state(false)
  let idsMatches = $state.raw(/** @type {import('../lib/ids-query.js').IdsMatchMap} */ (new Map()))
  let idsLoading = $state(false)
  let idsFailed = $state(false)
  let idsAsked = $state(0)
  /** @type {readonly ('dated' | 'modern' | 'dialects')[]} */
  const TABS = ['dated', 'modern', 'dialects']
  const tabFromHash = () => {
    if (typeof location === 'undefined') return 'dated'
    if (location.hash === '#nom-dialects') return 'dialects'
    if (location.hash === '#nom-modern') return 'modern'
    return 'dated'
  }
  let tab = $state(/** @type {'dated' | 'modern' | 'dialects'} */ (tabFromHash()))
  /** @param {'dated' | 'modern' | 'dialects'} next @param {boolean} [focus] */
  function selectTab(next, focus = false) {
    tab = next
    if (typeof history !== 'undefined' && typeof location !== 'undefined') {
      const hash = next === 'dated' ? '' : `#nom-${next}`
      history.replaceState(null, '', `${location.pathname}${location.search}${hash}`)
    }
    if (focus) document.getElementById(`nom-tab-${next}`)?.focus()
  }
  /** @param {KeyboardEvent} event @param {number} idx */
  function onTabKey(event, idx) {
    if (event.key === 'ArrowRight') { event.preventDefault(); selectTab(TABS[(idx + 1) % TABS.length], true) }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); selectTab(TABS[(idx + TABS.length - 1) % TABS.length], true) }
    else if (event.key === 'Home') { event.preventDefault(); selectTab(TABS[0], true) }
    else if (event.key === 'End') { event.preventDefault(); selectTab(TABS[TABS.length - 1], true) }
  }
  $effect(() => {
    if (typeof window === 'undefined') return
    const onHash = () => { tab = tabFromHash() }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })
  const wide = new MediaQuery('min-width: 641px')
  function load() {
    failed = false
    loadNom().then(file => { table = file }).catch(() => { failed = true })
  }
  load()

  $effect(() => {
    const terms = idsQueryTerms(route.q)
    void idsAsked
    idsFailed = false
    if (!terms.length) { idsMatches = new Map(); idsLoading = false; return }
    const controller = new AbortController()
    idsLoading = true
    void import('../lib/ids.js')
      .then(({ resolveIdsTerms }) => resolveIdsTerms(terms, { signal: controller.signal }))
      .then(found => { if (!controller.signal.aborted) { idsMatches = found; idsLoading = false } })
      .catch(() => { if (!controller.signal.aborted) { idsMatches = new Map(); idsLoading = false; idsFailed = true } })
    return () => controller.abort()
  })

  const list = $derived(findNom(table?.words ?? [], route.q, idsMatches))
  $effect(() => {
    void loadGlyphs(list.flatMap(row => [
      ...Object.values(row.uses).flatMap(use => use.char ?? []),
      ...Object.values(row.modern ?? {}).flatMap(use => use.entries.flatMap(entry => entry.char ?? [])),
    ]))
  })
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('nom.title')}</h1>
    <p class="ui-page-intro">{t('nom.intro')}</p>
  </header>

  <div class="controls">
    <input class="ui-input" type="search" data-primary spellcheck="false" autocomplete="off" autocapitalize="off"
      aria-label={t('nom.search')} placeholder={t('nom.search')} value={route.q}
      oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) setQuery(event.currentTarget.value) }}
      oncompositionend={event => setQuery(event.currentTarget.value)} />
    <div class="box-tools">
      <button class="ui-button" data-size="sm" type="button" aria-pressed={composing} aria-controls="ids-builder" onclick={() => composing = !composing}>{t('find.compose')}</button>
    </div>
    {#if composing}
      <div id="ids-builder">
        {#await import('../ui/IdsBuilder.svelte')}
          <p class="ui-hint" role="status">{t('charset.loading')}</p>
        {:then { default: IdsBuilder }}
          <IdsBuilder query={route.q} onchange={text => setQuery(text)} />
        {:catch}
          <p class="ui-hint" role="alert">{t('charset.error')}</p>
        {/await}
      </div>
    {/if}
    {#if idsFailed && (tab === 'dialects' || !failed)}
      <p role="status" class="ui-hint">{t('find.compose')}: {t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={() => { idsAsked += 1 }}>{t('charset.retry')}</button></p>
    {/if}
  </div>

  <div class="nom-tabs" role="tablist" aria-label={t('nom.jump')}>
    <button id="nom-tab-dated" type="button" role="tab" aria-selected={tab === 'dated'} aria-controls="nom-panel-dated"
      tabindex={tab === 'dated' ? 0 : -1} class:on={tab === 'dated'}
      onclick={() => selectTab('dated')} onkeydown={e => onTabKey(e, 0)}>{t('nom.dated')}</button>
    <button id="nom-tab-modern" type="button" role="tab" aria-selected={tab === 'modern'} aria-controls="nom-panel-modern"
      tabindex={tab === 'modern' ? 0 : -1} class:on={tab === 'modern'}
      onclick={() => selectTab('modern')} onkeydown={e => onTabKey(e, 1)}>{t('nom.modern')}</button>
    <button id="nom-tab-dialects" type="button" role="tab" aria-selected={tab === 'dialects'} aria-controls="nom-panel-dialects"
      tabindex={tab === 'dialects' ? 0 : -1} class:on={tab === 'dialects'}
      onclick={() => selectTab('dialects')} onkeydown={e => onTabKey(e, 2)}>{t('nom.dialects.title')}</button>
  </div>

  {#if tab === 'dialects'}
    <div id="nom-panel-dialects" role="tabpanel" aria-labelledby="nom-tab-dialects">
      <NomDialects query={route.q} {idsMatches} {idsLoading} />
    </div>
  {:else if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {:else if !table || (idsLoading && !list.length)}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else if !list.length}
    <p role="status" class="ui-hint">{t('find.none')}</p>
  {:else if tab === 'dated'}
    <div id="nom-panel-dated" role="tabpanel" aria-labelledby="nom-tab-dated">
    <h2 id="nom-dated" class="ui-label section-head">{t('nom.dated')}</h2>
    <!-- The phone layout sets display on the rows, which can take their table roles away. -->
    <div class="table-wrap" role="region" aria-labelledby="nom-dated">
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <table role="table" aria-labelledby="nom-dated">
        <thead role="rowgroup"><tr role="row">
          <th scope="col" role="columnheader">{t('etymons.word')}</th>
          {#each table.books as book (book.id)}
            <th scope="col" role="columnheader"><span lang="zh-Hant">{book.title}</span><span class="year">{book.year}</span><span class="edition">{book.edition}</span></th>
          {/each}
        </tr></thead>
        <tbody role="rowgroup">
          {#each list as row (row.word)}
            <tr role="row">
              <th scope="row" role="rowheader" class="word"><span lang="vi">{row.word}</span>
                {#if row.gloss}<span class="ui-hint gloss" lang={row.gloss[i18n.locale] ? i18n.locale : 'en'}>{row.gloss[i18n.locale] ?? row.gloss.en}</span>{/if}</th>
              {#each table.books as book (book.id)}
                {@const use = row.uses[book.id]}
                <td role="cell">
                  {#if use}
                    <span class="book" aria-hidden="true"><span lang="zh-Hant">{book.title}</span><span class="year">{book.year}</span></span>
                    {#if use.char}
                    {@const char = use.char}
                    <a class="glyph" lang="und-Hani" aria-label={`${char} ${row.word}, ${book.title}`} href={link('nom', { q: route.q, c: char })}
                      aria-current={route.c === char ? 'true' : undefined} onclick={event => follow(event, () => choose(char))}>{char}</a>
                    {:else if use.ids}
                    <a class="glyph" aria-label={`${use.ids} ${row.word}, ${book.title}`} title={use.ids} href={`https://ids.mkpo.li/${encodeURIComponent(use.ids)}`} target="_blank" rel="noopener noreferrer">
                      <span class="drawn"><RccGlyph ids={use.ids} size="sm" /></span></a>
                    {/if}
                    <span class="ui-hint place">{#if use.head}<span lang="zh-Hant">{use.head}</span>{/if}
                      <a href={scanUrl(book, use)} aria-label={`${book.title} ${row.word}, ${t(`nom.${book.place}`, { n: use.page ?? use.n })}`} target="_blank" rel="noopener noreferrer">{t(`nom.${book.place}`, { n: use.page ?? use.n })}</a></span>
                  {/if}
                </td>
              {/each}
            </tr>
            {#each table.books.filter(book => row.uses[book.id]?.text) as book (book.id)}
              {@const use = row.uses[book.id]}
              {@const at = { ...use, ...use.textAt }}
              <tr role="row" class="definition">
                <td role="cell" colspan={table.books.length + 1}>
                  <details open={wide.current}>
                    <summary class="ui-label">{t('nom.definition')}</summary>
                    <blockquote><q lang="vi">{use.text}</q>
                      <cite class="ui-hint"><span lang="zh-Hant">{book.title}</span>
                        <a href={scanUrl(book, at)} aria-label={`${book.title} ${row.word}, ${t('nom.definition')}, ${t(`nom.${book.place}`, { n: at.page ?? at.n })}`} target="_blank" rel="noopener noreferrer">{t(`nom.${book.place}`, { n: at.page ?? at.n })}</a></cite></blockquote>
                  </details>
                </td>
              </tr>
            {/each}
          {/each}
        </tbody>
      </table>
    </div>
    <section class="editions" aria-labelledby="nom-editions">
      <h2 id="nom-editions" class="ui-label">{t('nom.editions')}</h2>
      <dl>
        {#each table.books as book (book.id)}
          <dt><a lang="zh-Hant" href={scanUrl(book, { n: 1, vol: 1 })} target="_blank" rel="noopener noreferrer">{book.title}</a> <span class="year">{book.year}</span></dt>
          <dd class="ui-hint">{#each book.imprint as part (part)}<span lang={/\p{Script=Han}/u.test(part) ? 'zh-Hant' : undefined}>{part}</span>{/each}</dd>
          {#each book.unread ?? [] as other (other.copy.join())}
            <dd class="ui-hint unread"><span>{t('nom.unread')}</span>{#each other.copy as part (part)}<span lang={/\p{Script=Han}/u.test(part) ? 'zh-Hant' : undefined}>{part}</span>{/each}
              <a href={other.url} target="_blank" rel="noopener noreferrer">{other.source}</a></dd>
          {/each}
        {/each}
      </dl>
    </section>
    </div>
  {:else}
    <div id="nom-panel-modern" role="tabpanel" aria-labelledby="nom-tab-modern">
    <h2 id="nom-modern" class="ui-label section-head">{t('nom.modern')}</h2>
    <div class="table-wrap" role="region" aria-labelledby="nom-modern">
      <!-- svelte-ignore a11y_no_redundant_roles -->
      <table class="modern-table" role="table" aria-labelledby="nom-modern">
        <thead role="rowgroup"><tr role="row">
          <th scope="col" role="columnheader">{t('etymons.word')}</th>
          {#each table.lookups as site (site.id)}
            <th scope="col" role="columnheader">
              <span lang={site.lang}>{site.title}</span>
              <span class="edition" lang={site.lang}>{site.by}</span>
            </th>
          {/each}
        </tr></thead>
        <tbody role="rowgroup">
          {#each list as row (row.word)}
            <tr role="row">
              <th scope="row" role="rowheader" class="word"><span lang="vi">{row.word}</span>
                {#if row.gloss}<span class="ui-hint gloss" lang={row.gloss[i18n.locale] ? i18n.locale : 'en'}>{row.gloss[i18n.locale] ?? row.gloss.en}</span>{/if}</th>
              {#each table.lookups as site (site.id)}
                {@const use = row.modern?.[site.id]}
                <td role="cell">
                  {#if use?.entries.length}
                    <span class="book" aria-hidden="true">
                      <span lang={site.lang}>{site.title}</span>
                      <span class="edition" lang={site.lang}>{site.by}</span>
                    </span>
                    <div class="modern-list">
                      {#each use.entries as entry, idx (`${entry.char ?? entry.ids ?? entry.pua ?? ''}-${idx}`)}
                        <span class="modern-item" class:variant={entry.variant}>
                          {#if entry.char}
                            {@const char = entry.char}
                            <a class="glyph" lang="und-Hani"
                              title={entry.pua ? `${char} (NomNaTong ${entry.pua})` : undefined}
                              aria-label={`${char} ${row.word}, ${site.title}${entry.marker ? ` ${entry.marker}` : ''}`}
                              href={link('nom', { q: route.q, c: char })}
                              aria-current={route.c === char ? 'true' : undefined}
                              onclick={event => follow(event, () => choose(char))}>{entry.variant ? `(${char})` : char}</a>
                          {:else if entry.ids?.startsWith('〾')}
                            <a class="glyph ids-variant"
                              lang="und-Hani"
                              aria-label={`${entry.ids} ${row.word}, ${site.title}${entry.pua ? `, NomNaTong ${entry.pua}` : ''}${entry.marker ? ` ${entry.marker}` : ''}`}
                              title={entry.pua ? `${entry.ids} (NomNaTong ${entry.pua})` : entry.ids}
                              href={`https://ids.mkpo.li/${encodeURIComponent(entry.ids)}`}
                              target="_blank" rel="noopener noreferrer">{entry.ids}</a>
                          {:else if entry.ids}
                            <a class="glyph"
                              aria-label={`${entry.ids} ${row.word}, ${site.title}${entry.pua ? `, NomNaTong ${entry.pua}` : ''}${entry.marker ? ` ${entry.marker}` : ''}`}
                              title={entry.pua ? `${entry.ids} (NomNaTong ${entry.pua})` : entry.ids}
                              href={`https://ids.mkpo.li/${encodeURIComponent(entry.ids)}`}
                              target="_blank" rel="noopener noreferrer">
                              <span class="drawn"><RccGlyph ids={entry.ids} size="sm" /></span>
                            </a>
                          {:else if entry.pua}
                            <span class="pua-unresolved ui-mono"
                              title={t('nom.unresolvedPua', { code: entry.pua })}
                              aria-label={t('nom.unresolvedPua', { code: entry.pua })}>{entry.pua}</span>
                          {/if}
                          {#if entry.marker}<span class="marker ui-mono">{entry.marker}</span>{/if}
                        </span>
                      {/each}
                    </div>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <section class="lookups" aria-labelledby="nom-lookups">
      <h2 id="nom-lookups" class="ui-label">{t('nom.lookups')}</h2>
      <ul>
        {#each table.lookups as site (site.url)}
          <li><a lang={site.lang} href={site.url} target="_blank" rel="noopener noreferrer">{site.title}</a> <span class="ui-hint" lang={site.lang}>{site.by}</span></li>
        {/each}
      </ul>
    </section>
    </div>
  {/if}
  <p class="ui-hint credits">
    <a href="https://archive.org/details/chi-nam-ngoc-am-giai-nghia-hia">Internet Archive</a> ·
    <a lang="vi" href="https://viet-dien.com/">Việt Điển</a> (CC BY 4.0) ·
    <a href="https://commons.wikimedia.org/wiki/File:Dictionarium_Anamitico-Latinum.pdf">Wikimedia Commons</a> ·
    <a href="https://vi.wikisource.org/wiki/M%E1%BB%A5c_l%E1%BB%A5c:%C4%90%E1%BA%A1i_Nam_qu%E1%BA%A5c_%C3%A2m_t%E1%BB%B1_v%E1%BB%8B_1.pdf">Wikisource</a> (CC BY-SA 4.0) ·
    <a href="https://en.wiktionary.org/wiki/Category:Vietnamese_lemmas">Wiktionary</a> (CC BY-SA 4.0) ·
    <a href="https://nomfoundation.org/">Vietnamese Nôm Preservation Foundation</a>
  </p>
</div>

<style>
  .controls{display:grid;gap:var(--ui-space-sm);margin-block-end:var(--ui-space-md)}
  input[type=search]{inline-size:100%;min-inline-size:0}
  .box-tools{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .box-tools button[aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);color:var(--ui-color-accent-ink)}
  .nom-tabs{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs);margin-block-end:var(--ui-space-lg);border-block-end:1px solid var(--ui-color-border);padding-block-end:var(--ui-space-sm)}
  .nom-tabs button{display:inline-flex;align-items:center;padding:var(--ui-space-2xs) var(--ui-space-md);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink-soft);font:inherit;font-size:var(--ui-text-sm);cursor:pointer}
  .nom-tabs button:hover{background:var(--ui-color-surface-hover);color:var(--ui-color-ink)}
  .nom-tabs button.on{background:var(--ui-color-accent);color:var(--ui-color-on-accent);border-color:var(--ui-color-accent);font-weight:600}
  .section-head{margin-block:var(--ui-space-lg) var(--ui-space-xs)}
  .section-head:first-of-type{margin-block-start:0}
  .table-wrap{overflow-x:auto;max-inline-size:100%}
  table{border-collapse:collapse;inline-size:100%;table-layout:fixed}
  th,td{text-align:start;vertical-align:top;padding:var(--ui-space-sm) var(--ui-space-sm) var(--ui-space-sm) 0;overflow-wrap:anywhere}
  thead th{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  thead th:first-child{inline-size:22%}
  .modern-table thead th:first-child{inline-size:18%}
  thead .year{display:block;font-weight:inherit}
  .year{font-variant-numeric:tabular-nums}
  tbody tr{border-block-start:1px solid var(--ui-color-border)}
  tbody .definition{border:0}
  .definition td{padding-block-start:0}
  .gloss{display:block;font-size:var(--ui-text-sm)}
  blockquote{margin:0;font-size:var(--ui-text-sm);line-height:1.6;max-inline-size:75ch}
  q{quotes:'“' '”'}
  cite{font-style:normal;margin-inline-start:var(--ui-space-xs);white-space:nowrap}
  @media(min-width:641px){.definition summary{display:none}}
  tbody th{font-weight:inherit;font-size:var(--ui-text-lg)}
  .book{display:none}
  .edition{display:block;font-weight:inherit;font-size:var(--ui-text-xs)}
  .modern-list{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--ui-space-2xs) var(--ui-space-xs)}
  .modern-item{display:inline-flex;flex-direction:column;align-items:center}
  .modern-table .glyph{min-inline-size:2.2rem;min-block-size:2.2rem;margin-inline-start:0;font-size:1.55rem}
  .modern-table .drawn{inline-size:1.85rem;block-size:1.85rem}
  .modern-item.variant .glyph{color:var(--ui-color-ink-soft);font-size:1.3rem}
  .modern-table .ids-variant{font-size:1.25rem;padding-inline:var(--ui-space-3xs);white-space:nowrap}
  .marker{font-size:var(--ui-text-2xs);color:var(--ui-color-ink-muted);line-height:1.1}
  .pua-unresolved{display:inline-flex;align-items:center;min-block-size:2rem;padding:0 var(--ui-space-2xs);border:1px dashed var(--ui-color-border-strong);border-radius:var(--ui-radius-xs);background:var(--ui-color-surface-sunken);color:var(--ui-color-ink-soft);font-size:var(--ui-text-2xs);white-space:nowrap}
  .editions{margin-block-start:var(--ui-space-xl);font-size:var(--ui-text-sm)}
  dl{display:grid;grid-template-columns:max-content 1fr;gap:var(--ui-space-xs) var(--ui-space-lg);margin-block:var(--ui-space-sm) 0}
  .unread{grid-column:2}
  .lookups{margin-block-start:var(--ui-space-lg);font-size:var(--ui-text-sm)}
  ul{list-style:none;padding:0;margin-block:var(--ui-space-sm) 0;display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-lg)}
  li .ui-hint{font-size:inherit}
  dd{margin:0;display:flex;flex-wrap:wrap;gap:0 var(--ui-space-md);font-size:inherit}
  .glyph{display:inline-grid;place-items:center;min-inline-size:2.75rem;min-block-size:2.75rem;margin-inline-start:-.4rem;font:1.9rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  .glyph:hover,.glyph[aria-current=true]{background:var(--ui-color-accent-soft)}
  .drawn{display:block;inline-size:2.3rem;block-size:2.3rem}
  .place{display:flex;flex-wrap:wrap;gap:0 var(--ui-space-sm);font-size:var(--ui-text-sm)}
  .credits{margin-block-start:var(--ui-space-xl)}
  @media(max-width:640px){
    table,tbody{display:block}
    thead{position:absolute;clip-path:inset(50%);inline-size:1px;block-size:1px;overflow:hidden}
    tbody tr{display:grid;grid-template-columns:1fr 1fr;gap:var(--ui-space-sm);padding-block:var(--ui-space-sm)}
    tbody :is(th,td){padding:0}
    tbody th,.definition td{grid-column:1/-1}
    .definition{padding-block-start:0}
    summary{inline-size:fit-content;padding-block:var(--ui-space-sm);cursor:pointer}
    td:not(:has(*)){display:none}
    dl{grid-template-columns:1fr}
    .unread{grid-column:1}
    dd{margin-block-end:var(--ui-space-sm)}
    .book{display:grid;font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  }
</style>
