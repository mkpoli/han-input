<script>
  import { t } from '../lib/i18n.svelte.js'
  import { IPA_SCHEMES } from '../lib/ipa.js'

  /** @typedef {import('../lib/ipa.js').IpaSchemeId} IpaSchemeId */
  /** @type {{ value: IpaSchemeId, failed?: boolean, onselect: (next: IpaSchemeId) => void, onretry?: () => void }} */
  let { value, failed = false, onselect, onretry } = $props()
  const labelId = $props.id()
</script>

<div class="row" role="group" aria-labelledby={labelId}>
  <span class="ui-label" id={labelId}>{t('ipa.label')}</span>
  <div class="ui-chip-row">
    <button type="button" class="ui-chip" aria-pressed={value === 'off'} onclick={() => value !== 'off' && onselect('off')}>{t('ipa.off')}</button>
    {#each IPA_SCHEMES as scheme (scheme.id)}
      <button type="button" class="ui-chip" aria-pressed={value === scheme.id} onclick={() => value !== scheme.id && onselect(scheme.id)}>
        {t(scheme.labelKey)}
      </button>
    {/each}
    {#if failed && onretry}
      <span role="status" class="ui-hint">{t('charset.error')}
        <button type="button" class="ui-button" data-size="sm" onclick={onretry}>{t('charset.retry')}</button>
      </span>
    {/if}
  </div>
</div>

<style>
  .row{display:grid;grid-template-columns:8rem 1fr;align-items:center;gap:var(--ui-space-xs)}
  @media(max-width:700px){.row{grid-template-columns:1fr}}
</style>
