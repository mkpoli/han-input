<script>
  import TraditionExamples from './TraditionExamples.svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { browseCategory, categoryHref, selectTradition } from '../lib/tradition-navigation.js'
  import { route } from '../lib/route.svelte.js'
  import { catalogue } from '../lib/tradition-list.js'
  import { directory } from '../lib/tradition-list.svelte.js'
  import { traditionView } from '../lib/traditions.js'
  import { branches, coinages, lineage, networkFocus, treeLabel } from '../lib/tradition-lineage.js'
  import { formSources, selectedLink } from '../lib/tradition-examples.js'

  /** @type {{ inCard?:boolean }} */
  let { inCard = false } = $props()
  const state = $derived(traditionView(route.q))
  const list = $derived(state.view === 'list')
  const focus = $derived(list ? directory.selected?.row.key ?? '' : state.focus)
  const tree = $derived((list ? directory.selected?.view : state.view) === 'genealogy')
  const entry = $derived(tree ? lineage.find(row => row.key === focus) : undefined)
  const link = $derived(tree ? entry : selectedLink(focus))
  const category = $derived(catalogue.find(item => item.row.key === focus)?.category)
  const source = $derived(formSources.get(focus))
  const branchesHere = $derived(tree ? [] : branches.filter(row => row.network === focus))
  const coinage = $derived(coinages.find(row => row.network === focus || row.network === link?.b))
  /** @param {string} key */
  const name = key => t(`traditions.${tree ? treeLabel(key) : key}`)
</script>

<section class="ui-section notes" id="tradition-evidence">
  {#if list && !link}
    <h2 tabindex="-1">{t('traditions.noMatch')}</h2>
  {:else}
    <h2 tabindex="-1">{link && !tree ? name(link.a) + ' · ' + name(link.b) : name(link?.b || focus || state.view)}</h2>
    {#if list && link}
      <div class="ui-chip-row">
        <button type="button" class="ui-chip" onclick={() => selectTradition(focus, tree ? 'genealogy' : 'proposals')}>{name(tree ? 'genealogy' : 'proposals')} →</button>
      </div>
    {:else if link || coinage}
      <div class="ui-chip-row">
        {#if link && link.key !== link.b}
          {#each (tree ? [link.a] : [link.a, link.b]) as key}
            <button type="button" class="ui-chip" onclick={() => selectTradition(key)}>{name(key)}</button>
          {/each}
        {/if}
        {#if category}
          <a class="ui-chip" href={categoryHref(category, focus)} onclick={event => browseCategory(category, focus, event)}>{t('traditions.' + category)} →</a>
        {/if}
        {#if coinage}
          <button type="button" class="ui-chip" onclick={() => selectTradition(coinage.key, 'genealogy')}>{name(coinage.key)} · {coinage.examples[0].form}</button>
        {:else if entry && entry.key === entry.b}
          <button type="button" class="ui-chip" onclick={() => selectTradition('han-' + networkFocus(focus))}>{name('hanReadings')}</button>
        {/if}
      </div>
    {/if}
    {#if focus}<TraditionExamples {focus} {tree} {list} compact={inCard} />{/if}
    {#if branchesHere.length}
      <h3 class="ui-label">{t('traditions.genealogy')}</h3>
      <div class="ui-chip-row">
        {#each branchesHere as branch}
          <button type="button" class="ui-chip" onclick={() => selectTradition(branch.key, 'genealogy')}>{name(branch.b)}</button>
        {/each}
      </div>
    {/if}
    {#if link}
      {#if link.examples.some(example => example.record === 0x05cf)}
        <p>R+05CF · {t('traditions.threeWay')}</p>
      {/if}
      <h3 class="ui-label">{t('traditions.source')}</h3>
      <a href={link.url} target="_blank" rel="noopener noreferrer">{link.citation} ↗</a>
      {#if source}
        <a href={source.url} target="_blank" rel="noopener noreferrer">{source.citation} ↗</a>
      {/if}
      {#if entry && entry.reference.url !== link.url}
        <a href={entry.reference.url} target="_blank" rel="noopener noreferrer">{entry.reference.citation} ↗</a>
      {/if}
      {#if link.supplement}
        <a href={link.supplement} target="_blank" rel="noopener noreferrer">Unicode 18.0 · NushuSources.txt ↗</a>
      {/if}
      {#if link.a === 'latin'}<p>ISO/IEC 10646 (2026) · <a target="_blank" rel="noopener noreferrer" href="https://www.unicode.org/iso10646/edition7/charts/blocks/U30000.pdf#page=2">U+30020</a> · {t('traditions.origin')}</p>{/if}
      {#if link.a === 'latin' || link.a === 'digits'}
        <h3 class="ui-label">{t('traditions.bouyeiExamples')}</h3>
        <p>{name(link.a === 'latin' ? 'letterNote' : 'bouyeiNumber')}</p>
        <p>Gen Kojitani (2024) · <a target="_blank" rel="noopener noreferrer" href="https://www.unicode.org/irg/docs/n2744-IRGN2741Response.pdf#page=8">IRG N2744, 8–11</a> · <a target="_blank" rel="noopener noreferrer" href="https://drive.google.com/file/d/1yqzaaIfDuEw4vTRyF-hRDjz4EvwmhyLY/view">{link.a === 'digits' ? '0–9' : '100–102'}</a></p>
      {/if}
    {:else if !focus}
      <p>{t(tree ? 'traditions.genealogyNote' : 'traditions.proposalNote')}</p>
    {/if}
    {#if link?.sketch}
      <h3 class="ui-label">{t('traditions.sketch')}</h3>
      <p>NGWU YOH, 渚 · 12-13 22:14–22:21 · {t('traditions.communication')}</p>
    {/if}
    {#if !focus}<TraditionExamples {focus} {tree} {list} compact={inCard} />{/if}
  {/if}
</section>

<style>
  .notes { color: var(--ui-color-ink-soft); font-size: var(--ui-text-sm); line-height: var(--ui-leading-loose) }
  a.ui-chip { text-decoration:none }
  :global(.card) .notes { padding: var(--ui-space-2xl) }
  h2 { font: var(--ui-weight-semibold) var(--ui-text-2xl) var(--ui-font-serif); color: var(--ui-color-ink) }
</style>
