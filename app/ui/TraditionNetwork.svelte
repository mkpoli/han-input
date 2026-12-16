<script>
  import TraditionGlyph from './TraditionGlyph.svelte'
  import { link, setQuery } from '../lib/route.svelte.js'
  import { t } from '../lib/i18n.svelte.js'

  /** @typedef {{key:string, x:number, y:number, label:string, query:string, endpoint?:boolean}} Point */
  /** @type {{nodes: Point[], edges:{a:string,b:string,active:boolean,query?:string,count?:number,example?:import('../lib/tradition-examples.js').Example}[], focus:string, proposed?:boolean}} */
  let { nodes, edges, focus, proposed = false } = $props()
  const points = $derived(Object.fromEntries(nodes.map(node => [node.key, node])))
  /** @param {string} query */
  function select(query) { setQuery(query, { push: true }) }
</script>

<div class="network" class:proposed>
  <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
    {#each edges as edge}
      {@const a = points[edge.a]}
      {@const b = points[edge.b]}
      {#if proposed && edge.query}
        <a aria-label={t(`traditions.${a.key}`) + ' · ' + t(`traditions.${b.key}`)}
          href={link('traditions', {q:edge.query})} tabindex="-1" onclick={event => {
          event.preventDefault()
          select(edge.query ?? '')
        }}>
          <line class="hit" x1={a.x} y1={a.y} x2={b.x} y2={b.y} vector-effect="non-scaling-stroke" />
        </a>
      {/if}
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} class:active={edge.active}
        vector-effect="non-scaling-stroke" stroke-width={Math.min(4, (edge.active ? 2 : 1) + Math.sqrt(edge.count ?? 1) / 2)} />
    {/each}
  </svg>
  {#each edges as edge}
    {#if edge.query}
      {@const a = points[edge.a]}
      {@const b = points[edge.b]}
      {@const fraction = a.x + b.x === 100 && a.y + b.y === 100 ? 0.35 : 0.5}
      <button class="count" class:marker={proposed} type="button" class:active={edge.active} onclick={() => select(edge.query ?? '')}
        aria-label={t(`traditions.${a.key}`) + ' · ' + t(`traditions.${b.key}`) + (edge.count ? ' · ' + edge.count : '')}
        style:left="{a.x + (b.x - a.x) * fraction}%" style:top="{a.y + (b.y - a.y) * fraction}%">
        {#if edge.example}<TraditionGlyph example={edge.example} />{:else}{edge.count}{/if}
      </button>
    {/if}
  {/each}
  {#each nodes as node (node.key)}
    {@const title = t(`traditions.${node.key}`)}
    <button class="node" type="button" class:endpoint={node.endpoint} onclick={() => select(node.query)}
      aria-pressed={node.key === focus} style:left="{node.x}%" style:top="{node.y}%">
      <strong>{title}</strong>
      {#if title !== node.label}<span class:ui-script={proposed}>{node.label}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .network { position: relative; container-type: inline-size; block-size: clamp(340px, 44vh, 480px); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface-sunken) }
  svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none }
  line { stroke: var(--ui-color-ink-muted) }
  line.active { stroke: var(--ui-color-accent) }
  .proposed line { stroke-dasharray: 5 5 }
  button { position: absolute; transform: translate(-50%, -50%); background: var(--ui-color-surface); border: 1px solid var(--ui-color-border-strong); color: var(--ui-color-ink); cursor: pointer; font-size: var(--ui-text-sm); box-shadow: var(--ui-shadow-1) }
  .count { min-inline-size: 26px; block-size: 26px; border-radius: 20px; font-variant-numeric: tabular-nums }
  .node { display: grid; align-content: center; width: min(29%, 152px); min-height: 62px; padding: 6px 2px; gap: 3px; line-height: 1.25; border-radius: var(--ui-radius-sm) }
  .node span { color: var(--ui-color-ink-soft); font-size: var(--ui-text-xs) }
  button[aria-pressed=true], .endpoint, button:hover, .active.count { color: var(--ui-color-accent-ink); border-color: var(--ui-color-accent); background: var(--ui-color-accent-soft); box-shadow: inset 0 0 0 1px var(--ui-color-accent) }
  .proposed line.hit { pointer-events:stroke; stroke:transparent; stroke-width:18px; stroke-dasharray:none; cursor:pointer }
  .marker { display:grid; place-items:center; padding:0; inline-size:34px; block-size:34px; font-size:21px; border-radius:50% }
  .proposed .node { width:min(25%,140px) }
  @container (max-width: 535px) {
    .count:not(.marker) { display: none }
    .marker { inline-size:26px; block-size:26px; font-size:16px; min-inline-size:0 }
    .node { font-size: var(--ui-text-xs); width: 28%; overflow-wrap: anywhere }
    .node span { font-size: 11px }
  }
</style>
