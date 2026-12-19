<script>
  import RevisionConflict from './RevisionConflict.svelte'
  import { onMount, untrack } from 'svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { explicitSubmit, wikiError } from '../lib/wiki.svelte.js'
  import { rulesRoom } from '../lib/merge-rules.svelte.js'
  import { mergeId } from '../../src/wiki.js'
  import { isHan } from '../../src/fold.js'
  import { say } from '../lib/clip.svelte.js'

  /** @type {{draft:import('../lib/merge-rules.svelte.js').RuleDraft, close:() => void}} */
  let { draft, close } = $props()
  let error = $state('')
  let busy = $state(false)
  /** @type {HTMLDialogElement} */
  let dialog
  const room = rulesRoom()
  const id = $derived(mergeId(draft.part.trim(), draft.head.trim()))
  let base = $state(0)
  // The revision the draft starts from; a newer one published meanwhile shows as a conflict.
  $effect(() => { const pair = id; base = untrack(() => room.current(pair)?.rev ?? 0) })
  const latest = $derived(room.current(id))
  const conflict = $derived(latest && latest.rev !== base ? latest : null)
  onMount(() => dialog.showModal())

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault()
    if (busy || conflict) return
    const action = event.submitter?.getAttribute('value') ?? 'suggest'
    const part = draft.part.trim(), head = draft.head.trim()
    if ([...part].length !== 1 || [...head].length !== 1 || !isHan(part) || !isHan(head) || part === head) {
      error = t('wiki.invalid')
      return
    }
    busy = true
    error = ''
    try {
      await room.write({ id, base, action, data: { kind: 'merge', part, head, merge: draft.merge, source: draft.source.trim(),
        ...(draft.note.trim() ? { note: draft.note.trim() } : {}) } })
      if (!dialog?.open) return
      dialog.close()
      say(t(action === 'publish' ? 'wiki.saved' : 'wiki.sent'))
    } catch (e) { error = wikiError(e) }
    finally { busy = false }
  }
</script>

<dialog class="wiki-dialog" bind:this={dialog} aria-labelledby="rule-title" onclose={close}>
  <header>
    <h2 id="rule-title">{t('phonetics.rules')}</h2>
    <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog.close()}>✕</button>
  </header>
  <form novalidate onsubmit={submit}>
    <div class="pair">
      <label>{t('phonetics.part')} *<input onkeydown={explicitSubmit} readonly={busy} class="ui-input glyph" lang="und-Hani" required maxlength="2" bind:value={draft.part} /></label>
      <span class="arrow" aria-hidden="true">→</span>
      <label>{t('phonetics.head')} *<input onkeydown={explicitSubmit} readonly={busy} class="ui-input glyph" lang="und-Hani" required maxlength="2" bind:value={draft.head} /></label>
    </div>
    <div class="ui-chip-row">
      <button type="button" class="ui-chip" aria-pressed={draft.merge} disabled={busy}
        onclick={() => draft.merge = !draft.merge}><span class="check" aria-hidden="true"></span>{t('phonetics.merge')}</button>
    </div>
    <label>{t('hun.sourceLabel')}<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="300" placeholder={t('phonetics.sourceExample')} bind:value={draft.source} /></label>
    <label>{t('wiki.note')}<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="300" bind:value={draft.note} /></label>
    {#if conflict}
      <RevisionConflict latest={conflict} apply={() => { if (latest) base = latest.rev; error = '' }} />
    {:else if error}<p role="alert">{error}</p>{/if}
    <footer>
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
  .check{display:inline-grid;place-items:center;width:.85em;height:.85em;border:1px solid currentColor;border-radius:2px}
  [aria-pressed=true] .check::after{content:'';width:.28em;height:.52em;border:solid currentColor;border-width:0 .12em .12em 0;transform:translateY(-.06em) rotate(45deg)}
  footer,header{display:flex;align-items:center;flex-wrap:wrap;gap:var(--ui-space-sm);justify-content:space-between}
  footer{justify-content:end}
</style>
