<script>
  import TraditionExamples from './TraditionExamples.svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { selectTradition } from '../lib/tradition-navigation.js'
  import { route } from '../lib/route.svelte.js'
  import { traditionView } from '../lib/traditions.js'
  import { lineage, treeLabel } from '../lib/tradition-lineage.js'
  import { selectedLink } from '../lib/tradition-examples.js'

  /** @type {{ inCard?:boolean }} */
  let { inCard = false } = $props()
  const state = $derived(traditionView(route.q))
  const focus = $derived(state.focus)
  const tree = $derived(state.view === 'genealogy')
  const entry = $derived(tree ? lineage.find(row => row.key === focus) : undefined)
  const link = $derived(tree ? entry : selectedLink(focus))
  /** @param {string} key */
  const name = key => t(`traditions.${tree ? treeLabel(key) : key}`)
</script>

<section class="ui-section notes">
  <h2>{link ? name(link.a) + ' · ' + name(link.b) : name(focus || state.view)}</h2>
  {#if link}
    <div class="ui-chip-row">
      {#each [link.a, link.b] as key}
        <button type="button" class="ui-chip" onclick={() => selectTradition(key)}>{name(key)}</button>
      {/each}
    </div>
  {/if}
  {#if inCard && focus}<TraditionExamples compact />{/if}
  {#if entry}
    {@const source = entry.reference}
    <h3 class="ui-label">{name(entry.relation)}</h3>
    {#if entry.kind === 'sourceForm'}<p>{name('kanaHistory')}</p>{/if}
    <a href={source.url} target="_blank" rel="noopener noreferrer">{source.citation} ↗</a>
  {/if}
  {#if link || !tree || !focus}
    <h3 class="ui-label">{t(entry ? 'traditions.forms' : 'traditions.evidence')}</h3>
  {/if}
  {#if link}
    {#if link.kind !== 'extended'}<p>{link.note ? name(link.note) : t('traditions.noDirection')}</p>{/if}
    {#if link.a === 'latin'}<p>{t('traditions.letterNote')}</p>{/if}
    {#if link.examples.some(example => example.record === 0x05cf)}
      <p>R+05CF · {t('traditions.threeWay')}</p>
    {/if}
  {:else if !tree || !focus}
    <p>{t(tree ? 'traditions.genealogyNote' : 'traditions.proposalNote')}</p>
  {/if}
  {#if link}
    {#if !entry}<h3 class="ui-label">{t('traditions.source')}</h3>{/if}
    <a href={link.url} target="_blank" rel="noopener noreferrer">{link.citation} ↗</a>
    {#if link.supplement}
      <a href={link.supplement} target="_blank" rel="noopener noreferrer">Unicode 18.0 · NushuSources.txt ↗</a>
    {/if}
    {#if link.a === 'latin' || link.a === 'digits'}
      <p>Gen Kojitani (2024) · <a target="_blank" rel="noopener noreferrer" href="https://www.unicode.org/irg/docs/n2744-IRGN2741Response.pdf#page=8">IRG N2744, 8–11</a> · <a target="_blank" rel="noopener noreferrer" href="https://drive.google.com/file/d/1yqzaaIfDuEw4vTRyF-hRDjz4EvwmhyLY/view">{link.a === 'digits' ? '0–9' : '100–102'}</a></p>
    {/if}
    {#if link.a === 'latin'}<p>ISO/IEC 10646 (2026) · <a target="_blank" rel="noopener noreferrer" href="https://www.unicode.org/iso10646/edition7/charts/blocks/U30000.pdf#page=2">U+30020</a> · {t('traditions.origin')}</p>{/if}
  {/if}
  {#if link?.sketch}
    <h3 class="ui-label">{t('traditions.sketch')}</h3>
    <p>NGWU YOH, 渚 · 12-13 22:14–22:21 · {t('traditions.communication')}</p>
  {/if}
  {#if inCard && !focus}<TraditionExamples compact />{/if}
</section>

<style>
  .notes { color: var(--ui-color-ink-soft); font-size: var(--ui-text-sm); line-height: var(--ui-leading-loose) }
  :global(.card) .notes { padding: var(--ui-space-2xl) }
  h2 { font: var(--ui-weight-semibold) var(--ui-text-2xl) var(--ui-font-serif); color: var(--ui-color-ink) }
</style>
