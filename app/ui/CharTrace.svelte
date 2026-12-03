<script>
  import { edgeKey, layoutGraph } from '../../src/dictionary-graph.js'
  import { buildCharacterTrace, CORPUS_SOURCE_BY_BOOK, FEATURED_TRACE_CHARS, glossSegments, isSingleHanQuery } from '../../src/dictionary-trace.js'
  import { charDictionaryEntries } from '../lib/data.js'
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
  let hoveredId = $state(/** @type {string | null} */ (null))
  let flashedId = $state(/** @type {string | null} */ (null))
  let charInput = $state('')

  let loadToken = 0
  function loadEntries(/** @type {string} */ target) {
    const token = ++loadToken
    loading = true
    loadFailed = false
    rawByBook = null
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
  const layout = $derived(trace ? layoutGraph(trace.books, trace.edges) : { nodes: [], edges: [], width: 0, height: 0 })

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

  /** @param {number | undefined} year */
  function formatYear(year) {
    if (year === undefined) return ''
    return year < 0 ? `${Math.abs(year)} BCE` : String(year)
  }

  /** @param {string} title */
  function shortTitle(title) {
    return title.length > 10 ? `${title.slice(0, 9)}…` : title
  }

  /** @param {string} bookId */
  function jumpToWitness(bookId) {
    const el = document.getElementById(`trace-w-${bookId}`)
    if (!el) {
      onselectbook(bookId)
      return
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    flashedId = bookId
    setTimeout(() => { if (flashedId === bookId) flashedId = null }, 1500)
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
</script>

<div class="trace-wrap" class:hide-cite={!showCites} class:hide-echo={!showEchoes}>
  <div class="trace-bar">
    <button type="button" class="back-btn" onclick={onback}>
      <span aria-hidden="true">←</span> {t('dictionaries.traceBack')}
    </button>

    <form class="trace-form" onsubmit={submitChar}>
      <input
        class="ui-input trace-input ui-script"
        type="search"
        data-primary
        bind:value={charInput}
        placeholder={t('dictionaries.tracePlaceholder')}
        aria-label={t('dictionaries.tracePlaceholder')}
        maxlength="4"
      />
      <button type="submit" class="toggle">{t('dictionaries.traceGo')}</button>
    </form>

    <div class="trace-toggles">
      <button
        type="button"
        class="toggle"
        class:on={showCites}
        aria-pressed={showCites}
        onclick={() => { showCites = !showCites }}
      >{t('dictionaries.traceCites')}</button>
      <button
        type="button"
        class="toggle echo-btn"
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
      <button type="button" class="toggle" onclick={() => loadEntries(char)}>{t('dictionaries.retry')}</button>
    </p>
  {:else if !trace || !trace.witnesses.length}
    <p class="ui-hint">{t('dictionaries.traceEmpty', { char })}</p>
  {:else}
    <section class="hero" aria-label={char}>
      <div class="hero-glyph ui-script" lang="und-Hani">{trace.char}</div>
      <div class="hero-meta">
        <div class="hero-chips">
          <span class="ui-mono code">{trace.code}</span>
          <span class="chip strong">{t('dictionaries.traceAttested', { count: trace.witnesses.length })}</span>
          <span class="chip">{t('dictionaries.entries', { count: trace.totalEntries.toLocaleString() })}</span>
          <span class="chip">{t('dictionaries.traceLinks', { count: trace.edges.length })}</span>
          {#if trace.echoBookCount > 0}
            <span class="chip echo-chip">{t('dictionaries.traceEchoCount', { count: trace.echoBookCount })}</span>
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
        </div>
        <div class="canvas-scroll">
          <svg
            class="graph-svg"
            width={layout.width}
            height={layout.height}
            viewBox="0 0 {layout.width} {layout.height}"
            role="img"
            aria-label={t('dictionaries.traceDag', { char: trace.char })}
          >
            <defs>
              <marker id="ct-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 1 2 L 8 5 L 1 8 z" fill="currentColor" />
              </marker>
            </defs>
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
      <section class="matrix-shell" aria-label={t('dictionaries.traceMatrix')}>
        <div class="legend">
          <strong>{t('dictionaries.traceMatrix')}</strong>
          <span class="leg sep">{t('dictionaries.traceMatrixAxis')}</span>
        </div>
        <div class="matrix-scroll">
          <table class="matrix">
            <thead>
              <tr>
                <th class="row-h">{t('dictionaries.traceMatrixCorner')}</th>
                {#each trace.citedIds as cid (cid)}
                  <th class="ui-script" title={bookById.get(cid)?.title ?? cid}>{(bookById.get(cid)?.title ?? cid).replace(/（.*）/, '')}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each trace.citingIds as rid (rid)}
                {@const rb = bookById.get(rid)}
                <tr>
                  <th class="row-h ui-script">
                    {rb?.title.replace(/（.*）/, '') ?? rid}
                    {#if rb?.year}<small>{formatYear(rb.year)}</small>{/if}
                  </th>
                  {#each trace.citedIds as cid (cid)}
                    {@const edge = matrixLookup.get(`${rid}|${cid}`)}
                    {#if edge}
                      <td class={edge.kind === 'aligned' ? 'hit-align' : 'hit'}>
                        <button type="button" class="cell-btn" onclick={() => jumpToWitness(rid)} title={edge.note ?? ''}>
                          {edge.kind === 'aligned' ? '⇄' : '✓'}
                        </button>
                      </td>
                    {:else}
                      <td class="empty">·</td>
                    {/if}
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    {/if}

    <section class="witnesses" aria-label={t('dictionaries.traceWitnesses')}>
      {#each trace.witnesses as w (w.book.id)}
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
              <span class="chip">{w.book.period}</span>
              {#if echoCnt > 0}
                <span class="chip echo-chip">{t('dictionaries.traceEchoBadge', { count: echoCnt })}</span>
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
  .back-btn { padding: 6px 12px; border-radius: var(--ui-radius-sm); border: 1px solid var(--ui-color-border-strong); background: var(--ui-color-surface); color: var(--ui-color-ink); font-size: var(--ui-text-sm); cursor: pointer; font-weight: 600; }
  .back-btn:hover { background: var(--ui-color-surface-hover); border-color: var(--p-accent); }
  .trace-form { display: inline-flex; align-items: center; gap: 6px; }
  .trace-input { inline-size: 162px; }
  .trace-toggles { display: flex; flex-wrap: wrap; gap: 6px; }
  .toggle { padding: 6px 11px; border-radius: var(--ui-radius-sm); border: 1px solid var(--ui-color-border-strong); background: var(--ui-color-surface); color: var(--ui-color-ink); font-size: var(--ui-text-sm); cursor: pointer; }
  .toggle.on { background: var(--p-accent-soft); border-color: var(--p-accent); color: var(--p-accent-ink); font-weight: 600; }
  .toggle.echo-btn.on { background: var(--dg-echo-bg); border-color: var(--dg-echo-border); color: var(--dg-echo-ink); }

  .featured-row { display: flex; flex-wrap: wrap; gap: 6px; }
  .feat-pill { inline-size: 36px; block-size: 34px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface); color: var(--ui-color-ink); font-size: 18px; line-height: 1; cursor: pointer; display: grid; place-items: center; }
  .feat-pill:hover { border-color: var(--p-accent); background: var(--ui-color-surface-hover); }
  .feat-pill.on { background: var(--p-accent-soft); border-color: var(--dg-base); box-shadow: inset 0 0 0 1px var(--dg-base); }

  .hero { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 16px; align-items: center; padding: 16px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); }
  @media (max-width: 640px) { .hero { grid-template-columns: 1fr; } }
  .hero-glyph { inline-size: 76px; block-size: 76px; display: grid; place-items: center; font-size: 48px; line-height: 1; border: 1px solid var(--ui-color-border-strong); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink); }
  .hero-meta { display: flex; flex-direction: column; gap: 8px; min-inline-size: 0; }
  .hero-chips { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .code { font-size: 13px; font-weight: 600; color: var(--ui-color-ink-soft); }
  .chip { display: inline-block; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: 12px; color: var(--ui-color-ink-soft); font-variant-numeric: tabular-nums; }
  .chip.strong { border-color: var(--p-accent); background: var(--p-accent-soft); color: var(--p-accent-ink); font-weight: 600; }
  .chip.echo-chip { border-color: var(--dg-echo-border); background: var(--dg-echo-bg); color: var(--dg-echo-ink); }
  .sw-core { margin: 0; font-size: 15px; color: var(--ui-color-ink-soft); line-height: 1.5; }
  .sw-label { font-family: var(--ui-font-sans, system-ui); font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ui-color-ink); margin-inline-end: 8px; }

  .graph-shell, .matrix-shell { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; }
  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 8px 14px; border-bottom: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: 12px; color: var(--ui-color-ink-muted); }
  .legend strong { color: var(--ui-color-ink); font-size: 13px; }
  .leg { display: inline-flex; align-items: center; gap: 6px; }
  .leg.sep { margin-inline-start: auto; }
  .line { display: inline-block; inline-size: 16px; block-size: 0; border-block-start: 2px solid var(--p-accent); }
  .line.aligned { border-block-start-style: dotted; border-color: var(--dg-base); }
  .box.cited-only { display: inline-block; inline-size: 12px; block-size: 12px; border: 1.5px dashed var(--dg-echo-border); border-radius: 3px; }

  .canvas-scroll { overflow: auto; max-block-size: 460px; padding: 8px; }
  .graph-svg { display: block; max-width: none; flex-shrink: 0; color: var(--ui-color-ink-muted); }
  .edge { fill: none; stroke: var(--p-accent); opacity: 0.65; transition: opacity 0.12s; }
  .edge.kind-aligned { stroke: var(--dg-base); stroke-dasharray: 2 3; opacity: 0.8; }
  .edge.hi { opacity: 1; }
  .edge.dim { opacity: 0.14; }

  .node { cursor: pointer; transition: opacity 0.12s; }
  .node rect { fill: var(--ui-color-surface); stroke: var(--p-accent); stroke-width: 1.3; }
  .node.cited-only rect { fill: var(--ui-color-surface-sunken); stroke: var(--dg-echo-border); stroke-dasharray: 4 3; }
  .node.shuowen rect { fill: var(--dg-echo-bg); stroke: var(--dg-echo-border); stroke-width: 1.8; }
  .node.hi rect { fill: var(--p-accent-soft); stroke: var(--dg-base); stroke-width: 2; }
  .node.dim { opacity: 0.35; }
  .node-title { fill: var(--ui-color-ink); font-size: 13px; font-weight: 600; }
  .node-meta { fill: var(--ui-color-ink-muted); font-size: 11px; }

  .matrix-scroll { overflow: auto; padding: 10px 14px; }
  .matrix { border-collapse: collapse; font-size: 12px; width: max-content; min-width: 100%; }
  .matrix th, .matrix td { border: 1px solid var(--ui-color-border); padding: 4px 8px; text-align: center; white-space: nowrap; }
  .matrix th { background: var(--ui-color-surface-sunken); font-weight: 600; color: var(--ui-color-ink); }
  .matrix th.row-h { text-align: start; position: sticky; left: 0; z-index: 1; }
  .matrix th.row-h small { margin-inline-start: 4px; color: var(--ui-color-ink-muted); font-family: var(--ui-font-sans, system-ui); font-weight: 400; }
  .matrix td.hit { background: var(--dg-cite-bg); color: var(--dg-cite-ink); }
  .matrix td.hit-align { background: var(--dg-base-soft); color: var(--dg-base); }
  .matrix td.empty { color: var(--ui-color-border-strong); }
  .cell-btn { border: 0; background: transparent; color: inherit; font-weight: 700; cursor: pointer; padding: 0 4px; }

  .witnesses { display: flex; flex-direction: column; gap: 10px; }
  .w-card { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; scroll-margin-top: 16px; transition: border-color 0.15s, box-shadow 0.15s; }
  .w-card.flash { border-color: var(--dg-base); box-shadow: 0 0 0 2px var(--dg-base-soft); }
  .w-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 14px; background: var(--ui-color-surface-sunken); border-bottom: 1px solid var(--ui-color-border); }
  .w-title-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
  .w-year { font-size: 12px; font-weight: 700; font-variant-numeric: tabular-nums; padding: 1px 6px; border-radius: 4px; background: var(--p-accent-soft); color: var(--p-accent-ink); }
  .w-title { border: 0; background: transparent; padding: 0; font-size: 1rem; font-weight: 700; color: var(--ui-color-ink); cursor: pointer; }
  .w-title:hover { color: var(--p-accent-ink); text-decoration: underline; }
  .w-author { font-size: 12px; color: var(--ui-color-ink-soft); }
  .w-src { font-size: 11px; color: var(--ui-color-ink-muted); }

  .w-links { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 14px; border-bottom: 1px dashed var(--ui-color-border); font-size: 12px; }
  .lbl { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: var(--ui-color-ink-muted); }
  .in-lbl { margin-inline-start: 6px; }
  .link-tag { border: 1px solid var(--dg-cite-border); background: var(--dg-cite-bg); color: var(--dg-cite-ink); border-radius: 4px; padding: 1px 6px; font-size: 12px; cursor: pointer; }
  .link-tag.in { border-color: var(--ui-color-border-strong); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink-soft); }
  .link-tag.align { border-color: var(--dg-base); background: var(--dg-base-soft); color: var(--dg-base); }

  .entry-list { display: flex; flex-direction: column; }
  .entry-row { padding: 10px 14px; border-bottom: 1px solid var(--ui-color-border); display: flex; flex-direction: column; gap: 6px; }
  .entry-row:last-child { border-bottom: 0; }
  .entry-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; font-size: 12px; color: var(--ui-color-ink-muted); }
  .loc-pill { padding: 0 6px; border-radius: 4px; border: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); color: var(--ui-color-ink-soft); }
  .gloss { font-size: 15px; line-height: 1.8; color: var(--ui-color-ink); word-break: break-all; }
  .cite-mark { border: 0; border-block-end: 2px solid var(--dg-cite-border); background: var(--dg-cite-bg); color: var(--dg-cite-ink); border-radius: 3px; padding: 0 2px; font-size: inherit; font-weight: 600; cursor: pointer; }
  .echo-mark { background: var(--dg-echo-bg); color: var(--dg-echo-ink); border-block-end: 2px solid var(--dg-echo-border); border-radius: 3px; padding: 0 1px; }
  .hide-cite .cite-mark { background: transparent; color: inherit; border-block-end: 0; font-weight: inherit; padding: 0; }
  .hide-echo .echo-mark { background: transparent; color: inherit; border-block-end: 0; padding: 0; }
</style>
