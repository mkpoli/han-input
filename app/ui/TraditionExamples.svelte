<script>
  import { tick } from 'svelte'
  import { lineageFor, treeLabel } from '../lib/tradition-lineage.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { selectTradition } from '../lib/tradition-navigation.js'
  import { choose } from '../lib/ui.svelte.js'
  import { formatRccCode } from '../lib/rcc.js'
  import { downloadCsv, exampleCsv, exampleSource, traditionView } from '../lib/traditions.js'
  import { linksFor, unihan } from '../lib/tradition-examples.js'
  import TraditionGlyph from './TraditionGlyph.svelte'

  /** @type {{compact?:boolean}} */
  let { compact = false } = $props()
  const state = $derived(traditionView(route.q))
  const focus = $derived(state.focus)
  const tree = $derived(state.view === 'genealogy')
  const comparisons = $derived(tree ? lineageFor(focus) : linksFor(focus))
  const row = $derived(comparisons.find(item => item.key === focus))
  /** @param {string} key */
  const name = key => t(`traditions.${tree ? treeLabel(key) : key}`)

  /** @param {{b:string,kind:string}} item */
  function exampleKind(item) {
    if (item.kind !== 'sourceForm') return item.kind
    return item.b === 'hiragana' ? 'cursive' : item.b === 'katakana' ? 'partial' : 'variantKana'
  }

  // Scripts outside the character index open their evidence directly.
  /** @param {string} form */
  function inIndex(form) {
    return [...form].length === 1 && !/[\u3100-\u312f\u3190-\u31bf\u{17000}-\u{191ff}]/u.test(form)
  }

  /** @param {MouseEvent} event @param {string} char */
  async function inspect(event, char) {
    const card = event.currentTarget instanceof HTMLElement ? event.currentTarget.closest('aside') : null
    choose(char)
    if (card && event.detail === 0) {
      await tick()
      card.scrollTop = 0
      card.querySelector('button')?.focus({ preventScroll:true })
    }
  }
</script>

<section class="ui-section examples" class:compact>
  <div class="ui-section-head">
    <svelte:element this={compact ? 'h3' : 'h2'} class="ui-label">{t('traditions.examples')}</svelte:element>
    {#if focus}
      <button class="ui-chip" type="button" onclick={() => selectTradition('')}>{t('dictionaries.showAll')}</button>
    {/if}
    <button class="ui-button" type="button" data-size="sm" onclick={() => downloadCsv(exampleCsv(i18n.locale, comparisons, name), 'tradition-examples.csv')}>{t('traditions.exampleCsv')}</button>
  </div>
  {#if row}
    <div class="ui-section-head">
      <span class="ui-count">{name(exampleKind(row))}</span>
      {#if row.shared}
        <button type="button" class="ui-chip" onclick={() => setQuery('shared:' + row.shared, {push:true,reset:true})}>{t('traditions.overlap')} →</button>
      {/if}
    </div>
    {#if row.note}<p class="example-note">{name(row.note)}</p>{/if}
    <div class="tiles" class:sequence={row.examples.every(e => !e.reading && !e.gloss && !e.record)}>
      {#each row.examples as example}
        {@const label = example.form || example.reading}
        {@const url = exampleSource(example, row.url, i18n.locale)}
        {@const paired = example.paired}
        <div class="item" class:composed={example.components}>
          {#if example.components}
            <div class="components">
              {#each example.components as part, index}
                {#if index}<span class="relation">+</span>{/if}
                <button type="button" class="ui-tile ui-script" onclick={event => inspect(event, part)}>{part}</button>
              {/each}
              <span class="relation">=</span>
            </div>
          {/if}
          {#if paired}
            <button type="button" class="ui-tile ui-script" onclick={event => inspect(event, paired)}>{paired}</button>
            <span class="relation" aria-hidden="true">{row.directed ? '→' : '·'}</span>
          {/if}
          {#if inIndex(example.form)}
            <button type="button" class="ui-tile" aria-label={label} onclick={event => inspect(event, example.form)}>
              <TraditionGlyph {example} />
            </button>
          {:else}
            <a class="ui-tile" href={url} target="_blank" rel="noopener noreferrer" aria-label={label}>
              <TraditionGlyph {example} />
            </a>
          {/if}
          {#if example.reading || example.gloss || example.record || [...example.form].length > 1}
            <div class="text">
              {#if example.cantonese}
                <span>{name('yue')} <strong>{example.cantonese}</strong></span>
                <span>{name('zhuang')} <strong>{example.reading}</strong> · {name(example.gloss ?? '')}</span>
              {:else if example.reading}
                <strong>{example.reading}</strong>
              {:else if [...example.form].length > 1}
                <strong class="ui-script">{example.form}</strong>
              {/if}
              {#if example.gloss && !example.cantonese}<span>{name(example.gloss)}</span>{/if}
              {#if row.url.startsWith(unihan)}
                <a href={url} target="_blank" rel="noopener noreferrer">Unihan ↗</a>
              {:else if example.record}
                <a href={url} target="_blank" rel="noopener noreferrer">{formatRccCode(example.record)} ↗</a>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {:else}
    <div class="choices">
      {#each comparisons as row}
        <button class="choice" type="button" onclick={() => selectTradition(row.key)}>
          <TraditionGlyph example={row.examples[0]} />
          <span>{focus ? name(row.a === focus ? row.b : row.a) : tree ? name(row.b) : name(row.a) + ' · ' + name(row.b)}<small>{name(exampleKind(row))}</small></span>
        </button>
      {/each}
    </div>
  {/if}
</section>

<style>
  .example-note { color:var(--ui-color-ink-soft); line-height:var(--ui-leading-loose); font-size:var(--ui-text-sm); margin:0 }
  .components { display:flex; align-items:center; gap:5px }
  .item.composed { flex-wrap:wrap; width:100%; gap:6px }
  .components .ui-tile { inline-size:38px; block-size:42px; font-size:24px }
  .composed .text { font-size:var(--ui-text-sm) }
  .ui-section-head { flex-wrap:wrap }
  .compact .item { min-inline-size:0; font-size:32px }
  .compact .ui-tile { inline-size:52px; block-size:52px }
  .compact .tiles { gap: var(--ui-space-sm) }
  .compact .choice { line-height:1.35 }
  .ui-button { margin-inline-start:auto }
  .choices { display:grid; gap:var(--ui-space-xs); grid-template-columns:repeat(auto-fit,minmax(min(144px,100%),1fr)) }
  .choice, .item { display:flex; align-items:center; gap:var(--ui-space-sm); font-size:32px }
  .choice { border:1px solid var(--ui-color-border); border-radius:var(--ui-radius-sm); padding:var(--ui-space-xs); background:var(--ui-color-surface); cursor:pointer; color:var(--ui-color-ink); text-align:start }
  .choice:hover { background:var(--ui-color-accent-soft); border-color:var(--ui-color-accent) }
  .choice > span, .text { font-size:var(--ui-text-sm); overflow-wrap:anywhere }
  .choice small { display:block; color:var(--ui-color-ink-soft); font-size:var(--ui-text-xs) }
  .tiles { display:flex; align-items:center; flex-wrap:wrap; gap:var(--ui-space-md) }
  .item { font-size:40px; min-inline-size:148px }
  .sequence .item { min-inline-size:0 }
  .relation { color:var(--ui-color-ink-soft); font-size: var(--ui-text-lg) }
  .text { display:grid; gap:2px }
  a.ui-tile { text-decoration:none }
  .ui-tile { display:grid; place-items:center; inline-size:64px; block-size:64px; font-size:inherit }
</style>
