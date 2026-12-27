<script>
  import RevisionConflict from './RevisionConflict.svelte'
  import { tick } from 'svelte'
  import { t, i18n } from '../lib/i18n.svelte.js'
  import { pageRoom, explicitSubmit, wikiError } from '../lib/wiki.svelte.js'
  import { account, loadAccount, signInHref } from '../lib/account.svelte.js'
  import { ACCOUNT_TOPICS } from '../../src/wiki.js'
  import { say } from '../lib/clip.svelte.js'
  import RevisionBody from './RevisionBody.svelte'
  import { importedRevision } from '../lib/imported.svelte.js'

  /** @typedef {import('../../src/wiki.js').Revision} Revision */
  /** @type {{ room?:import('../lib/wiki.svelte.js').Room, title?:string, revisionsOnly?:boolean, fields?:[string,string][] }} */
  let { room: provided, title = '', revisionsOnly = false, fields = [] } = $props()
  const room = $derived(provided ?? pageRoom())
  const restricted = $derived(ACCOUNT_TOPICS.has(room.topic))
  const canWrite = $derived(!restricted || !!account.person)
  $effect(() => { if (restricted) void loadAccount() })
  let dialog = $state(/** @type {HTMLDialogElement | undefined} */ (undefined))
  let tab = $state('')
  let error = $state('')
  let signedOut = $state(false)
  let busy = $state(false)
  let field = $state('')
  let text = $state('')
  let source = $state('')
  let original = $state('')
  let editing = $state(/** @type {Revision | null} */ (null))
  let session = 0
  const latest = $derived(editing && room.current(editing.id))
  const conflict = $derived(latest && latest.rev !== editing?.rev ? latest : null)
  const entries = $derived(tab === 'history' ? room.history.filter(row => row.action !== 'hidden') : tab === 'pending' ? room.pending : room.posts)

  /** @param {string} next @param {Revision | null} [row] */
  async function show(next, row = null) {
    session++
    busy = false
    error = room.error = ''
    tab = next
    editing = row
    if (next === 'history') void room.older(true)
    if (next === 'post' || next === 'suggest') {
      const post = row?.data.kind === 'post' ? row.data : null
      field = post?.field ?? ''
      text = post?.text ?? ''
      source = post?.source ?? ''
      original = post?.original ?? ''
    }
    await tick()
    if (dialog && !dialog.open) dialog.showModal()
    else dialog?.querySelector('input')?.focus()
  }

  /** @param {import('../../src/wiki.js').Change} change */
  async function save(change) {
    if (busy) return
    const current = room
    const started = session
    busy = true
    error = ''
    signedOut = false
    try {
      await current.write(change)
      if (started !== session || room !== current || !dialog?.open) return
      if (tab === 'post' || tab === 'suggest') {
        dialog?.close()
        say(t(change.action === 'suggest' ? 'wiki.sent' : 'wiki.saved'))
      }
    } catch (e) {
      if (started === session && room === current && dialog?.open) error = wikiError(e)
      signedOut = e instanceof Error && e.message === 'wiki.signIn'
      if (signedOut) void loadAccount({ force: true })
    } finally { if (started === session) busy = false }
  }

  /** @param {SubmitEvent} event */
  function submit(event) {
    event.preventDefault()
    if (conflict) return
    if (!field.trim() || !text.trim()) { error = t('wiki.invalid'); return }
    void save({ action: event.submitter?.getAttribute('value') ?? 'suggest', id: editing?.id ?? 'post-' + crypto.randomUUID(),
      base: editing?.rev ?? 0, data: { kind:'post', field, text, source, original } })
  }

</script>

<div class="actions">
  {#if !revisionsOnly}
    {#if canWrite}
      <button type="button" class="ui-button" data-size="sm" onclick={() => show('post')}>＋ {t('wiki.post')}</button>
      <button type="button" class="ui-button" data-size="sm" data-variant="quiet" onclick={() => show('suggest')}>{t('wiki.suggest')}</button>
    {:else if account.offered}
      <a class="ui-button" data-size="sm" href={signInHref()}>✎ {t('wiki.edit')}</a>
    {/if}
    {#if room.posts.length}
      <button type="button" class="ui-button" data-size="sm" onclick={() => show('posts')}>{t('wiki.posts')} · {room.posts.length}</button>
    {/if}
  {/if}
  {#if room.pending.length}
    <button type="button" class="ui-button" data-size="sm" onclick={() => show('pending')}>{t('wiki.pending')} · {room.pending.length}</button>
  {/if}
  <button type="button" class="ui-button" data-size="sm" data-variant="quiet" onclick={() => show('history')}>
    <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2 3v5h5M2 8a8 8 0 1 1 .8 6M10 5v5l3 2"/></svg>
    {t('wiki.history')}
  </button>
</div>

{#if !revisionsOnly && title && room.posts.length}
  <div class="preview">
    {#each room.posts.slice(0,3) as row (row.rev)}
      {#if row.data.kind === 'post'}<button type="button" onclick={() => show('posts')}><b>{row.data.field}</b> · {row.data.text}</button>{/if}
    {/each}
  </div>
{/if}

{#key room}
  <dialog class="wiki-dialog" bind:this={dialog} aria-label={t('wiki.community')} onclose={() => { tab = ''; room.historyOpen = false }}>
    <header>
      <div>
        <div class="ui-hint">{title || t('wiki.page')} · {t(room.live ? 'wiki.live' : 'wiki.offline')}</div>
        <h2>{editing ? t('wiki.edit') : t('wiki.' + (tab || 'community'))}</h2>
      </div>
      <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog?.close()}>✕</button>
    </header>
    {#if tab === 'post' || tab === 'suggest'}
      <form onsubmit={submit}>
        {#if fields.length && !editing}
          <select disabled={busy} class="ui-select" aria-label={t('wiki.original')} onchange={event => {
            const pair = fields[Number(event.currentTarget.value)]
            field = pair?.[0] ?? ''
            original = text = pair?.[1] ?? ''
          }}>
            <option value="-1">{t('wiki.original')}</option>
            {#each fields as pair,i}<option value={i}>{pair[0]} · {pair[1].slice(0,50)}</option>{/each}
          </select>
        {/if}
        <label>{t('wiki.field')}<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" required maxlength="160" bind:value={field} oninput={() => { original = '' }} /></label>
        <label>{t('wiki.text')}<textarea readonly={busy} class="ui-textarea" required rows="5" maxlength="3000" bind:value={text}></textarea></label>
        <label>{t('hun.sourceLabel')}<input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="500" bind:value={source} /></label>
        {#if original}<div class="ui-hint">{t('wiki.original')} · {original}</div>{/if}
        {#if conflict}<RevisionConflict latest={conflict} apply={() => { editing = latest ?? null; error = '' }} />{/if}
        <footer>
          <button type="submit" class="ui-button" value="suggest" data-variant={tab === 'suggest' ? 'primary' : undefined} disabled={busy || !!conflict}>{t('wiki.suggest')}</button>
          {#if tab !== 'suggest'}<button type="submit" class="ui-button" value="publish" data-variant="primary" disabled={busy || !!conflict}>{t('wiki.publish')}</button>{/if}
        </footer>
      </form>
    {:else if tab}
      {#each entries as row (row.rev)}
        {@const current = room.current(row.id)}
        {@const previous = tab === 'history' ? room.history.find(other => other.rev === row.base) : current?.rev === row.base ? current : undefined}
        <article>
          <div class="ui-hint">#{row.rev} · {t('wiki.' + row.action)} · {row.author !== undefined ? row.author || t('account.unnamed') : t('wiki.anonymous',{id:row.actor})} · {new Date(row.time).toLocaleString(i18n.locale)}</div>
          <RevisionBody data={row.data} />
          {#if previous && previous.rev !== row.rev && previous.action !== 'remove'}
            <details><summary>{t('wiki.previous')} · #{previous.rev}</summary><RevisionBody data={previous.data} /></details>
          {:else if row.base === 0 && row.data.kind !== 'post'}
            {@const originalEntry = importedRevision(row.id)}
            {#if originalEntry}
              <details><summary>{t('wiki.original')}</summary><RevisionBody data={originalEntry} /></details>
            {/if}
          {/if}
          {#if room.ready && canWrite}
            <div class="actions">
              {#if tab === 'posts'}
                <button class="ui-button" data-size="sm" type="button" onclick={() => show('post',row)}>{t('wiki.edit')}</button>
                <button class="ui-button" data-size="sm" type="button" onclick={() => show('suggest',row)}>{t('wiki.suggest')}</button>
              {:else if tab === 'pending'}
                {#if (current?.rev ?? 0) === row.base}
                  <button class="ui-button" data-size="sm" data-variant="primary" type="button" disabled={busy} onclick={() => save({action:'accept',id:row.id,base:row.base,target:row.rev})}>{t('wiki.accept')}</button>
                {:else}<span class="ui-hint">{t('wiki.conflict')}</span>{/if}
                <button class="ui-button" data-size="sm" type="button" disabled={busy} onclick={() => save({action:'dismiss',id:row.id,base:row.base,target:row.rev})}>{t('wiki.dismiss')}</button>
              {:else if current?.rev !== row.rev && ['publish','restore','accept'].includes(row.action)}
                <button class="ui-button" data-size="sm" type="button" disabled={busy} onclick={() => save({action:'restore',id:row.id,base:current?.rev ?? 0,target:row.rev})}>{t('wiki.restore')}</button>
              {/if}
              {#if current?.rev === row.rev && row.action !== 'remove'}
                <button class="ui-button" data-size="sm" type="button" disabled={busy} onclick={() => confirm(t('wiki.confirm')) && save({action:'remove',id:row.id,base:row.rev})}>{t('wiki.remove')}</button>
              {/if}
            </div>
          {/if}
        </article>
      {:else}{#if !room.loading && !room.error}<p class="ui-hint">{t('wiki.empty')}</p>{/if}{/each}
      {#if tab === 'history' && room.more && !room.loading}
        <button type="button" class="ui-button" onclick={() => room.older()}>{t('wiki.more')}</button>
      {/if}
    {/if}
    {#if (error && !conflict) || room.error || room.failed}<p role="alert">{error || wikiError(room.error)}{#if signedOut && error}{' '}<a href={signInHref()} target="_blank" rel="noopener">{t('account.signIn')}</a>{/if}</p>{/if}
  </dialog>
{/key}

<style>
  .actions,header,footer{display:flex;align-items:center;gap:var(--ui-space-xs);flex-wrap:wrap}
  .actions button{white-space:normal}
  header{justify-content:space-between;align-items:start}
  footer{justify-content:end}
  .preview{display:grid;gap:4px;min-width:0}
  .preview button{text-align:start;background:transparent;border:0;color:var(--ui-color-ink-soft);font-size:var(--ui-text-sm);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}
  .preview button:hover{text-decoration:underline}
  dialog{overflow-wrap:anywhere}
  form,article{display:grid;gap:var(--ui-space-md)}
  label{display:grid;gap:4px}
  article{border-block-start:1px solid var(--ui-color-border);padding-block:var(--ui-space-md);gap:var(--ui-space-xs)}
  p{margin:0;white-space:pre-wrap}
  details{color:var(--ui-color-ink-soft)}
  summary{cursor:pointer}
  [role=alert]{margin-block-start:var(--ui-space-md)}
</style>
