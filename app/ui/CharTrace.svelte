<script>
  import { edgeKey, layoutGraph } from '../../src/dictionary-graph.js'
  import { buildCharacterTrace, CORPUS_SOURCE_BY_BOOK, FEATURED_TRACE_CHARS, glossSegments, glyphAtlasCharUrl, parseTraceInput } from '../../src/dictionary-trace.js'
  import { charDictionaryEntries } from '../lib/data.js'
  import { dragScroll } from '../lib/drag-scroll.js'
  import { t } from '../lib/i18n.svelte.js'

  /** @typedef {import('../../src/dictionary-graph.js').DictionaryGraph} DictionaryGraph */
  /** @typedef {import('../../src/dictionary-graph.js').GraphBook} GraphBook */
  /** @typedef {import('../../src/dictionary-trace.js').RawCharPayload} RawCharPayload */
  /** @typedef {import('../../src/dictionary-trace.js').TraceWitness} TraceWitness */
  /** @typedef {import('../../src/dictionary-trace.js').GlyphCut} GlyphCut */

  /** @type {{ char: string, graph: DictionaryGraph, onback: () => void, onselectbook: (id: string) => void, onselectchar: (ch: string) => void }} */
  let { char, graph, onback, onselectbook, onselectchar } = $props()

  let rawByBook = $state(/** @type {RawCharPayload | null} */ (null))
  let loading = $state(true)
  let loadFailed = $state(false)
  let showCites = $state(true)
  let showEchoes = $state(true)
  let showCutBox = $state(true)
  /** @type {'entry' | 'head'} */
  let stripMode = $state('entry')
  /** @type {'all' | 'cites' | 'echoes' | 'cuts'} */
  let witnessFilter = $state('all')
  let hoveredId = $state(/** @type {string | null} */ (null))
  let hoverRow = $state(/** @type {string | null} */ (null))
  let hoverCol = $state(/** @type {string | null} */ (null))
  let flashedId = $state(/** @type {string | null} */ (null))
  let charInput = $state('')
  let canvasWidth = $state(0)
  /** `null` = auto-fit DAG cleanly to container width; number = explicit zoom factor. */
  let zoom = $state(/** @type {number | null} */ (null))

  let lightbox = $state(/** @type {{ witness: TraceWitness, index: number } | null} */ (null))
  /** @type {HTMLDialogElement | undefined} */
  let lightboxEl = $state()

  let graphPreview = $state(/** @type {{ witness: TraceWitness, cutIdx: number, left: number, top: number } | null} */ (null))
  /** @type {HTMLDivElement | undefined} */
  let previewEl = $state()
  /** @type {HTMLElement | undefined} */
  let graphEl = $state()
  let graphVisible = $state(false)
  /** @type {ReturnType<typeof setTimeout> | null} */
  let previewShowTimer = null
  /** @type {ReturnType<typeof setTimeout> | null} */
  let previewHideTimer = null

  /**
   * Defer assigning `img.src` until the element enters its scroll container (or viewport) so
   * off-screen horizontal strip cards and below-the-fold witness cuts do not fire dozens of
   * competing woodblock-scan requests on initial render.
   * @param {HTMLImageElement} img
   * @param {{ src: string, rootSelector?: string, rootMargin?: string, eager?: boolean }} opts
   */
  function deferImg(img, opts) {
    /** @type {IntersectionObserver | null} */
    let observer = null
    let current = opts

    const disconnect = () => {
      if (observer) { observer.disconnect(); observer = null }
    }

    const load = (/** @type {string} */ url) => {
      if (!url) {
        img.removeAttribute('src')
        img.dataset.loadState = 'empty'
        return
      }
      if (img.getAttribute('src') === url && img.complete && img.naturalWidth > 0) {
        img.dataset.loadState = 'loaded'
        return
      }
      img.dataset.loadState = 'loading'
      img.src = url
    }

    const onLoad = () => { img.dataset.loadState = 'loaded' }
    const onError = () => { img.dataset.loadState = 'error' }
    img.addEventListener('load', onLoad)
    img.addEventListener('error', onError)

    const setup = (/** @type {{ src: string, rootSelector?: string, rootMargin?: string, eager?: boolean }} */ next) => {
      disconnect()
      current = next
      if (!next.src) {
        img.removeAttribute('src')
        img.dataset.loadState = 'empty'
        return
      }
      if (next.eager || typeof IntersectionObserver === 'undefined') {
        load(next.src)
        return
      }
      img.removeAttribute('src')
      img.dataset.loadState = 'pending'
      const root = next.rootSelector ? img.closest(next.rootSelector) : null
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          disconnect()
          load(current.src)
        }
      }, { root, rootMargin: next.rootMargin ?? '240px' })
      observer.observe(img)
    }

    setup(opts)
    return {
      update(/** @type {{ src: string, rootSelector?: string, rootMargin?: string, eager?: boolean }} */ next) {
        if (next.src === current.src && next.rootSelector === current.rootSelector && next.eager === current.eager) return
        setup(next)
      },
      destroy() {
        disconnect()
        img.removeEventListener('load', onLoad)
        img.removeEventListener('error', onError)
      },
    }
  }

  let loadToken = 0
  function loadEntries(/** @type {string} */ target) {
    const token = ++loadToken
    loading = true
    loadFailed = false
    rawByBook = null
    witnessFilter = 'all'
    zoom = null
    lightbox = null
    graphVisible = false
    clearGraphPreview()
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
    const el = graphEl
    if (!el || graphVisible) return
    if (typeof IntersectionObserver === 'undefined') {
      graphVisible = true
      return
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        graphVisible = true
        observer.disconnect()
      }
    }, { rootMargin: '140px 0px' })
    observer.observe(el)
    return () => observer.disconnect()
  })

  $effect(() => {
    loadEntries(char)
  })

  $effect(() => {
    const dialog = lightboxEl
    if (!dialog) return
    if (lightbox && !dialog.open) dialog.showModal()
    else if (!lightbox && dialog.open) dialog.close()
  })

  $effect(() => {
    const pop = previewEl
    if (!pop || !('showPopover' in pop)) return
    try {
      if (graphPreview && !pop.matches(':popover-open')) pop.showPopover()
      else if (!graphPreview && pop.matches(':popover-open')) pop.hidePopover()
    } catch {
      // Fallback CSS visibility handles browsers without top-layer popover support
    }
  })

  $effect(() => {
    if (!graphPreview || !previewEl) return
    const idx = graphPreview.cutIdx
    requestAnimationFrame(() => {
      const rail = previewEl?.querySelector('.hc-versions')
      const card = rail?.children[idx]
      if (!(rail instanceof HTMLElement) || !(card instanceof HTMLElement)) return
      const left = card.offsetLeft
      const right = left + card.offsetWidth
      if (left < rail.scrollLeft || right > rail.scrollLeft + rail.clientWidth) {
        card.scrollIntoView({ inline: 'nearest', block: 'nearest' })
      }
    })
  })

  $effect(() => () => {
    if (previewShowTimer) clearTimeout(previewShowTimer)
    if (previewHideTimer) clearTimeout(previewHideTimer)
  })

  const bookById = $derived(new Map(graph.books.map(b => [b.id, b])))
  const sourceById = $derived(new Map(graph.sources.map(s => [s.id, s])))
  const trace = $derived(rawByBook ? buildCharacterTrace(char, rawByBook, graph) : null)
  const witnessByBook = $derived(new Map((trace?.witnesses ?? []).map(w => [w.book.id, w])))
  const layout = $derived(
    trace
      ? layoutGraph(trace.books, trace.edges, {
          nodeHeight: book => ((witnessByBook.get(book.id)?.cuts.length ?? 0) > 1 ? 76 : 44),
        })
      : { nodes: [], edges: [], columns: [], width: 0, height: 0 },
  )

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

  const directEdgeCount = $derived(
    (trace?.edges ?? []).filter(edge => edge.tier === 'corpus').length,
  )
  const hasLineageEdges = $derived(
    (trace?.edges ?? []).some(edge => edge.tier === 'bibliographic'),
  )
  const charCode = $derived.by(() => {
    const cp = char.codePointAt(0)
    return cp === undefined ? '' : `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
  })

  const matrixLookup = $derived.by(() => {
    /** @type {Map<string, import('../../src/dictionary-graph.js').GraphEdge>} */
    const map = new Map()
    if (!trace) return map
    for (const edge of trace.edges) {
      if (edge.tier === 'corpus') map.set(`${edge.citing}|${edge.cited}`, edge)
    }
    return map
  })

  const incomingByBook = $derived.by(() => {
    /** @type {Map<string, import('../../src/dictionary-graph.js').GraphEdge[]>} */
    const map = new Map()
    if (!trace) return map
    for (const edge of trace.edges) {
      if (edge.tier !== 'corpus') continue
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
      if (edge.tier !== 'corpus') continue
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

  const scanGroups = $derived.by(() => {
    const groups = (trace?.witnesses ?? []).filter(w => w.cuts.length > 0)
    let offset = 0
    return groups.map(witness => {
      const start = offset
      offset += witness.cuts.length
      return { witness, start }
    })
  })

  const activeLightboxCut = $derived(
    lightbox ? (lightbox.witness.cuts[lightbox.index] ?? lightbox.witness.cuts[0] ?? null) : null,
  )

  const visibleWitnesses = $derived.by(() => {
    const list = trace?.witnesses ?? []
    if (witnessFilter === 'cites') {
      return list.filter(w => (outgoingByBook.get(w.book.id)?.length ?? 0) > 0 || w.entries.some(e => e.cites.length > 0))
    }
    if (witnessFilter === 'echoes') {
      return list.filter(w => w.book.id === 'shuowen' || w.entries.some(e => e.echoes.length > 0))
    }
    if (witnessFilter === 'cuts') {
      return list.filter(w => w.cuts.length > 0)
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

  /** @param {string} title @param {number} [maxLen] */
  function shortTitle(title, maxLen = 10) {
    return title.length > maxLen ? `${title.slice(0, maxLen - 1)}…` : title
  }

  /** Compact title for jump pills and matrix headers. @param {string} title */
  function compactTitle(title) {
    return title.replace(/（.*）/, '')
  }

  function cancelPreviewTimers() {
    if (previewShowTimer) { clearTimeout(previewShowTimer); previewShowTimer = null }
    if (previewHideTimer) { clearTimeout(previewHideTimer); previewHideTimer = null }
  }

  function clearGraphPreview() {
    cancelPreviewTimers()
    graphPreview = null
  }

  function scheduleHidePreview() {
    if (previewShowTimer) { clearTimeout(previewShowTimer); previewShowTimer = null }
    if (previewHideTimer) clearTimeout(previewHideTimer)
    previewHideTimer = setTimeout(() => {
      previewHideTimer = null
      graphPreview = null
    }, 220)
  }

  /** Compute viewport-safe top/left coordinates tethered beside a graph node. @param {Element} anchor @param {boolean} multiVersion */
  function placeGraphPreview(anchor, multiVersion) {
    const rect = anchor.getBoundingClientRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const cardW = Math.min(multiVersion ? 680 : 360, vw - 24)
    const cardH = 340
    const gap = 10
    let left = rect.right + gap
    let top = rect.top - 12
    if (left + cardW > vw - 12) {
      const leftAlt = rect.left - cardW - gap
      if (leftAlt >= 12) {
        left = leftAlt
      } else {
        left = Math.max(12, Math.min(vw - cardW - 12, rect.left + rect.width / 2 - cardW / 2))
        top = rect.bottom + gap
        if (top + cardH > vh - 12) top = Math.max(12, rect.top - cardH - gap)
      }
    }
    top = Math.max(12, Math.min(vh - cardH - 12, top))
    return { left: Math.round(left), top: Math.round(top) }
  }

  /** @param {string} bookId @param {Element} anchor @param {boolean} [immediate] @param {number} [cutIdx] */
  function showNodePreview(bookId, anchor, immediate = false, cutIdx = 0) {
    const witness = witnessByBook.get(bookId)
    if (!witness || (!witness.cuts.length && !witness.entries.length)) {
      scheduleHidePreview()
      return
    }
    cancelPreviewTimers()
    const open = () => {
      const pos = placeGraphPreview(anchor, witness.cuts.length > 1)
      graphPreview = {
        witness,
        cutIdx,
        left: pos.left,
        top: pos.top,
      }
    }
    if (immediate || graphPreview !== null) {
      open()
    } else {
      previewShowTimer = setTimeout(() => {
        previewShowTimer = null
        open()
      }, 130)
    }
  }

  /** @param {string} bookId @param {Element} anchor @param {number} [cutIdx] */
  function onNodeEnter(bookId, anchor, cutIdx = 0) {
    hoveredId = bookId
    showNodePreview(bookId, anchor, false, cutIdx)
  }

  /** @param {string} bookId */
  function onNodeLeave(bookId) {
    if (hoveredId === bookId) hoveredId = null
    scheduleHidePreview()
  }

  /** @param {string} bookId @param {Element} anchor */
  function onNodeFocus(bookId, anchor) {
    hoveredId = bookId
    showNodePreview(bookId, anchor, true)
  }

  /** @param {string} bookId */
  function onNodeBlur(bookId) {
    if (hoveredId === bookId) hoveredId = null
    scheduleHidePreview()
  }

  /** @param {string} bookId @param {FocusEvent & { currentTarget: Element }} event */
  function onNodeChildBlur(bookId, event) {
    const parentNode = event.currentTarget.closest('.node')
    const next = /** @type {Node | null} */ (event.relatedTarget)
    if (!parentNode || !next || !parentNode.contains(next)) {
      onNodeBlur(bookId)
    }
  }

  /** Seamlessly open the multi-edition scan lightbox for nodes with cuts, or jump to the witness card. @param {string} bookId */
  function onNodeActivate(bookId) {
    clearGraphPreview()
    const witness = witnessByBook.get(bookId)
    if (witness && witness.cuts.length > 0) {
      openLightbox(witness, 0)
      return
    }
    jumpToWitness(bookId)
  }

  /** @param {string} bookId */
  function jumpToWitness(bookId) {
    clearGraphPreview()
    if (lightboxEl?.open) lightboxEl.close()
    lightbox = null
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

  /** @param {TraceWitness} witness @param {number} [index] */
  function openLightbox(witness, index = 0) {
    clearGraphPreview()
    lightbox = { witness, index }
  }

  function closeLightbox() {
    lightbox = null
  }

  let lightboxDownOutside = false

  /** @param {HTMLDialogElement} dialog @param {number} x @param {number} y */
  function isOutsideDialog(dialog, x, y) {
    const rect = dialog.getBoundingClientRect()
    return y < rect.top || y > rect.top + rect.height || x < rect.left || x > rect.left + rect.width
  }

  /** Track pointer-down origin so dragging a selection out of the dialog never light-dismisses it. @param {PointerEvent} event */
  function onLightboxPointerDown(event) {
    const dialog = lightboxEl
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return
    lightboxDownOutside = event.target === dialog && isOutsideDialog(dialog, event.clientX, event.clientY)
  }

  /** Fallback light-dismiss for browsers without native `<dialog closedby="any">` support (Safari). @param {MouseEvent} event */
  function onLightboxClick(event) {
    const dialog = lightboxEl
    const startedOutside = lightboxDownOutside
    lightboxDownOutside = false
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype || !startedOutside || event.target !== dialog) return
    if (isOutsideDialog(dialog, event.clientX, event.clientY)) dialog.close()
  }

  /** @param {number} delta */
  function stepZoom(delta) {
    const next = Math.round((activeScale + delta) * 20) / 20
    zoom = Math.min(1.5, Math.max(0.45, next))
  }

  /** @param {SubmitEvent} event */
  function submitChar(event) {
    event.preventDefault()
    const picked = parseTraceInput(charInput)
    if (picked) {
      charInput = ''
      onselectchar(picked)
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
        maxlength="12"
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
    <section class="hero" aria-label={char}>
      <div class="hero-glyph ui-script" lang="und-Hani">{char}</div>
      <div class="hero-meta">
        <div class="hero-chips">
          <h1 class="ui-mono code">{charCode}</h1>
          <a class="atlas-link" href={glyphAtlasCharUrl(char)} target="_blank" rel="noopener noreferrer">{t('dictionaries.cutOpenAtlas')} <span aria-hidden="true">↗</span></a>
        </div>
        <p class="ui-hint">{t('dictionaries.traceEmpty', { char })}</p>
      </div>
    </section>
  {:else}
    <section class="hero" aria-label={char}>
      <div class="hero-glyph ui-script" lang="und-Hani">{trace.char}</div>
      <div class="hero-meta">
        <div class="hero-chips">
          <h1 class="ui-mono code">{trace.code}</h1>
          {#if trace.totalEntries > 0}
            <span class="meta-pill strong">{t('dictionaries.traceAttested', { count: trace.witnesses.filter(w => w.entries.length > 0).length })}</span>
            <span class="meta-pill">{t('dictionaries.entries', { count: trace.totalEntries.toLocaleString() })}</span>
          {/if}
          {#if directEdgeCount > 0}
            <span class="meta-pill">{t('dictionaries.traceLinks', { count: directEdgeCount })}</span>
          {/if}
          {#if trace.echoBookCount > 0}
            <span class="meta-pill echo-chip">{t('dictionaries.traceEchoCount', { count: trace.echoBookCount })}</span>
          {/if}
          {#if trace.cutBookCount > 0}
            <span class="meta-pill cut-chip">{t('dictionaries.cutCount', { count: trace.cutBookCount })}</span>
            <a class="atlas-link" href={glyphAtlasCharUrl(trace.char)} target="_blank" rel="noopener noreferrer">{t('dictionaries.cutOpenAtlas')} <span aria-hidden="true">↗</span></a>
          {/if}
        </div>
        {#if trace.shuowenCore}
          <p class="sw-core ui-script">
            <span class="sw-label">{t('dictionaries.traceShuowen')}</span>{trace.shuowenCore}
          </p>
        {/if}
      </div>
    </section>

    {#if scanGroups.length}
      <section class="cut-strip-shell" aria-label={t('dictionaries.cutStrip')}>
        <div class="legend">
          <strong>{t('dictionaries.cutStrip')}</strong>
          <div class="zoom-bar" role="group" aria-label={t('dictionaries.cutStripMode')}>
            <button
              type="button"
              class="zoom-btn"
              class:on={stripMode === 'entry'}
              aria-pressed={stripMode === 'entry'}
              onclick={() => { stripMode = 'entry' }}
            >{t('dictionaries.cutEntry')}</button>
            <button
              type="button"
              class="zoom-btn"
              class:on={stripMode === 'head'}
              aria-pressed={stripMode === 'head'}
              onclick={() => { stripMode = 'head' }}
            >{t('dictionaries.cutHeadword')}</button>
          </div>
          <a class="leg sep atlas-link" href={glyphAtlasCharUrl(trace.char)} target="_blank" rel="noopener noreferrer">{t('dictionaries.cutOpenAtlas')} <span aria-hidden="true">↗</span></a>
        </div>
        <div class="cut-strip" class:entry-mode={stripMode === 'entry'}>
          {#each scanGroups as group (group.witness.book.id)}
            {@const w = group.witness}
            <div class="strip-book-group" class:multi={w.cuts.length > 1}>
              <button
                type="button"
                class="strip-group-head"
                title={w.book.title}
                onclick={() => jumpToWitness(w.book.id)}
              >
                <span class="hw-book ui-script">{compactTitle(w.book.title)}</span>
                <span class="strip-book-sub">
                  {#if w.book.year}<span class="hw-yr">{formatYear(w.book.year)}</span>{/if}
                  {#if w.editionCount > 1}<span class="ed-count-pill">{t('dictionaries.cutEditions', { count: w.editionCount })}</span>{/if}
                </span>
              </button>
              <div class="strip-group-cuts">
                {#each w.cuts as cut, cIdx (`strip:${w.book.id}:${cIdx}`)}
                  {@const flatIdx = group.start + cIdx}
                  {#if stripMode === 'entry'}
                    {@const eagerEntry = flatIdx < 3}
                    <button
                      type="button"
                      class="strip-ver-card"
                      aria-label={`${w.book.title}${cut.edition ? ` (${cut.edition})` : ''} — ${t('dictionaries.cutZoom')}`}
                      onclick={() => openLightbox(w, cIdx)}
                    >
                      <span class="strip-scan-row">
                        <span class="strip-hw-mini">
                          <img
                            use:deferImg={{ src: cut.headUrl, rootSelector: '.cut-strip', rootMargin: '0px 240px', eager: eagerEntry }}
                            alt={`${trace.char} — ${w.book.title}`}
                            width="38"
                            height="38"
                            loading={eagerEntry ? undefined : 'lazy'}
                            fetchpriority={eagerEntry ? undefined : 'low'}
                            decoding="async"
                          />
                        </span>
                        {#if cut.contextUrl}
                          <span class="ctx-frame strip-ctx-frame">
                            <img
                              use:deferImg={{ src: cut.contextUrl, rootSelector: '.cut-strip', rootMargin: '0px 240px', eager: eagerEntry }}
                              alt={`${trace.char} — ${w.book.title} (${cut.edition})`}
                              loading={eagerEntry ? undefined : 'lazy'}
                              fetchpriority={flatIdx === 0 ? 'high' : eagerEntry ? undefined : 'low'}
                              decoding="async"
                            />
                            {#if cut.relBox}
                              <span
                                class="ctx-box"
                                aria-hidden="true"
                                style:left={`${cut.relBox[0] * 100}%`}
                                style:top={`${cut.relBox[1] * 100}%`}
                                style:width={`${cut.relBox[2] * 100}%`}
                                style:height={`${cut.relBox[3] * 100}%`}
                              ></span>
                            {/if}
                          </span>
                        {/if}
                      </span>
                      {#if cut.edition}
                        <span class="strip-ver-ed ui-script" title={cut.edition}>{compactTitle(cut.edition)}</span>
                      {/if}
                    </button>
                  {:else}
                    {@const eagerHead = flatIdx < 8}
                    <button
                      type="button"
                      class="hw-tile"
                      title={`${w.book.title}${cut.edition ? ` · ${cut.edition}` : ''}`}
                      onclick={() => openLightbox(w, cIdx)}
                    >
                      <span class="hw-img-box">
                        <img
                          use:deferImg={{ src: cut.headUrl, rootSelector: '.cut-strip', rootMargin: '0px 240px', eager: eagerHead }}
                          alt={`${trace.char} — ${w.book.title} (${cut.edition})`}
                          width="46"
                          height="46"
                          loading={eagerHead ? undefined : 'lazy'}
                          fetchpriority={eagerHead ? undefined : 'low'}
                          decoding="async"
                        />
                      </span>
                      {#if cut.edition}
                        <span class="hw-ver ui-script">{compactTitle(cut.edition)}</span>
                      {/if}
                    </button>
                  {/if}
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </section>
    {/if}

    {#if layout.nodes.length}
      <section class="graph-shell" bind:this={graphEl} aria-label={t('dictionaries.traceDag', { char: trace.char })}>
        <div class="legend">
          <span class="leg"><i class="line quotes"></i>{t('dictionaries.kind.quotes')}</span>
          <span class="leg"><i class="line aligned"></i>{t('dictionaries.kind.aligned')}</span>
          {#if hasLineageEdges}
            <span class="leg"><i class="line base"></i>{t('dictionaries.kind.base')}</span>
          {/if}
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
        <div
          class="canvas-scroll"
          bind:clientWidth={canvasWidth}
          use:dragScroll
          onscroll={clearGraphPreview}
        >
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
                  <title>{bookById.get(item.edge.citing)?.title ?? item.edge.citing} ← {bookById.get(item.edge.cited)?.title ?? item.edge.cited} ({t(`dictionaries.kind.${item.edge.kind}`)})</title>
                </path>
              {/each}
            </g>
            <g class="nodes">
              {#each layout.nodes as node (node.book.id)}
                {@const witness = witnessByBook.get(node.book.id)}
                {@const attested = trace.attestedIds.has(node.book.id)}
                {@const entryCnt = witness?.entries.length ?? 0}
                {@const cuts = witness?.cuts ?? []}
                {@const hasCut = cuts.length > 0}
                {@const multiCut = cuts.length > 1}
                {@const edCnt = witness?.editionCount ?? 0}
                {@const tileW = cuts.length >= 5 ? 27 : 28}
                {@const tileGap = cuts.length >= 5 ? 3 : 4}
                {#if witness && multiCut}
                  <g
                    class="node has-cut"
                    class:shuowen={node.book.id === 'shuowen'}
                    class:hi={hoveredId === node.book.id || graphPreview?.witness.book.id === node.book.id}
                    class:dim={hoveredId !== null && !neighborIds.has(node.book.id)}
                    transform="translate({node.x}, {node.y})"
                    role="group"
                    aria-label={`${node.book.title}${node.book.year ? ` (${formatYear(node.book.year)})` : ''}`}
                    onmouseenter={event => onNodeEnter(node.book.id, event.currentTarget, 0)}
                    onmouseleave={() => onNodeLeave(node.book.id)}
                  >
                    <g
                      class="node-main"
                      role="button"
                      tabindex="0"
                      aria-label={`${node.book.title}${node.book.year ? ` (${formatYear(node.book.year)})` : ''} · ${t('dictionaries.cutZoom')}`}
                      aria-describedby="graph-node-hovercard"
                      onfocus={event => {
                        const parentNode = event.currentTarget.closest('.node')
                        if (parentNode) onNodeFocus(node.book.id, parentNode)
                      }}
                      onblur={event => onNodeChildBlur(node.book.id, event)}
                      onclick={() => onNodeActivate(node.book.id)}
                      onkeydown={event => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          onNodeActivate(node.book.id)
                        } else if (event.key === 'Escape') {
                          clearGraphPreview()
                        }
                      }}
                    >
                      <rect width={node.w} height={node.h} rx="6" ry="6" />
                      <text class="node-title ui-script" x="10" y="18">{shortTitle(node.book.title, 10)}</text>
                      <text class="node-meta" x="10" y="33">
                        {formatYear(node.book.year)}{entryCnt > 0 ? ` · ${entryCnt}` : ''}{edCnt > 1 ? ` · ${t('dictionaries.cutEditions', { count: edCnt })}` : ''}
                      </text>
                    </g>
                    {#each cuts.slice(0, 5) as cut, cIdx (`node-ver:${node.book.id}:${cIdx}`)}
                      {@const vx = 8 + cIdx * (tileW + tileGap)}
                      <g
                        class="node-ver"
                        class:active={graphPreview?.witness.book.id === node.book.id && graphPreview.cutIdx === cIdx}
                        role="button"
                        tabindex="0"
                        aria-label={`${node.book.title}${cut.edition ? ` · ${cut.edition}` : ''} — ${t('dictionaries.cutZoom')}`}
                        aria-describedby="graph-node-hovercard"
                        onmouseenter={event => {
                          event.stopPropagation()
                          const parentNode = event.currentTarget.closest('.node')
                          if (parentNode) onNodeEnter(node.book.id, parentNode, cIdx)
                        }}
                        onfocus={event => {
                          const parentNode = event.currentTarget.closest('.node')
                          if (parentNode) {
                            hoveredId = node.book.id
                            showNodePreview(node.book.id, parentNode, true, cIdx)
                          }
                        }}
                        onblur={event => onNodeChildBlur(node.book.id, event)}
                        onclick={event => {
                          event.stopPropagation()
                          openLightbox(witness, cIdx)
                        }}
                        onkeydown={event => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            openLightbox(witness, cIdx)
                          } else if (event.key === 'Escape') {
                            clearGraphPreview()
                          }
                        }}
                      >
                        <rect class="node-thumb-bg" x={vx} y="40" width={tileW} height="28" rx="4" ry="4" />
                        {#if graphVisible}
                          <image
                            href={cut.headUrl}
                            x={vx + 2}
                            y="42"
                            width={tileW - 4}
                            height="24"
                            preserveAspectRatio="xMidYMid meet"
                          />
                        {/if}
                      </g>
                    {/each}
                  </g>
                {:else}
                  <g
                    class="node"
                    class:cited-only={!attested}
                    class:has-cut={hasCut}
                    class:shuowen={node.book.id === 'shuowen'}
                    class:hi={hoveredId === node.book.id || graphPreview?.witness.book.id === node.book.id}
                    class:dim={hoveredId !== null && !neighborIds.has(node.book.id)}
                    transform="translate({node.x}, {node.y})"
                    role="button"
                    tabindex="0"
                    aria-label={`${node.book.title}${node.book.year ? ` (${formatYear(node.book.year)})` : ''}${hasCut ? ` · ${t('dictionaries.cutZoom')}` : ''}`}
                    aria-describedby={witness ? 'graph-node-hovercard' : undefined}
                    onmouseenter={event => onNodeEnter(node.book.id, event.currentTarget, 0)}
                    onmouseleave={() => onNodeLeave(node.book.id)}
                    onfocus={event => onNodeFocus(node.book.id, event.currentTarget)}
                    onblur={() => onNodeBlur(node.book.id)}
                    onclick={() => onNodeActivate(node.book.id)}
                    onkeydown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onNodeActivate(node.book.id)
                      } else if (event.key === 'Escape') {
                        clearGraphPreview()
                      }
                    }}
                  >
                    <rect width={node.w} height={node.h} rx="6" ry="6" />
                    <text class="node-title ui-script" x="10" y="18">{shortTitle(node.book.title, hasCut ? 7 : 10)}</text>
                    <text class="node-meta" x="10" y="33">
                      {formatYear(node.book.year)}{entryCnt > 0 ? ` · ${entryCnt}` : attested ? '' : ` · ${t('dictionaries.traceCitedTag')}`}
                    </text>
                    {#if witness && hasCut}
                      <rect class="node-thumb-bg" x={node.w - 39} y="6" width="33" height="32" rx="4" ry="4" />
                      {#if graphVisible}
                        <image
                          href={cuts[0].headUrl}
                          x={node.w - 37}
                          y="8"
                          width="29"
                          height="28"
                          preserveAspectRatio="xMidYMid meet"
                        />
                      {/if}
                    {/if}
                  </g>
                {/if}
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
        {#if trace.cutBookCount > 0}
          <button
            type="button"
            class="ui-chip"
            aria-pressed={witnessFilter === 'cuts'}
            onclick={() => { witnessFilter = 'cuts' }}
          >{t('dictionaries.cutFilter')} <span class="ui-count">{trace.cutBookCount}</span></button>
        {/if}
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
            class:has-cut={w.cuts.length > 0}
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
              {#if w.editionCount > 1}
                <span class="meta-pill cut-chip">{t('dictionaries.cutEditions', { count: w.editionCount })}</span>
              {/if}
              {#if echoCnt > 0}
                <span class="meta-pill echo-chip">{t('dictionaries.traceEchoBadge', { count: echoCnt })}</span>
              {/if}
            </div>
            {#if src}
              <span class="w-src">{src.author ?? src.title}{src.licence ? ` (${src.licence})` : ''}</span>
            {:else if w.cuts.length > 0}
              <a class="w-src atlas-link" href={glyphAtlasCharUrl(trace.char)} target="_blank" rel="noopener noreferrer">{t('dictionaries.cutOpenAtlas')} <span aria-hidden="true">↗</span></a>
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

          {#if w.cuts.length}
            <div class="w-cuts" aria-label={t('dictionaries.cutFilter')}>
              {#each w.cuts as cut, cIdx (`${w.book.id}:cut:${cIdx}`)}
                <div class="cut-item">
                  {#if cut.edition}
                    <div class="cut-caption">
                      <span class="cut-ed-num">{cIdx + 1}</span>
                      <span class="ui-script">{cut.edition}</span>
                    </div>
                  {/if}
                  <div class="cut-pair">
                    <button
                      type="button"
                      class="cut-head-btn"
                      aria-label={`${t('dictionaries.cutHeadword')}: ${trace.char} (${w.book.title}${cut.edition ? ` · ${cut.edition}` : ''}) — ${t('dictionaries.cutZoom')}`}
                      onclick={() => openLightbox(w, cIdx)}
                    >
                      <span class="cut-tag">{t('dictionaries.cutHeadword')}</span>
                      <span class="cut-head-box">
                        <img
                          use:deferImg={{ src: cut.headUrl, rootMargin: '260px 0px' }}
                          alt={`${trace.char} — ${w.book.title}`}
                          width="64"
                          height="64"
                          loading="lazy"
                          decoding="async"
                        />
                      </span>
                    </button>

                    {#if cut.contextUrl}
                      <button
                        type="button"
                        class="cut-ctx-btn"
                        aria-label={`${t('dictionaries.cutEntry')}: ${trace.char} (${w.book.title}${cut.edition ? ` · ${cut.edition}` : ''}) — ${t('dictionaries.cutZoom')}`}
                        onclick={() => openLightbox(w, cIdx)}
                      >
                        <span class="cut-tag">{t('dictionaries.cutEntry')}</span>
                        <span class="ctx-frame">
                          <img
                            use:deferImg={{ src: cut.contextUrl, rootMargin: '260px 0px' }}
                            alt={`${trace.char} — ${w.book.title} (${cut.edition})`}
                            loading="lazy"
                            decoding="async"
                          />
                          {#if cut.relBox}
                            <span
                              class="ctx-box"
                              aria-hidden="true"
                              style:left={`${cut.relBox[0] * 100}%`}
                              style:top={`${cut.relBox[1] * 100}%`}
                              style:width={`${cut.relBox[2] * 100}%`}
                              style:height={`${cut.relBox[3] * 100}%`}
                            ></span>
                          {/if}
                        </span>
                      </button>
                    {/if}
                  </div>
                </div>
              {/each}
            </div>
          {/if}

          {#if w.entries.length}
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
          {/if}
        </article>
      {/each}
    </section>
  {/if}
</div>

<div
  id="graph-node-hovercard"
  class="node-hovercard"
  class:open={Boolean(graphPreview)}
  class:multi={(graphPreview?.witness.cuts.length ?? 0) > 1}
  role="tooltip"
  bind:this={previewEl}
  {.../** @type {any} */ ({ popover: 'hint' })}
  style:left={graphPreview ? `${graphPreview.left}px` : undefined}
  style:top={graphPreview ? `${graphPreview.top}px` : undefined}
  onmouseenter={cancelPreviewTimers}
  onmouseleave={scheduleHidePreview}
  ontoggle={event => {
    if (/** @type {ToggleEvent} */ (event).newState === 'closed' && graphPreview) {
      graphPreview = null
    }
  }}
>
  {#if graphPreview && trace}
    {@const pw = graphPreview.witness}
    <div class="hc-head">
      <div class="hc-title-wrap">
        <strong class="hc-title ui-script">{pw.book.title}</strong>
        <span class="hc-meta">
          {#if pw.book.year}{formatYear(pw.book.year)}{/if}
          {#if pw.editionCount > 1}<span class="ed-count-pill">{t('dictionaries.cutEditions', { count: pw.editionCount })}</span>{/if}
        </span>
      </div>
      <button
        type="button"
        class="ui-button hc-jump"
        data-size="sm"
        onclick={() => jumpToWitness(pw.book.id)}
      >{t('dictionaries.cutJumpWitness')} <span aria-hidden="true">↓</span></button>
    </div>

    {#if pw.cuts.length}
      <div class="hc-versions">
        {#each pw.cuts as cut, cIdx (`hc-ver:${pw.book.id}:${cIdx}`)}
          <button
            type="button"
            class="hc-ver-card"
            class:active={pw.cuts.length > 1 && graphPreview.cutIdx === cIdx}
            aria-label={`${pw.book.title}${cut.edition ? ` (${cut.edition})` : ''} — ${t('dictionaries.cutZoom')}`}
            onmouseenter={() => { if (graphPreview) graphPreview = { ...graphPreview, cutIdx: cIdx } }}
            onclick={() => openLightbox(pw, cIdx)}
          >
            {#if cut.edition}
              <span class="hc-ver-head">
                <span class="cut-ed-num">{cIdx + 1}</span>
                <span class="hc-ver-ed ui-script">{cut.edition}</span>
              </span>
            {/if}
            <span class="hc-scan-row">
              <span class="hc-hw-box">
                <img src={cut.headUrl} alt={`${trace.char} — ${pw.book.title}`} />
              </span>
              {#if cut.contextUrl}
                <span class="ctx-frame hc-ctx-frame">
                  <img src={cut.contextUrl} alt={`${trace.char} — ${pw.book.title} (${cut.edition})`} />
                  {#if cut.relBox}
                    <span
                      class="ctx-box"
                      aria-hidden="true"
                      style:left={`${cut.relBox[0] * 100}%`}
                      style:top={`${cut.relBox[1] * 100}%`}
                      style:width={`${cut.relBox[2] * 100}%`}
                      style:height={`${cut.relBox[3] * 100}%`}
                    ></span>
                  {/if}
                </span>
              {/if}
            </span>
          </button>
        {/each}
      </div>
    {/if}

    {#if pw.entries.length}
      <p class="hc-gloss ui-script" lang="und-Hani">{pw.entries[0].text}</p>
    {/if}
  {/if}
</div>

<dialog
  class="cut-dialog"
  bind:this={lightboxEl}
  {.../** @type {any} */ ({ closedby: 'any' })}
  aria-labelledby="cut-dialog-title"
  onclose={closeLightbox}
  onpointerdown={onLightboxPointerDown}
  onclick={onLightboxClick}
>
  {#if lightbox && activeLightboxCut && trace}
    {@const activeBook = lightbox.witness.book}
    <div class="cut-dialog-inner">
      <header class="cut-dialog-head">
        <div class="cut-dialog-meta">
          <h2 id="cut-dialog-title" class="ui-script">
            {trace.char} · {activeBook.title}{#if activeBook.year}{' '}({formatYear(activeBook.year)}){/if}
          </h2>
          {#if activeLightboxCut.edition}<p class="cut-dialog-ed ui-script">{activeLightboxCut.edition}</p>{/if}
        </div>
        <div class="cut-dialog-actions">
          {#if activeLightboxCut.contextUrl && activeLightboxCut.relBox}
            <button
              type="button"
              class="ui-button"
              data-size="sm"
              aria-pressed={showCutBox}
              onclick={() => { showCutBox = !showCutBox }}
            >{t('dictionaries.cutBox')}</button>
          {/if}
          <button
            type="button"
            class="ui-button"
            data-size="sm"
            onclick={() => jumpToWitness(activeBook.id)}
          >{t('dictionaries.cutJumpWitness')} <span aria-hidden="true">↓</span></button>
          <a class="ui-button" data-size="sm" href={glyphAtlasCharUrl(trace.char)} target="_blank" rel="noopener noreferrer">
            {t('dictionaries.cutOpenAtlas')} <span aria-hidden="true">↗</span>
          </a>
          <button type="button" class="ui-button dlg-close" data-size="sm" onclick={() => lightboxEl?.close()}>
            {t('dictionaries.cutClose')}
          </button>
        </div>
      </header>

      {#if lightbox.witness.cuts.length > 1}
        <div class="lb-editions" role="group" aria-label={t('dictionaries.cutEditions', { count: lightbox.witness.editionCount || lightbox.witness.cuts.length })}>
          {#each lightbox.witness.cuts as edCut, eIdx (`lb-ed:${eIdx}`)}
            <button
              type="button"
              class="ui-chip ui-script"
              aria-pressed={lightbox.index === eIdx}
              onclick={() => { if (lightbox) lightbox = { witness: lightbox.witness, index: eIdx } }}
            >{edCut.edition || `#${eIdx + 1}`}</button>
          {/each}
        </div>
      {/if}

      <div class="cut-dialog-body" class:has-side={Boolean(activeLightboxCut.contextUrl)}>
        {#if activeLightboxCut.contextUrl}
          <figure class="lb-ctx">
            <figcaption class="cut-tag">{t('dictionaries.cutEntry')}</figcaption>
            <div class="ctx-frame lb-ctx-frame">
              <img src={activeLightboxCut.contextUrl} alt={`${trace.char} — ${activeBook.title} (${activeLightboxCut.edition})`} />
              {#if showCutBox && activeLightboxCut.relBox}
                <span
                  class="ctx-box"
                  aria-hidden="true"
                  style:left={`${activeLightboxCut.relBox[0] * 100}%`}
                  style:top={`${activeLightboxCut.relBox[1] * 100}%`}
                  style:width={`${activeLightboxCut.relBox[2] * 100}%`}
                  style:height={`${activeLightboxCut.relBox[3] * 100}%`}
                ></span>
              {/if}
            </div>
          </figure>
        {/if}
        <div class="lb-side">
          <figure class="lb-head">
            <figcaption class="cut-tag">{t('dictionaries.cutHeadword')}</figcaption>
            <div class="lb-head-box">
              <img src={activeLightboxCut.headUrl} alt={`${trace.char} — ${activeBook.title}`} />
            </div>
          </figure>
          {#if lightbox.witness.entries.length}
            <aside class="lb-gloss" aria-label={t('dictionaries.cutGloss')}>
              <div class="cut-tag">{t('dictionaries.cutGloss')}</div>
              {#each lightbox.witness.entries as entry, eIdx (`lb-gloss:${eIdx}`)}
                <div class="lb-gloss-item">
                  {#if entry.loc}<span class="loc-pill ui-script">{entry.loc}</span>{/if}
                  <p class="gloss ui-script" lang="und-Hani">{entry.text}</p>
                </div>
              {/each}
            </aside>
          {/if}
        </div>
      </div>
    </div>
  {/if}
</dialog>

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
    --dg-paper: #f6f2e8;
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
  .meta-pill.cut-chip { border-color: var(--dg-base); background: var(--dg-base-soft); color: var(--dg-base); font-weight: var(--ui-weight-medium); }
  .atlas-link { font-size: var(--ui-text-xs); color: var(--ui-color-accent-ink); text-decoration: none; white-space: nowrap; }
  .atlas-link:hover { text-decoration: underline; }
  .sw-core { margin: 0; font-size: 15px; color: var(--ui-color-ink-soft); line-height: var(--ui-leading-normal); }
  .sw-label { font-family: var(--ui-font-sans); font-size: var(--ui-text-2xs); font-weight: var(--ui-weight-bold); text-transform: uppercase; letter-spacing: 0.04em; color: var(--ui-color-ink); margin-inline-end: var(--ui-space-sm); }

  .cut-strip-shell, .graph-shell, .matrix-shell { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; }
  .cut-strip { display: flex; flex-wrap: nowrap; overflow-x: auto; gap: var(--ui-space-md); padding: var(--ui-space-md) var(--ui-space-lg); scrollbar-width: thin; }
  .strip-book-group { flex: none; display: flex; flex-direction: column; gap: 6px; padding: var(--ui-space-xs); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); }
  .strip-book-group.multi { border-color: color-mix(in srgb, var(--dg-base) 32%, var(--ui-color-border)); }
  .strip-group-head { border: 0; border-bottom: 1px solid var(--ui-color-border); background: transparent; padding: 0 2px 5px; display: flex; align-items: baseline; justify-content: space-between; gap: 10px; color: var(--ui-color-ink); cursor: pointer; text-align: start; }
  .strip-group-head:hover .hw-book { color: var(--ui-color-accent-ink); text-decoration: underline; }
  .strip-group-cuts { display: flex; flex-wrap: nowrap; gap: 6px; align-items: stretch; }
  .strip-ver-card { flex: none; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-xs); background: var(--ui-color-surface); padding: 5px; display: flex; flex-direction: column; gap: 4px; cursor: zoom-in; text-align: start; transition: border-color var(--ui-duration-fast) var(--ui-ease); }
  .strip-ver-card:hover { border-color: var(--dg-base); }
  .strip-scan-row { display: flex; align-items: flex-start; gap: 5px; }
  .strip-hw-mini { inline-size: 42px; block-size: 42px; flex: none; display: grid; place-items: center; padding: 2px; border-radius: var(--ui-radius-xs); background: var(--dg-paper); border: 1px solid color-mix(in srgb, var(--ui-color-border-strong) 55%, transparent); overflow: hidden; }
  .strip-hw-mini img { max-inline-size: 100%; max-block-size: 100%; object-fit: contain; display: block; }
  .strip-ctx-frame:has(img:global([data-load-state]:not([data-load-state='loaded']))) { min-inline-size: 96px; min-block-size: 138px; }
  .strip-ctx-frame img { display: block; max-block-size: 138px; max-inline-size: 158px; inline-size: auto; block-size: auto; }
  img:global([data-load-state='pending']), img:global([data-load-state='loading']), img:global([data-load-state='error']) { opacity: 0; }
  img:global([data-load-state='loaded']) { opacity: 1; transition: opacity 0.16s ease-out; }
  .ctx-frame:has(img:global([data-load-state]:not([data-load-state='loaded']))) .ctx-box { opacity: 0; }
  .strip-ver-ed { font-size: 11px; color: var(--ui-color-ink-soft); max-inline-size: 196px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .strip-book-sub { display: inline-flex; align-items: center; gap: 4px; flex: none; }
  .ed-count-pill { padding: 0 5px; border-radius: var(--ui-radius-pill); background: var(--dg-base-soft); color: var(--dg-base); font-size: 10px; font-weight: var(--ui-weight-semibold); font-variant-numeric: tabular-nums; line-height: 1.5; }
  .hw-tile { flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 5px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-xs); background: var(--ui-color-surface); color: var(--ui-color-ink); cursor: zoom-in; min-inline-size: 66px; transition: border-color var(--ui-duration-fast) var(--ui-ease), background-color var(--ui-duration-fast) var(--ui-ease); }
  .hw-tile:hover { border-color: var(--dg-base); background: var(--ui-color-surface-hover); }
  .hw-img-box { inline-size: 52px; block-size: 52px; display: grid; place-items: center; padding: 3px; border-radius: var(--ui-radius-xs); background: var(--dg-paper); border: 1px solid color-mix(in srgb, var(--ui-color-border-strong) 55%, transparent); overflow: hidden; }
  .hw-img-box img { max-inline-size: 100%; max-block-size: 100%; object-fit: contain; display: block; }
  .hw-book { font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); color: var(--ui-color-ink); max-inline-size: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hw-ver { font-size: 10px; color: var(--ui-color-ink-soft); max-inline-size: 68px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hw-yr { font-size: 10px; color: var(--ui-color-ink-muted); font-variant-numeric: tabular-nums; }

  .legend { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; padding: var(--ui-space-sm) var(--ui-space-lg); border-bottom: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .legend strong { color: var(--ui-color-ink); font-size: var(--ui-text-sm); }
  .leg { display: inline-flex; align-items: center; gap: 6px; }
  .leg.sep { margin-inline-start: auto; }
  .line { display: inline-block; inline-size: 16px; block-size: 0; border-block-start: 2px solid var(--ui-color-accent); }
  .line.aligned { border-block-start-style: dotted; border-color: var(--dg-base); }
  .line.base { border-block-start-style: dashed; border-color: var(--dg-base); }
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
  .edge.kind-base { stroke: var(--dg-base); stroke-dasharray: 5 3; opacity: 0.72; }
  .edge.kind-derived { stroke: var(--ui-color-ink-muted); stroke-dasharray: 3 3; opacity: 0.6; }
  .edge.hi { opacity: 1; }
  .edge.dim { opacity: 0.1; }

  .node { cursor: pointer; transition: opacity var(--ui-duration-fast) var(--ui-ease); }
  .node rect { fill: var(--ui-color-surface); stroke: var(--ui-color-accent); stroke-width: 1.3; }
  .node rect.node-thumb-bg { fill: var(--dg-paper); stroke: color-mix(in srgb, var(--ui-color-border-strong) 70%, transparent); stroke-width: 1; }
  .node-ver { cursor: zoom-in; }
  .node-ver:hover rect.node-thumb-bg, .node-ver.active rect.node-thumb-bg { stroke: var(--dg-base); stroke-width: 1.8; }
  .node.cited-only rect { fill: var(--ui-color-surface-sunken); stroke: var(--dg-echo-border); stroke-dasharray: 4 3; }
  .node.shuowen rect { fill: var(--dg-echo-bg); stroke: var(--dg-echo-border); stroke-width: 1.8; }
  .node.hi rect:not(.node-thumb-bg) { fill: var(--ui-color-accent-soft); stroke: var(--dg-base); stroke-width: 2; }
  .node.dim { opacity: 0.34; }
  .node-title { fill: var(--ui-color-ink); font-size: 13px; font-weight: 600; }
  .node-meta { fill: var(--ui-color-ink-muted); font-size: 11px; }

  /* Interactive graph node hovercard (`popover="hint"` with graceful fallback) */
  .node-hovercard {
    --dg-base: light-dark(#b5362a, #e87a6e);
    --dg-base-soft: light-dark(#fbe9e7, #3a1d1c);
    --dg-paper: #f6f2e8;
    position: fixed;
    inset: auto;
    margin: 0;
    padding: var(--ui-space-sm) var(--ui-space-md);
    inline-size: min(360px, calc(100vw - 24px));
    border: 1px solid var(--ui-color-border-strong);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    box-shadow: var(--ui-shadow-2);
    z-index: 40;
    opacity: 0;
    transform: translateY(4px) scale(0.98);
  }
  .node-hovercard.multi {
    inline-size: min(680px, calc(100vw - 24px));
  }
  .node-hovercard:is(:popover-open, .open) {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-xs);
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  @supports not selector(:popover-open) {
    .node-hovercard:not(.open) { display: none; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .node-hovercard {
      transition: opacity 0.16s var(--ui-ease), transform 0.16s var(--ui-ease), display 0.16s, overlay 0.16s;
      transition-behavior: allow-discrete;
    }
  }
  @starting-style {
    .node-hovercard:popover-open {
      opacity: 0;
      transform: translateY(4px) scale(0.98);
    }
  }
  .hc-head { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--ui-space-xs); padding-block-end: 6px; border-bottom: 1px solid var(--ui-color-border); }
  .hc-title-wrap { display: flex; flex-direction: column; gap: 2px; min-inline-size: 0; }
  .hc-title { font-size: var(--ui-text-sm); color: var(--ui-color-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hc-meta { display: inline-flex; align-items: center; gap: 6px; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); font-variant-numeric: tabular-nums; }
  .hc-jump { flex: none; }
  .hc-versions { display: flex; flex-wrap: nowrap; overflow-x: auto; gap: var(--ui-space-sm); padding-block: 2px; scrollbar-width: thin; }
  .hc-ver-card { flex: none; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); padding: 6px; display: flex; flex-direction: column; gap: 5px; cursor: zoom-in; text-align: start; transition: border-color var(--ui-duration-fast) var(--ui-ease); }
  .hc-ver-card:hover, .hc-ver-card.active { border-color: var(--dg-base); background: var(--ui-color-surface); }
  .hc-ver-head { display: flex; align-items: center; gap: 5px; max-inline-size: 270px; }
  .hc-ver-ed { font-size: 11px; font-weight: var(--ui-weight-medium); color: var(--ui-color-ink); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hc-scan-row { display: flex; align-items: flex-start; gap: 6px; }
  .hc-hw-box { inline-size: 50px; block-size: 50px; flex: none; display: grid; place-items: center; padding: 2px; border-radius: var(--ui-radius-xs); background: var(--dg-paper); border: 1px solid var(--ui-color-border-strong); overflow: hidden; }
  .hc-hw-box img { max-inline-size: 100%; max-block-size: 100%; object-fit: contain; display: block; }
  .hc-ctx-frame img { display: block; max-block-size: 184px; max-inline-size: 224px; inline-size: auto; block-size: auto; }
  .hc-gloss { margin: 0; padding-block-start: 4px; border-top: 1px dashed var(--ui-color-border); font-size: 13px; line-height: 1.55; color: var(--ui-color-ink-soft); display: -webkit-box; -webkit-line-clamp: 3; line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }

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
  .jump-pill.has-cut::after { content: ''; inline-size: 5px; block-size: 5px; border-radius: 50%; background: var(--dg-base); align-self: center; }
  .jump-yr { font-family: var(--ui-font-sans); font-size: var(--ui-text-2xs); font-variant-numeric: tabular-nums; color: var(--ui-color-ink-muted); }

  .witnesses { display: flex; flex-direction: column; gap: var(--ui-space-md); }
  .w-card { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); overflow: hidden; scroll-margin-top: 16px; content-visibility: auto; contain-intrinsic-size: auto none auto 16rem; transition: border-color var(--ui-duration) var(--ui-ease), box-shadow var(--ui-duration) var(--ui-ease); }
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

  /* Glyph Atlas headword + entry/gloss scan cuts inside each witness card */
  .w-cuts { display: flex; flex-wrap: wrap; overflow-x: auto; scrollbar-width: thin; gap: var(--ui-space-md); padding: var(--ui-space-md) var(--ui-space-lg); border-bottom: 1px solid var(--ui-color-border); background: color-mix(in srgb, var(--ui-color-surface-sunken) 45%, var(--ui-color-surface)); }
  @media (max-width: 640px) {
    .w-cuts { flex-wrap: nowrap; }
  }
  .w-cuts:last-child { border-bottom: 0; }
  .cut-item { flex: none; display: flex; flex-direction: column; gap: var(--ui-space-xs); padding: var(--ui-space-sm); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface); }
  .cut-caption { display: flex; align-items: center; gap: 6px; padding-block-end: 6px; border-bottom: 1px solid var(--ui-color-border); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-medium); color: var(--ui-color-ink); max-inline-size: 380px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cut-ed-num { inline-size: 18px; block-size: 18px; flex: none; display: grid; place-items: center; border-radius: var(--ui-radius-pill); background: var(--dg-base-soft); color: var(--dg-base); font-family: var(--ui-font-sans); font-size: 10px; font-weight: var(--ui-weight-bold); font-variant-numeric: tabular-nums; }
  .cut-pair { display: flex; align-items: flex-start; gap: var(--ui-space-sm); }
  .cut-head-btn, .cut-ctx-btn { border: 0; background: transparent; padding: 0; display: flex; flex-direction: column; align-items: flex-start; gap: 4px; cursor: zoom-in; text-align: start; }
  .cut-tag { font-size: 10px; font-weight: var(--ui-weight-semibold); text-transform: uppercase; letter-spacing: 0.04em; color: var(--ui-color-ink-muted); }
  .cut-head-box { inline-size: 72px; block-size: 72px; display: grid; place-items: center; padding: 4px; border-radius: var(--ui-radius-xs); background: var(--dg-paper); border: 1px solid var(--ui-color-border-strong); overflow: hidden; }
  .cut-head-box img { max-inline-size: 100%; max-block-size: 100%; object-fit: contain; display: block; }
  .ctx-frame { position: relative; display: inline-block; line-height: 0; border-radius: var(--ui-radius-xs); background: var(--dg-paper); border: 1px solid var(--ui-color-border-strong); overflow: hidden; }
  .cut-ctx-btn .ctx-frame:has(img:global([data-load-state]:not([data-load-state='loaded']))) { min-inline-size: 140px; min-block-size: 180px; }
  .cut-ctx-btn .ctx-frame img { display: block; max-block-size: 250px; max-inline-size: 320px; inline-size: auto; block-size: auto; }
  .ctx-box { position: absolute; border: 2px solid #c92a2a; background: rgb(201 42 42 / 0.14); border-radius: 2px; pointer-events: none; box-sizing: border-box; }
  .cut-head-btn:hover .cut-head-box, .cut-ctx-btn:hover .ctx-frame { border-color: var(--dg-base); }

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

  /* Full-resolution scan lightbox dialog */
  .cut-dialog { padding: 0; border: 1px solid var(--ui-color-border-strong); border-radius: var(--ui-radius-lg); background: var(--ui-color-surface); color: var(--ui-color-ink); box-shadow: var(--ui-shadow-2); max-inline-size: min(1040px, calc(100vw - 32px)); max-block-size: calc(100dvh - 32px); overflow: hidden; }
  .cut-dialog::backdrop { background: var(--ui-color-overlay); backdrop-filter: blur(2px); }
  .cut-dialog-inner { display: flex; flex-direction: column; max-block-size: calc(100dvh - 34px); }
  .cut-dialog-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-sm); padding: var(--ui-space-md) var(--ui-space-lg); border-bottom: 1px solid var(--ui-color-border); background: var(--ui-color-surface-sunken); }
  .cut-dialog-meta { min-inline-size: 0; }
  .cut-dialog-meta h2 { margin: 0; font-size: var(--ui-text-lg); color: var(--ui-color-ink); }
  .cut-dialog-ed { margin: 2px 0 0; font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .cut-dialog-actions { display: flex; flex-wrap: wrap; align-items: center; gap: var(--ui-space-xs); }
  .lb-editions { display: flex; flex-wrap: wrap; gap: var(--ui-space-xs); padding: var(--ui-space-sm) var(--ui-space-lg); border-bottom: 1px solid var(--ui-color-border); background: var(--ui-color-surface); }
  .cut-dialog-body { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: var(--ui-space-xl); padding: var(--ui-space-lg); overflow: auto; }
  .cut-dialog-body.has-side { grid-template-columns: auto minmax(260px, 340px); }
  @media (max-width: 760px) {
    .cut-dialog-body.has-side { grid-template-columns: minmax(0, 1fr); }
  }
  .lb-side { display: flex; flex-direction: column; gap: var(--ui-space-md); min-inline-size: 0; }
  .lb-head, .lb-ctx { margin: 0; display: flex; flex-direction: column; align-items: flex-start; gap: var(--ui-space-xs); }
  .lb-head-box { inline-size: 120px; block-size: 120px; display: grid; place-items: center; padding: 6px; border-radius: var(--ui-radius-sm); background: #f6f2e8; border: 1px solid var(--ui-color-border-strong); }
  .lb-head-box img { max-inline-size: 100%; max-block-size: 100%; object-fit: contain; display: block; }
  .lb-ctx-frame img { display: block; max-inline-size: min(560px, calc(100vw - 88px)); max-block-size: calc(100dvh - 220px); inline-size: auto; block-size: auto; }
  .lb-gloss { max-block-size: calc(100dvh - 380px); overflow: auto; display: flex; flex-direction: column; gap: var(--ui-space-sm); padding: var(--ui-space-md); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); background: var(--ui-color-surface-sunken); }
  .lb-gloss-item { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding-block-end: var(--ui-space-sm); border-bottom: 1px dashed var(--ui-color-border); }
  .lb-gloss-item:last-child { padding-block-end: 0; border-bottom: 0; }
  .lb-gloss-item .gloss { margin: 0; font-size: 14px; line-height: 1.75; }
</style>
