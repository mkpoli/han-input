<script>
  import { t } from '../lib/i18n.svelte.js'
  import { NOM_IPA_VARIETIES } from '../../src/vietnamese-ipa.js'

  /** @typedef {import('../../src/vietnamese-ipa.js').NomIpaVariety} NomIpaVariety */
  /** @type {{ value: NomIpaVariety, onselect: (next: NomIpaVariety) => void }} */
  let { value, onselect } = $props()
  const labelId = $props.id()
</script>

<div class="row" role="group" aria-labelledby={labelId}>
  <span class="ui-label" id={labelId}>{t('nomIpa.label')}</span>
  <div class="ui-chip-row">
    <button type="button" class="ui-chip" aria-pressed={value === 'off'} onclick={() => value !== 'off' && onselect('off')}>{t('nomIpa.off')}</button>
    {#each NOM_IPA_VARIETIES as variety (variety.id)}
      <button type="button" class="ui-chip" aria-pressed={value === variety.id} onclick={() => value !== variety.id && onselect(variety.id)}>
        {t(variety.labelKey)}
      </button>
    {/each}
  </div>
</div>

<style>
  .row{display:grid;grid-template-columns:8rem 1fr;align-items:center;gap:var(--ui-space-xs)}
  @media(max-width:700px){.row{grid-template-columns:1fr}}
</style>
