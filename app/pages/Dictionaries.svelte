<script>
  import Wiki from '../ui/Wiki.svelte'
  import { bookRelations, edgeKey, filterGraph, layoutGraph, preferredViewForBook, scrollTargetForNode, VIEWS } from '../../src/dictionary-graph.js'
  import { FEATURED_TRACE_CHARS, isSingleHanQuery, parseTraceInput } from '../../src/dictionary-trace.js'
  import { charDictionaryEntries } from '../lib/data.js'
  import { backOr, goDictionaryTrace, route, setQuery } from '../lib/route.svelte.js'
  import { dragScroll } from '../lib/drag-scroll.js'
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

  let view = $state(/** @type {GraphView} */ ('backbone'))
  let search = $state('')
  let traceInput = $state('')
  let focusOnly = $state(false)
  let hoveredId = $state(/** @type {string | null} */ (null))
  let selectedEdgeKey = $state(/** @type {string | null} */ (null))
  let canvasScrollEl = $state(/** @type {HTMLDivElement | null} */ (null))
  let canvasWidth = $state(0)
  /** `null` means auto-fit to container width; a number is an explicit zoom factor. */
  let zoom = $state(/** @type {number | null} */ (null))

  const traceChar = $derived(isSingleHanQuery(route.q) ? route.q.trim() : '')

  // Start fetching the character's gzip shard in parallel with the dictionary graph chunk so the
  // two requests never form a serial waterfall on initial load.
  $effect(() => {
    if (traceChar) void charDictionaryEntries(traceChar).catch(() => {})
  })

  const bookById = $derived(new Map((graph?.books ?? []).map(book => [book.id, book])))
  const sourceById = $derived(new Map((graph?.sources ?? []).map(source => [source.id, source])))
  const queryBookId = $derived(route.q?.trim() ?? '')

  let lastSyncedBook = ''
  $effect(() => {
    if (!graph) return
    if (!queryBookId || !bookById.has(queryBookId)) {
      lastSyncedBook = ''
      return
    }
    if (queryBookId === lastSyncedBook) return
    lastSyncedBook = queryBookId
    const nextView = preferredViewForBook(graph, queryBookId, view)
    if (nextView !== view) {
      view = nextView
      zoom = null
    }
  })

  const selectedId = $derived.by(() => {
    if (!graph) return null
    if (queryBookId && bookById.has(queryBookId)) return queryBookId
    if (view === 'haipian') return 'hp-xinjiao-zhiyin'
    if (view === 'sawndip') return 'gz-1989'
    if (view === 'backbone') return 'kangxi'
    return 'guangyun'
  })

  const viewBookIds = $derived.by(() => {
    if (!graph) return new Set()
    return new Set(filterGraph(graph, { view }).books.map(book => book.id))
  })

  const viewCounts = $derived.by(() => {
    const g = graph
    if (!g) return null
    return /** @type {Record<GraphView, number>} */ (
      Object.fromEntries(VIEWS.map(item => [item, filterGraph(g, { view: item }).books.length]))
    )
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

  const fitScale = $derived.by(() => {
    if (!canvasWidth || !layout.width) return 1
    const minAuto = canvasWidth < 520 ? 0.72 : 0.62
    return Math.min(1, Math.max(minAuto, (canvasWidth - 16) / layout.width))
  })
  const activeScale = $derived(zoom === null ? fitScale : zoom)

  let lastScrolledTarget = ''
  $effect(() => {
    const el = canvasScrollEl
    if (!el || !canvasWidth || !selectedId) {
      if (!el) lastScrolledTarget = ''
      return
    }
    const node = layout.nodes.find(item => item.book.id === selectedId)
    if (!node) return
    const targetKey = `${view}:${selectedId}:${focusOnly}`
    if (targetKey === lastScrolledTarget) return
    const isInitial = !lastScrolledTarget
    lastScrolledTarget = targetKey
    const scale = activeScale
    const raf = requestAnimationFrame(() => {
      if (!el.isConnected) return
      const styles = getComputedStyle(el)
      const paddingX = parseFloat(styles.paddingLeft) || 0
      const paddingY = parseFloat(styles.paddingTop) || 0
      const { left, top } = scrollTargetForNode(node, {
        scale,
        viewportWidth: el.clientWidth,
        viewportHeight: el.clientHeight,
        contentWidth: el.scrollWidth,
        contentHeight: el.scrollHeight,
        paddingX,
        paddingY,
      })
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      el.scrollTo({ left, top, behavior: isInitial || reduced ? 'instant' : 'smooth' })
    })
    return () => cancelAnimationFrame(raf)
  })

  const selectedBook = $derived(selectedId ? bookById.get(selectedId) ?? null : null)
  const relations = $derived(graph && selectedId ? bookRelations(graph, selectedId) : { upstream: [], downstream: [] })
  const maxUpstreamCount = $derived(Math.max(1, ...relations.upstream.map(r => r.edge.count ?? 0)))
  const maxDownstreamCount = $derived(Math.max(1, ...relations.downstream.map(r => r.edge.count ?? 0)))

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
    const picked = parseTraceInput(ch)
    if (!picked) return false
    goDictionaryTrace(picked)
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

  /** Block Enter submission while an IME composition is active (including Safari keyCode 229). @param {KeyboardEvent} event */
  function onTraceKeydown(event) {
    if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) {
      event.preventDefault()
    }
  }

  /** @param {GraphView} next */
  function pickView(next) {
    view = next
    focusOnly = false
    selectedEdgeKey = null
    zoom = null
  }

  /** @param {number} delta */
  function stepZoom(delta) {
    const next = Math.round((activeScale + delta) * 20) / 20
    zoom = Math.min(1.5, Math.max(0.45, next))
  }

  /** @param {number | undefined | null} year */
  function formatYear(year) {
    if (year === undefined || year === null) return ''
    return year < 0 ? `${Math.abs(year)} BCE` : String(year)
  }

  /** @param {number | null} minYear @param {number | null} maxYear */
  function formatRange(minYear, maxYear) {
    if (minYear === null) return ''
    if (maxYear === null || minYear === maxYear) return formatYear(minYear)
    return `${formatYear(minYear)}–${formatYear(maxYear)}`
  }

  /** @param {string} title */
  function shortTitle(title) {
    let width = 0
    let out = ''
    for (const ch of title) {
      const cp = ch.codePointAt(0) ?? 0
      const w = cp <= 0x1eff ? 0.55 : 1
      if (width + w > 10.5) return `${out.trimEnd()}…`
      width += w
      out += ch
    }
    return title
  }
</script>

<svelte:head>
  {#if traceChar}
    <link rel="preconnect" href="https://glyphatlas.org" />
  {/if}
</svelte:head>

<div class="ui-page dict-page" data-width="wide">
  {#if !(traceChar && graph)}
    <header class="ui-page-head">
      <div class="wiki-heading">
        <h1 class="ui-page-title">{t('dictionaries.title')}</h1>
        <Wiki />
      </div>
      <p class="ui-page-intro">{t('dictionaries.intro')}</p>
    </header>
  {/if}

  {#if traceChar && graph}
    <Wiki />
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
      <label class="ui-visually-hidden" for="dict-trace-input">{t('dictionaries.tracePlaceholder')}</label>
      <input
        id="dict-trace-input"
        class="ui-input trace-inline-input ui-script"
        type="search"
        bind:value={traceInput}
        onkeydown={onTraceKeydown}
        placeholder={t('dictionaries.tracePlaceholder')}
        maxlength="12"
      />
      <button type="submit" class="ui-button" data-size="sm">{t('dictionaries.traceGo')}</button>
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
          title={t(`dictionaries.viewTip.${item}`)}
          onclick={() => pickView(item)}
        >
          <span>{t(`dictionaries.view.${item}`)}</span>
          {#if viewCounts}
            <span class="tab-count">{viewCounts[item]}</span>
          {/if}
        </button>
      {/each}
    </div>
    <div class="controls">
      <label class="ui-visually-hidden" for="dict-book-filter">{t('dictionaries.search')}</label>
      <input
        id="dict-book-filter"
        class="ui-input search"
        type="search"
        data-primary
        bind:value={search}
        placeholder={t('dictionaries.search')}
      />
      {#if selectedBook && selectedInView}
        <button
          type="button"
          class="ui-button"
          data-size="sm"
          aria-pressed={focusOnly}
          onclick={() => { focusOnly = !focusOnly }}
        >{focusOnly ? t('dictionaries.showAll') : t('dictionaries.focus')}</button>
      {/if}
      <span class="ui-count stat">{t('dictionaries.stats', { books: filtered.books.length, edges: filtered.edges.length })}</span>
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
        <div class="zoom-bar" role="group" aria-label={t('dictionaries.zoomFit')}>
          <button type="button" class="zoom-btn" aria-label={t('dictionaries.zoomOut')} onclick={() => stepZoom(-0.15)}>−</button>
          <button
            type="button"
            class="zoom-btn zoom-fit"
            class:on={zoom === null}
            aria-pressed={zoom === null}
            onclick={() => { zoom = null }}
          >{t('dictionaries.zoomFit')}</button>
          <button
            type="button"
            class="zoom-btn"
            class:on={zoom === 1}
            aria-pressed={zoom === 1}
            aria-label={`${Math.round(activeScale * 100)}% — ${t('dictionaries.zoomReset')}`}
            onclick={() => { zoom = 1 }}
          >{Math.round(activeScale * 100)}%</button>
          <button type="button" class="zoom-btn" aria-label={t('dictionaries.zoomIn')} onclick={() => stepZoom(0.15)}>+</button>
        </div>
      </div>
      <div class="canvas-scroll" bind:this={canvasScrollEl} bind:clientWidth={canvasWidth} use:dragScroll>
        <svg
          class="graph-svg"
          width={Math.round(layout.width * activeScale)}
          height={Math.round(layout.height * activeScale)}
          viewBox="0 0 {layout.width} {layout.height}"
          role="img"
          aria-label={t('dictionaries.graphLabel')}
        >
          <defs>
            <marker id="dg-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 1 2 L 8 5 L 1 8 z" fill="currentColor" />
            </marker>
          </defs>

          <g class="col-guides" aria-hidden="true">
            {#each layout.columns as col (col.col)}
              {#if col.col > 0}
                <line class="col-sep" x1={col.x - 42} y1="12" x2={col.x - 42} y2={layout.height - 12} />
              {/if}
              {#if col.minYear !== null}
                <text class="col-label" x={col.x + col.w / 2} y="22" text-anchor="middle">{formatRange(col.minYear, col.maxYear)}</text>
              {/if}
            {/each}
          </g>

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
      <button type="button" class="ui-button" data-size="sm" onclick={loadGraph}>{t('dictionaries.retry')}</button>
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
            <span class="meta-pill">{t(`dictionaries.family.${selectedBook.family}`)}</span>
            {#if selectedBook.subfamily}<span class="meta-pill">{t(`dictionaries.subfamily.${selectedBook.subfamily}`)}</span>{/if}
            {#if selectedBook.entries}<span class="meta-pill">{t('dictionaries.entries', { count: selectedBook.entries.toLocaleString() })}</span>{/if}
          </p>
          {#if selectedBook.alt?.length}
            <p class="alt ui-script">{selectedBook.alt.join(' · ')}</p>
          {/if}
        </div>
      </div>

      <div class="rel-grid">
        <div class="rel-col">
          <h3>{t('dictionaries.upstream', { count: relations.upstream.length })}</h3>
          {#if relations.upstream.length}
            <ul class="rel-list">
              {#each relations.upstream as item (edgeKey(item.edge))}
                {@const isPicked = activeEdge && edgeKey(activeEdge) === edgeKey(item.edge)}
                {@const barPct = item.edge.count ? Math.max(4, Math.round((item.edge.count / maxUpstreamCount) * 100)) : 0}
                <li class:picked={Boolean(isPicked)} style:--bar="{barPct}%">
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
                {@const barPct = item.edge.count ? Math.max(4, Math.round((item.edge.count / maxDownstreamCount) * 100)) : 0}
                <li class:picked={Boolean(isPicked)} style:--bar="{barPct}%">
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
                      <button type="button" class="ui-button trace-mini" data-size="sm" onclick={() => openCharTrace(sample.char)}>{t('dictionaries.traceGo')}</button>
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
            {#if src.licence} <span class="meta-pill">{src.licence}</span>{/if}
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
  .trace-strip { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); padding: var(--ui-space-sm) var(--ui-space-lg); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); }
  .trace-inline-form { display: inline-flex; align-items: center; gap: var(--ui-space-xs); }
  .trace-inline-input { inline-size: 162px; min-block-size: var(--ui-control-h-sm); }
  .trace-pills { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-2xs); min-inline-size: 0; }
  .trace-pill { inline-size: 30px; block-size: 28px; flex: none; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink); font-size: 16px; line-height: 1; cursor: pointer; display: grid; place-items: center; transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
  .trace-pill:hover, .trace-pill.on { border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); color: var(--ui-color-accent-ink); }
  @media (max-width: 640px) {
    .trace-strip { padding: var(--ui-space-sm); }
    .trace-pills { flex-wrap: nowrap; overflow-x: auto; max-inline-size: 100%; scrollbar-width: none; }
    .trace-pills::-webkit-scrollbar { display: none; }
  }
  .sample-tail { display: inline-flex; align-items: center; gap: var(--ui-space-xs); white-space: nowrap; }
  .trace-mini { min-block-size: 24px; padding-inline: var(--ui-space-sm); font-size: var(--ui-text-2xs); }
  .toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-md); }
  .views { display: inline-flex; flex-wrap: wrap; gap: 3px; padding: 3px; border-radius: var(--ui-radius-md); background: var(--ui-color-surface-sunken); border: 1px solid var(--ui-color-border); }
  .tab { display: inline-flex; align-items: center; gap: 6px; border: 0; background: transparent; color: var(--ui-color-ink-soft); padding: 5px 11px; border-radius: var(--ui-radius-sm); font-size: var(--ui-text-sm); cursor: pointer; transition: background-color var(--ui-duration-fast) var(--ui-ease), color var(--ui-duration-fast) var(--ui-ease); }
  .tab:hover { color: var(--ui-color-ink); background: var(--ui-color-surface-hover); }
  .tab.on { background: var(--ui-color-surface); color: var(--ui-color-ink); font-weight: var(--ui-weight-semibold); box-shadow: var(--ui-shadow-1); }
  .tab-count { font-size: var(--ui-text-2xs); font-variant-numeric: tabular-nums; font-weight: var(--ui-weight-normal); color: var(--ui-color-ink-muted); padding: 1px 5px; border-radius: 999px; background: var(--ui-color-surface-sunken); }
  .tab.on .tab-count { color: var(--ui-color-ink-soft); }
  .controls { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); }
  .search { inline-size: 200px; min-block-size: var(--ui-control-h-sm); }
  .stat { font-size: var(--ui-text-xs); }

  .graph-shell { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; }
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: var(--ui-space-sm) var(--ui-space-lg); border-bottom: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .leg { display: inline-flex; align-items: center; gap: 6px; }
  .leg.sep { margin-inline-start: auto; }
  .line { display: inline-block; inline-size: 16px; block-size: 0; border-block-start: 2px solid var(--ui-color-accent); }
  .line.base { border-block-start-width: 3px; border-color: var(--dg-base); }
  .line.aligned { border-block-start-style: dotted; border-color: var(--ui-color-accent); }
  .line.derived { border-block-start-style: dashed; border-color: var(--ui-color-ink-muted); }

  .zoom-bar { display: inline-flex; align-items: center; border: 1px solid var(--ui-color-border-strong); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface); overflow: hidden; }
  .zoom-btn { border: 0; border-inline-end: 1px solid var(--ui-color-border); background: transparent; color: var(--ui-color-ink-soft); min-block-size: 24px; padding: 0 7px; font-size: var(--ui-text-2xs); font-variant-numeric: tabular-nums; cursor: pointer; }
  .zoom-btn:last-child { border-inline-end: 0; }
  .zoom-btn:hover { background: var(--ui-color-surface-hover); color: var(--ui-color-ink); }
  .zoom-btn.on { background: var(--ui-color-accent-soft); color: var(--ui-color-accent-ink); font-weight: var(--ui-weight-semibold); }

  .canvas-scroll { overflow: auto; max-block-size: 480px; padding: var(--ui-space-sm); cursor: grab; }
  .canvas-scroll:global([data-dragging='true']) { cursor: grabbing; user-select: none; }
  .graph-svg { display: block; max-width: none; flex-shrink: 0; color: var(--ui-color-ink-muted); }
  .col-sep { stroke: var(--ui-color-border); stroke-width: 1; stroke-dasharray: 2 4; opacity: 0.75; }
  .col-label { fill: var(--ui-color-ink-muted); font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; }

  .edge { fill: none; stroke: var(--ui-color-accent); opacity: 0.65; cursor: pointer; transition: opacity var(--ui-duration-fast) var(--ui-ease); }
  .edge.kind-base { stroke: var(--dg-base); opacity: 0.85; }
  .edge.kind-aligned { stroke: var(--ui-color-accent); stroke-dasharray: 2 3; opacity: 0.72; }
  .edge.kind-derived { stroke: var(--ui-color-ink-muted); stroke-dasharray: 5 4; opacity: 0.56; }
  .edge:hover, .edge.picked { opacity: 1; }
  .edge.dim { opacity: 0.09; }

  .node { cursor: pointer; transition: opacity var(--ui-duration-fast) var(--ui-ease); }
  .node rect { fill: var(--ui-color-surface); stroke: var(--ui-color-border-strong); stroke-width: 1.2; }
  .node.fam-early rect { stroke: var(--ui-color-accent); }
  .node.fam-haipian rect { stroke: var(--dg-base); }
  .node.fam-modern rect { fill: var(--ui-color-accent-soft); stroke: var(--ui-color-accent); }
  .node.fam-sawndip rect { stroke: var(--ui-color-accent); }
  .node:hover rect { fill: var(--ui-color-surface-hover); }
  .node.selected rect { fill: var(--ui-color-accent-soft); stroke: var(--dg-base); stroke-width: 2; }
  .node.dim { opacity: 0.36; }
  .node-title { fill: var(--ui-color-ink); font-size: 13px; font-weight: 600; }
  .node-meta { fill: var(--ui-color-ink-muted); font-size: 11px; }

  .book-panel { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); padding: var(--ui-space-xl); display: flex; flex-direction: column; gap: var(--ui-space-lg); }
  .book-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-start; gap: var(--ui-space-md); }
  .book-title { margin: 0; font-size: var(--ui-text-xl); color: var(--ui-color-ink); }
  .book-meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); margin: var(--ui-space-2xs) 0 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-soft); }
  .alt { margin: var(--ui-space-2xs) 0 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); }
  .meta-pill { display: inline-block; padding: 1px 8px; border-radius: var(--ui-radius-pill); border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: var(--ui-text-xs); color: var(--ui-color-ink-soft); }

  .rel-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--ui-space-lg); }
  @media (max-width: 720px) { .rel-grid { grid-template-columns: 1fr; } }
  .rel-col h3 { margin: 0 0 var(--ui-space-sm); font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); text-transform: uppercase; letter-spacing: var(--ui-tracking-caps); }
  .rel-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--ui-space-2xs); max-block-size: 260px; overflow: auto; }
  .rel-list li {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    padding: 5px 8px;
    border-radius: var(--ui-radius-sm);
    border: 1px solid var(--ui-color-border);
    background: linear-gradient(to right, color-mix(in srgb, var(--ui-color-accent-soft) 55%, transparent) var(--bar, 0%), var(--ui-color-surface) var(--bar, 0%));
  }
  .rel-list li.picked { border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); }
  .book-link { border: 0; background: transparent; padding: 0; text-align: start; color: var(--ui-color-ink); font-size: var(--ui-text-md); cursor: pointer; display: inline-flex; align-items: baseline; gap: var(--ui-space-xs); min-inline-size: 0; }
  .book-link:hover { color: var(--ui-color-accent-ink); text-decoration: underline; }
  .book-link small { color: var(--ui-color-ink-muted); font-size: var(--ui-text-2xs); font-variant-numeric: tabular-nums; }
  .edge-btn { border: 0; background: transparent; padding: 0; display: inline-flex; align-items: center; gap: var(--ui-space-xs); cursor: pointer; flex-shrink: 0; }
  .badge { padding: 1px 6px; border-radius: var(--ui-radius-xs); font-size: var(--ui-text-2xs); border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink-soft); }
  .badge.kind-base { border-color: var(--dg-base); color: var(--dg-base); }
  .badge.kind-quotes { border-color: var(--ui-color-accent); color: var(--ui-color-accent-ink); }
  .count { font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); color: var(--ui-color-ink); font-variant-numeric: tabular-nums; }
  .page-ref { font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); }

  .quotes-box { border-top: 1px solid var(--ui-color-border); padding-top: var(--ui-space-lg); display: flex; flex-direction: column; gap: var(--ui-space-md); }
  .quotes-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-sm); }
  .quotes-head h3 { margin: 0; font-size: var(--ui-text-lg); color: var(--ui-color-ink); }
  .quotes-badges { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-xs); }
  .src-link { font-size: var(--ui-text-xs); color: var(--ui-color-accent-ink); text-decoration: none; }
  .src-link:hover { text-decoration: underline; }
  .edge-note { margin: 0; font-size: var(--ui-text-sm); color: var(--ui-color-ink-soft); }
  .samples { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: var(--ui-space-xs); }
  .samples li { display: grid; grid-template-columns: 36px minmax(0, 1fr) auto; align-items: baseline; gap: var(--ui-space-md); padding: var(--ui-space-xs) var(--ui-space-sm); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); }
  .char-btn { inline-size: 34px; block-size: 34px; border: 1px solid var(--ui-color-border-strong); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface); color: var(--ui-color-ink); font-size: 20px; line-height: 1; cursor: pointer; display: grid; place-items: center; }
  .char-btn:hover { border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); }
  .quote { font-size: var(--ui-text-md); color: var(--ui-color-ink); line-height: var(--ui-leading-normal); }
  .loc { font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); white-space: nowrap; }

  .sources-box { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); padding: var(--ui-space-md) var(--ui-space-lg); background: var(--ui-color-surface); font-size: var(--ui-text-sm); color: var(--ui-color-ink-soft); }
  .sources-box summary { cursor: pointer; font-weight: var(--ui-weight-semibold); color: var(--ui-color-ink); }
  .sources-box ul { margin: var(--ui-space-md) 0 0; padding-inline-start: 18px; display: flex; flex-direction: column; gap: var(--ui-space-xs); }
  .sources-box a { color: var(--ui-color-accent-ink); }
  .src-note { display: block; font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
</style>
