<script>
  import { t } from '../lib/i18n.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { seriesLinks } from '../lib/series-links.js'
  import { seriesQuery } from '../lib/series.js'
  import { link } from '../lib/route.svelte.js'

  /** @typedef {import('../lib/roles.js').Entry} Entry */
  /** @type {{source:Entry[], entries:Entry[], filters:import('../lib/series.js').Filters}} */
  let {source,entries,filters} = $props()
  const links = $derived(seriesLinks(source,entries,filters))
  let limit = $state(6)
  const visible = $derived(links.slice(0,limit))
  $effect(() => { void links; limit = 6 })
  $effect(() => { void loadGlyphs(visible.flatMap(row => [row.first,row.second])) })
</script>

{#snippet component(part = '', count = 0)}
  {#if part === filters.phonetic}
    <b lang="und-Hani">{part}</b>
  {:else}
    <a class="ui-button" href={link('series',{q:seriesQuery({...filters,phonetic:part})})}>
      <b lang="und-Hani">{part}</b>{#if count}<span class="ui-count">{count}</span>{/if}
    </a>
  {/if}
{/snippet}

{#if links.length}
  <div class="links">
    <div class="chain">
      <span class="ui-label">{t('series.first')}</span>
      <span></span>
      <span class="ui-label">{t('series.second')}</span>
      {#each visible as row}
        {@render component(row.first,row.count)}
        <span class="edge ui-hint" class:inferred={row.inferred}>{row.inferred ? t('roles.inferred') : t('roles.listed')} →</span>
        {@render component(row.second)}
      {/each}
    </div>
    {#if links.length > limit}
      <button type="button" class="ui-button" onclick={() => limit += 12}>＋ {Math.min(12,links.length-limit)}</button>
    {/if}
  </div>
{/if}

<style>
  .links{display:grid;gap:var(--ui-space-xs);justify-items:start;border-top:1px solid var(--ui-color-border);padding-top:var(--ui-space-sm)}
  .chain{display:grid;max-width:100%;grid-template-columns:minmax(0,auto) auto minmax(0,auto);align-items:center;justify-items:center;gap:var(--ui-space-xs) var(--ui-space-md);text-align:center;overflow-wrap:anywhere}
  .edge{white-space:nowrap}
  .inferred{border-bottom:1px dashed currentColor}
  a{max-width:100%;white-space:normal}
  b{font:1.4rem var(--ui-font-script)}
</style>
