<script>
  import { t } from '../lib/i18n.svelte.js'
  import { quickUnlinkHierarchy } from '../lib/merge-rules.svelte.js'

  /** @typedef {import('../lib/phonetic-pedigree.js').PedigreeFamily} PedigreeFamily */
  /** @typedef {import('../lib/merge-rules.svelte.js').HierarchyDraft} HierarchyDraft */
  /** @type {{
   *   family: PedigreeFamily,
   *   absorbed: Map<string, Map<string, Set<string>>>,
   *   qieyunOf: (char: string) => { text: string } | null,
   *   qieyunKind?: string,
   *   qieyunLang?: string,
   *   highlight?: string,
   *   tipChar?: string,
   *   seriesLink: (part: string) => { href: string, onclick: (event: MouseEvent) => void },
   *   onedit?: (draft: HierarchyDraft) => void,
   *   onshowtip: (event: PointerEvent | FocusEvent, char: string, note?: string) => void,
   *   onleavetip: () => void,
   *   onhidetip: () => void,
   * }} */
  let {
    family,
    absorbed,
    qieyunOf,
    qieyunKind,
    qieyunLang,
    highlight = '',
    tipChar = '',
    seriesLink,
    onedit,
    onshowtip,
    onleavetip,
    onhidetip,
  } = $props()

  const markerId = $derived(`pedigree-arrow-${family.id.replace(/[^a-zA-Z0-9_-]/g, ch => ch.codePointAt(0)?.toString(16) ?? '')}`)
  const parentsByNode = $derived.by(() => {
    /** @type {Map<string, string[]>} */
    const map = new Map()
    for (const edge of family.edges) {
      let list = map.get(edge.to)
      if (!list) map.set(edge.to, list = [])
      list.push(edge.from)
    }
    return map
  })
  /** @type {HTMLDivElement | undefined} */
  let wrap
  $effect(() => {
    if (!wrap || family.width <= wrap.clientWidth) return
    const firstRoot = family.nodes.find(n => n.layer === 0)
    if (!firstRoot) return
    const center = firstRoot.x + family.nodeWidth / 2
    wrap.scrollLeft = Math.max(0, Math.min(wrap.scrollWidth - wrap.clientWidth, Math.round(center - wrap.clientWidth / 2)))
  })
</script>

<article class="pedigree-card" aria-label={family.roots.join(' · ')}>
  <header class="pedigree-head">
    <span class="roots" lang="und-Hani">{family.roots.join(' · ')}</span>
    <span class="meta">
      <span class="ui-count">{family.nodes.length}</span>
      {#if family.totalCount}<span class="ui-hint">· {family.totalCount}</span>{/if}
      {#if family.hasMultiParent}<span class="badge">{t('phonetics.multiParent')}</span>{/if}
      {#if onedit}
        <button type="button" class="ui-button head-add" data-size="sm" data-variant="quiet"
          title={t('phonetics.addHierarchy')}
          aria-label={t('phonetics.addHierarchy')}
          onclick={() => onedit({ part: '', parent: family.roots[0] ?? '', link: true, source: '', note: '' })}>＋</button>
      {/if}
    </span>
  </header>
  <div class="canvas-wrap" bind:this={wrap}>
    <div class="canvas" style:width="{family.width}px" style:height="{family.height}px" data-qieyun={qieyunKind}>
      <svg class="wires" width={family.width} height={family.height} viewBox="0 0 {family.width} {family.height}">
        {#if family.hasMultiParent}
          <defs>
            <marker id={markerId} viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
              <path d="M 1 1 L 7 4 L 1 7 z" fill="currentColor" />
            </marker>
          </defs>
        {/if}
        {#each family.edges as edge (edge.from + '→' + edge.to)}
          <g class="wire-group">
            <path
              d={edge.path}
              class="wire"
              class:inferred={edge.inferred}
              class:community={edge.community}
              class:skip={edge.skip}
              marker-end={edge.skip ? `url(#${markerId})` : undefined}
            />
            {#if onedit}
              <path
                d={edge.path}
                class="wire-hit"
                role="button"
                tabindex="0"
                aria-label={`${t('wiki.edit')} / ${t('phonetics.unlink')}: ${edge.to} → ${edge.from}`}
                onclick={() => onedit({ part: edge.to, parent: edge.from, previousParent: edge.from, link: true, source: edge.source ?? '', note: edge.note ?? '' })}
                onkeydown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onedit({ part: edge.to, parent: edge.from, previousParent: edge.from, link: true, source: edge.source ?? '', note: edge.note ?? '' }) } }}
              ><title>{edge.to} → {edge.from} · {t('wiki.edit')} / {t('phonetics.unlink')}</title></path>
            {/if}
          </g>
        {/each}
      </svg>
      {#each family.nodes as node (node.part)}
        {@const merged = absorbed.get(node.part)}
        {@const partReading = qieyunOf(node.part)}
        {@const mergedNote = merged ? `${t('phonetics.merged')}: ${[...merged].map(([part, chars]) => `${part} ${chars.size}`).join(' · ')}` : undefined}
        {@const matched = Boolean(highlight && (node.part === highlight || merged?.has(highlight)))}
        <div
          class="node-wrap"
          style:left="{node.x}px"
          style:top="{node.y}px"
          style:width="{family.nodeWidth}px"
          style:height="{family.nodeHeight}px"
        >
          <a
            class="ui-tile node"
            data-merged={merged ? '' : undefined}
            data-ancestor={!node.count ? '' : undefined}
            data-match={matched ? '' : undefined}
            {...seriesLink(node.part)}
            aria-describedby={tipChar === node.part ? 'phonetics-qieyun-tip' : undefined}
            title={!qieyunKind ? mergedNote : undefined}
            onpointerenter={event => onshowtip(event, node.part, mergedNote)}
            onpointerleave={onleavetip}
            onfocus={event => onshowtip(event, node.part, mergedNote)}
            onblur={onhidetip}
          >
            <span class="ui-tile-glyph" lang="und-Hani">{node.part}</span>
            {#if partReading}<span class="qieyun" lang={qieyunLang}>{partReading.text}</span>{/if}
            <span class="ui-tile-note">
              {#if merged}<span class="absorbed" lang="und-Hani">{[...merged.keys()].join(' ')}</span>{' '}{/if}{#if node.count}{node.count}{:else}·{/if}
            </span>
          </a>
          {#if onedit}
            {@const nodeParents = parentsByNode.get(node.part)}
            <button
              type="button"
              class="node-edit node-add"
              title={`${node.part} · ${t('phonetics.hierarchy')}`}
              aria-label={`${node.part} · ${t('phonetics.hierarchy')}`}
              onclick={() => onedit({ part: node.part, parent: '', link: true, source: '', note: '' })}
            >＋</button>
            {#if nodeParents?.length}
              <button
                type="button"
                class="node-edit node-unlink"
                title={`${t('phonetics.unlink')}: ${node.part} → ${nodeParents[0]}`}
                aria-label={`${t('phonetics.unlink')}: ${node.part} → ${nodeParents[0]}`}
                onclick={async () => { if (!await quickUnlinkHierarchy(node.part, nodeParents[0])) onedit({ part: node.part, parent: nodeParents[0], link: false, source: '', note: '' }) }}
              >✕</button>
            {/if}
          {/if}
        </div>
      {/each}
    </div>
  </div>
</article>

<style>
  .pedigree-card{display:grid;gap:var(--ui-space-xs);padding:var(--ui-space-sm);background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md);min-width:0}
  .pedigree-head{display:flex;align-items:baseline;justify-content:space-between;gap:var(--ui-space-sm);padding-inline:var(--ui-space-xs)}
  .roots{font:1.15rem var(--ui-font-script);color:var(--ui-color-ink)}
  .meta{display:inline-flex;align-items:center;gap:var(--ui-space-xs);font-size:var(--ui-text-xs)}
  .badge{padding:1px 6px;border-radius:var(--ui-radius-sm);border:1px solid var(--ui-color-accent);color:var(--ui-color-accent-ink);font-size:var(--ui-text-xs)}
  .head-add{padding:0 6px;min-height:1.4rem;line-height:1.2}
  .canvas-wrap{overflow-x:auto;padding-bottom:2px}
  .canvas{position:relative;margin-inline:auto}
  .wires{position:absolute;inset:0;pointer-events:none;color:var(--ui-color-ink-muted)}
  .wire{fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round;opacity:.65;transition:stroke-width .12s,opacity .12s,color .12s}
  .wire.inferred{stroke-dasharray:4 3;opacity:.55}
  .wire.community{color:var(--ui-color-accent-ink);opacity:.9}
  .wire.skip{opacity:.85}
  .wire-hit{fill:none;stroke:transparent;stroke-width:14;pointer-events:stroke;cursor:pointer}
  .wire-group:hover .wire,.wire-group:focus-within .wire{color:var(--ui-color-accent-ink);stroke-width:2.5;opacity:1}
  .node-wrap{position:absolute}
  .node{width:100%;height:100%;box-sizing:border-box;text-decoration:none;padding-inline:4px}
  .node[data-merged]{border-color:var(--ui-color-accent)}
  .node[data-ancestor]{border-style:dashed;opacity:.82}
  .node[data-match]{border-color:var(--ui-color-accent);box-shadow:0 0 0 2px color-mix(in srgb, var(--ui-color-accent) 35%, transparent)}
  .node-edit{position:absolute;top:2px;width:16px;height:16px;padding:0;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink-muted);font-size:10px;line-height:1;display:grid;place-items:center;cursor:pointer;opacity:.55;transition:opacity .12s,color .12s,border-color .12s}
  .node-add{left:2px}
  .node-unlink{right:2px}
  .node-wrap:hover .node-edit,.node-wrap:focus-within .node-edit{opacity:1}
  .node-edit:hover,.node-edit:focus-visible{color:var(--ui-color-accent-ink);border-color:var(--ui-color-accent)}
  @media(hover:none){.node-edit{opacity:.85}}
  .absorbed{font-family:var(--ui-font-script);font-size:var(--ui-text-sm);color:var(--ui-color-accent-ink)}
  .qieyun{font-family:var(--ui-font-sans);font-size:var(--ui-text-xs);line-height:1.2;color:var(--ui-color-ink-soft);max-inline-size:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
