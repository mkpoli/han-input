<script>
  import Wiki from '../ui/Wiki.svelte'
  // Kangxi 214 radicals plus curated independent split radicals (allographs and compound sub-radicals).
  import { findPart, loadChars } from '../lib/data.js'
  import { t } from '../lib/i18n.svelte.js'
  import { pageRoom } from '../lib/wiki.svelte.js'
  import { onPopState, route, setQuery } from '../lib/route.svelte.js'
  import {
    KANGXI_RADICALS,
    formatRadicalQuery,
    groupByResidualStrokes,
    hasSplitRadicals,
    parseRadicalQuery,
    splitsForRadical,
    withRadicalRevisions,
  } from '../../src/radicals.js'
  import { countForms, formatFormsQuery, parseFormsQuery } from '../../src/radical-forms.js'
  import formData from '../../data/radical-forms.json' with { type: 'json' }
  import RadicalForms from '../ui/RadicalForms.svelte'
  import Tiles from '../ui/Tiles.svelte'

  const room = pageRoom()

  /** @type {Map<string, import('../lib/data.js').CharRow>} */
  let rows = $state(new Map())
  loadChars().then(map => { rows = map })

  const splits = $derived(withRadicalRevisions(room.heads, glyph => rows.get(glyph)?.strokes ?? 0))
  const compoundSplits = $derived(splits.filter(entry => entry.kind === 'compound'))
  const allographSplits = $derived(splits.filter(entry => entry.kind === 'allograph'))

  /** What the table of shapes is filtered by; null while the radicals are open. */
  const formFilter = $derived(parseFormsQuery(route.q))
  const formCount = countForms(formData.radicals)
  let index = $state(/** @type {'kangxi' | 'split'} */ ('kangxi'))
  const view = $derived(formFilter === null ? index : 'forms')

  /** @param {'kangxi' | 'split'} next */
  function showIndex(next) {
    index = next
    if (formFilter !== null) setQuery('', { push: true })
  }
  // Back and Forward restore the query alone, so the index each query was opened from is kept here.
  /** @type {Map<string, 'kangxi' | 'split'>} */
  const indexOf = new Map()
  $effect(() => { indexOf.set(route.q, index) })
  $effect(() => onPopState(() => { index = indexOf.get(route.q) ?? index }))
  /** Cached IDS part membership sets keyed by component glyph. @type {Record<string, ReadonlySet<string>>} */
  let partSets = $state({})
  /** @type {Set<string>} */
  const inflight = new Set()

  const parsed = $derived(parseRadicalQuery(route.q, splits))
  const chosen = $derived(parsed.radical)
  const activeSplit = $derived(parsed.split)
  const activeFilter = $derived(parsed.filter)
  const activeSplits = $derived(splitsForRadical(chosen, splits))

  /** @param {number} radical */
  function openRadical(radical) {
    index = 'kangxi'
    setQuery(String(radical), { push: true })
  }

  /** @param {string} part */
  function ensurePart(part) {
    if (!part || part in partSets || inflight.has(part)) return
    inflight.add(part)
    findPart(part)
      .then(chars => { partSets = { ...partSets, [part]: new Set(chars) } })
      .catch(() => { partSets = { ...partSets, [part]: new Set() } })
      .finally(() => { inflight.delete(part) })
  }

  $effect(() => {
    for (const entry of activeSplits) {
      for (const part of entry.parts) ensurePart(part)
    }
    if (activeFilter) ensurePart(activeFilter)
  })

  /** @param {string} value */
  function updateFilter(value) {
    const next = formatRadicalQuery({
      radical: chosen,
      split: activeSplit,
      remainder: parsed.remainder,
      allRadicals: parsed.allRadicals,
      filter: value,
    }, splits)
    setQuery(next)
  }

  /** @param {import('../../src/radicals.js').SplitRadical} entry */
  function memberSetOf(entry) {
    if (entry.parts.length === 1) return partSets[entry.parts[0]] ?? null
    /** @type {Set<string>} */
    const union = new Set()
    let ready = false
    for (const part of entry.parts) {
      const set = partSets[part]
      if (!set) continue
      ready = true
      for (const ch of set) union.add(ch)
    }
    return ready ? union : null
  }

  const partsReady = $derived(
    activeSplits.every(entry => entry.parts.every(part => part in partSets))
  )

  const excludeSet = $derived.by(() => {
    if (!activeSplits.length || !partsReady) return null
    /** @type {Set<string>} */
    const all = new Set()
    for (const entry of activeSplits) {
      all.add(entry.glyph)
      for (const part of entry.parts) {
        const set = partSets[part]
        if (set) for (const ch of set) all.add(ch)
      }
    }
    return all
  })

  const parentChars = $derived.by(() => {
    if (!chosen) return []
    /** @type {string[]} */
    const list = []
    for (const [char, row] of rows) {
      if (!row.radical) continue
      if (parseInt(row.radical.split('.')[0], 10) === chosen) list.push(char)
    }
    return list
  })

  const splitCounts = $derived.by(() => {
    /** @type {Map<string, number>} */
    const counts = new Map()
    if (!chosen || !activeSplits.length || !partsReady) return counts
    for (const entry of activeSplits) {
      const set = memberSetOf(entry)
      let count = 0
      for (const char of parentChars) {
        if (char === entry.glyph || set?.has(char)) count++
      }
      counts.set(entry.id, count)
    }
    return counts
  })

  const remainderCount = $derived.by(() => {
    if (!excludeSet) return 0
    let count = 0
    for (const char of parentChars) {
      if (!excludeSet.has(char)) count++
    }
    return count
  })

  const filterReady = $derived(!activeFilter || activeFilter in partSets)
  const filterSet = $derived(activeFilter ? (partSets[activeFilter] ?? null) : null)

  const groups = $derived.by(() => {
    if (!chosen || !filterReady) return []
    const filterOpts = activeFilter ? { filterGlyph: activeFilter, filterSet } : {}
    if (activeSplit) {
      const memberSet = memberSetOf(activeSplit)
      if (!memberSet) return []
      return groupByResidualStrokes(rows, chosen, { split: activeSplit, memberSet, allRadicals: parsed.allRadicals, ...filterOpts })
    }
    if (parsed.remainder) {
      if (!excludeSet) return []
      return groupByResidualStrokes(rows, chosen, { excludeSet, ...filterOpts })
    }
    return groupByResidualStrokes(rows, chosen, filterOpts)
  })

  const activeAllRadicalCount = $derived.by(() => {
    if (!activeSplit || activeSplit.kind !== 'compound') return null
    const memberSet = memberSetOf(activeSplit)
    if (!memberSet) return null
    let count = 0
    for (const [char, row] of rows) {
      if (!row.radical) continue
      if (char === activeSplit.glyph || memberSet.has(char)) count++
    }
    return count
  })

  const totalShown = $derived(groups.reduce((sum, [, chars]) => sum + chars.length, 0))
  const parentGlyph = $derived(chosen ? KANGXI_RADICALS[chosen - 1] : '')
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('radicals.title')}</h1>
      <Wiki />
    </div>
    <p class="ui-page-intro">{t('radicals.intro')}</p>
    <div class="ui-chip-row mode-row" role="group" aria-label={t('radicals.title')}>
      <button type="button" class="ui-chip" aria-pressed={view === 'kangxi'} onclick={() => showIndex('kangxi')}>
        {t('radicals.kangxi')} <span class="ui-count">214</span>
      </button>
      <button type="button" class="ui-chip" aria-pressed={view === 'split'} onclick={() => showIndex('split')}>
        {t('radicals.split')} <span class="ui-count">{splits.length}</span>
      </button>
      <button type="button" class="ui-chip" aria-pressed={view === 'forms'} onclick={() => setQuery(formatFormsQuery(''), { push: true })}>
        {t('radicals.forms')} <span class="ui-count">{formCount}</span>
      </button>
    </div>
  </header>

  {#if formFilter !== null}
    <RadicalForms filter={formFilter} onradical={openRadical} />
  {:else if view === 'kangxi'}
    <div class="grid">
      {#each KANGXI_RADICALS as radical, i (radical)}
        {@const num = i + 1}
        <button
          class="rad ui-script"
          class:on={chosen === num}
          class:splittable={hasSplitRadicals(num, splits)}
          type="button"
          lang="und-Hani"
          title={String(num)}
          onclick={() => setQuery(String(num), { push: true })}
        >{radical}</button>
      {/each}
    </div>
  {:else}
    <section class="split-group">
      <h2 class="ui-label">{t('radicals.kind.compound')} <span class="ui-count">{compoundSplits.length}</span></h2>
      <div class="split-grid">
        {#each compoundSplits as entry (entry.id)}
          <button
            class="rad split-rad ui-script"
            class:on={activeSplit?.id === entry.id}
            type="button"
            lang="und-Hani"
            title={t('radicals.fromParent', { parent: KANGXI_RADICALS[entry.parent - 1] })}
            onclick={() => setQuery(entry.id, { push: true })}
          >
            <span class="glyph">{entry.glyph}</span>
            <span class="parent">{KANGXI_RADICALS[entry.parent - 1]}</span>
          </button>
        {/each}
      </div>
    </section>

    <section class="split-group">
      <h2 class="ui-label">{t('radicals.kind.allograph')} <span class="ui-count">{allographSplits.length}</span></h2>
      <div class="split-grid">
        {#each allographSplits as entry (entry.id)}
          <button
            class="rad split-rad ui-script"
            class:on={activeSplit?.id === entry.id}
            type="button"
            lang="und-Hani"
            title={t('radicals.fromParent', { parent: KANGXI_RADICALS[entry.parent - 1] })}
            onclick={() => setQuery(entry.id, { push: true })}
          >
            <span class="glyph">{entry.glyph}</span>
            <span class="parent">{KANGXI_RADICALS[entry.parent - 1]}</span>
          </button>
        {/each}
      </div>
    </section>
  {/if}

  {#if chosen && activeSplits.length}
    <div class="ui-chip-row sub-row" role="group" aria-label={t('radicals.subradicals')}>
      <button
        type="button"
        class="ui-chip"
        aria-pressed={!activeSplit && !parsed.remainder}
        onclick={() => setQuery(String(chosen), { push: true })}
      >
        <span class="ui-script" lang="und-Hani">{parentGlyph}</span>
        {t('radicals.all')}
        {#if parentChars.length}<span class="ui-count">{parentChars.length}</span>{/if}
      </button>
      <button
        type="button"
        class="ui-chip"
        aria-pressed={parsed.remainder}
        onclick={() => setQuery(`${chosen}.-`, { push: true })}
      >
        <span class="ui-script" lang="und-Hani">{parentGlyph}</span>
        {t('radicals.remainder')}
        {#if partsReady}<span class="ui-count">{remainderCount}</span>{/if}
      </button>
      {#each activeSplits as entry (entry.id)}
        <button
          type="button"
          class="ui-chip"
          aria-pressed={activeSplit?.id === entry.id}
          onclick={() => setQuery(entry.id, { push: true })}
        >
          <span class="ui-script" lang="und-Hani">{entry.glyph}</span>
          {#if splitCounts.has(entry.id)}<span class="ui-count">{splitCounts.get(entry.id)}</span>{/if}
        </button>
      {/each}
    </div>
  {/if}

  {#if chosen}
    <div class="active-head">
      <span class="active-glyph ui-script" lang="und-Hani">{activeSplit ? activeSplit.glyph : parentGlyph}</span>
      {#if activeSplit?.kind === 'compound'}
        <div class="ui-chip-row scope-row" role="group" aria-label={t('radicals.scope')}>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={!parsed.allRadicals}
            onclick={() => setQuery(formatRadicalQuery({ radical: chosen, split: activeSplit, filter: activeFilter }), { push: true })}
          >
            {t('radicals.fromParent', { parent: parentGlyph })}
            {#if splitCounts.has(activeSplit.id)}<span class="ui-count">{splitCounts.get(activeSplit.id)}</span>{/if}
          </button>
          <button
            type="button"
            class="ui-chip"
            aria-pressed={parsed.allRadicals}
            onclick={() => setQuery(formatRadicalQuery({ radical: chosen, split: activeSplit, allRadicals: true, filter: activeFilter }), { push: true })}
          >
            {t('radicals.allRadicals')}
            {#if activeAllRadicalCount !== null}<span class="ui-count">{activeAllRadicalCount}</span>{/if}
          </button>
        </div>
      {:else if activeSplit}
        <span class="active-meta">{t('radicals.fromParent', { parent: parentGlyph })}</span>
        {#if totalShown > 0}
          <span class="ui-count">{totalShown}</span>
        {/if}
      {:else if parsed.remainder}
        <span class="active-meta">{t('radicals.remainder')}</span>
        {#if totalShown > 0}
          <span class="ui-count">{totalShown}</span>
        {/if}
      {:else if totalShown > 0}
        <span class="ui-count">{totalShown}</span>
      {/if}
      <div class="filter-box">
        <input
          class="ui-input filter-input ui-script"
          type="search"
          lang="und-Hani"
          value={activeFilter}
          placeholder={t('radicals.filterPlaceholder')}
          aria-label={t('radicals.filterPlaceholder')}
          oninput={event => updateFilter(event.currentTarget.value)}
        />
        {#if activeFilter}
          {#if activeSplit?.kind === 'compound'}<span class="ui-count">{totalShown}</span>{/if}
          <button
            type="button"
            class="ui-chip filter-clear"
            aria-label={t('radicals.clearFilter')}
            onclick={() => updateFilter('')}
          >×</button>
        {/if}
      </div>
    </div>
  {/if}

  {#if chosen && activeFilter && filterReady && !groups.length}
    <p class="empty-note">{t('radicals.none')}</p>
  {/if}

  {#each groups as [rest, chars] (rest)}
    <section class="ui-section">
      <h2 class="ui-label">{t('radicals.rest', { count: rest })} <span class="ui-count">{chars.length}</span></h2>
      <Tiles {chars} limit={400} size={48} label={t('radicals.rest', { count: rest })} />
    </section>
  {/each}
</div>

<style>
  .mode-row{margin-block-start:var(--ui-space-md)}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(38px,1fr));gap:2px}
  .split-group{margin-block-start:var(--ui-space-md)}
  .split-group + .split-group{margin-block-start:var(--ui-space-lg)}
  .split-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:4px;margin-block-start:var(--ui-space-sm)}
  .rad{position:relative;block-size:38px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink);font-size:22px;cursor:pointer;line-height:1}
  .rad:hover{background:var(--ui-color-surface-hover)}
  .rad.on{background:var(--ui-color-accent);color:var(--ui-color-on-accent);border-color:var(--ui-color-accent)}
  .rad.splittable::after{content:'';position:absolute;inset-block-start:4px;inset-inline-end:4px;inline-size:5px;block-size:5px;border-radius:50%;background:var(--ui-color-accent);opacity:.7}
  .rad.splittable.on::after{background:var(--ui-color-on-accent);opacity:.9}
  .split-rad{block-size:48px;display:flex;align-items:center;justify-content:center;padding:0}
  .split-rad .glyph{font-size:24px;line-height:1}
  .split-rad .parent{position:absolute;inset-block-end:3px;inset-inline-end:4px;font-size:11px;line-height:1;opacity:.6}
  .split-rad.on .parent{opacity:.85}
  .sub-row{margin-block-start:var(--ui-space-lg)}
  .active-head{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-sm);margin-block-start:var(--ui-space-lg)}
  .scope-row{margin:0}
  .filter-box{display:flex;align-items:center;gap:var(--ui-space-xs);margin-inline-start:auto}
  .filter-input{inline-size:11rem;min-block-size:2rem;padding-block:0.2rem;font-size:var(--ui-text-sm)}
  .filter-clear{min-inline-size:1.75rem;padding-inline:0.45rem}
  .empty-note{margin-block-start:var(--ui-space-md);color:var(--ui-color-muted);font-size:var(--ui-text-sm)}
  .active-glyph{font-size:28px;line-height:1}
  .active-meta{color:var(--ui-color-muted);font-size:var(--ui-text-sm)}
</style>
