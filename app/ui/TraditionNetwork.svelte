<script>
  import { selectTradition } from '../lib/tradition-navigation.js'
  import TraditionGlyph from './TraditionGlyph.svelte'
  import { link, setQuery } from '../lib/route.svelte.js'
  import { t } from '../lib/i18n.svelte.js'

  /** @typedef {{key:string, x:number, y:number, label:string, query:string, wide?:boolean, endpoint?:boolean}} Point */
  /** @type {{nodes: Point[], edges:{a:string,b:string,active:boolean,derived?:boolean,hypothetical?:boolean,query?:string,count?:number,example?:import('../lib/tradition-examples.js').Example}[], focus:string, proposed?:boolean}} */
  let { nodes, edges, focus, proposed = false } = $props()
  const points = $derived(Object.fromEntries(nodes.map(node => [node.key, node])))
  /** @param {string} query */
  function select(query) {
    if (proposed) selectTradition(query.slice('proposals:'.length))
    else setQuery(query, { push: true })
  }
</script>

<div class="network" class:proposed>
  <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
    {#each edges as edge}
      {@const a = points[edge.a]}
      {@const b = points[edge.b]}
      {#if proposed && edge.query}
        <a aria-label={t(`traditions.${a.key}`) + ' · ' + t(`traditions.${b.key}`)}
          href={link('traditions', {q:edge.query})} tabindex="-1" onclick={event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
            event.preventDefault()
            select(edge.query ?? '')
          }}>
          <line class="hit" x1={a.x} y1={a.y} x2={b.x} y2={b.y} vector-effect="non-scaling-stroke" />
        </a>
      {/if}
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class:active={edge.active} class:derived={edge.derived} class:hypothetical={edge.hypothetical}
        vector-effect="non-scaling-stroke" stroke-width={Math.min(4, (edge.active ? 2 : 1) + Math.sqrt(edge.count ?? 1) / 2)} />
    {/each}
  </svg>
  {#each nodes as node (node.key)}
    {@const title = t(`traditions.${node.key}`)}
    <button class="node" class:wide={node.wide} type="button" class:endpoint={node.endpoint} onclick={() => select(node.query)}
      aria-pressed={node.key === focus} style:left="{node.x}%" style:top="{node.y}%">
      <strong>{title}</strong>
      {#if title !== node.label}<span class:ui-script={proposed}>{node.label}</span>{/if}
    </button>
  {/each}
  {#each edges as edge}
    {#if edge.query}
      {@const a = points[edge.a]}
      {@const b = points[edge.b]}
      {@const fraction = proposed && a.key === 'signs' ? 0.54 : !proposed && a.x + b.x === 100 && a.y + b.y === 100 ? 0.35 : 0.5}
      <button class="count" class:marker={proposed} type="button" class:active={edge.active} onclick={() => select(edge.query ?? '')}
        aria-pressed={proposed ? edge.query === 'proposals:' + focus : undefined}
        aria-label={t(`traditions.${a.key}`) + ' · ' + t(`traditions.${b.key}`) + (edge.count ? ' · ' + edge.count : '')}
        style:left="{a.x + (b.x - a.x) * fraction}%" style:top="{a.y + (b.y - a.y) * fraction}%">
        {#if edge.example}<TraditionGlyph example={edge.example} />{:else}{edge.count}{/if}
      </button>
    {/if}
  {/each}
</div>

<style>
  .network { position: relative; container-type: inline-size; block-size: clamp(340px, 44vh, 480px); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface-sunken) }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none }
  line { stroke: var(--ui-color-ink-muted) }
  line.active { stroke: var(--ui-color-accent) }
  .proposed { block-size: clamp(620px, 72vh, 760px) }
  .proposed line:not(.derived) { stroke-dasharray: 2 4 }
  .proposed line.hypothetical { stroke-dasharray: 7 6 }
  .proposed line.derived:not(.active) { stroke:var(--ui-color-ink) }
  .proposed:has(.active) line.derived:not(.active) { stroke:var(--ui-color-ink-muted) }
  .proposed .node { width:min(19%,122px); min-height:50px; padding:4px 2px }
  .proposed .marker { inline-size:30px; block-size:30px; font-size:19px }
  .proposed .marker[aria-pressed=true] { box-shadow:0 0 0 2px var(--ui-color-surface), 0 0 0 4px var(--ui-color-accent) }
  button { position: absolute; transform: translate(-50%, -50%); background: var(--ui-color-surface); border: 1px solid var(--ui-color-border-strong); color: var(--ui-color-ink); cursor: pointer; font-size: var(--ui-text-sm); box-shadow: var(--ui-shadow-1) }
  .count { min-inline-size: 26px; block-size: 26px; border-radius: 20px; font-variant-numeric: tabular-nums }
  .node { display: grid; align-content: center; width: min(29%, 152px); min-height: 62px; padding: 6px 2px; gap: 3px; line-height: 1.25; border-radius: var(--ui-radius-sm) }
  .node span { color: var(--ui-color-ink-soft); font-size: var(--ui-text-xs) }
  button[aria-pressed=true], .endpoint, button:hover, .active.count { color: var(--ui-color-accent-ink); border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); box-shadow: inset 0 0 0 1px var(--ui-color-accent) }
  .proposed line.hit { pointer-events:stroke; stroke:transparent; stroke-width:18px; stroke-dasharray:none; cursor:pointer }
  .marker { display:grid; place-items:center; padding:0; inline-size:34px; block-size:34px; font-size:21px; border-radius:50% }
  @container (max-width: 535px) {
    .count:not(.marker) { display: none }
    .proposed .marker { inline-size:24px; block-size:24px; font-size:16px; min-inline-size:0 }
    .proposed .node { width:19%; min-height:44px; font-size:11px }
    .proposed .node.wide { width:23% }
    .proposed .node span { display:none }

    .node { font-size: var(--ui-text-xs); width: 28%; overflow-wrap: anywhere }
    .node span { font-size: 11px }
  }
  @container (min-width: 415px) and (max-width: 535px) {
    .proposed .node span { display:block }
  }
  @container (max-width: 345px) {
    .proposed .node { width:18%; padding-inline:0; font-size:10.5px }
    .proposed .node.wide { width:22.5% }
  }
</style>
