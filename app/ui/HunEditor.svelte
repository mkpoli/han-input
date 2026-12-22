<script>
  import { pdfLimit } from '../../src/wiki.js'
  import Evidence from './Evidence.svelte'
  import HunPositions from './HunPositions.svelte'
  import RevisionBody from './RevisionBody.svelte'
  import RevisionConflict from './RevisionConflict.svelte'
  import { pageRoom, explicitSubmit, wikiError } from '../lib/wiki.svelte.js'
  import { say } from '../lib/clip.svelte.js'
  import { onMount, untrack } from 'svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { fields, validDraft, sameDraft, draftOf } from '../lib/hun.js'
  import { hun, updateDraft } from '../lib/hun.svelte.js'
  let busy = $state(false)
  let error = $state('')
  let generatedId = ''

  /** @type {{ row: import('../lib/hun.js').DisplayRow, saved: (char: string, draft: boolean) => void }} */
  let { row, saved } = $props()
  /** @type {HTMLDialogElement} */
  let dialog
  let invalid = $state(false)
  let published = $state(false)
  const labels = $derived({
    char: t('hun.head'), reading: t('hun.reading'), dialect: t('hun.dialect'),
    position: t('hun.position'), original: t('hun.original'), loan: t('hun.loan'),
    gloss: t('hun.gloss'), example: t('hun.example'), source: t('hun.sourceLabel'),
  })
  const preview = $state(untrack(() => ({ original: row.original })))
  const room = pageRoom()
  const stored = $derived(hun.drafts.find(item => item.id === row.id))
  const direct = $derived(!row.draft && !hun.shared)
  let expected = $state.raw(untrack(() => direct || !sameDraft(stored, row) ? null : stored ?? null))
  const changed = $derived(!sameDraft(stored, expected ?? undefined))
  const latest = $derived(room.current('hun-' + row.id))
  // Imported links carry content, never permission to overwrite a published revision.
  let reviewed = $state(false)
  const base = $derived(hun.shared && !reviewed ? 0 : row.base ?? 0)
  const existing = $derived(latest?.action !== 'remove' && latest?.data.kind === 'hun' ? latest.data.pdf : undefined)
  let file = $state.raw(/** @type {File | undefined} */ (undefined))
  let consent = $state(false)
  let detach = $state(false)
  const invalidPdf = $derived(file && (!file.size || file.size > pdfLimit || (file.type ? file.type !== 'application/pdf' : !/\.pdf$/i.test(file.name))))
  /** @type {HTMLInputElement} */
  let picker
  const conflict = $derived(latest && latest.rev !== base ? latest : null)
  onMount(() => dialog.showModal())

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault()
    if (published) return
    const form = new FormData(/** @type {HTMLFormElement} */ (event.currentTarget))
    const id = row.id || (generatedId ||= 'local-' + crypto.getRandomValues(new Uint32Array(4)).join('-'))
    const draft = { ...draftOf(row), base, id }
    for (const key of fields) draft[key] = String(form.get(key) ?? '').trim()
    invalid = !validDraft(draft)
    if (invalid || busy) return
    const action = event.submitter?.getAttribute('value')
    if (!action || (file && (invalidPdf || !consent))) return
    if (action === 'local') {
      if (file || detach || (!direct && changed)) return
      const previous = direct ? stored ?? null : expected
      if (direct && previous && !sameDraft(draft, previous) && !confirm(t(hun.synced ? 'hun.replaceDraftAccount' : 'hun.replaceDraft'))) return
      busy = true
      error = ''
      try {
        const ok = await updateDraft(draft, false, previous)
        if (!dialog?.open) return
        if (!ok) {
          if (direct && !hun.storageError) error = t('wiki.draftChanged')
          return
        }
        dialog.close()
        saved(draft.char, true)
      } finally { busy = false }
      return
    }
    if (conflict) return
    busy = true
    error = ''
    try {
      await room.write({id:'hun-' + draft.id, base:draft.base ?? 0, action, removePdf:detach, data:{...draft,kind:'hun'}}, file)
      const kept = action === 'publish' && expected && !(await updateDraft(draft, true, expected))
      if (!dialog?.open) return
      if (kept && hun.storageError) {
        published = true
        return
      }
      dialog.close()
      say(t(action === 'publish' ? 'wiki.saved' : 'wiki.sent') + (kept || (direct && stored && action === 'publish') ? ' · ' + t(hun.synced ? 'hun.syncedDraft' : 'hun.draft') : ''))
      if (action === 'publish') saved(draft.char, false)
    } catch (e) { error = wikiError(e) }
    finally { busy = false }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="hun-heading" onclose={() => { hun.editor = null; hun.shared = false }}>
  <form onsubmit={submit}>
    <h2 id="hun-heading">{hun.shared ? t('hun.sharedDraft') : !row.id ? t('hun.add') : row.source ? t('hun.edit') : t('hun.review')} · {t('hun.title')}</h2>
    {#each fields as field}
      {@const required = ['char', 'dialect', 'reading', 'source'].includes(field)}
      <label class:wide={['source','gloss','example'].includes(field)}>
        <span>{labels[field]}{required ? ' *' : ''}</span>
        <input onkeydown={explicitSubmit} readonly={busy || published} class="ui-input" name={field} {required} value={row[field] ?? ''} maxlength="300"
          oninput={event => { if (field === 'original') preview.original = event.currentTarget.value }} />
      </label>
      {#if field === 'position'}
        <div class="wide positions" aria-live="polite"><HunPositions row={preview} /></div>
      {/if}
    {/each}
    <div class="wide evidence">
      {#if existing}
        <Evidence id={existing} />
        {#if !file}
          <label class="option"><input type="checkbox" bind:checked={detach} disabled={busy || published || !!conflict} />{t('hun.pdfRemove')}</label>
        {/if}
      {/if}
      <input hidden type="file" accept="application/pdf,.pdf" bind:this={picker} disabled={busy || published}
        onchange={() => { file = picker.files?.[0]; consent = false; detach = false; error = '' }} />
      {#if file}
        <span>{file.name}</span>
        <button class="ui-button" data-size="sm" type="button" disabled={busy || published}
          onclick={() => { picker.value = ''; file = undefined; consent = false; error = '' }}>{t('hun.pdfRemove')}</button>
        {#if invalidPdf}
          <p role="alert">{t('hun.pdfInvalid')}</p>
        {:else}
          <label class="option"><input type="checkbox" required bind:checked={consent} disabled={busy || published} />{t('hun.pdfConsent')}</label>
        {/if}
      {:else}
        <button class="ui-button" data-size="sm" type="button" disabled={busy || published || detach}
          onclick={() => picker.click()}>＋ {t('hun.pdf')}</button>
        <span class="ui-hint">≤ {pdfLimit / 1024 / 1024} MiB</span>
      {/if}
    </div>
    {#if invalid || hun.storageError}<p class="wide" role="alert">{invalid ? t('hun.invalid') : t(hun.synced ? 'hun.syncError' : 'hun.storage')}</p>{/if}
    {#if !direct && changed && !busy && !published}
      <div class="wide">
        <p role="alert">{t(hun.shared ? (hun.synced ? 'hun.syncedDraft' : 'hun.draft') : 'wiki.draftChanged')}</p>
        {#if stored}<RevisionBody data={{...stored,kind:'hun'}} />{/if}
        <button type="button" class="ui-button" onclick={() => { expected = stored ?? null }}>{t('wiki.rebase')}</button>
      </div>
    {/if}
    {#if published}
      <div class="wide" role="status">{t('wiki.saved')}</div>
    {:else if conflict}
      <RevisionConflict latest={conflict} apply={() => { if (latest) row.base = latest.rev; reviewed = true; detach = false; error = '' }} />
    {:else if error}<p class="wide" role="alert">{error}</p>{/if}
    <footer>
      <button class="ui-button" type="button" onclick={() => dialog.close()}>{t('hun.cancel')}</button>
      {#if published}
        <button type="button" class="ui-button" disabled={changed || busy} onclick={async () => {
          if (!expected) return
          busy = true
          try { if (await updateDraft(expected, true, expected)) dialog.close() }
          finally { busy = false }
        }}>{t('hun.remove')}</button>
      {:else}
        <button class="ui-button" type="submit" disabled={busy || !!file || detach || (!direct && changed)} title={file ? t('hun.pdfLocal') : undefined} value="local">{t(hun.synced ? 'hun.saveAccount' : 'hun.save')}</button>
        <button class="ui-button" type="submit" disabled={busy || !!conflict || !!invalidPdf || (!!file && !consent)} value="suggest">{t('wiki.suggest')}</button>
        <button class="ui-button" data-variant="primary" type="submit" disabled={busy || !!conflict || !!invalidPdf || (!!file && !consent)} value="publish">{t('wiki.publish')}</button>
      {/if}
    </footer>
  </form>
</dialog>

<style>
  dialog{margin:auto;padding:var(--ui-space-xl);background:var(--ui-color-surface);color:var(--ui-color-ink);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md);inline-size:min(36rem,94vw);max-block-size:90dvh;overflow:auto}
  dialog::backdrop{background:rgb(0 0 0 / .45)}
  form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--ui-space-md);font-size:var(--ui-text-sm)}
  h2,footer,.wide{grid-column:1/-1}
  h2{margin:0;font-size:var(--ui-text-lg)}
  .positions:empty{margin-block-end:calc(-1 * var(--ui-space-md))}
  label{display:grid;align-content:end;gap:4px}
  .evidence,.option{display:flex;align-items:center;gap:var(--ui-space-sm)}
  .evidence{flex-wrap:wrap;overflow-wrap:anywhere}
  .evidence p{margin:0}
  .option input{margin:0}
  footer{display:flex;flex-wrap:wrap;justify-content:end;gap:var(--ui-space-sm)}
</style>
