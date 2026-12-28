<script>
  // The places of one Zhuang word on a map: a sign for each initial, with the reading beside it.
  import { onMount } from 'svelte'
  import { MAP, REGIONS, SPOTS, project } from '../../scripts/sources/sawndip-map.mjs'
  import { AREAS, PLACES } from '../../scripts/sources/sawndip-places.mjs'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import Tip from './Tip.svelte'

  /** @typedef {import('../../scripts/sources/sawndip-places.mjs').PlacedSense} PlacedSense */
  /** @typedef {import('../../scripts/sources/sawndip-places.mjs').PlacedLine} PlacedLine */
  /** @type {{ sense: PlacedSense, headOf: (line: PlacedLine) => string, characters: import('svelte').Snippet<[string[]]>, onclose: () => void }} */
  const { sense, headOf, characters, onclose } = $props()

  const SIGNS = ['M-7 0A7 7 0 1 0 7 0A7 7 0 1 0-7 0Z', 'M-6-6H6V6H-6Z', 'M0-8L7.5 5.5H-7.5Z', 'M0-8.5L8 0L0 8.5L-8 0Z', 'M0 8L7.5-5.5H-7.5Z', 'M-2.5-7.5H2.5V-2.5H7.5V2.5H2.5V7.5H-2.5V2.5H-7.5V-2.5H-2.5Z', 'M-7.2-4.2L-4.2-7.2L0-3L4.2-7.2L7.2-4.2L3 0L7.2 4.2L4.2 7.2L0 3L-4.2 7.2L-7.2 4.2L-3 0Z']
  const STAR = 'M0-9L2.3-3.1L8.6-2.8L3.7 1.2L5.3 7.3L0 3.8L-5.3 7.3L-3.7 1.2L-8.6-2.8L-2.3-3.1Z'
  // The languages beside Zhuang have signs of their own, numbered downwards from -1; that of Cao Lan is half filled.
  // Jinlong and Hạ Lang (-6) stand apart from the Tày of the dictionary (-2), whose characters nothing ties to them.
  const HEXAGON = 'M0-8.5L7.4-4.2V4.2L0 8.5L-7.4 4.2V-4.2Z'
  const SOUTHERN = [-2, -4, -5, -6]
  const DIAMOND = 'M0-9.5L2.6-2.6L9.5 0L2.6 2.6L0 9.5L-2.6 2.6L-9.5 0L-2.6-2.6Z'
  const HALF = 'M0-9V3.8L-5.3 7.3L-3.7 1.2L-8.6-2.8L-2.3-3.1Z'
  /** @type {Record<string, { north: boolean, name: string, group: string }>} */
  const KIN = {
    731: { north: true, name: 'sawndip.wangmo', group: 'sawndip.bouyeiArea' }, 689: { north: false, name: 'sawndip.caoBang', group: 'sawndip.tayArea' },
    giay: { north: true, name: 'sawndip.laoCai', group: 'sawndip.giay' }, caoLan: { north: false, name: 'sawndip.tuyenQuang', group: 'sawndip.caoLan' },
    langSon: { north: false, name: 'sawndip.langSon', group: 'sawndip.nung' },
    jinlong: { north: false, name: 'sawndip.jinlong', group: 'sawndip.tayArea' }, haLang: { north: false, name: 'sawndip.haLang', group: 'sawndip.tayArea' },
  }
  /** @param {number} sign */
  const shapeOf = sign => SIGNS[sign] ?? (sign === -6 ? HEXAGON : sign === -3 || sign === -5 ? DIAMOND : STAR)
  const APART = 18
  /** Where a label starts from its place, and which way it runs. @type {Record<'n' | 's' | 'e' | 'w' | 'se', { dx: number, dy: number, anchor: 'start' | 'middle' | 'end' }>} */
  const BESIDE = { n: { dx: 0, dy: -29, anchor: 'middle' }, s: { dx: 0, dy: 24, anchor: 'middle' }, e: { dx: 13, dy: -3, anchor: 'start' }, se: { dx: 13, dy: 3, anchor: 'start' }, w: { dx: -13, dy: -3, anchor: 'end' } }

  const han = $derived(i18n.locale === 'zh-Hans' ? 'hans' : i18n.locale === 'en' ? 'en' : 'zh')
  const comma = $derived(han === 'en' ? ', ' : '、')
  /** @type {HTMLDialogElement} */
  let dialog
  /** @type {HTMLDivElement} */
  let frame
  let base = $state.raw(/** @type {typeof import('../../data/sawndip-map.json') | null} */ (null))
  let failed = $state(false)
  function load() {
    failed = false
    import('../../data/sawndip-map.json').then(file => { base = file.default }).catch(() => { failed = true })
  }
  onMount(() => { dialog.showModal(); frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2; load() })

  /** One mark for each place, with a sign for every initial it has there. */
  const marks = $derived.by(() => {
    /** @type {Map<string, { signs: number[], said: string[] }>} */
    const byPlace = new Map()
    for (const [sign, line] of sense.lines.entries()) {
      for (const [form, places] of line.readings) {
        for (const id of places) {
          const known = byPlace.get(id) ?? { signs: [], said: [] }
          if (!known.signs.includes(sign)) known.signs.push(sign)
          known.said.push(form)
          byPlace.set(id, known)
        }
      }
    }
    if (sense.bouyei) byPlace.set('731', { signs: [-1], said: sense.bouyei.said })
    if (sense.caoBang) byPlace.set('689', { signs: [-2], said: sense.caoBang })
    if (sense.jinlong) byPlace.set('jinlong', { signs: [-6], said: [sense.jinlong[0]] })
    if (sense.haLang) byPlace.set('haLang', { signs: [-6], said: [sense.haLang[0]] })
    if (sense.langSon) byPlace.set('langSon', { signs: [-5], said: [sense.langSon[0]] })
    if (sense.giay) byPlace.set('giay', { signs: [-3], said: [sense.giay[0]] })
    if (sense.caoLan) byPlace.set('caoLan', { signs: [-4], said: [sense.caoLan[0]] })
    return [...byPlace].map(([id, { signs, said }]) => {
      const place = PLACES[id], area = AREAS[place?.area]
      const [north, name, group] = place ? [area.north, place[han], area[han]] : [KIN[id].north, t(KIN[id].name), t(KIN[id].group)]
      return { id, signs, said: said.join('/'), north, name, spot: project(...SPOTS[id].at), beside: BESIDE[SPOTS[id].side],
        area: `${id === 'caoLan' ? t('sawndip.between') : t(north ? 'sawndip.north' : 'sawndip.south')}·${group}` }
    })
  })
  /** The characters that go with the initial of a line. @param {PlacedLine} line */
  const fitting = line => line.by.filter(item => !item.unsure && !item.off).flatMap(item => item.forms)
  /** @param {string} text */
  const pieces = text => text.split(/(\d+′?)/).filter(Boolean)
</script>

{#snippet sign(/** @type {number} */ at)}<svg class="sign" viewBox="-10 -10 20 20" aria-hidden="true"><path class="mark" class:south={SOUTHERN.includes(at)} data-sign={at} d={shapeOf(at)} />{#if at === -4}<path class="mark" d={HALF} />{/if}</svg>{/snippet}

<dialog class="wiki-dialog" bind:this={dialog} aria-labelledby="sawndip-map-title" {onclose} onclick={event => { if (event.target === dialog || (event.defaultPrevented && /** @type {Element} */ (event.target).closest('a'))) dialog.close() }}>
  <header>
    <h2 id="sawndip-map-title">{sense[han]} <span lang="za">{sense.word}</span></h2>
    <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog.close()}>✕</button>
  </header>
  {#if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {/if}
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="frame" bind:this={frame} role="region" aria-label={t('sawndip.map')} tabindex="0">
    <svg class="map" viewBox={`0 0 ${MAP.width} ${MAP.height}`} role="img" aria-label={`${t('sawndip.map')} ${sense.word}: ${marks.map(({ name, said }) => `${name} ${said}`).join(comma)}`}>
      {#if base}<path class="land" d={base.land} /><path class="river" d={base.rivers} /><path class="province" d={base.provinces} /><path class="border" d={base.borders} />{/if}
      {#each REGIONS as region (region.zh)}{@const [x, y] = project(...region.at)}<text class="region" {x} {y} text-anchor="middle">{region[han]}</text>{/each}
      {#each marks as { id, signs, said, spot, beside: { dx, dy, anchor }, name, area, north } (id)}{@const wide = (signs.length - 1) * APART * Math.sign(dx)}
        <g transform={`translate(${spot[0].toFixed(1)} ${spot[1].toFixed(1)})`}>
          <title>{area} {name} {said}</title>
          {#each signs as at, i (at)}<path class="mark" class:south={!north} data-sign={at} d={shapeOf(at)} transform={`translate(${dx > 0 ? i * APART : dx < 0 ? (i - signs.length + 1) * APART : (i - (signs.length - 1) / 2) * APART} 0)`} />{/each}
          {#if id === 'caoLan'}<path class="mark" d={HALF} />{/if}
          <text class="name" x={dx + wide} y={dy} text-anchor={anchor}>{name}</text>
          <text class="said" x={dx + wide} y={dy + 16} text-anchor={anchor} lang="und-fonipa">{#each pieces(said) as piece}{#if /^\d/.test(piece)}<tspan class="tone" dy="-5">{piece}</tspan><tspan dy="5">&#8203;</tspan>{:else}{piece}{/if}{/each}</text>
        </g>
      {/each}
    </svg>
  </div>
  <ul class="legend">
    {#each sense.lines as line, at (line.at.join())}
      <li>{@render sign(at)}<b>{headOf(line)}</b>{#if fitting(line).length}<span class="chars">{@render characters(fitting(line))}</span>{/if}</li>
    {/each}
    {#if sense.bouyei}<li>{@render sign(-1)}<b>{t('sawndip.bouyei')}</b><span class="chars">{@render characters(sense.bouyei.forms)}</span></li>{/if}
    {#if sense.caoBang}<li>{@render sign(-2)}<b>{t('sawndip.tay')}</b><span class="chars">{@render characters([...new Set(sense.tay?.flatMap(item => item.entries.map(([form]) => form)))])}</span></li>{/if}
    {#if sense.jinlong || sense.haLang}<li>{@render sign(-6)}<b>{t('sawndip.dai')}</b></li>{/if}
    {#if sense.giay}<li>{@render sign(-3)}<b>{t('sawndip.giay')}</b></li>{/if}
    {#if sense.langSon}<li>{@render sign(-5)}<b>{t('sawndip.nung')}</b></li>{/if}
    {#if sense.caoLan}<li>{@render sign(-4)}<b><Tip note={t('sawndip.caoLanHelp')}>{t('sawndip.caoLan')}</Tip></b></li>{/if}
  </ul>
  <p class="foot"><span class="branches"><svg class="sign" viewBox="-10 -10 20 20" aria-hidden="true"><path class="mark" d={SIGNS[0]} /></svg>{t('sawndip.north')} <svg class="sign" viewBox="-10 -10 20 20" aria-hidden="true"><path class="mark south" d={SIGNS[0]} /></svg>{t('sawndip.south')}</span>
    <span><Tip note={t('sawndip.mapHelp')}>{t('sawndip.mapSeats')}</Tip></span>
    <span><a href="https://www.naturalearthdata.com/">Natural Earth</a> · <a href="https://www.geonames.org/">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) · <a href="https://abvd.eva.mpg.de/austronesian/">ABVD</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>){#if sense.giay || sense.caoLan}{' '}· <a href="http://sealang.net/sala/archives/pdf8/gregerson1998puzzles.pdf">Gregerson & Edmondson 1998</a>{/if}{#if sense.jinlong || sense.haLang}{' '}· <a href="https://doi.org/10.16726/j.cnki.bsxb.2022.06.018">{t('sawndip.liShenglan')}</a>{/if}{#if sense.langSon}{' '}· {t('sawndip.langSonSource')}{/if}{#if sense.pages}{' '}· {t('sawndip.wangYuzhou')}{/if}</span></p>
</dialog>

<style>
  dialog{inline-size:min(72rem,96vw);padding:var(--ui-space-lg)}
  header{display:flex;align-items:center;justify-content:space-between;margin-block-end:var(--ui-space-sm)}
  h2 span{font-weight:400}
  .frame{overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--ui-color-scrollbar) transparent;border:1px solid var(--ui-color-border)}
  .map{display:block;inline-size:100%;min-inline-size:50rem;block-size:auto;background:light-dark(#dbe7ee,#101c23)}
  .land{fill:var(--ui-color-surface)}
  .river,.province,.border{fill:none;vector-effect:non-scaling-stroke}
  .river{stroke:light-dark(#b9d3e2,#2a4554);stroke-width:1}
  .province{stroke:var(--ui-color-border-strong);stroke-width:1;stroke-dasharray:4 3}
  .border{stroke:var(--ui-color-ink-muted);stroke-width:1.5}
  text{fill:var(--ui-color-ink);paint-order:stroke;stroke:var(--ui-color-surface);stroke-width:3;stroke-linejoin:round}
  .region{fill:var(--ui-color-ink-muted);font-size:15px;letter-spacing:.3em}
  .name{font-size:13px}
  .said{font-size:15px;font-weight:600}
  .tone{font-size:10px}
  .mark{--sign:var(--ui-color-ink);fill:var(--sign);stroke:var(--sign);stroke-width:2;stroke-linejoin:round}
  .mark[data-sign='0']{--sign:var(--ui-color-chart-8)}
  .mark[data-sign='1']{--sign:var(--ui-color-chart-1)}
  .mark[data-sign='2']{--sign:var(--ui-color-chart-5)}
  .mark[data-sign='3']{--sign:var(--ui-color-chart-11)}
  .mark[data-sign='4']{--sign:var(--ui-color-chart-3)}
  .mark[data-sign='5']{--sign:var(--ui-color-chart-7)}
  .mark[data-sign='6']{--sign:var(--ui-color-chart-2)}
  .south{fill:var(--ui-color-surface)}
  .sign{inline-size:1.2em;block-size:1.2em;vertical-align:-.25em;margin-inline-end:.35em}
  .legend{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-xl);list-style:none;padding:0;margin-block:var(--ui-space-md) var(--ui-space-sm);font-size:var(--ui-text-md)}
  .legend li{display:flex;align-items:center;min-block-size:2rem}
  .chars{margin-inline-start:.6em}
  .chars :global(.glyph){display:inline-grid;padding:0;margin-inline-end:.25em;font-size:1.6rem;min-inline-size:0;min-block-size:0;vertical-align:middle}
  .chars :global(.drawn){display:grid;inline-size:1.6rem;block-size:1.6rem;margin:0;padding:0}
  .chars :global(.drawn svg){inline-size:1.6rem;block-size:1.6rem}
  .foot{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-xl);margin:0;color:var(--ui-color-ink-soft)}
  .branches .sign:nth-of-type(2){margin-inline-start:.8em}
</style>
