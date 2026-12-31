<script>
  // Interactive choropleth + attested-pin SVG map for /atlas (Korea & Japan toponymic distributions).
  import { PLACE_ATLAS_MAPS, projectAtlasPoint } from '../../src/place-atlas.js'
  import { t } from '../lib/i18n.svelte.js'
  import { open, route } from '../lib/route.svelte.js'

  /** @typedef {import('../../src/place-atlas.js').AtlasMapSpec} AtlasMapSpec */
  /** @typedef {import('../../src/place-atlas.js').AtlasPin} AtlasPin */

  /** @type {{ spec: AtlasMapSpec }} */
  const { spec } = $props()

  const geo = $derived(PLACE_ATLAS_MAPS[spec.geo])
  const toneByKey = $derived(Object.fromEntries(spec.legend.map(item => [item.key, item.tone])))
  let activeZone = $state(/** @type {string | null} */ (null))
  let selectedPinId = $state(/** @type {string | null} */ (null))

  const projectedPins = $derived(
    spec.pins.map(pin => {
      const [x, y] = projectAtlasPoint(spec.geo, pin.lon, pin.lat, pin.inset)
      return { ...pin, x, y }
    }),
  )

  const selectedPin = $derived(
    projectedPins.find(p => p.id === selectedPinId) ?? projectedPins[0] ?? null,
  )

  const regionsByZone = $derived(
    spec.legend.map(item => ({
      ...item,
      regions: geo.regions.filter(r => spec.regions[r.id] === item.key),
    })),
  )

  /** @param {string} regionId */
  function regionZone(regionId) {
    return spec.regions[regionId] ?? ''
  }

  /** @param {string} regionId */
  function regionTone(regionId) {
    const z = regionZone(regionId)
    return toneByKey[z] ?? 'neutral'
  }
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
      <defs>
        <pattern id={`stripe-${spec.id}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="8" height="8" class="stripe-bg" />
          <line x1="0" y1="0" x2="0" y2="8" class="stripe-fg" stroke-width="3" />
        </pattern>
      </defs>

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
        {@const zone = regionZone(region.id)}
        {@const tone = regionTone(region.id)}
        {@const dimmed = activeZone !== null && zone !== activeZone}
        <path
          class="region"
          class:dimmed
          data-tone={tone}
          style={tone === 'striped' ? `fill:url(#stripe-${spec.id})` : undefined}
          d={region.d}
        >
          <title>{region.name}{zone ? ` — ${t(`atlas.legend.${spec.id}.${zone}`)}` : ''}</title>
        </path>
      {/each}

      {#each projectedPins as pin (pin.id)}
        {@const isSelected = selectedPin?.id === pin.id}
        <g
          class="pin-group"
          class:selected={isSelected}
          transform={`translate(${pin.x.toFixed(1)} ${pin.y.toFixed(1)})`}
          role="button"
          tabindex="0"
          aria-label={`${pin.label}: ${pin.reading}`}
          aria-pressed={isSelected}
          onclick={() => { selectedPinId = pin.id }}
          onkeydown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectedPinId = pin.id } }}
        >
          <title>{pin.label} — {pin.reading} ({pin.note})</title>
          <circle class="pin-halo" r={isSelected ? 10 : 7} />
          <circle class="pin-dot" data-tone={pin.tone} r={isSelected ? 5.5 : 4.2} />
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
          class:active={activeZone === item.key}
          aria-pressed={activeZone === item.key}
          onclick={() => { activeZone = activeZone === item.key ? null : item.key }}
        >
          <span class="swatch" data-tone={item.tone}></span>
          <span>{t(`atlas.legend.${spec.id}.${item.key}`)}</span>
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
        <div class="pin-reading">{selectedPin.reading}</div>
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
            onclick={() => { selectedPinId = pin.id }}
          >{pin.label}</button>
        {/each}
      </div>
    </div>
  {/if}

  <details class="region-breakdown">
    <summary>{t('atlas.regionBreakdown')}</summary>
    <dl class="region-dl">
      {#each regionsByZone as group (group.key)}
        <div>
          <dt><span class="swatch" data-tone={group.tone}></span>{t(`atlas.legend.${spec.id}.${group.key}`)}</dt>
          <dd>{group.regions.map(r => r.name).join(', ')}</dd>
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
    background: light-dark(#e9f1f6, #111c24);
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
    fill: light-dark(rgb(255 255 255 / 0.55), rgb(15 24 31 / 0.72));
    stroke: var(--ui-color-border-strong);
    stroke-width: 1;
    stroke-dasharray: 3 2;
  }
  .inset-label {
    fill: var(--ui-color-ink-muted);
    font-size: 10px;
  }
  .region {
    stroke: light-dark(#ffffff, #1b2832);
    stroke-width: 0.85;
    vector-effect: non-scaling-stroke;
    transition: opacity 0.15s ease;
  }
  .region.dimmed {
    opacity: 0.22;
  }
  .region[data-tone='amber'], .swatch[data-tone='amber'] { fill: light-dark(#e2b872, #8c6626); background: light-dark(#e2b872, #8c6626); }
  .region[data-tone='sand'], .swatch[data-tone='sand'] { fill: light-dark(#f2dfba, #5f4b28); background: light-dark(#f2dfba, #5f4b28); }
  .region[data-tone='teal'], .swatch[data-tone='teal'] { fill: light-dark(#8dc4b7, #2c6d60); background: light-dark(#8dc4b7, #2c6d60); }
  .region[data-tone='blue'], .swatch[data-tone='blue'] { fill: light-dark(#88a8c7, #2d557a); background: light-dark(#88a8c7, #2d557a); }
  .region[data-tone='coral'], .swatch[data-tone='coral'] { fill: light-dark(#e59c7b, #8b4c30); background: light-dark(#e59c7b, #8b4c30); }
  .region[data-tone='rose'], .swatch[data-tone='rose'] { fill: light-dark(#df8b83, #873a34); background: light-dark(#df8b83, #873a34); }
  .region[data-tone='purple'], .swatch[data-tone='purple'] { fill: light-dark(#b38ec2, #5f3d70); background: light-dark(#b38ec2, #5f3d70); }
  .region[data-tone='neutral'] { fill: var(--ui-color-surface-sunken); }

  .stripe-bg { fill: light-dark(#e9d4a6, #6d5529); }
  .stripe-fg { stroke: light-dark(#8dc4b7, #2c6d60); }
  .swatch[data-tone='striped'] {
    background: repeating-linear-gradient(
      45deg,
      light-dark(#e9d4a6, #6d5529) 0 4px,
      light-dark(#8dc4b7, #2c6d60) 4px 8px
    );
  }

  .pin-group {
    cursor: pointer;
    outline: none;
  }
  .pin-halo {
    fill: light-dark(rgb(255 255 255 / 0.85), rgb(12 18 24 / 0.85));
    stroke: var(--ui-color-ink);
    stroke-width: 1;
    opacity: 0.9;
  }
  .pin-group.selected .pin-halo {
    stroke: var(--ui-color-accent);
    stroke-width: 2;
  }
  .pin-group:focus-visible .pin-halo {
    stroke: var(--ui-color-accent);
    stroke-width: 2.5;
  }
  .pin-dot {
    fill: var(--ui-color-ink);
  }
  .pin-group.selected .pin-dot {
    fill: var(--ui-color-accent);
  }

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
    gap: 0.4rem;
    padding: 0.2rem 0.45rem;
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
  .swatch {
    display: inline-block;
    inline-size: 0.85rem;
    block-size: 0.85rem;
    border-radius: 2px;
    border: 1px solid light-dark(rgb(0 0 0 / 0.18), rgb(255 255 255 / 0.22));
    flex: none;
  }

  .pin-detail {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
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
  .pin-reading {
    font-size: var(--ui-text-md);
    font-weight: 500;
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
  .region-breakdown {
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-soft);
  }
  .region-breakdown summary {
    cursor: pointer;
    color: var(--ui-color-ink-muted);
  }
  .region-dl {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin: 0.4rem 0 0;
  }
  .region-dl dt {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-weight: 600;
    color: var(--ui-color-ink);
  }
  .region-dl dd {
    margin: 0.1rem 0 0 1.2rem;
    line-height: 1.45;
  }
</style>
