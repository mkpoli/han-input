<script>
  import { t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { proposals, traditionView } from '../lib/traditions.js'
  import { linksFor } from '../lib/tradition-examples.js'

  const focus = $derived(traditionView(route.q).focus)
  const related = $derived(linksFor(focus))
  const link = $derived(related.length === 1 ? related[0] : undefined)
  /** @param {string} key */
  const name = key => t(`traditions.${key}`)
</script>

<section class="ui-section notes">
  <h2>{link ? name(link.a) + ' · ' + name(link.b) : name(focus || 'proposals')}</h2>
  {#if link}
    <div class="ui-chip-row">
      {#each [link.a, link.b] as key}
        <button type="button" class="ui-chip" onclick={() => setQuery('proposals:' + key, {push:true})}>{name(key)}</button>
      {/each}
    </div>
  {/if}
  <h3 class="ui-label">{t('traditions.evidence')}</h3>
  {#if link}
    <p>{link.note ? name(link.note) : t('traditions.noDirection')}</p>
    {#if link.a === 'latin'}<p>{t('traditions.letterNote')}</p>{/if}
  {:else}
    <p>{t('traditions.proposalNote')}</p>
    <div class="ui-chip-row">
      {#if !focus}
        {#each proposals as [key]}
          <button type="button" class="ui-chip" onclick={() => setQuery('proposals:' + key, {push:true})}>{name(key)}</button>
        {/each}
      {:else}
        {#each related as row}
          <button type="button" class="ui-chip" onclick={() => setQuery('proposals:' + row.key, {push:true})}>{name(row.a === focus ? row.b : row.a)}</button>
        {/each}
      {/if}
    </div>
  {/if}
  <h3 class="ui-label">{t('traditions.source')}</h3>
  {#if link}
    <a href={link.url} target="_blank" rel="noopener noreferrer">{link.citation} ↗</a>
    {#if link.a === 'latin' || link.a === 'digits'}
      <p>Gen Kojitani (2024) · <a href="https://www.unicode.org/irg/docs/n2744-IRGN2741Response.pdf#page=8">IRG N2744, 8–11</a> · <a href="https://drive.google.com/file/d/1yqzaaIfDuEw4vTRyF-hRDjz4EvwmhyLY/view">{link.a === 'digits' ? '0–9' : '100–102'}</a></p>
    {/if}
    {#if link.a === 'latin'}<p>ISO/IEC 10646 (2026) · <a href="https://www.unicode.org/iso10646/edition7/charts/blocks/U30000.pdf#page=2">U+30020</a> · {t('traditions.origin')}</p>{/if}
  {/if}
  <p>NGWU YOH, 渚 · 12-13 22:14–22:21 · {t('traditions.communication')}</p>
</section>

<style>
  .notes { color: var(--ui-color-ink-soft); font-size: var(--ui-text-sm); line-height: var(--ui-leading-loose) }
  :global(.card) .notes { padding: var(--ui-space-2xl) }
  h2 { font: var(--ui-weight-semibold) var(--ui-text-2xl) var(--ui-font-serif); color: var(--ui-color-ink) }
</style>
