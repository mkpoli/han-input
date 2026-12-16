<script>
  import { t } from '../lib/i18n.svelte.js'
  import { proposals } from '../lib/traditions.js'
  import { lineage } from '../lib/tradition-lineage.js'
  import { selectTradition } from '../lib/tradition-navigation.js'
  import TraditionGlyph from './TraditionGlyph.svelte'

  /** @type {{focus:string}} */
  let { focus } = $props()
  const others = proposals.filter(([id]) => id !== 'han' && !lineage.some(row => row.b === id))
  const active = $derived(lineage.find(row => row.key === focus || row.b === focus))
</script>

{#snippet branches(/** @type {string} */ parent)}
  <ul>
    {#each lineage.filter(row => row.a === parent) as row (row.key)}
      {@const children = lineage.some(child => child.a === row.b)}
      {@const onPath = active === row || active?.a === row.b}
      {@const label = t(`traditions.${row.b}`)}
      {@const local = proposals.find(([id]) => id === row.b)?.[3]}
      <li class:parent={children} class:onPath>
        <button type="button" class="branch" aria-pressed={active === row}
          onclick={() => selectTradition(row.key)}>
          <span class="name">{label}{#if label !== local}<small>{local}</small>{/if}</span>
          <span class="forms">
            {#each row.examples.slice(0, children || parent !== 'han' ? 1 : 3) as example}
              <TraditionGlyph {example} />
            {/each}
          </span>
        </button>
        {#if children}{@render branches(row.b)}{/if}
      </li>
    {/each}
  </ul>
{/snippet}

<section class="lineage" aria-label={t('traditions.genealogy')}>
  <div class="tree">
    <button type="button" class="root" onclick={() => selectTradition('')} aria-label={t('traditions.hanScript') + ' · ' + t('dictionaries.showAll')}>
      <strong class="ui-script">漢字</strong>
      {#if t('traditions.hanScript') !== '漢字'}<span>{t('traditions.hanScript')}</span>{/if}
    </button>
    {@render branches('han')}
  </div>
</section>
<section class="ui-section">
  <h2 class="ui-label">{t('traditions.otherLinks')}</h2>
  <div class="ui-chip-row">
    {#each others as [key]}
      <button type="button" class="ui-chip" onclick={() => selectTradition(key, 'proposals')}>{t(`traditions.${key}`)}</button>
    {/each}
  </div>
</section>

<style>
  .lineage { container-type:inline-size; border:1px solid var(--ui-color-border); border-radius:var(--ui-radius-md); background:var(--ui-color-surface-sunken) }
  .tree { --gap:clamp(14px, 3.8cqi, 34px); --wire:var(--ui-color-ink-muted); display:grid; grid-template-columns:20% 1fr; align-items:center; padding:var(--ui-space-lg) }
  button { color:var(--ui-color-ink); cursor:pointer; font-size:var(--ui-text-sm); background:var(--ui-color-surface); border:1px solid var(--ui-color-border-strong); border-radius:var(--ui-radius-sm); box-shadow:var(--ui-shadow-1) }
  .root { display:grid; justify-items:center; gap:4px; padding:16px 2px; color:var(--ui-color-accent-ink); border-color:var(--ui-color-accent); background:var(--ui-color-accent-soft) }
  .root strong { font-size:clamp(24px, 4.3cqi, 40px); line-height:1.25 }
  ul { position:relative; margin:0; padding:0 0 0 var(--gap); list-style:none }
  li { position:relative; padding:5px 0 5px var(--gap) }
  li.parent { display:grid; grid-template-columns:42% 1fr; align-items:center; padding-block:0 }
  ul::before, li::before, li::after { content:''; position:absolute; left:0; pointer-events:none }
  ul::before, li::before { top:50%; width:var(--gap); border-top:1.5px solid var(--wire) }
  li::after { top:0; bottom:0; border-left:1.5px solid var(--wire) }
  li:first-child::after { top:50% }
  li:last-child::after { bottom:50% }
  .branch { display:flex; width:100%; min-height:56px; align-items:center; justify-content:space-between; gap:4px; padding:5px clamp(6px, 1.6cqi, 16px); text-align:start }
  .name { font-weight:var(--ui-weight-semibold); line-height:1.35; overflow-wrap:anywhere }
  small { display:block; color:var(--ui-color-ink-soft); font-size:var(--ui-text-xs); font-weight:normal }
  .forms { display:flex; gap:8px; font-size:clamp(19px,3.6cqi,30px) }
  .onPath::before, .onPath > ul::before { border-color:var(--ui-color-accent) }
  .onPath > button, button:hover { border-color:var(--ui-color-accent) }
  .branch[aria-pressed=true], button:hover { color:var(--ui-color-accent-ink); background:var(--ui-color-accent-soft); box-shadow:inset 0 0 0 1px var(--ui-color-accent) }
  @container (max-width:560px) {
    .tree { display:block; padding:12px; --gap:18px }
    .root { display:flex; align-items:center; gap:10px; padding:8px 12px }
    .tree > ul { padding-top:6px }
    ul::before { top:0; left:var(--gap); width:0; height:6px; border-left:1.5px solid var(--wire); border-top:0 }
    li.parent { display:block; padding-top:5px }
    li:first-child::after { top:0 }
    li.parent::before { top:30px }
    .parent > ul { padding-top:6px }
    .branch { min-height:50px; padding-inline:10px }
    .forms { font-size:22px; gap:4px }
  }
</style>
