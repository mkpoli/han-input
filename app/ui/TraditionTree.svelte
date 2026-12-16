<script>
  import { t } from '../lib/i18n.svelte.js'
  import { proposals } from '../lib/traditions.js'
  import { coinages, extensions, gugyeol, hiragana, katakana, nushu, readings, supportsLineage, variants } from '../lib/tradition-lineage.js'
  import { selectTradition } from '../lib/tradition-navigation.js'
  import TraditionGlyph from './TraditionGlyph.svelte'

  /** @type {{focus:string}} */
  let { focus } = $props()
  const others = proposals.filter(([id]) => !supportsLineage(id))
</script>

{#snippet branch(/** @type {typeof hiragana} */ row)}
  {@const local = proposals.find(([id]) => id === row.b)?.[3]}
  {@const label = t('traditions.' + row.b)}
  {@const sample = row.examples[0]}
  <button type="button" class="branch" aria-pressed={focus === row.key || focus === row.b}
    onclick={() => selectTradition(row.key)}>
    <span class="name">{label}{#if label !== local}<small>{local}</small>{/if}</span>
    <span class="forms">
      {#if sample.paired}
        <span class="ui-script">{sample.paired}</span>
        <span class="mark">{row.directed ? '→' : '·'}</span>
      {/if}
      <TraditionGlyph example={sample} />
    </span>
  </button>
{/snippet}

<section class="lineage" aria-label={t('traditions.genealogy')}>
  <div class="tree">
    <div class="han">
      <button type="button" class="root" onclick={() => selectTradition('')} aria-label={t('traditions.hanScript') + ' · ' + t('dictionaries.showAll')}>
        <strong class="ui-script">漢字</strong>
        {#if t('traditions.hanScript') !== '漢字'}<span>{t('traditions.hanScript')}</span>{/if}
      </button>
      <h2 class="ui-label">{t('traditions.regional')}</h2>
      {#each readings as row}
        <button type="button" class="reading" aria-pressed={focus === row.key || focus === row.b}
          onclick={() => selectTradition(row.key)}>
          <span>{t('traditions.' + row.language)}</span>
          <strong>{row.sample.reading}</strong>
        </button>
      {/each}
      <h2 class="ui-label">{t('traditions.formation')}</h2>
      {#each coinages as row}
        {@const example = row.examples[0]}
        <button type="button" class="coinage" aria-pressed={focus === row.key}
          onclick={() => selectTradition(row.key)}>
          <span class="name">{t('traditions.' + row.b)}<small class="ui-script">{example.components?.join(' + ')}</small></span>
          <span class="forms"><TraditionGlyph {example} /></span>
        </button>
      {/each}
    </div>
    <ul>
      <li>
        <section class="group">
          <h2>{t('traditions.manyogana')}</h2>
          <div class="kana">
            <div class="family">
              {@render branch(hiragana)}
              <div class="variant">{@render branch(variants)}</div>
            </div>
            {@render branch(katakana)}
          </div>
        </section>
      </li>
      <li>
        <section class="group">
          <h2>{t('traditions.glossing')}</h2>
          {@render branch(gugyeol)}
        </section>
      </li>
      <li>
        <section class="group">
          <h2>{t('traditions.extended')}</h2>
          <div class="extensions">
            {#each extensions as row}{@render branch(row)}{/each}
          </div>
        </section>
      </li>
      <li class="influence">
        <section class="group">
          <h2>{t('traditions.hanInfluence')}</h2>
          {@render branch(nushu)}
        </section>
      </li>
    </ul>
  </div>
</section>
<section class="ui-section">
  <h2 class="ui-label">{t('traditions.otherLinks')}</h2>
  <div class="ui-chip-row">
    {#each others as [key]}
      <button type="button" class="ui-chip" onclick={() => selectTradition(key, 'proposals')}>{t('traditions.' + key)}</button>
    {/each}
  </div>
</section>

<style>
  .lineage { container-type:inline-size; border:1px solid var(--ui-color-border); border-radius:var(--ui-radius-md); background:var(--ui-color-surface-sunken) }
  .tree { --gap:clamp(14px, 3.8cqi, 34px); --wire:var(--ui-color-ink-muted); display:grid; grid-template-columns:32% 1fr; align-items:center; padding:var(--ui-space-lg) }
  :where(.tree) button { cursor:pointer; font-size:var(--ui-text-sm); color:var(--ui-color-ink); border:1px solid transparent; border-radius:var(--ui-radius-sm) }
  .han { padding:6px; border:1px solid var(--ui-color-accent); border-radius:var(--ui-radius-md); background:var(--ui-color-surface); box-shadow:var(--ui-shadow-1) }
  .root { display:grid; width:100%; justify-items:center; gap:3px; padding:12px 2px; color:var(--ui-color-accent-ink); background:var(--ui-color-accent-soft) }
  .root strong { font-size:clamp(28px, 4.3cqi, 40px); line-height:1.25 }
  .han h2 { margin:14px 7px 4px }
  .coinage { display:flex; align-items:center; justify-content:space-between; width:100%; text-align:start; padding:6px; background:transparent }
  .coinage small { margin-top:4px; font-size:var(--ui-text-md); color:var(--ui-color-ink-soft) }
  .reading { display:flex; align-items:center; justify-content:space-between; width:100%; padding:8px 6px; gap:4px; background:transparent; flex-wrap:wrap }
  .reading span { color:var(--ui-color-ink-soft) }
  .reading strong { margin-inline-start:auto; font-size:var(--ui-text-md); font-weight:var(--ui-weight-semibold) }
  ul { position:relative; margin:0; padding:0 0 0 var(--gap); list-style:none }
  li { position:relative; padding:6px 0 6px var(--gap) }
  ul::before, li::before, li::after { content:''; position:absolute; left:0; pointer-events:none }
  ul::before, li::before { top:50%; width:var(--gap); border-top:1.5px solid var(--wire) }
  li::after { top:0; bottom:0; border-left:1.5px solid var(--wire) }
  li:first-child::after { top:50% }
  li:last-child::after { bottom:50% }
  .influence::before { border-top-style:dashed }
  .group { padding:10px; border:1px solid var(--ui-color-border-strong); border-radius:var(--ui-radius-md); background:var(--ui-color-surface) }
  .group h2 { margin:0 4px 8px; color:var(--ui-color-ink-soft); font-size:var(--ui-text-sm); font-weight:var(--ui-weight-semibold) }
  .kana, .extensions { display:grid; gap:6px }
  .extensions { grid-template-columns:1fr 1fr }
  .branch { display:flex; width:100%; min-height:50px; align-items:center; justify-content:space-between; gap:4px; padding:5px 10px; border-color:var(--ui-color-border); background:var(--ui-color-surface-sunken); text-align:start }
  .variant { position:relative; margin:4px 0 0 22px }
  .variant::before { content:''; position:absolute; inset:-4px 100% 50% -11px; border:solid var(--ui-color-border-strong); border-width:0 0 1px 1px }
  .variant button { min-height:40px; font-size:var(--ui-text-xs); background:transparent }
  .name { font-weight:var(--ui-weight-semibold); line-height:1.35; overflow-wrap:anywhere }
  small { display:block; color:var(--ui-color-ink-soft); font-size:var(--ui-text-xs); font-weight:normal }
  .forms { display:flex; align-items:center; gap:6px; font-size:clamp(21px,3.6cqi,30px) }
  .mark { color:var(--ui-color-ink-soft); font-size:var(--ui-text-md) }
  .tree button[aria-pressed=true], .tree button:hover { color:var(--ui-color-accent-ink); border-color:var(--ui-color-accent); background:var(--ui-color-accent-soft); box-shadow:inset 0 0 0 1px var(--ui-color-accent) }
  @container (max-width:620px) {
    .tree { display:block; padding:10px; --gap:14px }
    .root { display:flex; align-items:center; justify-content:center; gap:10px; padding:6px 12px }
    .han h2 { margin:8px 6px 2px }
    .reading { padding-block:5px }
    ul::before { display:none }
    li:first-child::after { top:0 }
    li { padding-block:8px 0 }
    .group { padding:7px }
    .group h2 { margin-bottom:5px }
    .extensions { grid-template-columns:repeat(auto-fit, minmax(min(120px,100%),1fr)) }
    .branch { min-height:44px; padding-inline:6px }
    .forms { gap:3px }
  }
</style>
