<script>
  import spellingsUrl from 'ids-input/data/custom-forms.tsv?url'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { descriptionsOf } from '../lib/data.js'
  import { parseRccExport } from '../lib/rcc-data.js'
  import stored from '../lib/abbreviation-rows.json' with { type: 'json' }
  import { rccEntryUrl } from '../lib/rcc.js'
  import { glyphSequence } from '../lib/compose.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import {
    NO_REGION, PAGE_SIZE, PART_LIMIT, REGIONS, abbreviationEntries, abbreviationFilters, abbreviationQuery, abbreviationRecord, abbreviationRows, inExtension,
    correspondences, filterRows, parseSpellings, samePart, targetsOf,
  } from '../lib/abbreviations.js'
  import { generalPairs, rowEdits } from '../lib/abbreviation-edits.js'
  import { account, loadAccount, signInHref } from '../lib/account.svelte.js'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import Pager from '../ui/Pager.svelte'
  import AbbreviationEditor from '../ui/AbbreviationEditor.svelte'

  /** @typedef {import('../lib/abbreviations.js').Filters} Filters */
  /** @typedef {import('../lib/abbreviations.js').Row} Row */
  /** @typedef {import('../lib/abbreviations.js').Pair} Pair */
  /** @typedef {import('../lib/abbreviation-edits.js').Edit} Edit */
  /** @typedef {import('../lib/abbreviation-edits.js').Draft} Draft */
  const categories = /** @type {const} */ (['abbreviation', 'simplified', 'all'])
  const kinds = /** @type {const} */ (['all', 'component', 'whole'])

  const filters = $derived(abbreviationFilters(route.q))
  // The rows as they stood when the site was built are shown at once; the compendium's present records follow.
  const builtRows = /** @type {Row[]} */ (/** @type {unknown} */ (stored.rows))
  /** @type {import('../lib/abbreviations.js').Spellings} */
  const builtSpellings = new Map(Object.entries(stored.spellings))
  let rows = $state.raw(builtRows)
  let spellings = $state.raw(builtSpellings)
  /** Stored drawings by form: null is known to have none, and a form missing here is composed in the browser once all have come. */
  let drawings = $state.raw(/** @type {Record<string, string | null>} */ (stored.paths))
  let allDrawings = $state(false)
  const drawing = (/** @type {string} */ form) => drawings[form] === undefined ? (allDrawings ? '' : null) : drawings[form]
  /** A character shown as a drawing: as text it would fetch a megabyte of font. */
  const asDrawing = (/** @type {string} */ char) => inExtension(char) && (!!drawings[char] || !allDrawings)
  // Some characters' descriptions could not be read, so their correspondences are missing.
  let incomplete = $state(false)
  let retry = $state(0)
  let chosenPage = $state(1)
  let partLimit = $state(PART_LIMIT)
  let edits = $state.raw(/** @type {Edit[]} */ ([]))
  let editing = $state(false)
  let draft = $state(/** @type {Draft | null} */ (null))

  loadAccount()
  $effect(() => {
    let active = true
    fetch('/api/abbreviations/edits').then(response => response.ok ? response.json() : null)
      .then(body => { if (active && Array.isArray(body?.edits)) edits = body.edits }).catch(() => {})
    return () => { active = false }
  })
  /** @param {Response} response */
  const failure = response => new Error(t(response.status === 401 ? 'abbreviations.signedOut' : response.status === 409 ? 'abbreviations.exists'
    : response.status === 429 ? 'wiki.limited' : response.status === 400 ? 'abbreviations.invalid' : 'abbreviations.failed'))
  /** @param {Draft} next */
  async function save(next) {
    const response = await fetch('/api/abbreviations/edits', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(next) })
      .catch(() => null)
    if (!response?.ok) throw response ? failure(response) : new Error(t('abbreviations.failed'))
    const stored = /** @type {Edit} */ (await response.json())
    edits = [...edits, stored]
  }
  /** @param {Edit} edit */
  async function withdraw(edit) {
    const response = await fetch(`/api/abbreviations/edits?id=${edit.id}`, { method: 'DELETE' }).catch(() => null)
    if (response?.ok || response?.status === 404) edits = edits.filter(other => other.id !== edit.id)
  }
  /** @param {Partial<Draft> & { action: Draft['action'] }} start */
  const open = start => { draft = { abbr: '', full: '', record: '', source: '', note: '', ...start } }
  /** @param {Edit | null} edit */
  const mine = edit => !!edit?.mine && !!account.person
  /** @param {Edit} edit */
  const credit = edit => [edit.name || t('account.unnamed'), edit.source, edit.note].filter(Boolean).join(' · ')
  const same = (/** @type {string} */ a, /** @type {string} */ b) => samePart(a, b, spellings)

  $effect(() => {
    void retry
    let active = true
    import('../lib/abbreviation-glyphs.json').then(file => { if (active) drawings = /** @type {Record<string, string | null>} */ (file.default.paths) }, () => {})
      .finally(() => { if (active) allDrawings = true })
    refresh().then(next => {
      if (!active || !next) return
      incomplete = next.incomplete
      spellings = next.spellings
      rows = next.rows
    }).catch(() => {})
    return () => { active = false }
  })
  /** The rows of the compendium's present records; one that changed since the site was built is aligned anew. */
  async function refresh() {
    const response = await fetch('/api/abbreviations/records')
    if (!response.ok) return null
    const entries = abbreviationEntries(parseRccExport(await response.json()).entries).map(abbreviationRecord)
    const before = new Map(builtRows.map(row => [row.entry.id, row]))
    const text = (/** @type {unknown} */ value) => JSON.stringify(value)
    const changed = entries.filter(entry => text(entry) !== text(before.get(entry.id)?.entry))
    /** @type {Row[]} */
    let made = []
    let known = builtSpellings
    let missing = false
    if (changed.length) {
      const file = await fetch(spellingsUrl)
      if (!file.ok) throw new Error(`Spellings unavailable: ${file.status}`)
      known = parseSpellings(await file.text())
      const chars = [...new Set(changed.flatMap(entry => targetsOf(entry).map(item => item.char)))]
      const found = await Promise.all(chars.map(char => descriptionsOf(char).then(list => list.map(item => item.notation)).catch(() => null)))
      missing = found.includes(null)
      made = abbreviationRows(changed, new Map(chars.map((char, at) => [char, found[at] ?? []])), known)
    }
    const fresh = new Map(made.map(row => [row.entry.id, row]))
    return { rows: entries.flatMap(entry => fresh.get(entry.id) ?? before.get(entry.id) ?? []), spellings: known, incomplete: missing }
  }

  const shown = $derived(filterRows(rows, filters, spellings))
  const general = $derived(filters.part ? generalPairs(edits, same, filters.part) : [])
  const pages = $derived(Math.max(1, Math.ceil(shown.length / PAGE_SIZE)))
  // The live records can shorten the list under the reader.
  const page = $derived(Math.min(chosenPage, pages))
  const visible = $derived(shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE))
  $effect(() => { void route.q; chosenPage = 1; partLimit = PART_LIMIT })
  // The category, region and kind filters narrow the parts on offer; the part itself does not.
  const offered = $derived(correspondences(filterRows(rows, {...filters, part: ''}, spellings), spellings, filters.part))
  const visibleParts = $derived.by(() => {
    const slice = offered.parts.slice(0, partLimit)
    const active = filters.part && !slice.some(item => pressed(item.part)) && offered.parts.find(item => pressed(item.part))
    return active ? [active, ...slice] : slice
  })
  const categoryCounts = $derived.by(() => {
    const found = filterRows(rows, {...filters, category: 'all'}, spellings)
    const count = (/** @type {'abbreviation' | 'simplified'} */ key) => found.filter(row => row.categories.includes(key)).length
    return { abbreviation: count('abbreviation'), simplified: count('simplified'), all: found.length }
  })
  const regionCounts = $derived.by(() => {
    /** @type {Map<string, number>} */
    const counts = new Map()
    for (const row of filterRows(rows, {...filters, region: ''}, spellings)) {
      for (const region of row.regions.length ? row.regions : [NO_REGION]) counts.set(region, (counts.get(region) ?? 0) + 1)
    }
    return counts
  })
  $effect(() => {
    if (!allDrawings) return
    const undrawn = (/** @type {string} */ text) => drawings[text] ? [] : [...text]
    void loadGlyphs([...visibleParts, ...offered.full].flatMap(item => undrawn(item.part)))
    void loadGlyphs(visible.flatMap(row => row.targets.flatMap(item => [...undrawn(item.char), ...(item.alignment?.kind === 'component' ? item.alignment.pairs.flatMap(pair => [...undrawn(pair.abbr), ...undrawn(pair.full)]) : [])])))
  })

  /** @param {Partial<Filters>} change @param {boolean} [push] */
  function update(change, push = true) {
    setQuery(abbreviationQuery({...filters, ...change}), {push})
  }
  /** @param {string} part */
  const pressed = part => !!filters.part && samePart(part, filters.part, spellings)
  /** A part never holds a colon, which would read as a filter. @param {string} value */
  const typed = value => value.replace(/[\s:：]+/gu, '')
  /** @param {string} part */
  const partHref = part => link('abbreviations', {q: abbreviationQuery({...filters, part}), c: route.c})
  /** A part that one character writes is shown as text; a description is drawn. @param {string} part */
  const plain = part => [...part].length === 1
  /** @param {string} id */
  const regionLabel = id => t(id === NO_REGION ? 'abbreviations.noRegion' : `abbreviations.region.${id}`)
</script>

{#snippet withdrawButton(/** @type {Edit} */ edit)}
  <button type="button" class="mini" aria-label={t('abbreviations.withdraw')} title={t('abbreviations.withdraw')} onclick={() => withdraw(edit)}>↺</button>
{/snippet}

{#snippet derivedPair(/** @type {Row} */ row, /** @type {Pair} */ pair, /** @type {ReturnType<typeof rowEdits>} */ said)}
  {@const removal = said.removal(pair)}
  <span class="pair" class:struck={!!removal} title={removal ? credit(removal) : t('abbreviations.derived')}>{@render part(pair.abbr)}<span aria-hidden="true">＝</span>{@render part(pair.full)}
    {#if editing && removal && mine(removal)}{@render withdrawButton(removal)}
    {:else if editing && !removal}<button type="button" class="mini" aria-label={t('abbreviations.action.remove')} title={t('abbreviations.action.remove')}
      onclick={() => open({ action: 'remove', abbr: pair.abbr, full: pair.full, record: row.entry.code })}>✕</button>{/if}
  </span>
{/snippet}

{#snippet part(/** @type {string} */ text)}
  <!-- The composer and its outlines weigh five megabytes, so a part without a stored drawing is written as its description. -->
  {#if plain(text)}{@render char(text)}{:else if drawing(text) === ''}<span class="ui-script" lang="und-Hani">{text}</span>
  {:else}<span class="drawn" title={text}><RccGlyph ids={text} path={drawing(text)} size="sm" /></span>{/if}
{/snippet}

{#snippet char(/** @type {string} */ text)}
  {#if asDrawing(text)}
    <span class="drawn one" role="img" aria-label={text}><RccGlyph ids={text} path={drawing(text)} size="sm" /></span>
  {:else}<span class="ui-script" lang="und-Hani">{text}</span>{/if}
{/snippet}

{#snippet entryGlyph(/** @type {import('../lib/abbreviations.js').AbbreviationEntry} */ entry)}
  {@const form = glyphSequence(entry.ids, entry.mappedChar) || entry.mappedChar}
  {#if form === entry.mappedChar && asDrawing(form)}
    <span class="whole" role="img" aria-label={form}><RccGlyph ids={form} path={drawing(form)} /></span>
  {:else}<RccGlyph ids={entry.ids} mappedChar={entry.mappedChar} path={drawing(form)} />{/if}
{/snippet}

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('nav.abbreviations')}</h1>
      <button type="button" class="ui-button" data-size="sm" disabled={!route.q} onclick={() => setQuery('', {push: true})}>{t('series.reset')}</button>
      {#if account.person}
        <button type="button" class="ui-button" data-size="sm" aria-pressed={editing} onclick={() => { editing = !editing }}>✎ {t('wiki.edit')}</button>
      {:else if account.offered}
        <a class="ui-button" data-size="sm" href={signInHref()}>✎ {t('wiki.edit')}</a>
      {/if}
    </div>
  </header>
  <section class="controls" aria-label={t('abbreviations.seo')}>
    <div class="row" role="group" aria-label={t('abbreviations.category')}>
      <span class="ui-label">{t('abbreviations.category')}</span>
      <div class="ui-chip-row">
        {#each categories as key}
          <button type="button" class="ui-chip" aria-pressed={filters.category === key} onclick={() => key !== filters.category && update({category: key})}>
            {key === 'all' ? t('roles.all') : t(`abbreviations.category.${key}`)} <span class="ui-count">{categoryCounts[key]}</span>
          </button>
        {/each}
      </div>
    </div>
    <div class="row" role="group" aria-label={t('abbreviations.region')}>
      <span class="ui-label">{t('abbreviations.region')}</span>
      <div class="ui-chip-row">
        <button type="button" class="ui-chip" aria-pressed={!filters.region} onclick={() => filters.region && update({region: ''})}>{t('roles.all')}</button>
        {#each [...REGIONS.map(([id]) => id), NO_REGION] as id}
          {#if regionCounts.get(id) || filters.region === id}
            <button type="button" class="ui-chip" aria-pressed={filters.region === id} onclick={() => update({region: filters.region === id ? '' : id})}>
              {regionLabel(id)} <span class="ui-count">{regionCounts.get(id) ?? 0}</span>
            </button>
          {/if}
        {/each}
      </div>
    </div>
    <div class="row" role="group" aria-label={t('abbreviations.kind')}>
      <span class="ui-label">{t('abbreviations.kind')}</span>
      <div class="ui-chip-row">
        {#each kinds as key}
          <button type="button" class="ui-chip" aria-pressed={filters.kind === key} onclick={() => key !== filters.kind && update({kind: key})}>
            {key === 'all' ? t('roles.all') : t(`abbreviations.${key}`)}
          </button>
        {/each}
      </div>
    </div>
    <label class="search"><span class="ui-label">{t('abbreviations.part')}</span>
      <input class="ui-input" data-primary type="search" placeholder={t('roles.all')} spellcheck="false" autocapitalize="off" autocomplete="off" value={filters.part}
        oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) update({part: typed(event.currentTarget.value)}, false) }}
        oncompositionend={event => update({part: typed(event.currentTarget.value)}, false)} />
    </label>
    {#if offered.parts.length}
      <div class="row" role="group" aria-label={t('abbreviations.parts')}>
        <span class="ui-label">{t('abbreviations.parts')}</span>
        <div class="ui-chip-row">
          {#each visibleParts as item (item.part)}
            <button type="button" class="ui-chip" aria-pressed={pressed(item.part)}
              onclick={() => update({part: pressed(item.part) ? '' : item.part})}>
              {@render part(item.part)} <span class="ui-count">{item.count}</span>
            </button>
          {/each}
          {#if offered.parts.length > visibleParts.length}
            <button type="button" class="ui-button" data-size="sm" onclick={() => partLimit += 48}>＋ {Math.min(48, offered.parts.length - visibleParts.length)}</button>
          {/if}
        </div>
      </div>
    {/if}
    {#if offered.full.length || general.length || (editing && filters.part)}
      <div class="row" role="group" aria-label={t('abbreviations.fullParts')}>
        <span class="ui-label">{t('abbreviations.fullParts')}</span>
        <div class="ui-chip-row">
          {#each offered.full as item (item.part)}
            <a class="ui-chip" href={partHref(item.part)} onclick={event => follow(event, () => update({part: item.part}))}>
              {@render part(item.part)} <span class="ui-count">{item.count}</span>
            </a>
          {/each}
          {#each general as edit (edit.id)}
            {@const other = edit.full}
            <span class="manual-chip" title={credit(edit)}>
              <a class="ui-chip" data-manual href={partHref(other)} onclick={event => follow(event, () => update({part: other}))}>{@render part(other)}</a>
              {#if editing && mine(edit)}{@render withdrawButton(edit)}{/if}
            </span>
          {/each}
          {#if editing && filters.part}
            <button type="button" class="ui-button" data-size="sm" onclick={() => open({ action: 'add', abbr: filters.part })}>＋ {t('abbreviations.action.add')}</button>
          {/if}
        </div>
      </div>
    {/if}
    <details class="ui-hint">
      <summary>{t('traditions.source')}</summary>
      <p>{t('abbreviations.basis')}</p>
      <p>{t('abbreviations.derived')}</p>
      <div class="ui-chip-row">
        <a href="https://rare.glyphatlas.org/">{t('rcc.name')}</a>
        <a href="https://ids.mkpo.li/unencoded">IDS Workshop</a>
      </div>
    </details>
  </section>
  {#if incomplete}
    <div role="status" class="ui-hint">{t('abbreviations.incomplete')}
      <button type="button" class="ui-button" data-size="sm" onclick={() => retry++}>{t('charset.retry')}</button>
    </div>
  {/if}
  {#if !shown.length}
    <p class="ui-hint" role="status">{t('abbreviations.empty')}</p>
  {:else}
    <p class="ui-hint total">{t('abbreviations.count', {count: shown.length})}</p>
    <ul class="list">
      {#each visible as row (row.entry.id)}
        {@const said = rowEdits(row, edits, same)}
        <li class="item" class:excluded={!!said.excluded}>
          <a class="ui-tile tile" href={rccEntryUrl(row.entry.id, i18n.locale)} target="_blank" rel="noopener noreferrer" title={t('rcc.entryLabel', {code: row.entry.code})}>
            <span class="glyph-box">{@render entryGlyph(row.entry)}</span>
            <span class="ui-tile-note ui-mono">{row.entry.code}<span aria-hidden="true">↗</span></span>
          </a>
          <div class="body">
            {#each row.targets as item (item.char + item.kind)}
              <div class="target">
                <span class="arrow" aria-hidden="true">→</span>
                <button type="button" class="ui-tile char" title={item.evidence || t(`abbreviations.relation.${item.kind}`)} onclick={() => choose(item.char)}>
                  {@render char(item.char)}
                </button>
                {#if item.alignment?.kind === 'component'}
                  <span class="pairs">
                    {#each item.alignment.pairs as pair}{@render derivedPair(row, pair, said)}{/each}
                  </span>
                {:else if item.alignment?.kind === 'whole'}
                  <span class="tag" title={t('abbreviations.derived')}>{t('abbreviations.whole')}</span>
                {/if}
              </div>
            {:else}
              <span class="ui-hint">{row.entry.description ?? t('abbreviations.noTarget')}</span>
            {/each}
            {#if said.added.length}
              <span class="pairs">
                {#each said.added as edit (edit.id)}
                  {@const removal = said.removal(edit)}
                  <span class="pair" data-manual class:struck={!!removal} title={credit(removal ?? edit)}>{@render part(edit.abbr)}<span aria-hidden="true">＝</span>{@render part(edit.full)}
                    {#if editing && mine(edit)}{@render withdrawButton(edit)}{/if}
                  </span>
                {/each}
              </span>
            {/if}
          </div>
          <div class="regions">
            {#if said.excluded}
              <span class="tag" data-manual title={credit(said.excluded)}>{t('abbreviations.excluded')}</span>
              {#if editing && mine(said.excluded)}{@render withdrawButton(said.excluded)}{/if}
            {/if}
            {#each row.regions as id}<span class="tag">{regionLabel(id)}</span>{/each}
            {#if editing}
              <span class="actions">
                <button type="button" class="mini" aria-label={t('abbreviations.action.add')} title={t('abbreviations.action.add')}
                  onclick={() => open({ action: 'add', record: row.entry.code })}>＋</button>
                {#if !said.excluded}
                  <button type="button" class="mini" aria-label={t('abbreviations.action.exclude')} title={t('abbreviations.action.exclude')}
                    onclick={() => open({ action: 'exclude', record: row.entry.code })}>⊘</button>
                {/if}
              </span>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
    {#if pages > 1}<Pager {page} {pages} onchange={next => { chosenPage = next }} />{/if}
  {/if}
</div>

{#if draft}<AbbreviationEditor {draft} {save} close={() => { draft = null }} />{/if}

<style>
  .controls{display:grid;gap:var(--ui-space-md);padding:var(--ui-space-md);background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .row{display:grid;grid-template-columns:8rem 1fr;align-items:center;gap:var(--ui-space-xs)}
  .search{display:grid;gap:var(--ui-space-xs);max-width:24rem}
  input[type=search]{width:100%;min-width:0}
  summary{cursor:pointer}
  details a{margin-right:var(--ui-space-sm)}
  a.ui-chip{text-decoration:none}
  .drawn{display:inline-grid;place-items:center;inline-size:1.4em;block-size:1.4em;vertical-align:middle}
  /* RccGlyph fills 84% of its box: these boxes give a character the size it has as text. */
  .drawn.one{inline-size:1.19em;block-size:1.19em}
  .whole{display:grid;place-items:center;inline-size:47.6px;block-size:47.6px}
  .total{margin-block:var(--ui-space-md) var(--ui-space-xs)}
  .list{display:grid;grid-template-columns:repeat(auto-fill,minmax(20rem,1fr));gap:var(--ui-space-xs);list-style:none;margin:0;padding:0}
  .item{display:grid;grid-template-columns:auto 1fr;grid-template-rows:1fr auto;column-gap:var(--ui-space-sm);row-gap:var(--ui-space-2xs);padding:var(--ui-space-xs);background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .tile{grid-row:1/3;display:grid;grid-template-rows:1fr auto;place-items:center;inline-size:74px;block-size:84px;padding:4px;text-decoration:none;color:var(--ui-color-ink)}
  .tile:hover{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft)}
  .tile .ui-tile-note{font-size:10px;line-height:1.2;color:var(--ui-color-accent-ink);white-space:nowrap}
  .glyph-box{display:grid;place-items:center;inline-size:100%;block-size:100%;min-inline-size:0;min-block-size:0;overflow:hidden}
  .body{display:grid;align-content:start;gap:var(--ui-space-2xs);min-width:0}
  .target{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-xs)}
  .arrow{color:var(--ui-color-ink-muted)}
  .char{display:inline-grid;place-items:center;inline-size:2.2rem;block-size:2.2rem;padding:0;font-size:1.4rem;color:var(--ui-color-ink)}
  .pairs{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .pair{display:inline-flex;align-items:center;gap:2px;padding:0 var(--ui-space-2xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);font-size:1.05rem}
  .tag{justify-self:start;padding:0 var(--ui-space-xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .regions{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-2xs);align-self:end}
  [data-manual]{border-style:dashed;border-color:var(--ui-color-accent)}
  .struck{opacity:.55;text-decoration:line-through}
  .excluded{opacity:.6}
  .excluded .tile{filter:grayscale(1)}
  .manual-chip{display:inline-flex;align-items:center;gap:2px}
  .actions{display:inline-flex;gap:2px;margin-inline-start:auto}
  .mini{display:inline-grid;place-items:center;inline-size:1.25rem;block-size:1.25rem;padding:0;border:1px solid transparent;border-radius:var(--ui-radius-sm);background:none;color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);cursor:pointer}
  .mini:hover,.mini:focus-visible{border-color:var(--ui-color-border);color:var(--ui-color-ink);background:var(--ui-color-accent-soft)}
  @media(max-width:650px){.row{grid-template-columns:1fr}.list{grid-template-columns:1fr}}
</style>
