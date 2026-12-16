<script>
  import RevisionConflict from './RevisionConflict.svelte'
  import { onMount } from 'svelte'
  import { t, nameOf } from '../lib/i18n.svelte.js'
  import { dialectRoom, explicitSubmit, wikiError } from '../lib/wiki.svelte.js'
  import { dialect } from '../lib/dialects.svelte.js'
  import { dialectKey } from '../../src/wiki.js'
  import { say } from '../lib/clip.svelte.js'

  /** @type {{draft:import('../lib/dialects.svelte.js').Draft, sets:import('../lib/charsets.js').Charset[], saved:(key:string)=>void}} */
  let { draft, sets, saved } = $props()
  const data = $derived(draft.data)
  let error = $state('')
  let busy = $state(false)
  /** @type {HTMLDialogElement} */
  let dialog
  const room = dialectRoom()
  const latest = $derived(room.current(draft.id))
  const conflict = $derived(latest && latest.rev !== draft.base ? latest : null)
  onMount(() => dialog.showModal())

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault()
    if (busy || conflict) return
    const action = event.submitter?.getAttribute('value') ?? 'suggest'
    const key = data.key.trim()
    const readings = data.readings.filter(([place,form]) => place.trim() || form.trim())
    if (!data.sets.length) { error = t('wiki.choose'); return }
    if (!data.source.trim() || (!draft.id.startsWith('row-') && !dialectKey(key)) || readings.some(([,form]) => !form.trim()) || (!draft.id.startsWith('row-') && !readings.length && !data.def.trim() && !data.note.trim())) {
      error = t('wiki.invalid')
      return
    }
    busy = true
    error = ''
    try {
      await room.write({ id:draft.id, base:draft.base, action, data:{ ...data, key, readings } })
      if (!dialog?.open) return
      dialog.close()
      say(t(action === 'publish' ? 'wiki.saved' : 'wiki.sent'))
      if (action === 'publish') saved(key)
    } catch (e) { error = wikiError(e) }
    finally { busy = false }
  }
</script>

<dialog class="wiki-dialog" bind:this={dialog} aria-labelledby="usage-title" onclose={() => { dialect.editor = null }}>
  <header>
    <h2 id="usage-title">{t('dialects.title')} · {t(draft.base || draft.id.startsWith('row-') ? 'wiki.edit' : 'wiki.submit')}</h2>
    <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog.close()}>✕</button>
  </header>
  <form onsubmit={submit}>
    <label>{t('wiki.character')} *<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" required bind:value={data.key} maxlength="120" /></label>
    <fieldset>
      <legend>{t('dialects.doculects')} *</legend>
      <div class="ui-chip-row">
        {#each sets as set (set.id)}
          <button type="button" class="ui-chip" disabled={busy} aria-pressed={data.sets.includes(set.id)} title={nameOf(set.names)}
            onclick={() => data.sets = data.sets.includes(set.id) ? data.sets.filter(id => id !== set.id) : [...data.sets,set.id]}>{set.label}</button>
        {/each}
      </div>
    </fieldset>
    <div class="readings">
      {#each data.readings as pair,i}
        <div class="pair">
          <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" aria-label={t('wiki.place')} placeholder={t('wiki.place')} maxlength="80" bind:value={pair[0]} />
          <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" aria-label={t('hun.reading')} placeholder={t('hun.reading')} maxlength="120" bind:value={pair[1]} />
          <button type="button" class="ui-button" data-variant="quiet" disabled={busy} aria-label={t('wiki.remove')} onclick={() => data.readings.splice(i,1)}>−</button>
        </div>
      {/each}
      <button type="button" class="ui-button" data-size="sm" disabled={busy || data.readings.length >= 30} onclick={() => data.readings.push(['',''])}>＋ {t('wiki.addReading')}</button>
    </div>
    <label>{t('hun.gloss')}<textarea readonly={busy} class="ui-textarea" rows="2" maxlength="1000" bind:value={data.def}></textarea></label>
    <label>{t('wiki.note')}<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="500" bind:value={data.note} /></label>
    <label>{t('hun.sourceLabel')} *<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" required maxlength="500" bind:value={data.source} /></label>
    {#if conflict}
      <RevisionConflict latest={conflict} apply={() => { if (latest) draft.base = latest.rev; error = '' }} />
    {:else if error}<p role="alert">{error}</p>{/if}
    <footer>
      <button class="ui-button" type="submit" value="suggest" disabled={busy || !!conflict}>{t('wiki.suggest')}</button>
      <button class="ui-button" data-variant="primary" type="submit" value="publish" disabled={busy || !!conflict}>{t('wiki.publish')}</button>
    </footer>
  </form>
</dialog>

<style>
  form,label,.readings{display:grid;gap:var(--ui-space-md);min-width:0}
  label,.readings{gap:var(--ui-space-xs)}
  fieldset{margin:0;padding:0;border:0;min-width:0}
  legend{margin-block-end:var(--ui-space-xs)}
  .pair{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,3fr) auto;gap:var(--ui-space-xs)}
  .readings>button{justify-self:start}
  footer,header{display:flex;align-items:center;flex-wrap:wrap;gap:var(--ui-space-sm);justify-content:space-between}
  footer{justify-content:end}
</style>
