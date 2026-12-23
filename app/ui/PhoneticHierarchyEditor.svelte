<script>
  import RevisionConflict from './RevisionConflict.svelte'
  import { onMount, untrack } from 'svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { explicitSubmit, wikiError } from '../lib/wiki.svelte.js'
  import { hierarchyRules, mergeRules, rulesRoom } from '../lib/merge-rules.svelte.js'
  import { seriesHead } from '../lib/merged-phonetics.js'
  import { wouldCreateHierarchyCycle } from '../lib/phonetic-hierarchy.js'
  import { hierarchyId } from '../../src/wiki.js'
  import { isHan } from '../../src/fold.js'
  import { say } from '../lib/clip.svelte.js'

  /** @type {{draft:import('../lib/merge-rules.svelte.js').HierarchyDraft, source?:import('../lib/roles.js').Entry[], excludeTableInferences?:boolean, close:() => void}} */
  let { draft, source = [], excludeTableInferences = false, close } = $props()
  let error = $state('')
  let invalidField = $state(/** @type {'part' | 'parent' | null} */ (null))
  let busy = $state(false)
  /** @type {HTMLDialogElement} */
  let dialog
  /** @type {HTMLInputElement | undefined} */
  let partInput
  /** @type {HTMLInputElement | undefined} */
  let parentInput
  const room = rulesRoom()
  const id = $derived(hierarchyId(draft.part.trim(), draft.parent.trim()))
  const previousId = $derived(draft.previousParent ? hierarchyId(draft.part.trim(), draft.previousParent.trim()) : '')
  const reparenting = $derived(Boolean(draft.link && draft.previousParent && draft.previousParent.trim() !== draft.parent.trim()))
  let base = $state(0)
  let previousBase = $state(0)
  // The revision the draft starts from; a newer one published meanwhile shows as a conflict.
  $effect(() => { const pair = id; base = untrack(() => room.current(pair)?.rev ?? 0) })
  $effect(() => { const pair = previousId; previousBase = untrack(() => pair ? (room.current(pair)?.rev ?? 0) : 0) })
  const latest = $derived(room.current(id))
  const latestPrevious = $derived(reparenting && previousId ? room.current(previousId) : undefined)
  const conflict = $derived(
    latest && latest.rev !== base ? latest
      : latestPrevious && latestPrevious.rev !== previousBase ? latestPrevious
      : null,
  )
  onMount(() => {
    dialog.showModal()
    if (!draft.part.trim()) partInput?.focus()
    else if (!draft.parent.trim()) parentInput?.focus()
  })

  function clearError() {
    error = ''
    invalidField = null
  }

  async function removeRule() {
    if (busy || conflict || !latest || latest.action === 'remove') return
    if (!confirm(t('wiki.confirm'))) return
    busy = true
    clearError()
    try {
      await room.write({ id, base, action: 'remove' })
      if (!dialog?.open) return
      dialog.close()
      say(t('wiki.saved'))
    } catch (e) { error = wikiError(e) }
    finally { busy = false }
  }

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault()
    if (busy || conflict) return
    const action = event.submitter?.getAttribute('value') ?? 'suggest'
    const part = draft.part.trim(), parent = draft.parent.trim()
    if ([...part].length !== 1 || !isHan(part)) {
      error = t('wiki.invalid')
      invalidField = 'part'
      partInput?.focus()
      return
    }
    if ([...parent].length !== 1 || !isHan(parent) || part === parent) {
      error = t('wiki.invalid')
      invalidField = 'parent'
      parentInput?.focus()
      return
    }
    if (draft.link) {
      mergeRules()
      hierarchyRules()
      const partHead = seriesHead(part), parentHead = seriesHead(parent)
      if (partHead === parentHead) {
        error = t('phonetics.sameSeriesError', { head: partHead })
        invalidField = 'parent'
        parentInput?.focus()
        return
      }
      const prev = draft.previousParent?.trim()
      const cycle = wouldCreateHierarchyCycle(source, part, parent, {
        excludeTableInferences,
        ignoreEdge: prev && prev !== parent ? [part, prev] : undefined,
      })
      if (cycle) {
        error = t('phonetics.cycleError', { path: cycle.join(' → ') })
        invalidField = 'parent'
        parentInput?.focus()
        return
      }
    }
    busy = true
    clearError()
    const note = draft.note.trim()
    const meta = { source: draft.source.trim(), ...(note ? { note } : {}) }
    try {
      if (reparenting && draft.previousParent) {
        const prevParent = draft.previousParent.trim()
        await room.write({
          id: hierarchyId(part, prevParent),
          base: previousBase,
          action,
          data: { kind: 'hierarchy', part, parent: prevParent, link: false, ...meta },
        })
      }
      await room.write({
        id,
        base,
        action,
        data: { kind: 'hierarchy', part, parent, link: draft.link, ...meta },
      })
      if (!dialog?.open) return
      dialog.close()
      say(t(action === 'publish' ? 'wiki.saved' : 'wiki.sent'))
    } catch (e) { error = wikiError(e) }
    finally { busy = false }
  }
</script>

<dialog class="wiki-dialog" bind:this={dialog} aria-labelledby="hierarchy-rule-title" onclose={close}>
  <header>
    <h2 id="hierarchy-rule-title">{t('phonetics.hierarchy')}</h2>
    <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog.close()}>✕</button>
  </header>
  <form novalidate onsubmit={submit}>
    <div class="pair">
      <label>{t('phonetics.subPhonetic')} *
        <input bind:this={partInput} onkeydown={explicitSubmit} oninput={clearError} readonly={busy}
          class="ui-input glyph" lang="und-Hani" required maxlength="2"
          aria-invalid={invalidField === 'part' ? 'true' : undefined}
          bind:value={draft.part} />
      </label>
      <span class="arrow" aria-hidden="true">→</span>
      <label>{t('phonetics.parentPhonetic')} *
        <input bind:this={parentInput} onkeydown={explicitSubmit} oninput={clearError} readonly={busy}
          class="ui-input glyph" lang="und-Hani" required maxlength="2"
          aria-invalid={invalidField === 'parent' ? 'true' : undefined}
          bind:value={draft.parent} />
      </label>
    </div>
    <div class="ui-chip-row" role="group" aria-label={t('phonetics.status')}>
      <button type="button" class="ui-chip" aria-pressed={draft.link} disabled={busy}
        onclick={() => { draft.link = true; clearError() }}>{t('phonetics.linkHierarchy')}</button>
      <button type="button" class="ui-chip" aria-pressed={!draft.link} disabled={busy}
        onclick={() => { draft.link = false; clearError() }}>{t('phonetics.unlink')}</button>
    </div>
    <label>{t('hun.sourceLabel')}
      <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="300"
        placeholder={t('phonetics.sourceExample')} bind:value={draft.source} />
    </label>
    <label>{t('wiki.note')}
      <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="300" bind:value={draft.note} />
    </label>
    {#if conflict}
      <RevisionConflict latest={conflict} apply={() => {
        if (latest && latest.rev !== base) base = latest.rev
        if (latestPrevious && latestPrevious.rev !== previousBase) previousBase = latestPrevious.rev
        clearError()
      }} />
    {:else if error}<p role="alert">{error}</p>{/if}
    <footer>
      {#if latest && latest.action !== 'remove'}
        <button class="ui-button remove-btn" type="button" data-variant="quiet" disabled={busy || !!conflict} onclick={removeRule}>{t('wiki.remove')}</button>
      {/if}
      <button class="ui-button" type="submit" value="suggest" disabled={busy || !!conflict}>{t('wiki.suggest')}</button>
      <button class="ui-button" data-variant="primary" type="submit" value="publish" disabled={busy || !!conflict}>{t('wiki.publish')}</button>
    </footer>
  </form>
</dialog>

<style>
  form,label{display:grid;gap:var(--ui-space-md);min-width:0}
  label{gap:var(--ui-space-xs)}
  .pair{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:var(--ui-space-sm)}
  .arrow{padding-block-end:var(--ui-space-sm);color:var(--ui-color-ink-muted)}
  .glyph{font:1.6rem var(--ui-font-script);text-align:center}
  footer,header{display:flex;align-items:center;flex-wrap:wrap;gap:var(--ui-space-sm);justify-content:space-between}
  footer{justify-content:end}
  .remove-btn{margin-inline-end:auto}
</style>
