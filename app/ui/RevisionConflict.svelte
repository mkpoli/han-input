<script>
  import { t } from '../lib/i18n.svelte.js'
  import RevisionBody from './RevisionBody.svelte'

  /** @type {{ latest:import('../../src/wiki.js').Revision, apply:()=>void }} */
  let { latest, apply } = $props()
</script>

<div class="conflict">
  <strong role="alert">{t('wiki.conflict')}</strong>
  <div class="ui-hint">{t('wiki.latest')} · #{latest.rev} · {t('wiki.' + latest.action)}</div>
  <RevisionBody data={latest.data} />
  <button class="ui-button" type="button" onclick={apply}>{t('wiki.rebase')}</button>
</div>

<style>
  .conflict{grid-column:1/-1;display:grid;gap:var(--ui-space-xs);padding:var(--ui-space-md);background:var(--ui-color-accent-soft);border-radius:var(--ui-radius-md)}
  button{justify-self:start;white-space:normal}
</style>
