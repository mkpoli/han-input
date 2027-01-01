<script>
  // Interactive attested dot/point SVG map for /atlas (Korea & Japan toponymic distributions).
  // Renders neutral province/prefecture outlines and places one color+shape dot per attested reading
  // at each locality (side-by-side paired dots when multiple readings co-exist at the same site).
  import { PLACE_ATLAS_MAPS, countPinsByType, layoutAtlasPins } from '../../src/place-atlas.js'
  import { t } from '../lib/i18n.svelte.js'
  import { open, route } from '../lib/route.svelte.js'

  /** @typedef {import('../../src/place-atlas.js').AtlasMapSpec} AtlasMapSpec */
  /** @typedef {import('../../src/place-atlas.js').AtlasMarkerShape} AtlasMarkerShape */

  /** @type {{ spec: AtlasMapSpec }} */
  const { spec } = $props()

  /** @type {Record<AtlasMarkerShape, string>} */
  const SHAPES = {
    circle: 'M-5.2 0A5.2 5.2 0 1 0 5.2 0A5.2 5.2 0 1 0-5.2 0Z',
    diamond: 'M0-6.2L6.2 0L0 6.2L-6.2 0Z',
    square: 'M-4.6-4.6H4.6V4.6H-4.6Z',
    triangle: 'M0-6.2L5.8 4.8H-5.8Z',
  }

  const geo = $derived(PLACE_ATLAS_MAPS[spec.geo])
  const legendByKey = $derived(Object.fromEntries(spec.legend.map(item => [item.key, item])))
  const typeCounts = $derived(countPinsByType(spec))
  let activeType = $state(/** @type {string | null} */ (null))
  let selectedPinId = $state(/** @type {string | null} */ (null))

  const projectedPins = $derived(
    layoutAtlasPins(spec.geo, spec.pins).map(pin => ({
      ...pin,
      markers: pin.markers.map(m => ({
        ...m,
        tone: legendByKey[m.key]?.tone ?? 'amber',
        shape: legendByKey[m.key]?.shape ?? 'circle',
      })),
    })),
  )

  const selectedPin = $derived(
    projectedPins.find(p => p.id === selectedPinId) ?? projectedPins[0] ?? null,
  )

  const pinsByType = $derived(
    spec.legend.map(item => ({
      ...item,
      pins: spec.pins.filter(p => !p.aggregate && p.types.includes(item.key)),
      aggregates: spec.pins.filter(p => p.aggregate && p.types.includes(item.key)),
    })),
  )
</script>

<article class="atlas-card">
  <header class="card-head">
    <div class="head-top">
      <h3>{t(`atlas.map.${spec.id}.title`)}</h3>
      <div class="char-links" aria-label={t('atlas.characters')}>
        {#each spec.chars as ch (ch)}
          <button
            type="button"
            class="char-chip"
            class:active={route.c === ch}
            onclick={() => open(ch)}
          >{ch}</button>
        {/each}
      </div>
    </div>
    <p class="card-desc">{t(`atlas.map.${spec.id}.desc`)}</p>
  </header>

  <div class="map-frame">
    <svg
      class="atlas-svg"
      viewBox={`0 0 ${geo.width} ${geo.height}`}
      role="img"
      aria-label={t(`atlas.map.${spec.id}.title`)}
    >
      {#if spec.geo === 'japan' && 'insetBox' in geo}
        <rect
          class="inset-box"
          x={geo.insetBox.x}
          y={geo.insetBox.y}
          width={geo.insetBox.width}
          height={geo.insetBox.height}
          rx="4"
        />
        <text class="inset-label" x={geo.insetBox.x + 6} y={geo.insetBox.y + 14}>
          {t('atlas.japan.okinawaInset')}
        </text>
      {/if}

      {#each geo.regions as region (region.id)}
        <path class="base-region" d={region.d}>
          <title>{region.name}</title>
        </path>
      {/each}

      {#each projectedPins as pin (pin.id)}
        {@const isSelected = selectedPin?.id === pin.id}
        {@const dimmed = activeType !== null && !pin.types.includes(activeType)}
        <g
          class="pin-group"
          class:selected={isSelected}
          class:dimmed
          transform={`translate(${pin.x.toFixed(1)} ${pin.y.toFixed(1)})`}
          role="button"
          tabindex="0"
          aria-label={`${pin.label}: ${pin.reading}`}
          aria-pressed={isSelected}
          onclick={() => { selectedPinId = pin.id }}
          onkeydown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectedPinId = pin.id } }}
        >
          <title>{pin.label} — {pin.reading} ({pin.note})</title>
          {#if isSelected}
            <rect
              class="pin-ring"
              x={-(pin.markers.length * 6.5 + 4)}
              y="-10"
              width={pin.markers.length * 13 + 8}
              height="20"
              rx="10"
            />
          {/if}
          {#each pin.markers as m (m.key)}
            <path
              class="dot-marker"
              class:dim-dot={activeType !== null && activeType !== m.key}
              data-tone={m.tone}
              d={SHAPES[m.shape]}
              transform={`translate(${m.dx.toFixed(1)} 0)`}
            />
          {/each}
        </g>
      {/each}
    </svg>
  </div>

  <ul class="legend" aria-label={t('atlas.legendLabel')}>
    {#each spec.legend as item (item.key)}
      <li>
        <button
          type="button"
          class="legend-btn"
          class:active={activeType === item.key}
          aria-pressed={activeType === item.key}
          onclick={() => { activeType = activeType === item.key ? null : item.key }}
        >
          <svg class="legend-sign" viewBox="-8 -8 16 16" aria-hidden="true">
            <path class="dot-marker" data-tone={item.tone} d={SHAPES[item.shape]} />
          </svg>
          <span>{t(`atlas.legend.${spec.id}.${item.key}`)}</span>
          <span class="legend-count">{typeCounts[item.key] ?? 0}</span>
        </button>
      </li>
    {/each}
  </ul>

  {#if selectedPin}
    <div class="pin-detail" role="region" aria-live="polite">
      <div class="pin-detail-head">
        <strong class="pin-place">{selectedPin.label}</strong>
        <span class="pin-note">{selectedPin.note}</span>
      </div>
      <div class="pin-reading-row">
        <div class="pin-reading-col">
          <div class="pin-reading">{selectedPin.reading}</div>
          <div class="pin-type-badges">
            {#each selectedPin.markers as m (m.key)}
              <span class="type-badge">
                <svg class="legend-sign" viewBox="-8 -8 16 16" aria-hidden="true">
                  <path class="dot-marker" data-tone={m.tone} d={SHAPES[m.shape]} />
                </svg>
                {t(`atlas.legend.${spec.id}.${m.key}`)}
              </span>
            {/each}
          </div>
        </div>
        {#if selectedPin.chars?.length}
          <div class="char-links" aria-label={t('atlas.characters')}>
            {#each selectedPin.chars as ch (ch)}
              <button
                type="button"
                class="char-chip"
                class:active={route.c === ch}
                onclick={() => open(ch)}
              >{ch}</button>
            {/each}
          </div>
        {/if}
      </div>
      <div class="pin-pills">
        {#each projectedPins as pin (pin.id)}
          <button
            type="button"
            class="pin-pill"
            class:selected={selectedPin.id === pin.id}
            class:dimmed={activeType !== null && !pin.types.includes(activeType)}
            onclick={() => { selectedPinId = pin.id }}
          >{pin.label}</button>
        {/each}
      </div>
    </div>
  {/if}

  <details class="point-breakdown">
    <summary>{t('atlas.pointBreakdown')}</summary>
    <dl class="point-dl">
      {#each pinsByType as group (group.key)}
        <div>
          <dt>
            <svg class="legend-sign" viewBox="-8 -8 16 16" aria-hidden="true">
              <path class="dot-marker" data-tone={group.tone} d={SHAPES[group.shape]} />
            </svg>
            {t(`atlas.legend.${spec.id}.${group.key}`)} ({group.pins.length})
          </dt>
          <dd>{group.pins.map(p => `${p.label}（${p.reading}）`).join(' · ')}</dd>
          {#if group.aggregates.length > 0}
            <dd class="point-aggregates">{group.aggregates.map(p => `${p.label}（${p.reading}）`).join(' · ')}</dd>
          {/if}
        </div>
      {/each}
    </dl>
  </details>
</article>

<style>
  .atlas-card {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-sm);
    padding: var(--ui-space-md);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
  }
  .card-head {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .head-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }
  .card-head h3 {
    margin: 0;
    font-size: var(--ui-text-lg);
    line-height: 1.3;
  }
  .card-desc {
    margin: 0;
    font-size: var(--ui-text-sm);
    color: var(--ui-color-ink-soft);
    line-height: 1.5;
  }
  .char-links {
    display: flex;
    gap: 0.3rem;
  }
  .char-chip {
    display: inline-grid;
    place-items: center;
    min-inline-size: 2rem;
    min-block-size: 2rem;
    padding: 0 0.35rem;
    border: 1px solid var(--ui-color-border-strong);
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-surface-sunken);
    color: var(--ui-color-ink);
    font-size: 1.15rem;
    font-family: var(--ui-font-script);
    cursor: pointer;
  }
  .char-chip:hover,
  .char-chip.active {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-accent);
  }

  .map-frame {
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    background: light-dark(#e6eff5, #101b23);
    overflow: hidden;
  }
  .atlas-svg {
    display: block;
    inline-size: 100%;
    block-size: auto;
    max-block-size: 29rem;
    margin-inline: auto;
  }
  .inset-box {
    fill: light-dark(rgb(255 255 255 / 0.65), rgb(15 24 31 / 0.78));
    stroke: var(--ui-color-border-strong);
    stroke-width: 1;
    stroke-dasharray: 3 2;
  }
  .inset-label {
    fill: var(--ui-color-ink-muted);
    font-size: 10px;
  }
  .base-region {
    fill: light-dark(#f7f8fa, #1c2834);
    stroke: light-dark(#c5d0db, #34475a);
    stroke-width: 0.85;
    vector-effect: non-scaling-stroke;
  }

  .pin-group {
    cursor: pointer;
    outline: none;
    transition: opacity 0.15s ease;
  }
  .pin-group.dimmed {
    opacity: 0.16;
  }
  .pin-group:focus-visible {
    opacity: 1;
  }
  .pin-ring {
    fill: light-dark(rgb(255 255 255 / 0.9), rgb(12 20 28 / 0.9));
    stroke: var(--ui-color-accent);
    stroke-width: 1.8;
  }
  .pin-group:focus-visible .dot-marker {
    opacity: 1;
    stroke: var(--ui-color-accent);
    stroke-width: 2.5;
  }

  .dot-marker {
    stroke: light-dark(#ffffff, #0e161d);
    stroke-width: 1.4;
    stroke-linejoin: round;
    transition: opacity 0.15s ease;
  }
  .dot-marker.dim-dot {
    opacity: 0.25;
  }
  .dot-marker[data-tone='amber'] { fill: light-dark(#d98218, #f0a846); }
  .dot-marker[data-tone='teal'] { fill: light-dark(#15846e, #42c2a8); }
  .dot-marker[data-tone='blue'] { fill: light-dark(#2468b2, #5da3ee); }
  .dot-marker[data-tone='coral'] { fill: light-dark(#cf5c2c, #f28d63); }
  .dot-marker[data-tone='rose'] { fill: light-dark(#c43b49, #eb6e7b); }
  .dot-marker[data-tone='purple'] { fill: light-dark(#7e48a6, #b98be0); }

  .legend {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem 0.65rem;
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .legend-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.5rem;
    border: 1px solid transparent;
    border-radius: var(--ui-radius-sm);
    background: transparent;
    color: var(--ui-color-ink-soft);
    font: inherit;
    font-size: var(--ui-text-xs);
    cursor: pointer;
  }
  .legend-btn:hover,
  .legend-btn.active {
    border-color: var(--ui-color-border-strong);
    background: var(--ui-color-surface-sunken);
    color: var(--ui-color-ink);
  }
  .legend-sign {
    inline-size: 0.95rem;
    block-size: 0.95rem;
    flex: none;
  }
  .legend-count {
    font-variant-numeric: tabular-nums;
    color: var(--ui-color-ink-muted);
  }

  .pin-detail {
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    padding: var(--ui-space-sm);
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-surface-sunken);
    border: 1px solid var(--ui-color-border);
  }
  .pin-detail-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }
  .pin-place {
    font-size: var(--ui-text-sm);
  }
  .pin-note {
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .pin-reading-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }
  .pin-reading-col {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .pin-reading {
    font-size: var(--ui-text-md);
    font-weight: 500;
  }
  .pin-type-badges {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .type-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-soft);
  }
  .pin-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    margin-block-start: 0.15rem;
  }
  .pin-pill {
    padding: 0.15rem 0.45rem;
    border: 1px solid var(--ui-color-border);
    border-radius: 999px;
    background: var(--ui-color-surface);
    color: var(--ui-color-ink-soft);
    font: inherit;
    font-size: var(--ui-text-xs);
    cursor: pointer;
  }
  .pin-pill.selected {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-accent);
    font-weight: 600;
  }
  .pin-pill.dimmed {
    opacity: 0.35;
  }

  .point-breakdown {
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-soft);
  }
  .point-breakdown summary {
    cursor: pointer;
    color: var(--ui-color-ink-muted);
  }
  .point-dl {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    margin: 0.45rem 0 0;
  }
  .point-dl dt {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-weight: 600;
    color: var(--ui-color-ink);
  }
  .point-dl dd {
    margin: 0.1rem 0 0 1.25rem;
    line-height: 1.45;
  }
</style>
