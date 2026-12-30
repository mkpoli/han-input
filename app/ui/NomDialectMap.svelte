<script>
  // Geographic distribution map for one Nôm dialect-split word: North, South, Jing Three Islands, Phong Nha, and Mường sites.
  import { onMount } from 'svelte'
  import { MAP, REGIONS, SPOTS, project } from '../../scripts/sources/nom-dialect-map.mjs'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, link, route } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { mapPointsOf } from '../lib/nom-dialects.js'
  import RccGlyph from './RccGlyph.svelte'

  /** @type {{ word: import('../lib/nom-dialects.js').DialectWord, onclose: () => void }} */
  const { word, onclose } = $props()

  const SHAPES = {
    north: 'M-6.5 0A6.5 6.5 0 1 0 6.5 0A6.5 6.5 0 1 0-6.5 0Z',
    south: 'M-6.5 0A6.5 6.5 0 1 0 6.5 0A6.5 6.5 0 1 0-6.5 0Z',
    jing: 'M0-8.5L2.2-2.8L8.2-2.6L3.4 1.1L5 7L0 3.6L-5 7L-3.4 1.1L-8.2-2.6L-2.2-2.8Z',
    muong: 'M0-8L7.5 0L0 8L-7.5 0Z',
    phongnha: 'M0-7.5L7 5.5H-7Z',
    'dialect-d': 'M-5.5-5.5H5.5V5.5H-5.5Z',
  }

  /** @type {Record<'n' | 's' | 'e' | 'w', { dx: number, dy: number, anchor: 'start' | 'middle' | 'end' }>} */
  const BESIDE = {
    n: { dx: 0, dy: -24, anchor: 'middle' },
    s: { dx: 0, dy: 21, anchor: 'middle' },
    e: { dx: 11, dy: -2, anchor: 'start' },
    w: { dx: -11, dy: -2, anchor: 'end' },
  }

  const locKey = $derived(/** @type {'zh' | 'hans' | 'en' | 'ja' | 'ko'} */ (
    i18n.locale === 'zh-Hans' ? 'hans' : i18n.locale === 'en' ? 'en' : i18n.locale === 'ja' ? 'ja' : i18n.locale === 'ko' ? 'ko' : 'zh'
  ))

  /** @type {HTMLDialogElement} */
  let dialog
  let base = $state.raw(/** @type {{ land: string, rivers: string, provinces: string, borders: string } | null} */ (null))
  let failed = $state(false)

  function load() {
    failed = false
    import('../../data/nom-dialect-map.json')
      .then(file => { base = file.default })
      .catch(() => { failed = true })
  }
  onMount(() => { dialog.showModal(); load() })

  const marks = $derived(mapPointsOf(word).map(pt => {
    const spot = SPOTS[pt.spotId]
    return {
      ...pt,
      name: spot[locKey],
      xy: project(...spot.at),
      beside: BESIDE[spot.side],
    }
  }))

  const gloss = $derived(word.gloss[i18n.locale] ?? word.gloss.en)
</script>

<dialog class="wiki-dialog" bind:this={dialog} aria-labelledby="nom-dialect-map-title" {onclose}
  onclick={event => { if (event.target === dialog || (event.defaultPrevented && /** @type {Element} */ (event.target).closest('a'))) dialog.close() }}>
  <header>
    <div>
      <h2 id="nom-dialect-map-title">{gloss}</h2>
      <p class="ui-hint sub">{t(`nom.dialects.group.${word.group}`)}</p>
    </div>
    <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog.close()}>✕</button>
  </header>

  {#if failed}
    <p role="status" class="ui-hint">
      {t('charset.error')}
      <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button>
    </p>
  {/if}

  <div class="layout">
    <div class="frame" role="region" aria-label={t('nom.dialects.mapTitle', { word: gloss })}>
      <svg class="map" viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="img"
        aria-label={`${t('nom.dialects.mapTitle', { word: gloss })}: ${marks.map(m => `${m.name} ${m.reading}`).join(', ')}`}>
        {#if base}
          <path class="land" d={base.land} />
          <path class="river" d={base.rivers} />
          <path class="province" d={base.provinces} />
          <path class="border" d={base.borders} />
        {/if}
        {#each REGIONS as region (region.en)}
          {@const [rx, ry] = project(...region.at)}
          <text class="region" x={rx} y={ry} text-anchor="middle">{region[locKey]}</text>
        {/each}
        {#each marks as m (m.spotId)}
          <g transform={`translate(${m.xy[0].toFixed(1)} ${m.xy[1].toFixed(1)})`}>
            <title>{m.name}: {m.reading}{m.source ? ` (${m.source})` : ''}</title>
            <path class="mark" class:hollow={m.kind === 'south'} data-kind={m.kind} d={SHAPES[m.kind]} />
            <text class="name" x={m.beside.dx} y={m.beside.dy} text-anchor={m.beside.anchor}>{m.name}</text>
            <text class="said" x={m.beside.dx} y={m.beside.dy + 15} text-anchor={m.beside.anchor}>{m.reading}</text>
          </g>
        {/each}
      </svg>
    </div>

    <div class="side">
      <ul class="rows">
        {#each word.rows as row, idx (`${row.label}-${idx}`)}
          {@const chars = row.chars ?? []}
          {@const hasMuong = Boolean(row.muong && Object.values(row.muong).some(Boolean))}
          {#if row.reading || chars.length || hasMuong}
            <li>
              <div class="row-head">
                {#if row.kind === 'north' || row.kind === 'south' || row.kind === 'standard' || row.kind === 'jing' || row.kind === 'muong' || row.kind === 'phongnha' || row.kind === 'dialect-d'}
                  {@const shapeKind = row.kind === 'standard' ? 'south' : row.kind}
                  <svg class="sign" viewBox="-10 -10 20 20" aria-hidden="true">
                    <path class="mark" class:hollow={shapeKind === 'south'} data-kind={shapeKind} d={SHAPES[shapeKind]} />
                  </svg>
                {/if}
                <span class="label" data-kind={row.kind}>{t(`nom.dialects.row.${row.label}`)}</span>
                {#if row.reading}
                  <strong class="reading" lang="vi">{row.reading}</strong>
                {:else if hasMuong && row.muong}
                  <span class="muong-val">
                    {Object.entries(row.muong).filter(([, v]) => Boolean(v)).map(([k, v]) => `${t(`nom.dialects.muong.${k}`)} ${v}`).join(' · ')}
                  </span>
                {/if}
              </div>
              {#if row.source}<div class="ui-hint src">{row.source}</div>{/if}
              {#if chars.length}
                <div class="chars">
                  {#each chars as item, cidx (`${item.char ?? item.ids ?? ''}-${cidx}`)}
                    <span class="char-chip">
                      {#if item.char}
                        {@const ch = item.char}
                        <a class="glyph" lang="und-Hani"
                          aria-label={`${ch} ${gloss} (${item.phonetic})`}
                          href={link('nom', { q: route.q, c: ch })}
                          onclick={event => follow(event, () => choose(ch))}>{ch}</a>
                      {:else if item.ids}
                        <a class="glyph"
                          aria-label={`${item.ids} ${gloss} (${item.phonetic})`}
                          title={item.ids}
                          href={`https://ids.mkpo.li/${encodeURIComponent(item.ids)}`}
                          target="_blank" rel="noopener noreferrer">
                          <span class="drawn"><RccGlyph ids={item.ids} size="sm" /></span>
                        </a>
                      {/if}
                      <span class="ph">{item.phonetic}</span>
                    </span>
                  {/each}
                </div>
              {/if}
            </li>
          {/if}
        {/each}
      </ul>
      <p class="ui-hint foot">{t('nom.dialects.mapNote')}</p>
      <p class="ui-hint foot">
        <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener noreferrer">Natural Earth</a> ·
        <a href="https://www.geonames.org/" target="_blank" rel="noopener noreferrer">GeoNames</a> (CC BY 4.0) ·
        {t('nom.dialects.mapSources')}
      </p>
    </div>
  </div>
</dialog>

<style>
  dialog{inline-size:min(62rem,96vw);padding:var(--ui-space-lg)}
  header{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--ui-space-md);margin-block-end:var(--ui-space-md)}
  h2{margin:0;font-size:var(--ui-text-xl)}
  .sub{margin:var(--ui-space-3xs) 0 0;font-size:var(--ui-text-sm)}
  .layout{display:grid;grid-template-columns:minmax(260px,360px) 1fr;gap:var(--ui-space-lg);align-items:start}
  .frame{border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);overflow:hidden}
  .map{display:block;inline-size:100%;block-size:auto;background:light-dark(#dbe7ee,#101c23)}
  .land{fill:var(--ui-color-surface)}
  .river,.province,.border{fill:none;vector-effect:non-scaling-stroke}
  .river{stroke:light-dark(#b9d3e2,#2a4554);stroke-width:1}
  .province{stroke:var(--ui-color-border-strong);stroke-width:1;stroke-dasharray:4 3}
  .border{stroke:var(--ui-color-ink-muted);stroke-width:1.4}
  text{fill:var(--ui-color-ink);paint-order:stroke;stroke:var(--ui-color-surface);stroke-width:3.5;stroke-linejoin:round}
  .region{fill:var(--ui-color-ink-muted);font-size:14px;letter-spacing:.25em}
  .name{font-size:13px}
  .said{font-size:14px;font-weight:700}
  .mark{--sign:var(--ui-color-ink);fill:var(--sign);stroke:var(--sign);stroke-width:2;stroke-linejoin:round}
  .mark[data-kind=north],.mark[data-kind=dialect-d]{--sign:var(--ui-color-chart-1)}
  .mark[data-kind=south]{--sign:var(--ui-color-chart-2)}
  .mark[data-kind=jing]{--sign:var(--ui-color-chart-3)}
  .mark[data-kind=muong]{--sign:var(--ui-color-chart-4)}
  .mark[data-kind=phongnha]{--sign:var(--ui-color-chart-5)}
  .hollow{fill:var(--ui-color-surface)}
  .sign{inline-size:1.1em;block-size:1.1em;flex:none}
  .rows{list-style:none;padding:0;margin:0;display:grid;gap:var(--ui-space-sm)}
  .rows li{padding-block-end:var(--ui-space-sm);border-block-end:1px solid var(--ui-color-border)}
  .row-head{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-xs)}
  .label{font-size:var(--ui-text-xs);font-weight:600;color:var(--ui-color-ink-soft)}
  .reading{font-size:var(--ui-text-md)}
  .muong-val{font-size:var(--ui-text-sm)}
  .src{font-size:var(--ui-text-xs);margin-block-start:2px}
  .chars{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-md);margin-block-start:var(--ui-space-xs)}
  .char-chip{display:inline-flex;align-items:center;gap:var(--ui-space-2xs)}
  .glyph{display:inline-grid;place-items:center;min-inline-size:2rem;min-block-size:2rem;font:1.5rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  .glyph:hover{background:var(--ui-color-accent-soft)}
  .drawn{display:block;inline-size:1.7rem;block-size:1.7rem}
  .ph{font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .foot{margin:var(--ui-space-sm) 0 0;font-size:var(--ui-text-xs);line-height:1.5}
  @media(max-width:720px){
    .layout{grid-template-columns:1fr}
  }
</style>
