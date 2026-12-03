<script>
  import { edgeKey, layoutGraph } from '../../src/dictionary-graph.js'
  import { buildCharacterTrace, CORPUS_SOURCE_BY_BOOK, FEATURED_TRACE_CHARS, glossSegments, isSingleHanQuery } from '../../src/dictionary-trace.js'
  import { charDictionaryEntries } from '../lib/data.js'
  import { dragScroll } from '../lib/drag-scroll.js'
  import { t } from '../lib/i18n.svelte.js'

  /** @typedef {import('../../src/dictionary-graph.js').DictionaryGraph} DictionaryGraph */
  /** @typedef {import('../../src/dictionary-trace.js').RawCharEntry} RawCharEntry */

  /** @type {{ char: string, graph: DictionaryGraph, onback: () => void, onselectbook: (id: string) => void, onselectchar: (ch: string) => void }} */
  let { char, graph, onback, onselectbook, onselectchar } = $props()

  let rawByBook = $state(/** @type {Record<string, RawCharEntry[]> | null} */ (null))
  let loading = $state(true)
  let loadFailed = $state(false)
  let showCites = $state(true)
  let showEchoes = $state(true)
  /** @type {'all' | 'cites' | 'echoes'} */
  let witnessFilter = $state('all')
  let hoveredId = $state(/** @type {string | null} */ (null))
  let hoverRow = $state(/** @type {string | null} */ (null))
  let hoverCol = $state(/** @type {string | null} */ (null))
  let flashedId = $state(/** @type {string | null} */ (null))
  let charInput = $state('')
  let canvasWidth = $state(0)
  /** `null` = auto-fit DAG cleanly to container width; number = explicit zoom factor. */
  let zoom = $state(/** @type {number | null} */ (null))

  let loadToken = 0
  function loadEntries(/** @type {string} */ target) {
    const token = ++loadToken
    loading = true
    loadFailed = false
    rawByBook = null
    witnessFilter = 'all'
    zoom = null
    charDictionaryEntries(target).then(found => {
      if (token !== loadToken) return
      rawByBook = found
      loading = false
    }).catch(() => {
      if (token !== loadToken) return
      loadFailed = true
      loading = false
    })
  }

  $effect(() => {
    loadEntries(char)
  })

  const bookById = $derived(new Map(graph.books.map(b => [b.id, b])))
  const sourceById = $derived(new Map(graph.sources.map(s => [s.id, s])))
  const trace = $derived(rawByBook ? buildCharacterTrace(char, rawByBook, graph) : null)
  const layout = $derived(trace ? layoutGraph(trace.books, trace.edges) : { nodes: [], edges: [], columns: [], width: 0, height: 0 })

  const fitScale = $derived.by(() => {
    if (!canvasWidth || !layout.width) return 1
    const minAuto = canvasWidth < 520 ? 0.72 : 0.62
    return Math.min(1, Math.max(minAuto, (canvasWidth - 16) / layout.width))
  })
  const activeScale = $derived(zoom === null ? fitScale : zoom)

  const neighborIds = $derived.by(() => {
    /** @type {Set<string>} */
    const set = new Set()
    if (!hoveredId) return set
    set.add(hoveredId)
    for (const item of layout.edges) {
      if (item.edge.citing === hoveredId) set.add(item.edge.cited)
      if (item.edge.cited === hoveredId) set.add(item.edge.citing)
    }
    return set
  })

  const matrixLookup = $derived.by(() => {
    /** @type {Map<string, import('../../src/dictionary-graph.js').GraphEdge>} */
    const map = new Map()
    if (!trace) return map
    for (const edge of trace.edges) map.set(`${edge.citing}|${edge.cited}`, edge)
    return map
  })

  const incomingByBook = $derived.by(() => {
    /** @type {Map<string, import('../../src/dictionary-graph.js').GraphEdge[]>} */
    const map = new Map()
    if (!trace) return map
    for (const edge of trace.edges) {
      const list = map.get(edge.cited) ?? []
      list.push(edge)
      map.set(edge.cited, list)
    }
    return map
  })

  const outgoingByBook = $derived.by(() => {
    /** @type {Map<string, import('../../src/dictionary-graph.js').GraphEdge[]>} */
    const map = new Map()
    if (!trace) return map
    for (const edge of trace.edges) {
      const list = map.get(edge.citing) ?? []
      list.push(edge)
      map.set(edge.citing, list)
    }
    return map
  })

  const citeWitnessCount = $derived(
    (trace?.witnesses ?? []).filter(w => (outgoingByBook.get(w.book.id)?.length ?? 0) > 0 || w.entries.some(e => e.cites.length > 0)).length,
  )

  const echoWitnessCount = $derived(
    (trace?.witnesses ?? []).filter(w => w.book.id === 'shuowen' || w.entries.some(e => e.echoes.length > 0)).length,
  )

  const visibleWitnesses = $derived.by(() => {
    const list = trace?.witnesses ?? []
    if (witnessFilter === 'cites') {
      return list.filter(w => (outgoingByBook.get(w.book.id)?.length ?? 0) > 0 || w.entries.some(e => e.cites.length > 0))
    }
    if (witnessFilter === 'echoes') {
      return list.filter(w => w.book.id === 'shuowen' || w.entries.some(e => e.echoes.length > 0))
    }
    return list
  })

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
    return title.length > 10 ? `${title.slice(0, 9)}…` : title
  }

  /** Compact title for jump pills and matrix headers. @param {string} title */
  function compactTitle(title) {
    return title.replace(/（.*）/, '')
  }

  /** @param {string} bookId */
  function jumpToWitness(bookId) {
    if (witnessFilter !== 'all' && !visibleWitnesses.some(w => w.book.id === bookId)) {
      witnessFilter = 'all'
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(`trace-w-${bookId}`)
      if (!el) {
        onselectbook(bookId)
        return
      }
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      const titleBtn = el.querySelector('.w-title')
      if (titleBtn instanceof HTMLElement) titleBtn.focus({ preventScroll: true })
      flashedId = bookId
      setTimeout(() => { if (flashedId === bookId) flashedId = null }, 1500)
    })
  }

  /** @param {number} delta */
  function stepZoom(delta) {
    const next = Math.round((activeScale + delta) * 20) / 20
    zoom = Math.min(1.5, Math.max(0.45, next))
  }

  /** @param {SubmitEvent} event */
  function submitChar(event) {
    event.preventDefault()
    const trimmed = charInput.trim()
    const first = [...trimmed][0] ?? ''
    if (isSingleHanQuery(first)) {
      charInput = ''
      onselectchar(first)
    }
  }

  /** Block Enter submission while an IME composition is active (including Safari keyCode 229). @param {KeyboardEvent} event */
  function onCharKeydown(event) {
    if (event.key === 'Enter' && (event.isComposing || event.keyCode === 229)) {
      event.preventDefault()
    }
  }
</script>

<div class="trace-wrap" class:hide-cite={!showCites} class:hide-echo={!showEchoes}>
  <div class="trace-bar">
    <button type="button" class="ui-button" data-size="sm" onclick={onback}>
      <span aria-hidden="true">←</span> {t('dictionaries.traceBack')}
    </button>

    <form class="trace-form" onsubmit={submitChar}>
      <label class="ui-visually-hidden" for="trace-char-input">{t('dictionaries.tracePlaceholder')}</label>
      <input
        id="trace-char-input"
        class="ui-input trace-input ui-script"
        type="search"
        data-primary
        bind:value={charInput}
        onkeydown={onCharKeydown}
        placeholder={t('dictionaries.tracePlaceholder')}
        maxlength="4"
      />
      <button type="submit" class="ui-button" data-size="sm">{t('dictionaries.traceGo')}</button>
    </form>

    <div class="trace-toggles">
      <button
        type="button"
        class="ui-button"
        data-size="sm"
        aria-pressed={showCites}
        onclick={() => { showCites = !showCites }}
      >{t('dictionaries.traceCites')}</button>
      <button
        type="button"
        class="ui-button echo-btn"
        data-size="sm"
        class:on={showEchoes}
        aria-pressed={showEchoes}
        onclick={() => { showEchoes = !showEchoes }}
      >{t('dictionaries.traceEchoes')}</button>
    </div>
  </div>

  <div class="featured-row" role="group" aria-label={t('dictionaries.traceFeatured')}>
    {#each FEATURED_TRACE_CHARS as sample (sample)}
      <button
        type="button"
        class="feat-pill ui-script"
        class:on={sample === char}
        aria-pressed={sample === char}
        onclick={() => onselectchar(sample)}
      >{sample}</button>
    {/each}
  </div>

  {#if loading}
    <p class="ui-hint">{t('dictionaries.traceLoading')}</p>
  {:else if loadFailed}
    <p class="ui-hint" role="alert">
      {t('dictionaries.loadError')}
      <button type="button" class="ui-button" data-size="sm" onclick={() => loadEntries(char)}>{t('dictionaries.retry')}</button>
    </p>
  {:else if !trace || !trace.witnesses.length}
    <p class="ui-hint">{t('dictionaries.traceEmpty', { char })}</p>
  {:else}
    <section class="hero" aria-label={char}>
      <div class="hero-glyph ui-script" lang="und-Hani">{trace.char}</div>
      <div class="hero-meta">
        <div class="hero-chips">
          <h1 class="ui-mono code">{trace.code}</h1>
          <span class="meta-pill strong">{t('dictionaries.traceAttested', { count: trace.witnesses.length })}</span>
          <span class="meta-pill">{t('dictionaries.entries', { count: trace.totalEntries.toLocaleString() })}</span>
          <span class="meta-pill">{t('dictionaries.traceLinks', { count: trace.edges.length })}</span>
          {#if trace.echoBookCount > 0}
            <span class="meta-pill echo-chip">{t('dictionaries.traceEchoCount', { count: trace.echoBookCount })}</span>
          {/if}
        </div>
        {#if trace.shuowenCore}
          <p class="sw-core ui-script">
            <span class="sw-label">{t('dictionaries.traceShuowen')}</span>{trace.shuowenCore}
          </p>
        {/if}
      </div>
    </section>

    {#if layout.nodes.length}
      <section class="graph-shell" aria-label={t('dictionaries.traceDag', { char: trace.char })}>
        <div class="legend">
          <span class="leg"><i class="line quotes"></i>{t('dictionaries.kind.quotes')}</span>
          <span class="leg"><i class="line aligned"></i>{t('dictionaries.kind.aligned')}</span>
          <span class="leg"><i class="box cited-only"></i>{t('dictionaries.traceCitedOnly')}</span>
          <span class="leg sep">{t('dictionaries.flow')}</span>
          <div class="zoom-bar" role="group" aria-label={t('dictionaries.zoomFit')}>
            <button type="button" class="zoom-btn" aria-label={t('dictionaries.zoomOut')} onclick={() => stepZoom(-0.15)}>−</button>
            <button
              type="button"
              class="zoom-btn"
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
        <div class="canvas-scroll" bind:clientWidth={canvasWidth} use:dragScroll>
          <svg
            class="graph-svg"
            width={Math.round(layout.width * activeScale)}
            height={Math.round(layout.height * activeScale)}
            viewBox="0 0 {layout.width} {layout.height}"
            role="img"
            aria-label={t('dictionaries.traceDag', { char: trace.char })}
          >
            <defs>
              <marker id="ct-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 2 L 8 5 L 1 8 z" fill="currentColor" />
              </marker>
            </defs>
            <g class="col-guides" aria-hidden="true">
              {#each layout.columns as col (col.col)}
                {#if col.col > 0}
                  <line class="col-sep" x1={col.x - 32} y1="12" x2={col.x - 32} y2={layout.height - 12} />
                {/if}
                {#if col.minYear !== null}
                  <text class="col-label" x={col.x + col.w / 2} y="22" text-anchor="middle">{formatRange(col.minYear, col.maxYear)}</text>
                {/if}
              {/each}
            </g>
            <g class="edges">
              {#each layout.edges as item (item.key)}
                {@const hit = hoveredId !== null && (item.edge.citing === hoveredId || item.edge.cited === hoveredId)}
                <path
                  d={item.path}
                  class="edge kind-{item.edge.kind}"
                  class:hi={hit}
                  class:dim={hoveredId !== null && !hit}
                  stroke-width={hit ? 2.6 : 1.7}
                  marker-end="url(#ct-arrow)"
                >
                  <title>{bookById.get(item.edge.citing)?.title ?? item.edge.citing} ← {bookById.get(item.edge.cited)?.title ?? item.edge.cited}</title>
                </path>
              {/each}
            </g>
            <g class="nodes">
              {#each layout.nodes as node (node.book.id)}
                {@const attested = trace.attestedIds.has(node.book.id)}
                {@const entryCnt = trace.witnesses.find(w => w.book.id === node.book.id)?.entries.length ?? 0}
                <g
                  class="node"
                  class:cited-only={!attested}
                  class:shuowen={node.book.id === 'shuowen'}
                  class:hi={hoveredId === node.book.id}
                  class:dim={hoveredId !== null && !neighborIds.has(node.book.id)}
                  transform="translate({node.x}, {node.y})"
                  role="button"
                  tabindex="0"
                  aria-label={`${node.book.title}${node.book.year ? ` (${formatYear(node.book.year)})` : ''}`}
                  onmouseenter={() => { hoveredId = node.book.id }}
                  onmouseleave={() => { hoveredId = null }}
                  onclick={() => jumpToWitness(node.book.id)}
                  onkeydown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); jumpToWitness(node.book.id) } }}
                >
                  <rect width={node.w} height={node.h} rx="6" ry="6" />
                  <text class="node-title ui-script" x="10" y="19">{shortTitle(node.book.title)}</text>
                  <text class="node-meta" x="10" y="34">
                    {formatYear(node.book.year)}{attested ? ` · ${entryCnt}` : ` · ${t('dictionaries.traceCitedTag')}`}
                  </text>
                  <title>{node.book.title}{node.book.year ? ` (${formatYear(node.book.year)})` : ''}</title>
                </g>
              {/each}
            </g>
          </svg>
        </div>
      </section>
    {/if}

    {#if trace.citingIds.length && trace.citedIds.length}
      <section class="matrix-shell" aria-labelledby="trace-matrix-title">
        <div class="legend">
          <strong id="trace-matrix-title">{t('dictionaries.traceMatrix')}</strong>
          <span class="leg sep">{t('dictionaries.traceMatrixAxis')}</span>
        </div>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div
          class="matrix-scroll"
          tabindex="0"
          role="region"
          aria-labelledby="trace-matrix-title"
          onmouseleave={() => { hoverRow = null; hoverCol = null }}
        >
          <table class="matrix">
            <thead>
              <tr>
                <th class="row-h corner" scope="col">{t('dictionaries.traceMatrixCorner')}</th>
                {#each trace.citedIds as cid (cid)}
                  <th
                    class="col-h ui-script"
                    class:cross={hoverCol === cid}
                    scope="col"
                    title={bookById.get(cid)?.title ?? cid}
                    onmouseenter={() => { hoverCol = cid; hoverRow = null }}
                  >
                    <button type="button" class="hdr-btn ui-script" onclick={() => jumpToWitness(cid)}>
                      {compactTitle(bookById.get(cid)?.title ?? cid)}
                    </button>
                  </th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each trace.citingIds as rid (rid)}
                {@const rb = bookById.get(rid)}
                <tr class:row-cross={hoverRow === rid}>
                  <th
                    class="row-h ui-script"
                    class:cross={hoverRow === rid}
                    scope="row"
                    onmouseenter={() => { hoverRow = rid; hoverCol = null }}
                  >
                    <button type="button" class="hdr-btn ui-script" onclick={() => jumpToWitness(rid)}>
                      {compactTitle(rb?.title ?? rid)}
                      {#if rb?.year}<small>{formatYear(rb.year)}</small>{/if}
                    </button>
                  </th>
                  {#each trace.citedIds as cid (cid)}
                    {@const edge = matrixLookup.get(`${rid}|${cid}`)}
                    {#if edge}
                      <td
                        class={edge.kind === 'aligned' ? 'hit-align' : 'hit'}
                        class:cross={hoverRow === rid || hoverCol === cid}
                        onmouseenter={() => { hoverRow = rid; hoverCol = cid }}
                      >
                        <button type="button" class="cell-btn" onclick={() => jumpToWitness(rid)} title={edge.note ?? ''}>
                          {edge.kind === 'aligned' ? '⇄' : '✓'}
                        </button>
                      </td>
                    {:else}
                      <td
                        class="empty"
                        class:cross={hoverRow === rid || hoverCol === cid}
                        onmouseenter={() => { hoverRow = rid; hoverCol = cid }}
                      >·</td>
                    {/if}
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    {/if}

    <section class="witness-bar" aria-label={t('dictionaries.witnessFilter')}>
      <div class="ui-chip-row" role="group" aria-label={t('dictionaries.witnessFilter')}>
        <button
          type="button"
          class="ui-chip"
          aria-pressed={witnessFilter === 'all'}
          onclick={() => { witnessFilter = 'all' }}
        >{t('dictionaries.witnessAll', { count: trace.witnesses.length })}</button>
        {#if citeWitnessCount > 0}
          <button
            type="button"
            class="ui-chip"
            aria-pressed={witnessFilter === 'cites'}
            onclick={() => { witnessFilter = 'cites' }}
          >{t('dictionaries.traceCites')} <span class="ui-count">{citeWitnessCount}</span></button>
        {/if}
        {#if trace.echoBookCount > 0}
          <button
            type="button"
            class="ui-chip"
            aria-pressed={witnessFilter === 'echoes'}
            onclick={() => { witnessFilter = 'echoes' }}
          >{t('dictionaries.traceEchoes')} <span class="ui-count">{echoWitnessCount}</span></button>
        {/if}
      </div>
      <div class="jump-rail" role="navigation" aria-label={t('dictionaries.traceWitnesses')}>
        {#each visibleWitnesses as w (w.book.id)}
          {@const hasEcho = w.entries.some(e => e.echoes.length > 0)}
          <button
            type="button"
            class="jump-pill ui-script"
            class:has-echo={hasEcho}
            onclick={() => jumpToWitness(w.book.id)}
          >
            {#if w.book.year}<span class="jump-yr">{formatYear(w.book.year)}</span>{/if}
            {compactTitle(w.book.title)}
          </button>
        {/each}
      </div>
    </section>

    <section class="witnesses" aria-label={t('dictionaries.traceWitnesses')}>
      {#each visibleWitnesses as w (w.book.id)}
        {@const outEdges = outgoingByBook.get(w.book.id) ?? []}
        {@const inEdges = incomingByBook.get(w.book.id) ?? []}
        {@const echoCnt = w.entries.reduce((s, e) => s + e.echoes.length, 0)}
        {@const src = sourceById.get(CORPUS_SOURCE_BY_BOOK[w.book.id] ?? '')}
        <article class="w-card" class:flash={flashedId === w.book.id} id={`trace-w-${w.book.id}`}>
          <header class="w-head">
            <div class="w-title-row">
              {#if w.book.year}<span class="w-year">{formatYear(w.book.year)}</span>{/if}
              <button type="button" class="w-title ui-script" onclick={() => onselectbook(w.book.id)}>{w.book.title}</button>
              {#if w.book.author}<span class="w-author">{w.book.author}</span>{/if}
              <span class="meta-pill">{w.book.period}</span>
              {#if echoCnt > 0}
                <span class="meta-pill echo-chip">{t('dictionaries.traceEchoBadge', { count: echoCnt })}</span>
              {/if}
            </div>
            {#if src}
              <span class="w-src">{src.author ?? src.title}{src.licence ? ` (${src.licence})` : ''}</span>
            {/if}
          </header>

          {#if outEdges.length || inEdges.length}
            <div class="w-links">
              {#if outEdges.length}
                <span class="lbl">{t('dictionaries.traceCitesLbl')}</span>
                {#each outEdges as edge (edgeKey(edge))}
                  <button
                    type="button"
                    class="link-tag ui-script"
                    class:align={edge.kind === 'aligned'}
                    onclick={() => jumpToWitness(edge.cited)}
                  >{bookById.get(edge.cited)?.title ?? edge.cited}{edge.kind === 'aligned' ? ' ⇄' : ''}</button>
                {/each}
              {/if}
              {#if inEdges.length}
                <span class="lbl in-lbl">{t('dictionaries.traceCitedByLbl')}</span>
                {#each inEdges as edge (edgeKey(edge))}
                  <button
                    type="button"
                    class="link-tag in ui-script"
                    onclick={() => jumpToWitness(edge.citing)}
                  >{bookById.get(edge.citing)?.title ?? edge.citing}</button>
                {/each}
              {/if}
            </div>
          {/if}

          <div class="entry-list">
            {#each w.entries as entry, idx (`${w.book.id}:${idx}`)}
              <div class="entry-row">
                {#if entry.loc || entry.alignLabel || entry.cites.length}
                  <div class="entry-meta">
                    {#if entry.loc}<span class="loc-pill ui-script">{entry.loc}</span>{/if}
                    {#if entry.alignLabel}<span class="loc-pill">{entry.alignLabel}</span>{/if}
                    {#if entry.cites.length}<span>{t('dictionaries.traceCiteCount', { count: entry.cites.length })}</span>{/if}
                  </div>
                {/if}
                <div class="gloss ui-script" lang="und-Hani">
                  {#each glossSegments(entry.text, entry.cites, entry.echoes) as seg, sIdx (`${idx}:${sIdx}`)}
                    {#if seg.kind === 'cite' && seg.target}
                      <button
                        type="button"
                        class="cite-mark ui-script"
                        title={bookById.get(seg.target)?.title ?? seg.target}
                        onclick={() => jumpToWitness(/** @type {string} */ (seg.target))}
                      >{seg.text}</button>
                    {:else if seg.kind === 'echo'}
                      <mark class="echo-mark" title={t('dictionaries.traceEchoTitle')}>{seg.text}</mark>
                    {:else}
                      {seg.text}
                    {/if}
                  {/each}
                </div>
              </div>
            {/each}
          </div>
        </article>
      {/each}
    </section>
  {/if}
</div>

<style>
  .trace-wrap {
    --dg-base: light-dark(#b5362a, #e87a6e);
    --dg-base-soft: light-dark(#fbe9e7, #3a1d1c);
    --dg-echo-bg: light-dark(#fef3c7, #3d3112);
    --dg-echo-border: light-dark(#d97706, #f59e0b);
    --dg-echo-ink: light-dark(#78350f, #fde68a);
    --dg-cite-bg: light-dark(#dbeafe, #1a3454);
    --dg-cite-border: light-dark(#2563eb, #60a5fa);
    --dg-cite-ink: light-dark(#1e3a8a, #bfdbfe);
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-lg);
  }
  .trace-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-sm); }
  .trace-form { display: inline-flex; align-items: center; gap: var(--ui-space-xs); }
  .trace-input { inline-size: 162px; min-block-size: var(--ui-control-h-sm); }
  .trace-toggles { display: flex; flex-wrap: wrap; gap: var(--ui-space-xs); }
  .echo-btn.on { --_bg: var(--dg-echo-bg); --_bg-hover: var(--dg-echo-bg); --_border: var(--dg-echo-border); --_border-hover: var(--dg-echo-border); --_ink: var(--dg-echo-ink); }

  .featured-row { display: flex; flex-wrap: wrap; gap: var(--ui-space-xs); }
  .feat-pill { inline-size: 34px; block-size: 32px; flex: none; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface); color: var(--ui-color-ink); font-size: 18px; line-height: 1; cursor: pointer; display: grid; place-items: center; transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
  .feat-pill:hover { border-color: var(--ui-color-accent); background: var(--ui-color-surface-hover); }
  .feat-pill.on { background: var(--ui-color-accent-soft); border-color: var(--dg-base); box-shadow: inset 0 0 0 1px var(--dg-base); }
  @media (max-width: 640px) {
    .featured-row { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding-block-end: 2px; }
    .featured-row::-webkit-scrollbar { display: none; }
  }

  .hero { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: var(--ui-space-xl); align-items: center; padding: var(--ui-space-xl); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); }
  .hero-glyph { inline-size: 76px; block-size: 76px; display: grid; place-items: center; font-size: 48px; line-height: 1; border: 1px solid var(--ui-color-border-strong); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink); }
  @media (max-width: 640px) {
    .hero { gap: var(--ui-space-lg); padding: var(--ui-space-lg); align-items: start; }
    .hero-glyph { inline-size: 56px; block-size: 56px; font-size: 36px; }
  }
  .hero-meta { display: flex; flex-direction: column; gap: var(--ui-space-sm); min-inline-size: 0; }
  .hero-chips { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-xs); }
  .code { margin: 0; font-size: var(--ui-text-sm); font-weight: var(--ui-weight-semibold); color: var(--ui-color-ink-soft); }
  .meta-pill { display: inline-block; padding: 1px 8px; border-radius: var(--ui-radius-pill); border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: var(--ui-text-xs); color: var(--ui-color-ink-soft); font-variant-numeric: tabular-nums; }
  .meta-pill.strong { border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); color: var(--ui-color-accent-ink); font-weight: var(--ui-weight-semibold); }
  .meta-pill.echo-chip { border-color: var(--dg-echo-border); background: var(--dg-echo-bg); color: var(--dg-echo-ink); }
  .sw-core { margin: 0; font-size: 15px; color: var(--ui-color-ink-soft); line-height: var(--ui-leading-normal); }
  .sw-label { font-family: var(--ui-font-sans); font-size: var(--ui-text-2xs); font-weight: var(--ui-weight-bold); text-transform: uppercase; letter-spacing: 0.04em; color: var(--ui-color-ink); margin-inline-end: var(--ui-space-sm); }

  .graph-shell, .matrix-shell { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; }
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: var(--ui-space-sm) var(--ui-space-lg); border-bottom: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .legend strong { color: var(--ui-color-ink); font-size: var(--ui-text-sm); }
  .leg { display: inline-flex; align-items: center; gap: 6px; }
  .leg.sep { margin-inline-start: auto; }
  .line { display: inline-block; inline-size: 16px; block-size: 0; border-block-start: 2px solid var(--ui-color-accent); }
  .line.aligned { border-block-start-style: dotted; border-color: var(--dg-base); }
  .box.cited-only { display: inline-block; inline-size: 12px; block-size: 12px; border: 1.5px dashed var(--dg-echo-border); border-radius: 3px; }

  .zoom-bar { display: inline-flex; align-items: center; border: 1px solid var(--ui-color-border-strong); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface); overflow: hidden; }
  .zoom-btn { border: 0; border-inline-end: 1px solid var(--ui-color-border); background: transparent; color: var(--ui-color-ink-soft); min-block-size: 24px; padding: 0 7px; font-size: var(--ui-text-2xs); font-variant-numeric: tabular-nums; cursor: pointer; }
  .zoom-btn:last-child { border-inline-end: 0; }
  .zoom-btn:hover { background: var(--ui-color-surface-hover); color: var(--ui-color-ink); }
  .zoom-btn.on { background: var(--ui-color-accent-soft); color: var(--ui-color-accent-ink); font-weight: var(--ui-weight-semibold); }

  .canvas-scroll { overflow: auto; max-block-size: 460px; padding: var(--ui-space-sm); cursor: grab; }
  .canvas-scroll:global([data-dragging='true']) { cursor: grabbing; user-select: none; }
  .graph-svg { display: block; max-width: none; flex-shrink: 0; color: var(--ui-color-ink-muted); }
  .col-sep { stroke: var(--ui-color-border); stroke-width: 1; stroke-dasharray: 2 4; opacity: 0.75; }
  .col-label { fill: var(--ui-color-ink-muted); font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums; }
  .edge { fill: none; stroke: var(--ui-color-accent); opacity: 0.65; transition: opacity var(--ui-duration-fast) var(--ui-ease); }
  .edge.kind-aligned { stroke: var(--dg-base); stroke-dasharray: 2 3; opacity: 0.8; }
  .edge.hi { opacity: 1; }
  .edge.dim { opacity: 0.1; }

  .node { cursor: pointer; transition: opacity var(--ui-duration-fast) var(--ui-ease); }
  .node rect { fill: var(--ui-color-surface); stroke: var(--ui-color-accent); stroke-width: 1.3; }
  .node.cited-only rect { fill: var(--ui-color-surface-sunken); stroke: var(--dg-echo-border); stroke-dasharray: 4 3; }
  .node.shuowen rect { fill: var(--dg-echo-bg); stroke: var(--dg-echo-border); stroke-width: 1.8; }
  .node.hi rect { fill: var(--ui-color-accent-soft); stroke: var(--dg-base); stroke-width: 2; }
  .node.dim { opacity: 0.34; }
  .node-title { fill: var(--ui-color-ink); font-size: 13px; font-weight: 600; }
  .node-meta { fill: var(--ui-color-ink-muted); font-size: 11px; }

  /* Responsive accessible matrix with sticky column + row headers (separate borders keep sticky edges crisp). */
  .matrix-scroll { overflow: auto; max-block-size: min(400px, 65vh); padding: var(--ui-space-sm) var(--ui-space-lg); }
  .matrix { border-collapse: separate; border-spacing: 0; font-size: var(--ui-text-xs); inline-size: max-content; min-inline-size: 100%; }
  .matrix th, .matrix td { border-inline-end: 1px solid var(--ui-color-border); border-block-end: 1px solid var(--ui-color-border); padding: 4px 8px; text-align: center; white-space: nowrap; }
  .matrix thead th { border-block-start: 1px solid var(--ui-color-border); position: sticky; inset-block-start: 0; z-index: 1; background: var(--ui-color-surface-sunken); font-weight: var(--ui-weight-semibold); color: var(--ui-color-ink); }
  .matrix th.row-h { border-inline-start: 1px solid var(--ui-color-border); text-align: start; position: sticky; inset-inline-start: 0; z-index: 1; background: var(--ui-color-surface-sunken); font-weight: var(--ui-weight-semibold); color: var(--ui-color-ink); }
  .matrix thead th.corner { z-index: 2; }
  .matrix th.cross { background: var(--ui-color-surface-hover); color: var(--ui-color-accent-ink); }
  .matrix td { background: var(--ui-color-surface); }
  .matrix td.cross { background: var(--ui-color-surface-hover); }
  .matrix th.row-h small { margin-inline-start: 4px; color: var(--ui-color-ink-muted); font-family: var(--ui-font-sans); font-weight: 400; font-variant-numeric: tabular-nums; }
  .hdr-btn { border: 0; background: transparent; padding: 0; color: inherit; font: inherit; cursor: pointer; }
  .hdr-btn:hover { color: var(--ui-color-accent-ink); text-decoration: underline; }
  .matrix td.hit { background: var(--dg-cite-bg); color: var(--dg-cite-ink); }
  .matrix td.hit.cross { filter: brightness(0.95); }
  .matrix td.hit-align { background: var(--dg-base-soft); color: var(--dg-base); }
  .matrix td.empty { color: var(--ui-color-border-strong); }
  .cell-btn { border: 0; background: transparent; color: inherit; font-weight: 700; cursor: pointer; padding: 0 4px; }

  .witness-bar { display: flex; flex-direction: column; gap: var(--ui-space-sm); padding: var(--ui-space-md) var(--ui-space-lg); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); }
  .jump-rail { display: flex; flex-wrap: nowrap; overflow-x: auto; gap: var(--ui-space-xs); padding-block-end: 2px; scrollbar-width: thin; }
  .jump-pill { flex: none; display: inline-flex; align-items: baseline; gap: 5px; padding: 3px 8px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink-soft); font-size: var(--ui-text-xs); cursor: pointer; white-space: nowrap; transition: background-color var(--ui-duration-fast) var(--ui-ease), border-color var(--ui-duration-fast) var(--ui-ease); }
  .jump-pill:hover { border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); color: var(--ui-color-accent-ink); }
  .jump-pill.has-echo { border-color: color-mix(in srgb, var(--dg-echo-border) 60%, var(--ui-color-border)); }
  .jump-yr { font-family: var(--ui-font-sans); font-size: var(--ui-text-2xs); font-variant-numeric: tabular-nums; color: var(--ui-color-ink-muted); }

  .witnesses { display: flex; flex-direction: column; gap: var(--ui-space-md); }
  .w-card { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; scroll-margin-top: 16px; transition: border-color var(--ui-duration) var(--ui-ease), box-shadow var(--ui-duration) var(--ui-ease); }
  .w-card.flash { border-color: var(--dg-base); box-shadow: 0 0 0 2px var(--dg-base-soft); }
  .w-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-sm); padding: var(--ui-space-sm) var(--ui-space-lg); background: var(--ui-color-surface-sunken); border-bottom: 1px solid var(--ui-color-border); }
  .w-title-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ui-space-sm); }
  .w-year { font-size: var(--ui-text-xs); font-weight: 700; font-variant-numeric: tabular-nums; padding: 1px 6px; border-radius: var(--ui-radius-xs); background: var(--ui-color-accent-soft); color: var(--ui-color-accent-ink); }
  .w-title { border: 0; background: transparent; padding: 0; font-size: var(--ui-text-lg); font-weight: var(--ui-weight-semibold); color: var(--ui-color-ink); cursor: pointer; }
  .w-title:hover { color: var(--ui-color-accent-ink); text-decoration: underline; }
  .w-author { font-size: var(--ui-text-xs); color: var(--ui-color-ink-soft); }
  .w-src { font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); }

  .w-links { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-xs); padding: 7px var(--ui-space-lg); border-bottom: 1px dashed var(--ui-color-border); font-size: var(--ui-text-xs); }
  .lbl { font-size: var(--ui-text-2xs); font-weight: var(--ui-weight-semibold); text-transform: uppercase; letter-spacing: 0.04em; color: var(--ui-color-ink-muted); }
  .in-lbl { margin-inline-start: 6px; }
  .link-tag { border: 1px solid var(--dg-cite-border); background: var(--dg-cite-bg); color: var(--dg-cite-ink); border-radius: var(--ui-radius-xs); padding: 1px 6px; font-size: var(--ui-text-xs); cursor: pointer; }
  .link-tag.in { border-color: var(--ui-color-border-strong); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink-soft); }
  .link-tag.align { border-color: var(--dg-base); background: var(--dg-base-soft); color: var(--dg-base); }

  .entry-list { display: flex; flex-direction: column; }
  .entry-row { padding: var(--ui-space-md) var(--ui-space-lg); border-bottom: 1px solid var(--ui-color-border); display: flex; flex-direction: column; gap: var(--ui-space-xs); }
  .entry-row:last-child { border-bottom: 0; }
  .entry-meta { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-sm); font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .loc-pill { padding: 0 6px; border-radius: var(--ui-radius-xs); border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink-soft); }
  .gloss { font-size: 15px; line-height: 1.8; color: var(--ui-color-ink); word-break: break-all; }
  .cite-mark { border: 0; border-block-end: 2px solid var(--dg-cite-border); background: var(--dg-cite-bg); color: var(--dg-cite-ink); border-radius: 3px; padding: 0 2px; font-size: inherit; font-weight: 600; cursor: pointer; }
  .echo-mark { background: var(--dg-echo-bg); color: var(--dg-echo-ink); border-block-end: 2px solid var(--dg-echo-border); border-radius: 3px; padding: 0 1px; }
  .hide-cite .cite-mark { background: transparent; color: inherit; border-block-end: 0; font-weight: inherit; padding: 0; }
  .hide-echo .echo-mark { background: transparent; color: inherit; border-block-end: 0; padding: 0; }
</style>
