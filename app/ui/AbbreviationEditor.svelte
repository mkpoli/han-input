<script>
  import { onMount } from 'svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { explicitSubmit } from '../lib/wiki.svelte.js'
  import { draftOf, editProblem, SOURCE_MAX, NOTE_MAX, PART_MAX } from '../lib/abbreviation-edits.js'

  /** @typedef {import('../lib/abbreviation-edits.js').Draft} Draft */
  /** @typedef {import('../lib/abbreviation-edits.js').Edit} Edit */
  /** @type {{ draft: Draft, save: (draft: Draft) => Promise<void>, close: () => void }} */
  let { draft, save, close } = $props()
  let error = $state('')
  let busy = $state(false)
  /** @type {HTMLDialogElement} */
  let dialog
  // The parts are fixed when a pair is struck or a record excluded; only adding names them.
  const fixed = $derived(draft.action !== 'add')
  onMount(() => dialog.showModal())

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const clean = draftOf(draft)
    if (editProblem(clean)) { error = t('abbreviations.invalid'); return }
    busy = true
    error = ''
    try {
      await save(clean)
      if (dialog?.open) dialog.close()
    } catch (e) { error = e instanceof Error ? e.message : String(e) }
    finally { busy = false }
  }
</script>

<dialog class="wiki-dialog" bind:this={dialog} aria-labelledby="abbreviation-edit-title" onclose={close}>
  <header>
    <h2 id="abbreviation-edit-title">{t(`abbreviations.action.${draft.action}`)}{#if draft.record} <span class="ui-mono record">{draft.record}</span>{/if}</h2>
    <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog.close()}>✕</button>
  </header>
  <form novalidate onsubmit={submit}>
    {#if draft.action !== 'exclude'}
      <div class="pair">
        <label>{t('abbreviations.abbr')} *<input onkeydown={explicitSubmit} readonly={busy || fixed} class="ui-input glyph" lang="und-Hani" required maxlength={PART_MAX} spellcheck="false" autocomplete="off" bind:value={draft.abbr} /></label>
        <span class="equals" aria-hidden="true">＝</span>
        <label>{t('abbreviations.full')} *<input onkeydown={explicitSubmit} readonly={busy || fixed} class="ui-input glyph" lang="und-Hani" required maxlength={PART_MAX} spellcheck="false" autocomplete="off" bind:value={draft.full} /></label>
      </div>
    {/if}
    <label>{t('hun.sourceLabel')} *<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" required maxlength={SOURCE_MAX} bind:value={draft.source} /></label>
    <label>{t('wiki.note')}<textarea readonly={busy} class="ui-input" rows="2" maxlength={NOTE_MAX} bind:value={draft.note}></textarea></label>
    {#if error}<p role="alert">{error}</p>{/if}
    <footer>
      <button class="ui-button" data-variant="primary" type="submit" disabled={busy}>{t('wiki.publish')}</button>
    </footer>
  </form>
</dialog>

<style>
  form,label{display:grid;gap:var(--ui-space-md);min-width:0}
  label{gap:var(--ui-space-xs)}
  .pair{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:var(--ui-space-sm)}
  .equals{padding-block-end:var(--ui-space-sm);color:var(--ui-color-ink-muted)}
  .glyph{font:1.4rem var(--ui-font-script);text-align:center}
  .record{margin-inline-start:var(--ui-space-sm);font-size:var(--ui-text-sm);color:var(--ui-color-ink-muted)}
  textarea{resize:vertical}
  footer,header{display:flex;align-items:center;flex-wrap:wrap;gap:var(--ui-space-sm);justify-content:space-between}
  footer{justify-content:end}
</style>
