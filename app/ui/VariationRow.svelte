<script>
  // One character of the table of variation sequences: its forms side by side, and two of them laid over each other.
  import { loadVariationBlock } from '../lib/data.js'
  import { copy } from '../lib/clip.svelte.js'
  import { t } from '../lib/i18n.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { FOLDING, SHORT_NAMES, WITNESS_NAMES, chartUrl, bandsOf, comparedOutlines, foldForms, selectorNumber, withSelector } from '../../src/variation.js'

  /** @typedef {import('../../src/variation.js').Sequence} Sequence */
  /** @type {{ row: import('../../src/variation.js').IndexRow, index: import('../../src/variation.js').Index, view: import('../../src/variation.js').View, compared?: number[] }} `compared` names collections counted even at none */
  let { row, index, view, compared = [] } = $props()
  const char = $derived(row[0])
  const uid = $props.id()

  const PLAIN = 'plain'

  let block = $state.raw(/** @type {import('../../src/variation.js').Block | null} */ (null))
  let failed = $state(false)
  $effect(() => {
    let active = true
    loadVariationBlock(char).then(found => { if (active) block = found }, () => { if (active) failed = true })
    return () => { active = false }
  })

  const entry = $derived(block?.chars[char])
  const forms = $derived(!entry ? [] : view === 'different' ? foldForms(entry.sequences) : entry.sequences.map(sequence => ({ sequence, others: /** @type {string[]} */ ([]) })))
  const bands = $derived(entry && view === 'collections' ? bandsOf(entry.sequences, index.collections) : [])
  const outline = (/** @type {number | null | undefined} */ at) => (at == null ? '' : block?.outlines[at] ?? '')
  const nameOf = (/** @type {string} */ code) => `VS${selectorNumber(code)}`

  /** The forms picked to compare, by selector; a third takes the place of the first. @type {string[]} */
  let picked = $state([])
  $effect(() => { void view; picked = [] })
  /** @type {HTMLElement | undefined} */
  let section = $state()
  function closePair() {
    picked = []
    section?.querySelector('button')?.focus()
  }
  /** @param {'font' | 'glyphwiki'} ground @param {number} number */
  const hue = (ground, number) => `var(--ui-color-chart-${(number * 5 + (ground === 'font' ? 6 : 0) - 5) % 12 + 1})`
  const OWN = 'own '
  /** @param {string} key */
  function pick(key) {
    const next = picked.includes(key) ? picked.filter(other => other !== key) : [...picked, key].slice(-2)
    // Forms of a font’s own sequences compare only with each other, in that font.
    picked = next.length === 2 && next[0].startsWith(OWN) !== next[1].startsWith(OWN) ? [key] : next
  }
  const pair = $derived.by(() => {
    if (picked.length < 2 || !entry) return null
    const held = picked.map(key => {
      if (key === PLAIN) return { name: t('variation.plain'), wiki: entry.plain, font: undefined }
      if (key.startsWith(OWN)) {
        const code = key.slice(OWN.length)
        return { name: nameOf(code), wiki: undefined, font: entry.own?.find(({ vs }) => vs === code)?.font }
      }
      const sequence = entry.sequences.find(({ vs }) => vs === key)
      return { name: nameOf(key), wiki: sequence?.wiki, font: sequence?.font }
    })
    const found = comparedOutlines(held[0], held[1])
    return found && { names: held.map(({ name }) => name), font: WITNESS_NAMES[found.witness], a: outline(found.a), b: outline(found.b) }
  })
  /** @type {HTMLElement | undefined} */
  let compare = $state()
  // On a narrow screen the comparison stands above the cards and does not follow them, so it is brought into view.
  $effect(() => {
    if (!pair || !compare || !matchMedia('(max-width: 720px)').matches) return
    compare.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  })
  /** @param {string} collection */
  const collectionName = collection => collection === 'Standardized' ? t('variation.standardized') : collection
</script>

{#snippet picture(/** @type {string} */ path)}
  <svg viewBox="0 0 1000 1000" aria-hidden="true"><path d={path} /></svg>
{/snippet}

{#snippet copyButton(/** @type {string} */ text, /** @type {string} */ name)}
  <button type="button" class="ui-button copy" data-variant="quiet" data-size="icon-sm" aria-label={`${t('common.copy')} ${char} ${name}`} title={t('common.copy')} onclick={() => copy(text, `${char} ${name}`)}>
    <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.5 5.5V3.2c0-.4.3-.7.7-.7h6.6c.4 0 .7.3.7.7v6.6c0 .4-.3.7-.7.7h-2.3M3.2 5.5h6.6c.4 0 .7.3.7.7v6.6c0 .4-.3.7-.7.7H3.2a.7.7 0 0 1-.7-.7V6.2c0-.4.3-.7.7-.7Z" /></svg>
  </button>
{/snippet}

{#snippet plainCard(/** @type {number | null} */ path)}
  <article class="form">
    <header><b>{t('variation.plain')}</b>{@render copyButton(char, t('variation.plain'))}</header>
    <button type="button" class="picture" disabled={path === null} aria-pressed={picked.includes(PLAIN)} aria-label={t('variation.pick', { name: t('variation.plain') })} onclick={() => pick(PLAIN)}>{#if path === null}<span class="missing">{t('variation.without')}</span>{:else}{@render picture(outline(path))}{/if}</button>
    <span class="origin">{path === null ? '' : 'GlyphWiki'}</span>
  </article>
{/snippet}

{#snippet card(/** @type {Sequence} */ sequence, /** @type {string[]} */ others)}
  {@const name = nameOf(sequence.vs)}
  {@const group = FOLDING.flatMap(ground => (sequence.same?.[ground] ?? []).slice(0, 1).map(number => hue(ground, number)))[0]}
  <article class="form" class:grouped={group} style:--group={group}>
    <header>
      <b>{name}</b><span class="ui-mono selector">{sequence.vs}</span>
      {@render copyButton(withSelector(char, sequence.vs), name)}
    </header>
    {#if others.length}<span class="others">= {others.map(nameOf).join(' ')}</span>{/if}
    <button type="button" class="picture" disabled={sequence.wiki == null && !sequence.font} aria-pressed={picked.includes(sequence.vs)} aria-label={t('variation.pick', { name })} onclick={() => pick(sequence.vs)}>
      {#if sequence.wiki == null}<span class="missing">{t('variation.without')}</span>{:else}{@render picture(outline(sequence.wiki))}{/if}
    </button>
    <span class="origin">{#if sequence.glyph}<a href={`https://glyphwiki.org/wiki/${sequence.glyph}`} target="_blank" rel="noopener noreferrer">GlyphWiki</a>{/if}</span>
    <div class="registered">
      {#if sequence.font}
        {@render picture(outline(sequence.font[1]))}
        <span>{WITNESS_NAMES[sequence.font[0]]}</span>
      {:else}
        <span>{t('variation.chart')}</span>
      {/if}
    </div>
    <ul class="in">
      {#each sequence.in as [collection, id] (`${collection} ${id}`)}<li><a href={chartUrl(index.ivd, index.collections[collection], id)} target="_blank" rel="noopener noreferrer" title={t('variation.registered')}>{collectionName(index.collections[collection])}</a> <span class="ui-mono">{id}</span></li>{/each}
    </ul>
    <div class="marks">
      {#each sequence.same?.font ?? [] as number (number)}<span class="mark same" style:--group={hue('font', number)}>{t('variation.same')}<b>{number}</b></span>{/each}
      {#each sequence.same?.glyphwiki ?? [] as number (number)}<span class="mark wiki" style:--group={hue('glyphwiki', number)}>{t('variation.sameWiki')}<b>{number}</b></span>{/each}
      {#each sequence.same?.description ?? [] as number (number)}<span class="mark weak">{t('variation.sameDescription')}<b>{number}</b></span>{/each}
      {#if sequence.in.length > 1}<span class="mark">{t('variation.shared')}</span>{/if}
      {#if sequence.plain}<span class="mark" title={sequence.plain.map(witness => WITNESS_NAMES[witness]).join(' · ')}>{t('variation.samePlain')}</span>{/if}
    </div>
  </article>
{/snippet}

<section class="char" bind:this={section} aria-labelledby={`${uid}-head`}>
  <h2 id={`${uid}-head`}>
    <button type="button" class="base ui-script" lang="und-Hani" onclick={() => choose(char)}>{char}</button>
    <span class="ui-mono code">U+{(char.codePointAt(0) ?? 0).toString(16).toUpperCase()}</span>
    <span class="tally">{row[1] ? t('variation.tally', { sequences: row[1], forms: row[2] > 1 ? t('variation.atMost', { count: row[2] }) : row[2] }) : t('variation.unregistered')}</span>
    {#if row[1]}
      <ul class="tallies" aria-label={t('variation.perCollection')}>
        {#each index.collections as collection, at (collection)}
          {#if row[3][at] || compared.includes(at)}<li class:compared={compared.includes(at)} class:none={!row[3][at]}><abbr title={collectionName(collection)}>{SHORT_NAMES[collection] ?? collectionName(collection)}</abbr> <b>{row[3][at]}</b></li>{/if}
        {/each}
      </ul>
    {/if}
  </h2>

  {#if pair}
    <div class="compare" bind:this={compare} role="group" aria-label={t('variation.compare')}>
      <svg class="over" viewBox="0 0 1000 1000" role="img" aria-label={`${char} ${pair.names.join(' / ')}`}>
        <clipPath id={`${uid}-clip`}><path d={pair.a} /></clipPath>
        <path class="a" d={pair.a} /><path class="b" d={pair.b} /><path class="both" d={pair.b} clip-path={`url(#${uid}-clip)`} />
      </svg>
      <ul>
        <li><i class="a"></i>{t('variation.only', { name: pair.names[0] })}</li>
        <li><i class="b"></i>{t('variation.only', { name: pair.names[1] })}</li>
        <li><i class="both"></i>{t('variation.common')}</li>
        <li class="font">{pair.a === pair.b ? t('variation.identical', { font: pair.font }) : pair.font}</li>
      </ul>
      <button type="button" class="ui-button" data-variant="quiet" data-size="sm" onclick={closePair}>{t('variation.close')}</button>
    </div>
  {/if}

  {#if entry}
    {#if bands.length}
      <div class="bands">
        {@render plainCard(entry.plain)}
        <div>
          {#each bands as band (band.collections[0].name)}
            <h3>{#each band.collections as { name, count } (name)}<span>{collectionName(name)} <b>{count}</b></span>{/each}</h3>
            <div class="forms">{#each band.sequences as sequence (sequence.vs)}{@render card(sequence, [])}{/each}</div>
          {/each}
        </div>
      </div>
    {:else}
      <div class="forms">
        {@render plainCard(entry.plain)}
        {#each forms as { sequence, others } (sequence.vs)}{@render card(sequence, others)}{/each}
      </div>
    {/if}
    {#if entry.own}
      <h3>{t('variation.ownFont', { font: index.fonts.map(({ name, version }) => `${name} ${version}`).join(' · ') })}</h3>
      <div class="forms">
        {#each entry.own as sequence (sequence.vs)}
          {@const name = nameOf(sequence.vs)}
          {@const label = `${WITNESS_NAMES[sequence.font[0]]} ${name}`}
          <article class="form own">
            <header><b>{name}</b><span class="ui-mono selector">{sequence.vs}</span>{@render copyButton(withSelector(char, sequence.vs), label)}</header>
            <button type="button" class="picture" aria-pressed={picked.includes(OWN + sequence.vs)} aria-label={t('variation.pick', { name: label })} onclick={() => pick(OWN + sequence.vs)}>{@render picture(outline(sequence.font[1]))}</button>
            <span class="origin">{WITNESS_NAMES[sequence.font[0]]}</span>
            <div class="marks">
              <span class="mark weak">{sequence.registered ? t('variation.ownRegistered') : t('variation.unregistered')}</span>
              {#if sequence.plain}<span class="mark">{t('variation.samePlain')}</span>{/if}
            </div>
          </article>
        {/each}
      </div>
    {/if}
  {:else if failed}
    <p class="ui-hint">{t('variation.unavailable')}</p>
  {:else}
    <div class="forms" aria-hidden="true">{#each { length: Math.min(row[1] + 1, 24) } as _, at (at)}<div class="form wait"></div>{/each}</div>
  {/if}
</section>

<style>
  .char{--gap:var(--ui-space-sm);margin-block-start:var(--ui-space-lg)}
  h2{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 var(--ui-space-sm);margin:0 0 var(--ui-space-sm);font-size:var(--ui-text-sm);font-weight:400;color:var(--ui-color-ink-muted)}
  .base{padding:0;border:0;background:none;color:var(--ui-color-ink);font-size:30px;line-height:1.2;cursor:pointer}
  .base:hover{color:var(--ui-color-accent-ink)}
  .tallies{display:flex;flex-wrap:wrap;gap:4px;margin:0;padding:0;list-style:none}
  .tallies li{padding:1px 6px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);font-size:var(--ui-text-xs);line-height:1.5;color:var(--ui-color-ink-soft);white-space:nowrap}
  .tallies abbr{text-decoration:none}
  .tallies b{margin-inline-start:2px;color:var(--ui-color-ink);font-variant-numeric:tabular-nums}
  .tallies .compared{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft)}
  .tallies .none{border-style:dashed}
  .forms{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(8.5rem,calc(50% - var(--gap))),1fr));gap:var(--gap)}
  .form{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:4px;min-inline-size:0;padding:var(--ui-space-xs) var(--ui-space-sm) var(--ui-space-sm);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .form.grouped{border-color:var(--group);box-shadow:inset 0 3px 0 var(--group)}
  h3{margin:var(--ui-space-md) 0 var(--ui-space-sm);font-size:var(--ui-text-sm);font-weight:600;color:var(--ui-color-ink-soft)}
  .bands{display:grid;grid-template-columns:8.5rem minmax(0,1fr);align-items:start;gap:var(--gap) var(--ui-space-md)}
  .bands h3{display:flex;flex-wrap:wrap;gap:0 var(--ui-space-md)}
  .bands h3:first-child{margin-block-start:0}
  .bands h3 span{white-space:nowrap}
  .bands h3 b{margin-inline-start:2px;color:var(--ui-color-ink);font-variant-numeric:tabular-nums}
  @media (max-width:720px){.bands{grid-template-columns:minmax(0,1fr)}.bands > .form{inline-size:7.5rem}}
  .form.own{border-style:dashed;border-color:var(--ui-color-border-strong)}
  .form.wait{min-block-size:17rem;background:var(--ui-color-surface-sunken);border-color:transparent}
  header{display:flex;align-items:center;gap:var(--ui-space-xs);min-block-size:28px}
  header b{color:var(--ui-color-ink);font-size:var(--ui-text-sm)}
  .selector{color:var(--ui-color-ink-muted)}
  .others{min-inline-size:0;overflow-wrap:anywhere}
  .copy{margin-inline-start:auto;flex:none}
  .copy svg{inline-size:16px;block-size:16px;fill:none;stroke:currentColor;stroke-width:1.2;stroke-linejoin:round}
  .picture{display:block;padding:4px;border:1px solid transparent;border-radius:var(--ui-radius-sm);background:none;color:var(--ui-color-ink);cursor:pointer}
  .picture:hover:not(:disabled){background:var(--ui-color-surface-hover)}
  .picture[aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft)}
  .picture:disabled{cursor:default}
  .picture svg,.missing{display:block;inline-size:100%;max-inline-size:9rem;margin-inline:auto;aspect-ratio:1}
  .form svg path{fill:currentColor}
  .form .copy svg path{fill:none}
  .missing{display:grid;place-items:center;color:var(--ui-color-ink-muted)}
  .origin{color:var(--ui-color-ink-muted)}
  .registered{display:flex;align-items:center;gap:var(--ui-space-xs);min-block-size:48px;padding-block-start:4px;border-block-start:1px solid var(--ui-color-border);line-height:1.35}
  .registered svg{flex:none;inline-size:44px;block-size:44px;color:var(--ui-color-ink)}
  .in{margin:0;padding:0;list-style:none;overflow-wrap:anywhere}
  .marks{display:flex;flex-wrap:wrap;gap:4px}
  .mark{padding:1px 5px;border:1px solid var(--ui-color-border-strong);border-radius:var(--ui-radius-sm);line-height:1.4;white-space:nowrap}
  .mark b{margin-inline-start:4px}
  .mark.same{background:var(--group);border-color:var(--group);color:var(--ui-color-surface);font-weight:600}
  .mark.wiki{border-color:var(--group);color:var(--group)}
  .mark.weak{border-style:dashed}
  .compare{position:sticky;inset-block-start:0;z-index:2;display:flex;align-items:center;gap:var(--ui-space-md);margin-block-end:var(--gap);padding:var(--ui-space-sm);border:1px solid var(--ui-color-border-strong);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);font-size:var(--ui-text-sm)}
  @media (max-width:720px){.compare{position:static;scroll-margin-block-start:var(--ui-space-sm)}}
  .over{flex:none;inline-size:clamp(7.5rem,24vw,15rem);block-size:auto;aspect-ratio:1}
  .compare ul{flex:1;min-inline-size:0;margin:0;padding:0;list-style:none;line-height:1.7}
  .compare i{display:inline-block;inline-size:.8em;block-size:.8em;margin-inline-end:.4em;border-radius:2px}
  .compare .font{color:var(--ui-color-ink-muted)}
  .compare .ui-button{align-self:start}
  .a{--c:light-dark(#d1331f,#ff8468)}.b{--c:light-dark(#1769c2,#62b0ff)}.both{--c:light-dark(#9aa7b5,#64758a)}
  path.a,path.b,path.both{fill:var(--c)}
  i.a,i.b,i.both{background:var(--c)}
</style>
