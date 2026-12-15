<script>
  import { t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { links, traditionView } from '../lib/traditions.js'
  import RccGlyph from './RccGlyph.svelte'

  const focus = $derived(traditionView(route.q).focus)
  const related = $derived(links.filter(pair => pair.includes(focus)).map(([a,b]) => a === focus ? b : a))
  const ids = '⿰𰀠老'
</script>

<section class="ui-section notes">
  <h2>{t(`traditions.${focus}`)}</h2>
  <div class="ui-chip-row">
    {#each related as other}
      <button type="button" class="ui-chip" onclick={() => setQuery('proposals:' + other, { push: true })}>{t(`traditions.${other}`)}</button>
    {/each}
  </div>
  {#if focus === 'latin' || focus === 'sawndip'}
    <a class="example" href={'https://ids.mkpo.li/' + encodeURIComponent(ids)}>
      <span class="glyph"><RccGlyph {ids} size="card" /></span>
      <span><strong class="ui-script">{ids}</strong> ↗<br/>𰀠 · U+30020<br/>{t('traditions.origin')}</span>
    </a>
  {/if}
  <h3 class="ui-label">{t('traditions.evidence')}</h3>
  <p>{t('traditions.proposalNote')}</p>
  {#if focus === 'latin' || focus === 'sawndip'}<p>{t('traditions.caution')}</p>{/if}
  {#if focus === 'latin'}<p>{t('traditions.letterNote')}</p>{/if}
  {#if focus === 'digits'}<p>{t('traditions.digitNote')}</p>{/if}
  <h3 class="ui-label">{t('traditions.source')}</h3>
  <p>NGWU YOH, 渚 · 12-13 22:14–22:21 · {t('traditions.communication')}</p>
  {#if ['sawndip', 'latin', 'digits'].includes(focus)}
    <p>Gen Kojitani (2024) · <a href="https://www.unicode.org/irg/docs/n2744-IRGN2741Response.pdf#page=8">IRG N2744, 8–11</a> · <a href="https://drive.google.com/file/d/1yqzaaIfDuEw4vTRyF-hRDjz4EvwmhyLY/view">0–9, 100–102</a></p>
  {/if}
  {#if focus === 'latin' || focus === 'sawndip'}
    <p>ISO/IEC 10646 (2026) · <a href="https://www.unicode.org/iso10646/edition7/charts/blocks/U30000.pdf#page=2">U+30020</a></p>
  {/if}
</section>

<style>
  .notes { color: var(--ui-color-ink-soft); font-size: var(--ui-text-sm); line-height: var(--ui-leading-loose) }
  :global(.card) .notes { padding: var(--ui-space-2xl) }
  h2 { font: var(--ui-weight-semibold) var(--ui-text-2xl) var(--ui-font-serif); color: var(--ui-color-ink) }
  .example { display: flex; align-items: center; gap: var(--ui-space-md); font-size: var(--ui-text-xs); text-decoration: none }
  .glyph { height: 96px; width: 96px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md) }
  .example strong { font-size: var(--ui-text-lg) }
</style>
