<script>
  import { pageRoom, wikiError } from '../lib/wiki.svelte.js'
  import { say } from '../lib/clip.svelte.js'
  import { onMount } from 'svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { fields, validDraft } from '../lib/hun.js'
  import { hun, updateDraft } from '../lib/hun.svelte.js'
  let busy = $state(false)
  let error = $state('')

  /** @type {{ row: import('../lib/hun.js').Reading, saved: (char: string) => void }} */
  let { row, saved } = $props()
  /** @type {HTMLDialogElement} */
  let dialog
  let invalid = $state(false)
  const labels = $derived({
    char: t('hun.head'), reading: t('hun.reading'), dialect: t('hun.dialect'),
    position: t('hun.position'), original: t('hun.original'), loan: t('hun.loan'),
    gloss: t('hun.gloss'), example: t('hun.example'), source: t('hun.sourceLabel'),
  })
  const room = pageRoom()
  onMount(() => dialog.showModal())

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault()
    const form = new FormData(/** @type {HTMLFormElement} */ (event.currentTarget))
    const draft = { ...row, id: row.id || 'local-' + crypto.getRandomValues(new Uint32Array(4)).join('-') }
    for (const key of fields) draft[key] = String(form.get(key) ?? '').trim()
    invalid = !validDraft(draft)
    if (invalid || busy) return
    const action = event.submitter?.getAttribute('value') || 'local'
    if (action === 'local') {
      if (!updateDraft(draft)) return
      dialog.close()
      saved(draft.char)
      return
    }
    busy = true
    error = ''
    try {
      await room.write({id:'hun-' + draft.id, base:draft.base ?? 0, action, data:{...draft,kind:'hun'}})
      if (action === 'publish' && hun.drafts.some(item => item.id === draft.id)) updateDraft(draft,true)
      if (!dialog.open) return
      dialog.close()
      say(t(action === 'publish' ? 'wiki.saved' : 'wiki.sent'))
      if (action === 'publish') saved(draft.char)
    } catch (e) { error = wikiError(e) }
    finally { busy = false }
  }
</script>

<dialog bind:this={dialog} aria-labelledby="hun-heading" onclose={() => { hun.editor = null }}>
  <form onsubmit={submit}>
    <h2 id="hun-heading">{!row.id ? t('hun.add') : row.source ? t('hun.edit') : t('hun.review')} · {t('hun.title')}</h2>
    {#each fields as field}
      {@const required = ['char', 'dialect', 'reading', 'source'].includes(field)}
      <label class:wide={['source','gloss','example'].includes(field)}>
        <span>{labels[field]}{required ? ' *' : ''}</span>
        <input class="ui-input" name={field} {required} value={row[field] ?? ''} maxlength="300" />
      </label>
    {/each}
    {#if invalid || hun.storageError}<p class="wide" role="alert">{invalid ? t('hun.invalid') : t('hun.storage')}</p>{/if}
    {#if error}<p class="wide" role="alert">{error}</p>{/if}
    <footer>
      <button class="ui-button" type="button" onclick={() => dialog.close()}>{t('hun.cancel')}</button>
      <button class="ui-button" type="submit" disabled={busy} value="local">{t('hun.save')}</button>
      <button class="ui-button" type="submit" disabled={busy} value="suggest">{t('wiki.suggest')}</button>
      <button class="ui-button" data-variant="primary" type="submit" disabled={busy} value="publish">{t('wiki.publish')}</button>
    </footer>
  </form>
</dialog>

<style>
  dialog{margin:auto;padding:var(--ui-space-xl);background:var(--ui-color-surface);color:var(--ui-color-ink);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md);inline-size:min(36rem,94vw);max-block-size:90dvh;overflow:auto}
  dialog::backdrop{background:rgb(0 0 0 / .45)}
  form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--ui-space-md);font-size:var(--ui-text-sm)}
  h2,footer,.wide{grid-column:1/-1}
  h2{margin:0;font-size:var(--ui-text-lg)}
  label{display:grid;align-content:end;gap:4px}
  footer{display:flex;flex-wrap:wrap;justify-content:end;gap:var(--ui-space-sm)}
</style>
