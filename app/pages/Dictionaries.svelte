<script>
  import { bookRelations, edgeKey, filterGraph, layoutGraph, VIEWS } from '../../src/dictionary-graph.js'
  import { FEATURED_TRACE_CHARS, isSingleHanQuery } from '../../src/dictionary-trace.js'
  import { backOr, goDictionaryTrace, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { t } from '../lib/i18n.svelte.js'
  import CharTrace from '../ui/CharTrace.svelte'

  /** @typedef {import('../../src/dictionary-graph.js').DictionaryGraph} DictionaryGraph */
  /** @typedef {import('../../src/dictionary-graph.js').GraphView} GraphView */
  /** @typedef {import('../../src/dictionary-graph.js').GraphEdge} GraphEdge */

  let graph = $state(/** @type {DictionaryGraph | null} */ (null))
  let loadFailed = $state(false)
  function loadGraph() {
    loadFailed = false
    import('../../data/dictionary-graph.json').then(mod => {
      graph = /** @type {DictionaryGraph} */ (/** @type {unknown} */ (mod.default))
    }).catch(() => {
      loadFailed = true
    })
  }
  loadGraph()

  let view = $state(/** @type {GraphView} */ ('corpus'))
  let search = $state('')
  let traceInput = $state('')
  let focusOnly = $state(false)
  let hoveredId = $state(/** @type {string | null} */ (null))
  let selectedEdgeKey = $state(/** @type {string | null} */ (null))

  const traceChar = $derived(isSingleHanQuery(route.q) ? route.q.trim() : '')

  const bookById = $derived(new Map((graph?.books ?? []).map(book => [book.id, book])))
  const sourceById = $derived(new Map((graph?.sources ?? []).map(source => [source.id, source])))

  const selectedId = $derived.by(() => {
    if (!graph) return null
    if (route.q && bookById.has(route.q)) return route.q
    if (view === 'haipian') return 'hp-xinjiao-zhiyin'
    if (view === 'backbone') return 'kangxi'
    return 'guangyun'
  })

  const viewBookIds = $derived.by(() => {
    if (!graph) return new Set()
    return new Set(filterGraph(graph, { view }).books.map(book => book.id))
  })

  const selectedInView = $derived(Boolean(selectedId && viewBookIds.has(selectedId)))

  const filtered = $derived.by(() => {
    if (!graph) return { books: [], edges: [] }
    return filterGraph(graph, {
      view,
      query: search,
      focusId: selectedInView ? selectedId : null,
      focusOnly: focusOnly && selectedInView,
    })
  })

  const layout = $derived(layoutGraph(filtered.books, filtered.edges))

  const selectedBook = $derived(selectedId ? bookById.get(selectedId) ?? null : null)
  const relations = $derived(graph && selectedId ? bookRelations(graph, selectedId) : { upstream: [], downstream: [] })

  const visibleEdgeKeys = $derived(new Set(filtered.edges.map(edgeKey)))

  const activeEdge = $derived.by(() => {
    const all = [...relations.upstream.map(r => r.edge), ...relations.downstream.map(r => r.edge)]
    if (selectedEdgeKey) {
      const hit = all.find(edge => edgeKey(edge) === selectedEdgeKey)
      if (hit) return hit
    }
    const inView = all.filter(edge => visibleEdgeKeys.has(edgeKey(edge)))
    return inView.find(edge => (edge.samples?.length ?? 0) > 0)
      ?? inView[0]
      ?? all.find(edge => (edge.samples?.length ?? 0) > 0)
      ?? all[0]
      ?? null
  })

  const highlightId = $derived(hoveredId ?? selectedId)
  const neighborIds = $derived.by(() => {
    /** @type {Set<string>} */
    const set = new Set()
    if (!highlightId) return set
    set.add(highlightId)
    for (const item of layout.edges) {
      if (item.edge.citing === highlightId) set.add(item.edge.cited)
      if (item.edge.cited === highlightId) set.add(item.edge.citing)
    }
    return set
  })

  /** @param {string} id */
  function selectBook(id) {
    selectedEdgeKey = null
    setQuery(id, { push: true })
  }

  /** @param {GraphEdge} edge */
  function selectEdge(edge) {
    selectedEdgeKey = edgeKey(edge)
    if (selectedId !== edge.citing && selectedId !== edge.cited) setQuery(edge.citing, { push: true })
  }

  /** @param {string} ch @returns {boolean} */
  function openCharTrace(ch) {
    const first = [...ch.trim()][0] ?? ''
    if (!isSingleHanQuery(first)) return false
    goDictionaryTrace(first)
    return true
  }

  function leaveTrace() {
    backOr(() => setQuery('', { push: true, reset: true }))
  }

  /** @param {SubmitEvent} event */
  function submitTrace(event) {
    event.preventDefault()
    if (traceInput.trim() && openCharTrace(traceInput)) {
      traceInput = ''
    }
  }

  /** @param {GraphView} next */
  function pickView(next) {
    view = next
    focusOnly = false
    selectedEdgeKey = null
  }

  /** @param {number | undefined} year */
  function formatYear(year) {
    if (year === undefined) return ''
    return year < 0 ? `${Math.abs(year)} BCE` : String(year)
  }

  /** @param {string} title */
  function shortTitle(title) {
    return title.length > 10 ? `${title.slice(0, 9)}…` : title
  }
</script>

<div class="ui-page dict-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('dictionaries.title')}</h1>
    <p class="ui-page-intro">{t('dictionaries.intro')}</p>
  </header>

  {#if traceChar && graph}
    <CharTrace
      char={traceChar}
      {graph}
      onback={leaveTrace}
      onselectbook={selectBook}
      onselectchar={openCharTrace}
    />
  {:else}
  <div class="trace-strip">
    <form class="trace-inline-form" onsubmit={submitTrace}>
      <input
        class="ui-input trace-inline-input ui-script"
        type="search"
        bind:value={traceInput}
        placeholder={t('dictionaries.tracePlaceholder')}
        aria-label={t('dictionaries.tracePlaceholder')}
        maxlength="4"
      />
      <button type="submit" class="toggle">{t('dictionaries.traceGo')}</button>
    </form>
    <div class="trace-pills" role="group" aria-label={t('dictionaries.traceFeatured')}>
      {#each FEATURED_TRACE_CHARS as sample (sample)}
        <button type="button" class="trace-pill ui-script" onclick={() => openCharTrace(sample)}>{sample}</button>
      {/each}
      {#if route.c && isSingleHanQuery(route.c) && !(/** @type {readonly string[]} */ (FEATURED_TRACE_CHARS)).includes(route.c)}
        <button type="button" class="trace-pill on ui-script" onclick={() => openCharTrace(route.c)}>{route.c}</button>
      {/if}
    </div>
  </div>

  <div class="toolbar">
    <div class="views" role="group" aria-label={t('dictionaries.views')}>
      {#each VIEWS as item (item)}
        <button
          type="button"
          aria-pressed={view === item}
          class="tab"
          class:on={view === item}
          onclick={() => pickView(item)}
        >{t(`dictionaries.view.${item}`)}</button>
      {/each}
    </div>
    <div class="controls">
      <input
        class="ui-input search"
        type="search"
        data-primary
        bind:value={search}
        placeholder={t('dictionaries.search')}
        aria-label={t('dictionaries.search')}
      />
      {#if selectedBook && selectedInView}
        <button
          type="button"
          class="toggle"
          class:on={focusOnly}
          aria-pressed={focusOnly}
          onclick={() => { focusOnly = !focusOnly }}
        >{t('dictionaries.focus')}</button>
      {/if}
      <span class="stat">{t('dictionaries.stats', { books: filtered.books.length, edges: filtered.edges.length })}</span>
    </div>
  </div>

  {#if layout.nodes.length}
    <section class="graph-shell" aria-label={t('dictionaries.graphLabel')}>
      <div class="legend">
        <span class="leg"><i class="line quotes"></i>{t('dictionaries.kind.quotes')}</span>
        <span class="leg"><i class="line base"></i>{t('dictionaries.kind.base')}</span>
        <span class="leg"><i class="line aligned"></i>{t('dictionaries.kind.aligned')}</span>
        <span class="leg"><i class="line derived"></i>{t('dictionaries.kind.derived')}</span>
        <span class="leg sep">{t('dictionaries.flow')}</span>
      </div>
      <div class="canvas-scroll">
        <svg
          class="graph-svg"
          width={layout.width}
          height={layout.height}
          viewBox="0 0 {layout.width} {layout.height}"
          role="img"
          aria-label={t('dictionaries.graphLabel')}
        >
          <defs>
            <marker id="dg-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 2 L 8 5 L 1 8 z" fill="currentColor" />
            </marker>
          </defs>

          <g class="edges">
            {#each layout.edges as item (item.key)}
              {@const incident = highlightId ? (item.edge.citing === highlightId || item.edge.cited === highlightId) : true}
              {@const picked = activeEdge && edgeKey(activeEdge) === item.key}
              <path
                d={item.path}
                class="edge kind-{item.edge.kind} tier-{item.edge.tier}"
                class:dim={highlightId !== null && !incident && !picked}
                class:picked={Boolean(picked)}
                stroke-width={picked ? Math.max(2.6, item.strokeWidth + 0.8) : item.strokeWidth}
                marker-end="url(#dg-arrow)"
                role="button"
                tabindex="0"
                aria-label={`${bookById.get(item.edge.citing)?.title ?? item.edge.citing} ← ${bookById.get(item.edge.cited)?.title ?? item.edge.cited} (${t(`dictionaries.kind.${item.edge.kind}`)}, ${t(`dictionaries.tier.${item.edge.tier}`)})`}
                onclick={() => selectEdge(item.edge)}
                onkeydown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectEdge(item.edge) } }}
              >
                <title>{bookById.get(item.edge.citing)?.title ?? item.edge.citing} ← {bookById.get(item.edge.cited)?.title ?? item.edge.cited}{item.edge.count ? ` (${item.edge.count.toLocaleString()})` : ''}</title>
              </path>
            {/each}
          </g>

          <g class="nodes">
            {#each layout.nodes as node (node.book.id)}
              {@const selected = node.book.id === selectedId}
              {@const dim = highlightId !== null && !neighborIds.has(node.book.id)}
              <g
                class="node fam-{node.book.family}"
                class:selected
                class:dim
                transform="translate({node.x}, {node.y})"
                role="button"
                tabindex="0"
                aria-pressed={selected}
                aria-label={`${node.book.title}${node.book.year ? ` (${formatYear(node.book.year)})` : ''}`}
                onmouseenter={() => { hoveredId = node.book.id }}
                onmouseleave={() => { hoveredId = null }}
                onclick={() => selectBook(node.book.id)}
                onkeydown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectBook(node.book.id) } }}
              >
                <rect width={node.w} height={node.h} rx="6" ry="6" />
                <text class="node-title ui-script" x="10" y="19">{shortTitle(node.book.title)}</text>
                <text class="node-meta" x="10" y="34">
                  {formatYear(node.book.year)}{node.book.entries ? ` · ${node.book.entries.toLocaleString()}` : ''}
                </text>
                <title>{node.book.title}{node.book.author ? ` — ${node.book.author}` : ''}{node.book.year ? ` (${formatYear(node.book.year)})` : ''}</title>
              </g>
            {/each}
          </g>
        </svg>
      </div>
    </section>
  {:else if loadFailed}
    <p class="ui-hint" role="alert">
      {t('dictionaries.loadError')}
      <button type="button" class="toggle" onclick={loadGraph}>{t('dictionaries.retry')}</button>
    </p>
  {:else if graph}
    <p class="ui-hint">{t('dictionaries.empty')}</p>
  {/if}

  {#if selectedBook}
    <section class="book-panel" aria-label={selectedBook.title}>
      <div class="book-head">
        <div>
          <h2 class="book-title ui-script">{selectedBook.title}</h2>
          <p class="book-meta">
            {#if selectedBook.year}<span>{formatYear(selectedBook.year)}</span>{/if}
            {#if selectedBook.author}<span>{selectedBook.author}</span>{/if}
            <span class="chip">{t(`dictionaries.family.${selectedBook.family}`)}</span>
            {#if selectedBook.subfamily}<span class="chip">{t(`dictionaries.subfamily.${selectedBook.subfamily}`)}</span>{/if}
            {#if selectedBook.entries}<span class="chip">{t('dictionaries.entries', { count: selectedBook.entries.toLocaleString() })}</span>{/if}
          </p>
          {#if selectedBook.alt?.length}
            <p class="alt ui-script">{selectedBook.alt.join(' · ')}</p>
          {/if}
        </div>
        {#if selectedInView}
          <button
            type="button"
            class="toggle"
            class:on={focusOnly}
            aria-pressed={focusOnly}
            onclick={() => { focusOnly = !focusOnly }}
          >{focusOnly ? t('dictionaries.showAll') : t('dictionaries.focus')}</button>
        {/if}
      </div>

      <div class="rel-grid">
        <div class="rel-col">
          <h3>{t('dictionaries.upstream', { count: relations.upstream.length })}</h3>
          {#if relations.upstream.length}
            <ul class="rel-list">
              {#each relations.upstream as item (edgeKey(item.edge))}
                {@const isPicked = activeEdge && edgeKey(activeEdge) === edgeKey(item.edge)}
                <li class:picked={Boolean(isPicked)}>
                  <button type="button" class="book-link ui-script" onclick={() => selectBook(item.book.id)}>
                    <span>{item.book.title}</span>
                    {#if item.book.year}<small>{formatYear(item.book.year)}</small>{/if}
                  </button>
                  <button type="button" class="edge-btn" onclick={() => selectEdge(item.edge)}>
                    <span class="badge kind-{item.edge.kind}">{t(`dictionaries.kind.${item.edge.kind}`)}</span>
                    {#if item.edge.count}<span class="count">{item.edge.count.toLocaleString()}</span>{/if}
                    {#if item.edge.page}<span class="page-ref">{item.edge.page}</span>{/if}
                  </button>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="ui-hint">—</p>
          {/if}
        </div>

        <div class="rel-col">
          <h3>{t('dictionaries.downstream', { count: relations.downstream.length })}</h3>
          {#if relations.downstream.length}
            <ul class="rel-list">
              {#each relations.downstream as item (edgeKey(item.edge))}
                {@const isPicked = activeEdge && edgeKey(activeEdge) === edgeKey(item.edge)}
                <li class:picked={Boolean(isPicked)}>
                  <button type="button" class="book-link ui-script" onclick={() => selectBook(item.book.id)}>
                    <span>{item.book.title}</span>
                    {#if item.book.year}<small>{formatYear(item.book.year)}</small>{/if}
                  </button>
                  <button type="button" class="edge-btn" onclick={() => selectEdge(item.edge)}>
                    <span class="badge kind-{item.edge.kind}">{t(`dictionaries.kind.${item.edge.kind}`)}</span>
                    {#if item.edge.count}<span class="count">{item.edge.count.toLocaleString()}</span>{/if}
                    {#if item.edge.page}<span class="page-ref">{item.edge.page}</span>{/if}
                  </button>
                </li>
              {/each}
            </ul>
          {:else}
            <p class="ui-hint">—</p>
          {/if}
        </div>
      </div>

      {#if activeEdge}
        {@const citingBook = bookById.get(activeEdge.citing)}
        {@const citedBook = bookById.get(activeEdge.cited)}
        {@const source = sourceById.get(activeEdge.sourceId)}
        <div class="quotes-box">
          <div class="quotes-head">
            <h3 class="ui-script">
              {citingBook?.title ?? activeEdge.citing}
              <span aria-hidden="true">←</span>
              {citedBook?.title ?? activeEdge.cited}
            </h3>
            <div class="quotes-badges">
              <span class="badge kind-{activeEdge.kind}">{t(`dictionaries.kind.${activeEdge.kind}`)}</span>
              <span class="badge tier-{activeEdge.tier}">{t(`dictionaries.tier.${activeEdge.tier}`)}</span>
              {#if activeEdge.count}
                <span class="badge">{t('dictionaries.entries', { count: activeEdge.count.toLocaleString() })}</span>
              {/if}
              {#if source}
                <a class="src-link" href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.author ?? source.title}{activeEdge.page ? ` (${activeEdge.page})` : ''}
                </a>
              {/if}
            </div>
          </div>

          {#if activeEdge.note}
            <p class="edge-note">{activeEdge.note}</p>
          {/if}

          {#if activeEdge.samples?.length}
            <ul class="samples">
              {#each activeEdge.samples as sample, index (`${sample.char}:${index}`)}
                <li>
                  <button type="button" class="char-btn ui-script" title={sample.char} onclick={() => choose(sample.char)}>{sample.char}</button>
                  <span class="quote ui-script">{sample.quote}</span>
                  <span class="sample-tail">
                    {#if sample.loc}<span class="loc">{sample.loc}</span>{/if}
                    {#if isSingleHanQuery(sample.char)}
                      <button type="button" class="trace-mini" onclick={() => openCharTrace(sample.char)}>{t('dictionaries.traceGo')}</button>
                    {/if}
                  </span>
                </li>
              {/each}
            </ul>
          {/if}
        </div>
      {/if}
    </section>
  {/if}

  {#if graph?.sources.length}
    <details class="sources-box">
      <summary>{t('dictionaries.sources', { count: graph.sources.length })}</summary>
      <ul>
        {#each graph.sources as src (src.id)}
          <li>
            <a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a>
            {#if src.author} — {src.author}{/if}
            {#if src.licence} <span class="chip">{src.licence}</span>{/if}
            {#if src.note}<span class="src-note">{src.note}</span>{/if}
          </li>
        {/each}
      </ul>
    </details>
  {/if}
  {/if}
</div>

<style>
  .dict-page { --dg-base: light-dark(#b5362a, #e87a6e); display: flex; flex-direction: column; gap: var(--ui-space-lg); }
  .trace-strip { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); padding: 8px 12px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); }
  .trace-inline-form { display: inline-flex; align-items: center; gap: 6px; }
  .trace-inline-input { inline-size: 162px; }
  .trace-pills { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }
  .trace-pill { inline-size: 32px; block-size: 30px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink); font-size: 16px; line-height: 1; cursor: pointer; display: grid; place-items: center; }
  .trace-pill:hover, .trace-pill.on { border-color: var(--p-accent); background: var(--p-accent-soft); color: var(--p-accent-ink); }
  .sample-tail { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
  .trace-mini { padding: 2px 7px; border-radius: 4px; border: 1px solid var(--ui-color-border-strong); background: var(--ui-color-surface); color: var(--p-accent-ink); font-size: 11px; cursor: pointer; }
  .trace-mini:hover { border-color: var(--p-accent); background: var(--p-accent-soft); }
  .toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-md); }
  .views { display: inline-flex; flex-wrap: wrap; gap: 4px; padding: 3px; border-radius: var(--ui-radius-md); background: var(--ui-color-surface-sunken); border: 1px solid var(--ui-color-border); }
  .tab { border: 0; background: transparent; color: var(--ui-color-ink-soft); padding: 6px 12px; border-radius: var(--ui-radius-sm); font-size: var(--ui-text-sm); cursor: pointer; }
  .tab:hover { color: var(--ui-color-ink); background: var(--ui-color-surface-hover); }
  .tab.on { background: var(--ui-color-surface); color: var(--ui-color-ink); font-weight: 600; box-shadow: 0 1px 2px rgb(0 0 0 / 0.08); }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); }
  .search { inline-size: 210px; }
  .toggle { padding: 6px 12px; border-radius: var(--ui-radius-sm); border: 1px solid var(--ui-color-border-strong); background: var(--ui-color-surface); color: var(--ui-color-ink); font-size: var(--ui-text-sm); cursor: pointer; }
  .toggle.on { background: var(--p-accent-soft); border-color: var(--p-accent); color: var(--p-accent-ink); font-weight: 600; }
  .stat { font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); }

  .graph-shell { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; }
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 8px 14px; border-bottom: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: var(--ui-text-xs, 12px); color: var(--ui-color-ink-muted); }
  .leg { display: inline-flex; align-items: center; gap: 6px; }
  .leg.sep { margin-inline-start: auto; }
  .line { display: inline-block; inline-size: 18px; block-size: 0; border-block-start: 2px solid var(--p-accent); }
  .line.base { border-block-start-width: 3px; border-color: var(--dg-base); }
  .line.aligned { border-block-start-style: dotted; border-color: var(--p-accent); }
  .line.derived { border-block-start-style: dashed; border-color: var(--ui-color-ink-muted); }

  .canvas-scroll { overflow: auto; max-block-size: 460px; padding: 8px; }
  .graph-svg { display: block; max-width: none; flex-shrink: 0; color: var(--ui-color-ink-muted); }

  .edge { fill: none; stroke: var(--p-accent); opacity: 0.62; cursor: pointer; transition: opacity 0.12s; }
  .edge.kind-base { stroke: var(--dg-base); opacity: 0.82; }
  .edge.kind-aligned { stroke: var(--p-accent); stroke-dasharray: 2 3; opacity: 0.72; }
  .edge.kind-derived { stroke: var(--ui-color-ink-muted); stroke-dasharray: 5 4; opacity: 0.56; }
  .edge:hover, .edge.picked { opacity: 1; }
  .edge.dim { opacity: 0.16; }

  .node { cursor: pointer; transition: opacity 0.12s; }
  .node rect { fill: var(--ui-color-surface); stroke: var(--ui-color-border-strong); stroke-width: 1.2; }
  .node.fam-early rect { stroke: var(--p-accent); }
  .node.fam-haipian rect { stroke: var(--dg-base); }
  .node.fam-modern rect { fill: var(--p-accent-soft); stroke: var(--p-accent); }
  .node:hover rect { fill: var(--ui-color-surface-hover); }
  .node.selected rect { fill: var(--p-accent-soft); stroke: var(--dg-base); stroke-width: 2; }
  .node.dim { opacity: 0.42; }
  .node-title { fill: var(--ui-color-ink); font-size: 13px; font-weight: 600; }
  .node-meta { fill: var(--ui-color-ink-muted); font-size: 11px; }

  .book-panel { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); padding: var(--ui-space-lg); display: flex; flex-direction: column; gap: var(--ui-space-lg); }
  .book-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: var(--ui-space-md); }
  .book-title { margin: 0; font-size: 1.35rem; color: var(--ui-color-ink); }
  .book-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 4px 0 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-soft); }
  .alt { margin: 4px 0 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); }
  .chip { display: inline-block; padding: 1px 7px; border-radius: 999px; border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: 12px; color: var(--ui-color-ink-soft); }

  .rel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-lg); }
  @media (max-width: 720px) { .rel-grid { grid-template-columns: 1fr; } }
  .rel-col h3 { margin: 0 0 8px; font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); text-transform: uppercase; letter-spacing: 0.03em; }
  .rel-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; max-block-size: 260px; overflow: auto; }
  .rel-list li { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 8px; border-radius: var(--ui-radius-sm); border: 1px solid var(--ui-color-border); background: var(--ui-color-surface); }
  .rel-list li.picked { border-color: var(--p-accent); background: var(--p-accent-soft); }
  .book-link { border: 0; background: transparent; padding: 0; text-align: start; color: var(--ui-color-ink); font-size: 14px; cursor: pointer; display: inline-flex; align-items: baseline; gap: 6px; min-inline-size: 0; }
  .book-link:hover { color: var(--p-accent-ink); text-decoration: underline; }
  .book-link small { color: var(--ui-color-ink-muted); font-size: 11px; }
  .edge-btn { border: 0; background: transparent; padding: 0; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; flex-shrink: 0; }
  .badge { padding: 1px 6px; border-radius: 4px; font-size: 11px; border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink-soft); }
  .badge.kind-base { border-color: var(--dg-base); color: var(--dg-base); }
  .badge.kind-quotes { border-color: var(--p-accent); color: var(--p-accent-ink); }
  .count { font-size: 12px; font-weight: 600; color: var(--ui-color-ink); font-variant-numeric: tabular-nums; }
  .page-ref { font-size: 11px; color: var(--ui-color-ink-muted); }

  .quotes-box { border-top: 1px solid var(--ui-color-border); padding-top: var(--ui-space-md); display: flex; flex-direction: column; gap: 10px; }
  .quotes-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
  .quotes-head h3 { margin: 0; font-size: 1rem; color: var(--ui-color-ink); }
  .quotes-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .src-link { font-size: 12px; color: var(--p-accent-ink); text-decoration: none; }
  .src-link:hover { text-decoration: underline; }
  .edge-note { margin: 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-soft); }
  .samples { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .samples li { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; align-items: baseline; gap: 10px; padding: 6px 8px; border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); }
  .char-btn { inline-size: 34px; block-size: 34px; border: 1px solid var(--ui-color-border-strong); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface); color: var(--ui-color-ink); font-size: 20px; line-height: 1; cursor: pointer; display: grid; place-items: center; }
  .char-btn:hover { border-color: var(--p-accent); background: var(--p-accent-soft); }
  .quote { font-size: 14px; color: var(--ui-color-ink); line-height: 1.5; }
  .loc { font-size: 11px; color: var(--ui-color-ink-muted); white-space: nowrap; }

  .sources-box { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); padding: 10px 14px; background: var(--ui-color-surface); font-size: var(--ui-text-sm); color: var(--ui-color-ink-soft); }
  .sources-box summary { cursor: pointer; font-weight: 600; color: var(--ui-color-ink); }
  .sources-box ul { margin: 10px 0 0; padding-inline-start: 18px; display: flex; flex-direction: column; gap: 6px; }
  .sources-box a { color: var(--p-accent-ink); }
  .src-note { display: block; font-size: 12px; color: var(--ui-color-ink-muted); }
</style>
