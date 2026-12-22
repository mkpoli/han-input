<script>
  import { t } from '../lib/i18n.svelte.js'
  import { QIEYUN_SCHEMES } from '../lib/qieyun.js'

  /** @typedef {import('../lib/qieyun.js').QieyunSchemeId} QieyunSchemeId */
  /** @type {{ value: QieyunSchemeId, failed?: boolean, onselect: (next: QieyunSchemeId) => void, onretry?: () => void }} */
  let { value, failed = false, onselect, onretry } = $props()
  const labelId = $props.id()
</script>

<div class="row" role="group" aria-labelledby={labelId}>
  <span class="ui-label" id={labelId}>{t('qieyun.label')}</span>
  <div class="ui-chip-row">
    <button type="button" class="ui-chip" aria-pressed={value === 'off'} onclick={() => value !== 'off' && onselect('off')}>{t('qieyun.off')}</button>
    {#each QIEYUN_SCHEMES as scheme (scheme.id)}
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
