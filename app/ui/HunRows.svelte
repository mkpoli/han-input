<script>
  import Evidence from './Evidence.svelte'
  import Citation from './Citation.svelte'
  import { t } from '../lib/i18n.svelte.js'
  import HunPositions from './HunPositions.svelte'
  import RevisionBody from './RevisionBody.svelte'
  import { copy, say } from '../lib/clip.svelte.js'
  import { pageRoom, wikiError } from '../lib/wiki.svelte.js'
  import { draftLink, draftOf, proposalUrl, sameDraft } from '../lib/hun.js'
  import { account } from '../lib/account.svelte.js'
  import { editHun, hun, hunIndex, refreshDrafts, startHun, updateDraft } from '../lib/hun.svelte.js'
  import { choose, ui } from '../lib/ui.svelte.js'

  /** @type {{ char: string }} */
  let { char } = $props()
  const index = $derived(hunIndex(char))
  let publishing = $state('')
  let error = $state('')
  $effect(() => { void char; error = '' })
  $effect(() => {
    void account.person?.sub
    if (!account.ready) return
    void refreshDrafts()
  })

  /** @param {import('../lib/hun.js').Reading} row */
  function share(row) {
    const link = hun.data && draftLink(row, location.origin, hun.data)
    if (link) void copy(link, t('hun.sharedDraft'))
    else error = t('wiki.invalid')
  }

  /** @param {import('../lib/hun.js').Reading} row */
  async function publish(row) {
    if (publishing) return
    const room = pageRoom()
    const draft = draftOf(row)
    const id = 'hun-' + draft.id
    const base = draft.base ?? 0
    const latest = room.current(id)
    if (latest && latest.rev !== base) {
      editHun(char, { ...draft, draft:true })
      return
    }
    if (!confirm(t('hun.publishConfirm'))) return
    publishing = row.id
    error = ''
    try {
      await room.write({ id, base, action:'publish', data:{ ...draft, kind:'hun' } })
      const removed = await updateDraft(draft, true)
      if (removed && pageRoom() === room && char === draft.char) hun.draftsOnly = false
      say(t('wiki.saved') + (removed ? '' : ' · ' + t(hun.synced ? 'hun.syncedDraft' : 'hun.draft')))
    } catch (e) {
      if (char !== draft.char || pageRoom() !== room) return
      if (e instanceof Error && e.message === 'wiki.conflict' && !hun.editor && hun.drafts.some(item => sameDraft(item, draft))) {
        editHun(draft.char, { ...draft, draft:true })
      } else error = wikiError(e)
    } finally { publishing = '' }
  }
  const rows = $derived([...index.readings, ...index.other].filter(row => row.char === char))
  const related = $derived(index.readings.filter(row => row.char !== char && row.dictionary?.char === char))
</script>

{#if hun.failed}
  <p class="ui-hint">{t('hun.failed')} <button type="button" class="ui-button" data-size="sm" onclick={startHun}>{t('hun.retry')}</button></p>
{:else if hun.data}
  <section class="family">
    <div class="head">
      <h3 class="ui-label">{t('hun.title')}</h3>
      <button type="button" class="ui-button" data-size="sm" onclick={() => editHun(char)}>＋ {t('hun.add')}</button>
    </div>
    {#if error}<p role="alert">{error}</p>{/if}
    {#if ui.sheet && hun.storageError}<p role="alert">{t(hun.synced ? 'hun.syncError' : 'hun.storage')}</p>{/if}
    {#each related as row}
      <div>{t('hun.head')} <button type="button" class="ui-button" data-size="sm" onclick={() => choose(row.char)}>{row.char} · {row.reading}</button></div>
    {/each}
    {#each rows as row (row.id)}
      {@const dict = row.dictionary}
      <div class="row">
        <div class="head">
          <b class="ui-mono">{row.reading}</b>
          <span>{row.dialect}</span>
          {#if row.draft}<span class="tag">{t(hun.synced ? 'hun.syncedDraft' : 'hun.draft')}</span>
          {:else if row.community}<span class="tag">{t('wiki.publicContribution')}</span>
          {:else if row.unclassified}<span class="tag">{t('hun.unclassified')}</span>
          {/if}
          {#if row.proposed}<span class="tag">{t('hun.proposed')}</span>{/if}
          <button type="button" class="ui-button" data-size="sm" disabled={publishing === row.id} onclick={() => editHun(char, row)}>{row.unclassified ? t('hun.review') : t('hun.edit')}</button>
        </div>
        {#if row.gloss}<p>{row.gloss}</p>{/if}
        <dl>
          {#if !row.unclassified}
            <dt>{t('hun.original')}</dt>
            <dd>{row.original || '?'}<HunPositions {row} /></dd>
          {/if}
          {#if row.position?.trim()}<dt>{t('hun.position')}</dt><dd>{row.position}</dd>{/if}
          {#if row.loan}<dt>{t('hun.loan')}</dt><dd>{row.loan}</dd>{/if}
          {#if row.example}
            <dt>{t('hun.example')}</dt>
            <dd>{#if row.exampleUrl}<a href={row.exampleUrl} target="_blank" rel="noopener noreferrer">{row.example}</a>{:else}{row.example}{/if}</dd>
          {/if}
          {#if !row.unclassified}
            <dt>{t('hun.sourceLabel')}</dt>
            <dd>
              {#if row.url}<a href={row.url} target="_blank" rel="noopener noreferrer">{row.source}</a>{:else}<Citation source={row.source} />{/if}
              {#if row.proposal} · <a href={row.proposal.url} target="_blank" rel="noopener noreferrer">{row.proposal.name}</a>{/if}
            </dd>
          {/if}
          {#if row.pdf}<dt>{t('hun.pdf')}</dt><dd><Evidence id={row.pdf} /></dd>{/if}
        </dl>
        {#if dict}
          <div class="dictionary">
            <a href={dict.url} target="_blank" rel="noopener noreferrer">{t('hun.reference')} {dict.char} · {dict.reading}</a>
            {#if dict.benzi.length}<span>{t('hun.benzi')} {dict.benzi.join('、')}</span>{/if}
            {#if dict.gloss}<p>{dict.gloss}</p>{/if}
          </div>
        {/if}
        {#if row.draft}
          {@const current = pageRoom().current('hun-' + row.id)}
          {#if current && current.action !== 'remove'}
            <details><summary>{t('wiki.latest')} · #{current.rev}</summary><RevisionBody data={current.data} /></details>
          {/if}
          <div class="head">
            <button type="button" class="ui-button" data-variant="primary" data-size="sm" disabled={!!publishing} onclick={() => publish(row)}>{t('hun.publishDraft')}</button>
            <button type="button" class="ui-button" data-size="sm" title={t('hun.linkHelp')}
              onclick={() => share(row)}>{t('hun.copyDraft')}</button>
          </div>
          <div class="head">
            <a href={proposalUrl(row)} target="_blank" rel="noopener noreferrer">{t('hun.share')} ↗</a>
            <button type="button" class="ui-button" data-size="sm" disabled={publishing === row.id} onclick={async () => { if (confirm(t(hun.synced ? 'hun.confirmAccount' : 'hun.confirm'))) await updateDraft(row, true) }}>{t('hun.remove')}</button>
          </div>
        {/if}
      </div>
    {/each}
    {#if rows.some(row => row.dictionary)}
      {@const source = hun.data.source}
      <div class="ui-hint"><a href={source.site} target="_blank" rel="noopener noreferrer">{source.name}</a> · <a href={source.licenceUrl} target="_blank" rel="noopener noreferrer">{source.licence}</a></div>
    {/if}
  </section>
{/if}

<style>
  .family,.row{display:grid;gap:var(--ui-space-sm);overflow-wrap:anywhere}
  .row{border-block-start:1px solid var(--ui-color-border);padding-block-start:var(--ui-space-md);font-size:var(--ui-text-sm)}
  .head,.dictionary{display:flex;flex-wrap:wrap;gap:4px var(--ui-space-sm);align-items:center}
  .head button{white-space:normal}
  .head button:only-of-type{margin-inline-start:auto}
  b{font-size:var(--ui-text-lg)}
  .tag{color:var(--ui-color-accent);font-size:var(--ui-text-xs)}
  dl{display:grid;grid-template-columns:fit-content(42%) 1fr;gap:4px var(--ui-space-sm);margin:0}
  dl:empty{display:none}
  dt,.dictionary{color:var(--ui-color-ink-soft)}
  dd,p{margin:0}
  .dictionary{background:var(--ui-color-surface-hover);padding:var(--ui-space-sm);border-radius:var(--ui-radius-sm)}
  .dictionary p{flex-basis:100%}
</style>
