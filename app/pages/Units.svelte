<script>
  import { onMount } from 'svelte'
  import rawData from '../../data/units.json' with { type: 'json' }
  import RccGlyph from '../ui/RccGlyph.svelte'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { loadRccDataset } from '../lib/rcc-data.js'
  import { choose } from '../lib/ui.svelte.js'
  import { COMPARED, alignedRows, cellsOf, comparedRows, countElsewhereMetrology, kanaRows, notesOf, powerOf, sectionsOf, signOf, tagOf, unitStep } from '../../src/units.js'

  /** @typedef {import('../../src/units.js').UnitCell} UnitCell */
  /** @typedef {import('../../src/units.js').Label} Label */
  const dataset = /** @type {import('../../src/units.js').UnitDataset} */ (rawData)
  /** Stored drawings by sequence; null until they load. @type {Record<string, string> | null} */
  let drawings = $state.raw(null)
  import('../lib/unit-glyphs.json').then(file => { drawings = file.default }, () => { drawings = {} })
  let elsewhereCount = $state(dataset.elsewhereCount)
  onMount(() => {
    let alive = true
    loadRccDataset().then(
      rcc => { if (alive) elsewhereCount = countElsewhereMetrology(dataset, rcc.entries) },
      () => {},
    )
    return () => { alive = false }
  })

  const VIEWS = /** @type {const} */ (['proposer', 'compare', 'readings'])
  /** @type {typeof VIEWS[number]} */
  let view = $state('proposer')
  /** @type {Record<string, HTMLButtonElement | undefined>} */
  const tabs = $state({})

  const total = new Set(cellsOf(dataset).map(signOf)).size
  const quantities = /** @type {(keyof typeof COMPARED)[]} */ (Object.keys(COMPARED))
  const sources = new Map(dataset.sources.map(source => [source.id, source]))
  const lists = dataset.proposers.flatMap(({ parts }) => parts)
  const sections = sectionsOf(dataset)
  const byPart = new Map(dataset.proposers.flatMap(proposer => proposer.parts.map(part => [part.id, proposer])))
  const metric = lists.find(({ id }) => id === 'cn-1932')
  const other = lists.find(({ id }) => id === 'cn-1932-other')
  const toned = lists.find(({ id }) => id === 'cn-7th')
  const kana = quantities.map(quantity => ({ quantity, ...kanaRows(dataset, quantity) })).filter(({ rows }) => rows.length > 0)
  const LANDS = /** @type {const} */ (['jp', 'cn'])
  const TONES = /** @type {const} */ (['departing', 'level-or-rising'])

  const zh = $derived(i18n.locale === 'en' ? 'en' : 'zh')
  const textLang = $derived(zh === 'en' ? 'en' : 'zh-Hant')
  const bracketed = (/** @type {string} */ text) => i18n.locale === 'en' || i18n.locale === 'ko' ? ` (${text})` : `（${text}）`
  const label = (/** @type {Label} */ text) => text[zh]
  const comma = $derived(zh === 'en' ? ', ' : '、')
  const wide = $derived(i18n.locale.startsWith('zh') || i18n.locale === 'ja')
  const colon = $derived(wide ? '：' : ': ')
  /** Labels in their order, each once. @param {Label[]} labels */
  const listed = labels => [...new Set(labels.map(label))].join(comma)
  /** @typedef {import('../../src/units.js').ListOfProposer} ListOfProposer */
  /** @typedef {import('../../src/units.js').JoinedRow} JoinedRow */
  /** @typedef {import('../../src/units.js').Card} Card */
  /** @param {ListOfProposer[]} lists @param {import('../../src/units.js').UnitList} part */
  const tag = (lists, part) => { const list = lists.find(item => item.part === part); return !list ? '' : part.mark ? bracketed(label(part.mark)).trim() : label(tagOf(list.proposer, part)) }

  /** @param {KeyboardEvent} event @param {number} index */
  function onTabKeydown(event, index) {
    const next = event.key === 'ArrowRight' ? (index + 1) % VIEWS.length
      : event.key === 'ArrowLeft' ? (index - 1 + VIEWS.length) % VIEWS.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? VIEWS.length - 1 : -1
    if (next < 0) return
    event.preventDefault()
    view = VIEWS[next]
    tabs[view]?.focus()
  }
</script>

{#snippet drawn(/** @type {string} */ sign, /** @type {string} */ unit, /** @type {'ja' | 'zh-Hant'} */ lang, small = false)}
  {#if [...sign].length === 1}
    <button type="button" class="sign" class:small {lang} aria-label={`${sign} ${unit}`} onclick={() => choose(sign)}>{sign}</button>
  {:else}
    <a class="sign drawn" class:small href={`https://ids.mkpo.li/${encodeURIComponent(sign)}`} target="_blank" rel="noopener noreferrer" title={sign} aria-label={`${sign} ${unit}`}>
      <RccGlyph ids={sign} path={drawings && (drawings[sign] ?? '')} size="sm" />
    </a>
  {/if}
{/snippet}

{#snippet signs(/** @type {UnitCell} */ cell, /** @type {'jp' | 'cn'} */ land)}
  {@const lang = land === 'jp' ? 'ja' : 'zh-Hant'}
  <span class="signs">
    {@render drawn(signOf(cell), cell.unit, lang)}
    {#if cell.variant}{@render drawn(cell.variant, cell.unit, lang, true)}{/if}
    {#if cell.unsure || cell.unclear || cell.deduced}
      {@const note = t(cell.unsure ? 'units.unsure' : cell.unclear ? 'units.unclear' : 'units.deduced')}
      <span class="mark" role="img" aria-label={note} title={note}>{cell.unsure ? '？' : cell.unclear ? '†' : '*'}</span>
    {/if}
  </span>
{/snippet}

{#snippet joined(/** @type {import('../../src/units.js').JoinedRow['cells'][number]} */ { forms }, /** @type {ListOfProposer[]} */ lists)}
  {@const land = lists[0].proposer.land}
  {#if lists.length === 1}
    {@render signs(forms[0].cell, land)}
  {:else}
    <span class="forms">
      {#each forms as form (signOf(form.cell))}
        <span class="form">
          {@render signs({ ...form.cell, unsure: false }, land)}
          {#if form.lists.length < lists.length || form.unsure.length}
            <span class="tags" lang={textLang}>{#each form.lists as part, index (part.id)}{index ? ' ' : ''}<span>{tag(lists, part)}{#if form.unsure.includes(part)}<span role="img" lang={i18n.locale} aria-label={t('units.unsure')} title={t('units.unsure')}>？</span>{/if}</span>{/each}</span>
          {/if}
        </span>
      {/each}
    </span>
  {/if}
{/snippet}

{#snippet heading(/** @type {JoinedRow} */ row, /** @type {Card} */ card)}
  {t(`units.quantity.${row.quantity}`)}{#each row.lists as { part } (part.id)}
    {@const page = part.rows.find(item => item.quantity === row.quantity)?.page}
    {#if page || card.lists.length > 1}{' '}<small>{#if card.lists.length > 1}<span lang={textLang}>{tag(card.lists, part)}</span>{page ? part.mark ? bracketed('').startsWith(' ') ? ' ' : '' : comma : ''}{/if}{#if page}{t(page.includes('–') ? 'units.pages' : 'units.page', { page })}{/if}</small>{/if}{/each}
{/snippet}

{#snippet signOfUnit(/** @type {JoinedRow['cells'][number]} */ { unit, forms }, /** @type {JoinedRow} */ row, /** @type {Card} */ card)}
  {@const cell = forms[0].cell}
  <span class="cell">
    {@render joined({ unit, forms }, row.lists)}
    <span class="unit">{unit}</span>
    {#if cell.name}<span class="note" lang={card.lists[0].part.nameLang ?? 'zh-Hant'}>{cell.name}</span>{/if}
    {#if cell.meaning}<span class="note" lang={textLang}>{label(cell.meaning)}</span>{/if}
    {#each cell.values ?? [] as value (value)}<span class="note">{value}</span>{/each}
  </span>
{/snippet}

{#snippet notes(/** @type {Parameters<typeof notesOf>[0]} */ shown, named = false)}
  {@const found = notesOf(shown)}
  {#if found.deduced}<p class="source">* {t('units.deduced')}</p>{/if}
  {#if found.unsure}<p class="source">？ {t('units.unsure')}</p>{/if}
  {#if found.unclear}<p class="source">† {t('units.unclear')}</p>{/if}
  {#each found.variants as part (part.id)}
    <p class="source" lang={textLang}>{#if named}{label(byPart.get(part.id)?.by ?? { zh: '', en: '' })}{textLang === 'en' ? ': ' : '：'}{/if}{part.variantNote && label(part.variantNote)}</p>
  {/each}
{/snippet}

{#snippet source(/** @type {string} */ id)}
  {@const item = sources.get(id)}
  {#if item?.url}<a href={item.url} lang="zh-Hant" title={item.label} target="_blank" rel="noopener noreferrer">{item.short}</a>
  {:else if item}<span lang="zh-Hant" title={item.label}>{item.short}</span>{/if}
{/snippet}

<div class="units-page">
  <header>
    <div class="title-row">
      <h1>{t('units.title')}</h1>
      <span class="ui-count">{total}</span>
    </div>
    <div class="tablist" role="tablist" aria-label={t('units.view')}>
      {#each VIEWS as id, index (id)}
        <button
          bind:this={tabs[id]}
          type="button"
          role="tab"
          id={`units-tab-${id}`}
          aria-controls="units-panel"
          aria-selected={view === id}
          tabindex={view === id ? 0 : -1}
          onclick={() => { view = id }}
          onkeydown={event => onTabKeydown(event, index)}
        >{t(`units.view.${id}`)}</button>
      {/each}
    </div>
  </header>

  <div id="units-panel" class="panel" role="tabpanel" aria-labelledby={`units-tab-${view}`}>
    {#if view === 'proposer'}
      {#each LANDS as land (land)}
        <h2 class="land">{t(`units.land.${land}`)}</h2>
        {#each sections.filter(section => section.land === land) as section (section.id)}
          <section>
            <h3>{#each section.proposers as proposer, index (proposer.id)}{index ? comma : ''}<span lang={textLang}>{label(proposer.by)}</span> <small lang={textLang}>{label(proposer.when)}</small>{/each}</h3>
            {#each section.cards as card (card.id)}
              {@const { columns, aligned, others } = alignedRows(card.rows)}
              <div class="card">
                {#each card.lists as { part } (part.id)}
                  {#if part.title}<h4 lang={textLang}>{label(part.title)}{#if part.when} <small>{label(part.when)}</small>{/if}</h4>{/if}
                {/each}
                {#if columns.length}
                  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
                  <div class="scroll" tabindex="0" role="region" aria-label={listed(card.lists.map(({ proposer, part }) => part.title ?? proposer.by))}>
                    <table class="powers">
                      <thead><tr><td></td>{#each columns as column (column)}<th scope="col">{powerOf(column)}</th>{/each}</tr></thead>
                      <tbody>
                        {#each aligned as { row, cells } (row.quantity)}
                          <tr>
                            <th scope="row">{@render heading(row, card)}</th>
                            {#each cells as cell, index (index)}<td>{#if cell}{@render signOfUnit(cell, row, card)}{/if}</td>{/each}
                          </tr>
                        {/each}
                      </tbody>
                    </table>
                  </div>
                {/if}
                {#if others.length}
                  <dl class="listed" class:after={columns.length > 0}>
                    {#each others as row (row.quantity)}
                      <div class="row">
                        <dt>{@render heading(row, card)}</dt>
                        <dd>{#each row.cells as cell, index (cell.unit)}{@const step = index > 0 ? unitStep(row.cells[index - 1].unit, cell.unit, row.quantity) : undefined}{#if step}<span class="linked"><span class="step" title={step.equation}><span class="factor" aria-hidden="true">{step.label}</span><span class="sr-only">{step.equation}</span><span class="line" aria-hidden="true"></span></span>{@render signOfUnit(cell, row, card)}</span>{:else}{@render signOfUnit(cell, row, card)}{/if}{/each}</dd>
                      </div>
                    {/each}
                  </dl>
                {/if}
              </div>
              {@render notes(card.lists.map(({ part }) => ({ part, cells: part.rows.flatMap(row => row.cells) })))}
            {/each}
            <p class="source">{#each section.proposers as proposer, index (proposer.id)}{index ? comma : ''}{@render source(proposer.source)}{/each}</p>
          </section>
        {/each}
      {/each}
      <p class="source"><a href="https://rare.glyphatlas.org/?tag=metrology" target="_blank" rel="noopener noreferrer">{t('units.elsewhere', { count: elsewhereCount })}</a></p>
    {:else if view === 'compare'}
      {#each quantities as quantity (quantity)}
        {@const rows = comparedRows(dataset, quantity)}
        <section>
          <h2>{t(`units.quantity.${quantity}`)}</h2>
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="card scroll" tabindex="0" role="region" aria-label={t(`units.quantity.${quantity}`)}>
            <table class="compare" class:wide={COMPARED[quantity].length > 7} style:--columns={COMPARED[quantity].length}>
              <thead><tr><td></td>{#each COMPARED[quantity] as unit (unit)}<th scope="col">{unit}</th>{/each}</tr></thead>
              <tbody>
                {#each rows as { id, land, lists, columns } (id)}
                  {@const marks = lists.flatMap(({ part }) => part.mark ? [part.mark] : [])}
                  <tr data-land={land}>
                    <th scope="row" lang={textLang}>{listed(lists.map(({ proposer }) => proposer.by))}{#if marks.length}{bracketed(listed(marks))}{/if}<small><span lang={i18n.locale}>{t(`units.land.${land}`)}</span> {listed(lists.map(({ proposer, part }) => part.when ?? proposer.when))}</small></th>
                    {#each columns as cell, index (index)}
                      <td>{#if cell}{@render joined(cell, lists)}{:else}<span class="none" role="img" lang={i18n.locale} aria-label={t('units.absent')} title={t('units.absent')}>—</span>{/if}</td>
                    {/each}
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
          {@render notes(rows.flatMap(({ lists, columns }) => lists.map(({ part }) => ({ part, cells: columns.flatMap(cell => cell?.forms.filter(form => form.lists.includes(part)).map(form => ({ ...form.cell, unsure: form.unsure.includes(part) })) ?? []) }))), true)}
        </section>
      {/each}
    {:else}
      <h2 class="land">{t('units.land.jp')}</h2>
      {#each kana as { quantity, rows } (quantity)}
        <section>
          <h3>{t(`units.quantity.${quantity}`)}</h3>
          <div class="card">
            <table class="readings">
              <thead><tr><th scope="col">{t('units.sign')}</th><th scope="col">{t('units.unit')}</th><th scope="col">{t('units.reading')}</th><th scope="col">{t('units.book')}</th></tr></thead>
              <tbody>
                {#each rows as { key, cell, books: having } (key)}
                  <tr>
                    <th scope="row">{@render signs({ ...cell, unsure: false }, 'jp')}</th>
                    <td>{cell.unit}</td>
                    <td><span lang="ja">{cell.corrected ?? cell.readings?.[0]}</span>{#if cell.corrected}<small class="below">{t('units.misprint')}{colon}<span lang="ja">{cell.readings?.[0]}</span></small>{/if}{#if cell.blotted}<small class="below">{t('units.blotted')}</small>{/if}</td>
                    <td>{having.map(book => label(book.when)).join(wide ? '、' : ', ')}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>
      {/each}
      <p class="source">{#each kana[0].books as book, index (book.id)}{index ? comma : ''}{@render source(book.source)}{/each}</p>
      <h2 class="land">{t('units.land.cn')}</h2>
      {#each [...(metric?.rows ?? []), { quantity: 'other', cells: other?.rows.flatMap(row => row.cells) ?? [] }] as row (row.quantity)}
        <section>
          <h3>{row.quantity === 'other' ? t('units.other') : t(`units.quantity.${row.quantity}`)}</h3>
          <div class="card">
            <table class="readings">
              <thead><tr><th scope="col">{t('units.sign')}</th><th scope="col">{t('units.unit')}</th><th scope="col">{t('units.original')}</th><th scope="col">{t('units.adopted')}</th></tr></thead>
              <tbody>
                {#each row.cells as cell (cell.unit)}
                  <tr>
                    <th scope="row">{@render signs(cell, 'cn')}</th>
                    <td>{cell.unit}</td>
                    <td lang="zh-Hant">{#if cell.readings?.[0]}{cell.readings[0]}{:else}<span class="none" role="img" lang={i18n.locale} aria-label={t('units.absent')} title={t('units.absent')}>—</span>{/if}</td>
                    <td lang="zh-Hant">{#if cell.readings?.[1]}{cell.readings[1]}<small>{cell.name}</small>{:else}<span class="none" role="img" lang={i18n.locale} aria-label={t('units.absent')} title={t('units.absent')}>—</span>{/if}</td>
                  </tr>
                {/each}
              </tbody>
            </table>
          </div>
        </section>
      {/each}
      {#if metric}{@render notes([{ part: metric, cells: [metric, other].flatMap(part => part?.rows.flatMap(row => row.cells) ?? []) }])}{/if}
      <p class="source">{@render source('zihui')}</p>
      <section>
        <h3 lang={textLang}>{toned?.title && label(toned.title)}</h3>
        <div class="card">
          <dl>
            {#each TONES as tone (tone)}
              <div class="row">
                <dt>{t(`units.tone.${tone}`)}</dt>
                <dd>{#each toned?.rows.flatMap(row => row.cells).filter(cell => cell.tone === tone) ?? [] as cell (cell.unit)}<span class="cell">{@render signs(cell, 'cn')}<span class="unit">{cell.unit}</span></span>{/each}</dd>
              </div>
            {/each}
          </dl>
        </div>
        <p class="source">{@render source('wu')}</p>
      </section>
    {/if}
  </div>

  <details>
    <summary class="ui-label">{t('units.sources')} ({dataset.sources.length})</summary>
    <ul>
      {#each dataset.sources as item (item.id)}
        <li>{#if item.modern}{t('units.modern')}{colon}{/if}{#if item.url}<a href={item.url} lang={item.modern ? 'en' : 'zh-Hant'} target="_blank" rel="noopener noreferrer">{item.label}</a>{:else}<span lang="zh-Hant">{item.label}</span>{/if}</li>
      {/each}
    </ul>
  </details>
</div>

<style>
  .units-page { max-width: 1120px; margin: 0 auto; padding: 24px 24px 48px; display: grid; gap: 24px; min-width: 0; }
  .panel, section { display: grid; gap: 12px; min-width: 0; }
  .panel { gap: 24px; }
  .title-row { display: flex; align-items: baseline; gap: 12px; }
  .title-row .ui-count { margin-inline-start: auto; }
  h1, h2, h3, h4, p, dl, dd { margin: 0; }
  h1 { font-size: var(--ui-text-xl); font-weight: 600; }
  h2 { font-size: 1.125rem; font-weight: 600; }
  h2.land { padding-block-end: 6px; font-size: 1.25rem; border-block-end: 2px solid var(--ui-color-accent); }
  h3 { font-size: 1.05rem; font-weight: 600; }
  h4 { font-size: var(--ui-text-sm); font-weight: 600; margin-block-end: 6px; }
  h4 small { margin-inline-start: 6px; }
  small { font-size: var(--ui-text-xs); font-weight: 400; color: var(--ui-color-ink-muted); }

  .tablist { display: flex; gap: 2px; margin-block-start: 12px; overflow-x: auto; border-block-end: 1px solid var(--ui-color-border); scrollbar-width: none; }
  .tablist button { flex: none; padding: 8px 12px; border: 0; border-block-end: 3px solid transparent; background: transparent; color: var(--ui-color-ink-muted); font: inherit; font-size: var(--ui-text-sm); cursor: pointer; }
  .tablist button:hover { color: var(--ui-color-ink); }
  .tablist button[aria-selected='true'] { color: var(--ui-color-accent); border-color: var(--ui-color-accent); }
  .tablist button:focus-visible { outline: 2px solid var(--ui-color-accent); outline-offset: -2px; }

  .card { padding: 12px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); min-width: 0; }
  .card:has(> table) { padding: 0; overflow: hidden; }
  .scroll, .card.scroll { overflow-x: auto; scrollbar-width: thin; scrollbar-color: var(--ui-color-border) transparent; }
  .row { display: grid; grid-template-columns: var(--row-label, 6.5rem) minmax(0, 1fr); gap: 8px; padding-block: 8px; }
  .row + .row { border-block-start: 1px solid var(--ui-color-border); }
  dt { font-size: var(--ui-text-sm); font-weight: 600; }
  dt small { display: block; }
  dd { display: flex; flex-wrap: wrap; gap: 10px 6px; }
  .cell { display: grid; justify-items: center; align-content: start; min-inline-size: 3.25rem; text-align: center; }
  .linked { display: inline-flex; align-items: start; gap: 6px; }
  .step { display: inline-grid; justify-items: center; align-content: start; gap: 3px; padding-block-start: 0.45rem; min-inline-size: 2.1rem; color: var(--ui-color-ink-muted); }
  .step .factor { font-size: 0.6875rem; line-height: 1; white-space: nowrap; }
  .step .line { inline-size: 100%; block-size: 1px; background: var(--ui-color-border-strong, var(--ui-color-ink-muted)); opacity: 0.65; }
  .sr-only { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .unit, .note { font-size: var(--ui-text-xs); line-height: 1.35; color: var(--ui-color-ink-muted); }

  .powers { inline-size: auto; }
  .powers thead :is(th, td) { padding: 4px 0; background: transparent; text-align: center; font-weight: 400; }
  .powers tbody :is(th, td) { padding: 8px 0; vertical-align: top; }
  .powers :is(thead td, tbody th) { position: sticky; inset-inline-start: 0; z-index: 1; background: var(--ui-color-surface); }
  .powers tbody th { min-inline-size: 5.5rem; max-inline-size: 6rem; padding-inline-end: 8px; font-weight: 600; }
  .powers tbody th small { display: block; word-break: keep-all; overflow-wrap: anywhere; }
  .powers .cell { min-inline-size: 2.7rem; margin-inline: auto; }
  .powers .forms { flex-direction: column; }
  .powers .tags { max-inline-size: 2.7rem; }
  .powers .signs { position: relative; flex-direction: column; }
  .powers .signs .mark { position: absolute; inset-block-start: -4px; inset-inline-end: -2px; }
  .powers .sign.small { inline-size: 1.5rem; block-size: 1.5rem; font-size: 1.1rem; }
  dl.listed { --row-label: 5.5rem; }
  dl.after { border-block-start: 1px solid var(--ui-color-border); }

  .signs { display: inline-flex; align-items: center; justify-content: center; }
  .signs .mark { align-self: start; font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); cursor: help; }
  .forms { display: inline-flex; justify-content: center; gap: 2px 6px; }
  .form { display: grid; justify-items: center; align-content: start; }
  .tags { text-align: center; white-space: normal; font-size: 0.6875rem; line-height: 1.25; color: var(--ui-color-ink-muted); }
  .tags > span { display: inline-block; white-space: nowrap; }
  .compare .forms { flex-direction: column; }
  .sign { display: grid; place-items: center; inline-size: 2.4rem; block-size: 2.4rem; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--ui-color-ink); font-family: var(--ui-font-script); font-size: 2rem; line-height: 1; cursor: pointer; text-decoration: none; }
  .sign.drawn :global(.rcc-glyph) { color: inherit; }
  .sign.small { inline-size: 1.6rem; block-size: 1.6rem; font-size: 1.3rem; color: var(--ui-color-ink-muted); }
  .sign.drawn :global(svg) { inline-size: 1em; block-size: 1em; translate: 0 2px; }
  .sign:hover { color: var(--ui-color-accent); background: color-mix(in srgb, var(--ui-color-accent) 8%, transparent); }
  .sign:focus-visible { outline: 2px solid var(--ui-color-accent); outline-offset: 1px; }

  table { inline-size: 100%; border-collapse: separate; border-spacing: 0; }
  thead th, thead td { padding: 8px; background: var(--ui-color-canvas); font-size: var(--ui-text-xs); font-weight: 600; color: var(--ui-color-ink-muted); text-align: start; }
  tbody th, tbody td { padding: 6px 8px; border-block-start: 1px solid var(--ui-color-border); font-size: var(--ui-text-sm); font-weight: 400; text-align: start; }
  .compare { table-layout: fixed; min-inline-size: calc(11rem + var(--columns) * 4.3rem); }
  .compare thead td { position: sticky; inset-inline-start: 0; z-index: 1; inline-size: 11rem; }
  .compare td, .compare thead th { padding-inline: 2px; text-align: center; white-space: nowrap; }
  .compare.wide { min-inline-size: calc(11rem + var(--columns) * 3.45rem); }
  .compare.wide .sign { inline-size: 2.1rem; }
  .compare.wide .sign.small { inline-size: 1.1rem; font-size: 1.1rem; }
  .compare tbody th { position: sticky; inset-inline-start: 0; z-index: 1; inline-size: 11rem; background: var(--ui-color-surface); line-height: 1.35; }
  .compare tbody th small { display: block; }
  .compare tr[data-land='jp']:has(+ tr[data-land='cn']) > * { border-block-end: 2px solid var(--ui-color-accent); }
  .readings { table-layout: fixed; }
  .readings :is(th, td):first-child { inline-size: 18%; }
  .readings :is(th, td):nth-child(2) { inline-size: 18%; }
  .readings .signs { flex-wrap: wrap; justify-content: start; }
  .readings td small { margin-inline-start: 8px; }
  .readings td .below { display: block; margin: 0; }
  .none { color: var(--ui-color-ink-muted); }
  .source { font-size: var(--ui-text-xs); line-height: 1.5; color: var(--ui-color-ink-muted); }
  .source a { color: var(--ui-color-accent); }
  details ul { margin: 8px 0 0; padding-inline-start: 1.2em; font-size: var(--ui-text-sm); line-height: 1.6; }

  @media (max-width: 760px) {
    .units-page { padding: 16px 12px 32px; }
    .row { grid-template-columns: minmax(0, 1fr); gap: 4px; }
    dt small { display: inline; margin-inline-start: 4px; }
    .powers tbody th { min-inline-size: 3.75rem; max-inline-size: 4.25rem; padding-inline-end: 4px; }
    .powers .cell { min-inline-size: 2.3rem; }
    .compare .sign, .powers .sign:not(.small) { inline-size: 1.9rem; block-size: 1.9rem; font-size: 1.6rem; }
    .compare { min-inline-size: calc(6.25rem + var(--columns) * 2.2rem); }
    .compare .sign.small, .compare.wide .sign.small { inline-size: 1.5rem; block-size: 1.5rem; font-size: 1.1rem; }
    .compare .signs { position: relative; flex-direction: column; }
    .compare .signs .mark { position: absolute; inset-block-start: -4px; inset-inline-end: -2px; }
    .compare thead td { inline-size: 6.25rem; }
    .compare tbody th { inline-size: 6.25rem; font-size: var(--ui-text-xs); }
    .compare.wide { min-inline-size: calc(6.25rem + var(--columns) * 2.95rem); }
    .readings :is(th, td) { padding-inline: 4px; overflow-wrap: anywhere; }
    .readings :is(th, td):first-child { inline-size: 14%; }
    .readings :is(th, td):nth-child(2) { inline-size: 15%; }
    .readings tbody td { font-size: 0.72rem; }
    .readings td small { display: block; margin: 0; }
  }
</style>
