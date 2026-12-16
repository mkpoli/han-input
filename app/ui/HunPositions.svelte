<script>
  import { codesOf } from '../lib/data.js'
  import { positionCharacters } from '../lib/hun.js'
  import { t } from '../lib/i18n.svelte.js'

  /** @type {{ row: Pick<import('../lib/hun.js').Reading, 'original' | 'position'> }} */
  let { row } = $props()
</script>

{#each positionCharacters(row) as char (char)}
  <div class="ui-hint">
    <a href="https://github.com/nk2028/tshet-uinh-data" target="_blank" rel="noopener noreferrer">{t('hun.historical')}</a>
    {char} · {t('hun.position')}
    {#await codesOf(char)}
      …
    {:then codes}
      {codes.get('guangyun-place')?.join('、') || t('find.none')}
    {:catch}
      ?
    {/await}
  </div>
{/each}
