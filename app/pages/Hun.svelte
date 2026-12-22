<script>
  import Wiki from '../ui/Wiki.svelte'
  import { onMount } from 'svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { open, route, setQuery } from '../lib/route.svelte.js'
  import { say } from '../lib/clip.svelte.js'
  import { choose, put, ui } from '../lib/ui.svelte.js'
  import { exportDrafts, mergeDrafts, readDraftFiles, searchHun, sharedDraft } from '../lib/hun.js'
  import { account, loadAccount, signInHref } from '../lib/account.svelte.js'
  import { editHun, hun, hunIndex, importDrafts, refreshDrafts, startHun } from '../lib/hun.svelte.js'
  import { canGoBackDetail } from '../lib/scroll.js'
  import { isHan } from '../../src/fold.js'
  import { gridNavigation } from '../ui/grid.js'
  import GridRows from '../ui/GridRows.svelte'
  import HunEditor from '../ui/HunEditor.svelte'

  const PAGE = 120
  let dialect = $state('')
  let withOtherForms = $state(false)
  let readingLimit = $state(PAGE)
  let referenceLimit = $state(PAGE)

  function resetLimits() {
    readingLimit = PAGE
    referenceLimit = PAGE
  }

  let grid = $state(/** @type {HTMLDivElement | null} */ (null))
  let references = $state(/** @type {HTMLDivElement | null} */ (null))
  let importInput = $state(/** @type {HTMLInputElement | null} */ (null))

  let importing = $state(false)
  let pendingLink = $state('')
  function readLink() {
    if (!location.hash.startsWith('#draft=')) return
    pendingLink = location.hash
    history.replaceState(history.state, '', location.pathname + location.search)
  }

  $effect(() => {
    if (!pendingLink || !hun.data || hun.editor) return
    const draft = sharedDraft(pendingLink, hun.data)
    pendingLink = ''
    if (!draft) { say(t('hun.invalidLink')); return }
    hun.shared = true
    hun.editor = draft
  })

  $effect(() => {
    void account.person?.sub
    if (!account.ready) return
    void refreshDrafts()
  })

  onMount(() => {
    readLink()
    if (route.c && canGoBackDetail() && matchMedia('(max-width: 900px)').matches) ui.sheet = true
    void startHun()
    return () => { hun.editor = null; hun.shared = false; hun.draftsOnly = false }
  })

  const index = $derived(hunIndex())
  const dialects = $derived([...new Set([...index.readings, ...index.other].map(row => row.dialect))])
  const selected = $derived(dialects.includes(dialect) ? dialect : '')
  const entries = $derived(searchHun(index.readings, route.q, selected, withOtherForms))
  const other = $derived(searchHun(index.other, route.q, selected, withOtherForms))
  const source = $derived(hun.data?.source)

  /** @param {boolean} draftsOnly */
  function selectView(draftsOnly) {
    if (hun.draftsOnly === draftsOnly) return
    hun.draftsOnly = draftsOnly
    resetLimits()
  }

  /** @param {string} char @param {boolean} draft */
  function saved(char, draft) {
    hun.draftsOnly = draft
    dialect = ''
    withOtherForms = false
    resetLimits()
    if (!entries.some(entry => entry.char === char)) setQuery(char)
    if (ui.sheet) open(char, { replace: true })
    else choose(char)
  }

  /** @typedef {NonNullable<ReturnType<typeof exportDrafts>>} Backup */
  let backup = $state.raw(/** @type {{ drafts: typeof hun.drafts, result: Backup } | null} */ (null))
  const parts = $derived(backup?.drafts === hun.drafts ? backup.result : null)

  /** @param {number} count */
  const skippedLabel = count => count ? ' · ' + t('hun.importSkipped', { count }) : ''

  /** @param {Backup} result @param {number} index */
  function downloadPart(result, index) {
    const file = result.files[index]
    const url = URL.createObjectURL(new Blob([file.json], { type: 'application/json' }))
    const link = document.createElement('a')
    link.href = url
    link.download = result.files.length > 1 ? `han-input-drafts-${index + 1}.json` : 'han-input-drafts.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60000)
    say(t('hun.exported', { count: file.count }) + skippedLabel(result.skipped))
  }

  function exportAllDrafts() {
    if (!hun.data || !hun.drafts.length) return
    const result = exportDrafts(hun.drafts, hun.data)
    if (!result) { say(t('hun.importSkipped', { count: hun.drafts.length })); return }
    if (result.files.length === 1) downloadPart(result, 0)
    else backup = { drafts: hun.drafts, result }
  }

  /** @param {Event} event */
  async function handleImportFile(event) {
    const input = /** @type {HTMLInputElement} */ (event.currentTarget)
    const files = Array.from(input.files ?? [])
    input.value = ''
    if (!files.length || !hun.data || importing) return
    importing = true
    const parsed = await readDraftFiles(files, hun.data).catch(() => null)
    importing = false
    if (!input.isConnected) return
    if (parsed === 'limit') { say(t('hun.importLimit')); return }
    if (parsed === 'conflict') { say(t('hun.importConflict')); return }
    if (!parsed) { say(t('hun.importInvalid')); return }
    if (!parsed.drafts.length) { say(t('hun.importSkipped', { count: parsed.skipped })); return }
    await refreshDrafts({ force: true })
    const preview = mergeDrafts(hun.drafts, parsed.drafts, false)
    if (preview.conflicts && !confirm(t(hun.synced ? 'hun.importReplaceAccount' : 'hun.importReplace', { count: preview.conflicts }))) return
    const replace = new Map(preview.conflicting.map(row => [row.id, row]))
    const result = await importDrafts(parsed.drafts, replace)
    if (!result.ok) { say(t(hun.synced ? 'hun.syncError' : 'hun.storage')); return }
    const importedCount = result.added + result.replaced
    const skipped = parsed.skipped + result.conflicts - result.replaced
    const partial = parsed.count < parsed.total
      ? ' · ' + t('hun.importPartial', { count: parsed.count, total: parsed.total }) : ''
    if (importedCount > 0) {
      if (route.q) setQuery('')
      hun.draftsOnly = true
      dialect = ''
      withOtherForms = false
      resetLimits()
    }
    const summary = importedCount ? t('hun.imported', { count: importedCount }) : t('hun.importNone')
    say(summary + skippedLabel(skipped) + partial)
  }
</script>

<svelte:window onstorage={() => { if (!account.person) void refreshDrafts({ force: true }) }} onfocus={() => { void loadAccount({ force: true }).then(() => { if (account.person) void refreshDrafts({ force: true }) }) }} onhashchange={readLink} />
<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="controls">
      <h1 class="ui-page-title">{t('hun.title')}</h1>
      <Wiki />
      <button type="button" class="ui-button" disabled={!source} data-variant="primary" onclick={() => editHun(isHan(route.q.trim()) ? route.q.trim() : '')}>＋ {t('hun.add')}</button>
    </div>
  </header>
  {#if hun.storageError}<p role="alert">{t(hun.synced ? 'hun.syncError' : 'hun.storage')}</p>{/if}
  {#if hun.failed}
    <p class="ui-hint">{t('hun.failed')} <button type="button" class="ui-button" data-size="sm" onclick={startHun}>{t('hun.retry')}</button></p>
  {:else if source}
    <div class="controls">
      <input class="ui-input search" data-primary type="search" value={route.q} oninput={event => { setQuery(event.currentTarget.value); resetLimits() }} placeholder={t('hun.search')} aria-label={t('hun.search')} autocomplete="off" />
      <select class="ui-select" aria-label={t('hun.dialect')} value={selected} onchange={event => { dialect = event.currentTarget.value; resetLimits() }}>
        <option value="">{t('hun.all')}</option>
        {#each dialects as name}<option>{name}</option>{/each}
      </select>
      <label class="ui-check-row"><input class="ui-checkbox" type="checkbox" bind:checked={withOtherForms} onchange={resetLimits} /><span class="ui-check-text">{t('hun.withBenzi')}</span></label>
      <div class="draft-actions">
        {#if hun.drafts.length || hun.draftsOnly}
          <div class="versions">
            <button type="button" class="ui-button" aria-pressed={!hun.draftsOnly} onclick={() => selectView(false)}>{t('wiki.latest')}</button>
            <button type="button" class="ui-button" aria-pressed={hun.draftsOnly} onclick={() => selectView(true)}>{t('hun.drafts')} · {hun.drafts.length}</button>
          </div>
        {/if}
        {#if hun.synced}
          <span class="sync-badge">{t('hun.synced')}</span>
        {:else if account.offered && hun.drafts.length}
          <a class="ui-button" href={signInHref()}>{t('hun.signInToSync')}</a>
        {/if}
        {#if parts}
          {#each parts.files as _, i}
            <button type="button" class="ui-button" onclick={() => parts && downloadPart(parts, i)}>{t('hun.exportDrafts')} · {i + 1}/{parts.files.length}</button>
          {/each}
        {:else if hun.drafts.length}
          <button type="button" class="ui-button" onclick={exportAllDrafts}>{t('hun.exportDrafts')}</button>
        {/if}
        <button type="button" class="ui-button" disabled={importing} onclick={() => importInput?.click()}>{t('hun.importDrafts')}</button>
        <input bind:this={importInput} hidden type="file" multiple accept="application/json,.json" onchange={handleImportFile} />
      </div>
    </div>
    {#if entries.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('hun.count', { chars: entries.length, readings: entries.reduce((count, entry) => count + entry.rows.length, 0) })}</h2>
        <div class="ui-tiles" style:--ui-tile-size="160px" role="grid" aria-label={t('hun.title')} bind:this={grid} use:gridNavigation>
          <GridRows {grid} items={entries.slice(0, readingLimit)}>
            {#snippet children(/** @type {import('../lib/hun.js').Headword} */ entry, index)}
              <button type="button" class="ui-tile headword" tabindex={index === 0 ? 0 : -1} aria-current={route.c === entry.char ? 'true' : undefined}
                onclick={() => choose(entry.char)} ondblclick={() => put(entry.char)}>
                <span class="ui-script glyph" lang="und-Hani">{entry.char}</span>
                <span class="readings">
                  {#each entry.rows as row}
                    <span>
                      <b class="ui-mono">{row.reading}</b> {row.dialect}
                      {#if row.draft}<small>{t(hun.synced ? 'hun.syncedDraft' : 'hun.draft')}</small>
                      {:else if row.community}<small title={t('wiki.publicContribution')}>{t('wiki.public')}</small>
                      {/if}
                      {#if row.proposed}<small>{t('hun.proposed')}</small>{/if}
                    </span>
                  {/each}
                </span>
              </button>
            {/snippet}
          </GridRows>
        </div>
        {#if entries.length > readingLimit}<button type="button" class="ui-button" onclick={() => { readingLimit += PAGE }}>{t('hun.more', { count: Math.min(PAGE, entries.length - readingLimit) })}</button>{/if}
      </section>
    {:else if !other.length}
      <p class="ui-hint">{t('hun.none')}</p>
    {/if}
    {#if other.length}
      <section class="ui-section">
        <div class="ui-section-head">
          <h2 class="ui-label">{t('hun.unclassified')} · {other.length}</h2>
          <span class="ui-hint"><a href={source.site} target="_blank" rel="noopener noreferrer">{source.name}</a> · <a href={source.licenceUrl} target="_blank" rel="noopener noreferrer">{source.licence}</a></span>
        </div>
        <div class="ui-tiles" style:--ui-tile-size="76px" role="grid" aria-label={t('hun.unclassified')} bind:this={references} use:gridNavigation>
          <GridRows grid={references} items={other.slice(0, referenceLimit)}>
            {#snippet children(/** @type {import('../lib/hun.js').Headword} */ entry, index)}
              <button type="button" class="ui-tile" tabindex={index === 0 ? 0 : -1} aria-current={route.c === entry.char ? 'true' : undefined}
                title={entry.rows.map(row => row.reading).join(' / ')}
                onclick={() => choose(entry.char)} ondblclick={() => put(entry.char)}>
                <span class="ui-tile-glyph ui-script" lang="und-Hani">{entry.char}</span>
                <span class="ui-tile-note ui-mono">{entry.rows[0].reading}</span>
              </button>
            {/snippet}
          </GridRows>
        </div>
        {#if other.length > referenceLimit}<button type="button" class="ui-button" onclick={() => { referenceLimit += PAGE }}>{t('hun.more', { count: Math.min(PAGE, other.length - referenceLimit) })}</button>{/if}
      </section>
    {/if}
  {/if}
</div>
{#if hun.editor}<HunEditor row={hun.editor} {saved} />{/if}

<style>
  .controls{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--ui-space-sm)}
  .draft-actions{display:inline-flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-sm)}
  .sync-badge{color:var(--ui-color-accent-ink);background:var(--ui-color-accent-soft);border:1px solid var(--ui-color-accent);border-radius:var(--ui-radius-pill,999px);padding:2px var(--ui-space-sm);font-size:var(--ui-text-xs);line-height:1.4}
  .versions{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .versions [aria-pressed="true"]{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);color:var(--ui-color-accent-ink)}
  .search{flex:1 1 220px}
  select{inline-size:auto;max-inline-size:100%}
  .headword{display:flex;aspect-ratio:auto;padding:var(--ui-space-md);gap:var(--ui-space-md);text-align:start}
  .glyph{font-size:2.25rem;line-height:1.2}
  .readings{display:grid;gap:3px;color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs);overflow-wrap:anywhere}
  .readings b{color:var(--ui-color-ink);font-size:var(--ui-text-sm);font-weight:var(--ui-weight-medium)}
  small{display:block;color:var(--ui-color-accent);font-size:var(--ui-text-xs)}
</style>
