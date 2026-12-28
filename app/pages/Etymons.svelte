<script>
  // The Han etymon (本字) a source names for a word written in Chữ Nôm or Sawndip.
  import { t } from '../lib/i18n.svelte.js'
  import { follow, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { etymonFilters, etymonQuery, findEtymons, loadEtymons, onlyProposed, PROPOSAL_SOURCES, wiktionaryUrl, woldUrl } from '../lib/etymons.js'

  /** @typedef {import('../lib/etymons.js').EtymonEntry} EtymonEntry */
  const PAGE = 60
  const LANGS = /** @type {const} */ ([['vi', 'series.nom'], ['za', 'series.zhuang']])
  const AGES = /** @type {Record<string, string>} */ ({
    'Han Dynasty': 'etymons.age.han',
    'Tang Dynasty': 'etymons.age.tang',
    'Post-Tang Dynasty': 'etymons.age.postTang',
  })

  let rows = $state.raw(/** @type {EtymonEntry[] | null} */ (null))
  let failed = $state(false)
  let limit = $state(PAGE)
  /** The row whose Wiktionary section is shown. */
  let quoted = $state.raw(/** @type {EtymonEntry | null} */ (null))
  function load() {
    failed = false
    loadEtymons().then(list => { rows = list }).catch(() => { failed = true })
  }
  load()

  const filters = $derived(etymonFilters(route.q))
  const matches = $derived(findEtymons(rows ?? [], { ...filters, lang: '' }))
  const list = $derived(filters.lang ? matches.filter(row => row.lang === filters.lang) : matches)
  const shown = $derived(list.slice(0, limit))
  $effect(() => { void loadGlyphs(shown.flatMap(row => [...row.chars, row.etymon])) })

  // A new search, typed or reached through the history, starts from a closed first page.
  $effect.pre(() => { void route.q; limit = PAGE; quoted = null })

  /** @param {Partial<typeof filters>} change */
  function update(change) {
    setQuery(etymonQuery({ ...filters, ...change }), { push: change.text === undefined })
  }
</script>

{#snippet glyph(/** @type {string} */ char, /** @type {boolean} */ main, /** @type {boolean} */ proposed = false)}
  <a class="glyph" class:main class:proposed lang="und-Hani" href={link('etymons', { q: route.q, c: char })}
    aria-current={route.c === char ? 'true' : undefined} onclick={event => follow(event, () => choose(char))}>{char}</a>
{/snippet}

{#snippet note(/** @type {string} */ id, /** @type {string} */ label, /** @type {string} */ text, /** @type {boolean} */ tag)}
  <button type="button" class="note" class:ui-tag={tag} popovertarget={id}>{label}</button><span {id} class="tip" popover="auto">{text}</span>
{/snippet}

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('etymons.title')}</h1>
    <p class="ui-page-intro">{t('etymons.intro')}</p>
  </header>

  <div class="controls">
    <input class="ui-input" type="search" data-primary spellcheck="false" autocomplete="off" autocapitalize="off"
      aria-label={t('etymons.search')} placeholder={t('etymons.search')} value={filters.text}
      oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) update({ text: event.currentTarget.value }) }}
      oncompositionend={event => update({ text: event.currentTarget.value })} />
    <div class="ui-chip-row" role="group" aria-label={t('etymons.script')}>
      <button type="button" class="ui-chip" aria-pressed={!filters.lang} onclick={() => update({ lang: '' })}>{t('roles.all')}<span class="ui-count">{rows ? matches.length : '…'}</span></button>
      {#each LANGS as [lang, label] (lang)}
        <button type="button" class="ui-chip" aria-pressed={filters.lang === lang} onclick={() => update({ lang })}>{t(label)}<span class="ui-count">{rows ? matches.filter(row => row.lang === lang).length : '…'}</span></button>
      {/each}
    </div>
  </div>

  {#if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {:else if !rows}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else if !list.length}
    <p role="status" class="ui-hint">{t('find.none')}</p>
  {:else}
    <!-- The phone layout sets display on the rows, which can take their table roles away. -->
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <table role="table" aria-label={t('etymons.title')}>
      <thead role="rowgroup"><tr role="row">
        <th scope="col" role="columnheader">{t('etymons.word')}</th>
        <th scope="col" role="columnheader">{t('etymons.characters')}</th>
        <th scope="col" role="columnheader">{t('etymons.etymon')}</th>
        <th scope="col" role="columnheader">{t('hun.sourceLabel')}</th>
      </tr></thead>
      <tbody role="rowgroup">
        {#each shown as row, index (`${row.lang}\t${row.word}\t${row.etymon}\t${row.text ?? ''}`)}
          <tr role="row">
            <th scope="row" role="rowheader">
              <span class="word" lang={row.lang}>{row.word}</span>
              <span class="ui-hint gloss" lang="en" title={row.gloss}>{row.gloss}</span>
            </th>
            <td class="chars" role="cell">{#each row.chars as char (char)}{@render glyph(char, false)}{/each}</td>
            <td class="etymon" role="cell">
              {@render glyph(row.etymon, true, onlyProposed(row))}
              {#if onlyProposed(row)}{@render note(`etymon-proposed-${index}`, t('etymons.proposed'), t('etymons.proposedNote'), true)}{/if}
              {#if row.unsettled}{@render note(`etymon-unsettled-${index}`, t('etymons.unsettled'), t('etymons.unsettledNote'), true)}{/if}
              {#if row.pinghua}<span class="ui-hint">{@render note(`etymon-pinghua-${index}`, t('etymons.pinghua'), t('etymons.pinghuaNote'), false)} <span lang="und-Latn">{row.pinghua.join(' · ')}</span>{#if row.rare}{' '}{@render note(`etymon-rare-${index}`, t('etymons.rare'), t('etymons.rareNote'), true)}{/if}</span>{/if}
            </td>
            <td class="source" role="cell"><div>
              {#if row.wold}
                <span><a href={woldUrl(row.wold.id)} aria-label={`WOLD: ${row.word} ${row.etymon}`} target="_blank" rel="noopener noreferrer">WOLD</a>{#if AGES[row.wold.age]}<span class="ui-tag">{t(AGES[row.wold.age])}</span>{/if}{#if row.wold.reference}<span class="ui-hint" lang="en">{row.wold.reference}</span>{/if}</span>
              {/if}
              {#if row.text}
                <button type="button" class="quote-toggle" aria-label={`Wiktionary: ${row.word} ${row.etymon}`} aria-expanded={quoted === row} onclick={() => { quoted = quoted === row ? null : row }}>Wiktionary<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" /></svg></button>
              {/if}
              {#each row.proposals ?? [] as id (id)}
                {@const article = PROPOSAL_SOURCES[id]}
                <span><a lang="zh" href={article.url} title={article.title} target="_blank" rel="noopener noreferrer">{article.author}</a><span class="ui-hint">{article.date}</span>{#if !onlyProposed(row)}<span class="ui-tag">{t('etymons.proposed')}</span>{/if}</span>
              {/each}
            </div></td>
          </tr>
          {#if quoted === row && row.text}
            <tr class="quote" role="row"><td colspan="4" role="cell">
              <blockquote lang="en" cite={wiktionaryUrl(row)}>{row.text}</blockquote>
              <a href={wiktionaryUrl(row)} target="_blank" rel="noopener noreferrer">en.wiktionary.org</a>
            </td></tr>
          {/if}
        {/each}
      </tbody>
    </table>
    {#if list.length > limit}<button class="ui-button more" type="button" onclick={() => { limit += PAGE }}>{t('etymons.more', { count: Math.min(PAGE, list.length - limit) })}</button>{/if}
  {/if}
  <p class="ui-hint credits">
    <a href="https://en.wiktionary.org/">Wiktionary</a> (CC BY-SA 4.0) ·
    <a href="https://wold.clld.org/vocabulary/24">Mark J. Alves, WOLD</a> (CC BY 4.0) ·
    <a href="https://github.com/valestanov/ChuNomStandardization">ChuNomStandardization</a> (MIT) ·
    <a href="https://github.com/leimaau/Nanning-Dialect-Manual">LeiMaau《南寧亭子平話單字讀音表》</a> (MIT) ·
    <a href="https://github.com/osfans/MCPDict">漢字音典</a> (MIT){#each Object.values(PROPOSAL_SOURCES) as article (article.url)}{' · '}<a lang="zh" href={article.url}>{article.author}〈{article.title}〉</a>{/each}
  </p>
</div>

<style>
  .controls{display:grid;gap:var(--ui-space-sm);margin-block-end:var(--ui-space-lg)}
  input[type=search]{inline-size:100%;min-inline-size:0}
  table{border-collapse:collapse;inline-size:100%;table-layout:fixed}
  th,td{text-align:start;vertical-align:top;padding:var(--ui-space-sm) var(--ui-space-sm) var(--ui-space-sm) 0;overflow-wrap:anywhere}
  thead th:first-child{inline-size:28%}
  thead th:nth-child(3){inline-size:20%}
  thead th{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  tbody tr{border-block-start:1px solid var(--ui-color-border)}
  tbody th{font-weight:inherit}
  .word{font-size:var(--ui-text-lg)}
  .glyph{display:inline-grid;place-items:center;min-inline-size:2.25rem;min-block-size:2.25rem;font:1.5rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  .glyph.main{font-size:1.9rem;color:var(--ui-color-accent-ink)}
  .glyph.proposed{color:var(--ui-color-ink-soft);outline:1px dashed var(--ui-color-ink-soft);outline-offset:-1px}
  .glyph:hover,.glyph[aria-current=true]{background:var(--ui-color-accent-soft)}
  .chars .glyph{margin-inline:-.4rem .4rem}
  .etymon .ui-hint{display:block}
  .source>div{display:grid;gap:var(--ui-space-xs);font-size:var(--ui-text-sm)}
  .source>div>span{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-xs)}
  .gloss{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden}
  .note{border:0;font:inherit;font-size:inherit;cursor:pointer}
  .note:not(.ui-tag){padding:0;background:none;color:inherit;text-decoration:underline dotted;text-underline-offset:3px}
  .ui-tag.note{font-size:var(--ui-text-xs)}
  .tip{text-align:start;inline-size:max-content;max-inline-size:min(18rem,calc(100vw - 2rem));padding:var(--ui-space-sm) var(--ui-space-md);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink);font-size:var(--ui-text-sm)}
  @supports(position-area:block-end){.tip{margin:var(--ui-space-xs) 0;inset:auto;position-area:block-end span-inline-end;position-try-fallbacks:flip-inline,flip-block}}
  .quote-toggle{min-block-size:1.5rem;justify-self:start;display:inline-flex;align-items:center;gap:var(--ui-space-xs);padding:0;border:0;background:none;color:var(--ui-color-accent-ink);font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
  .quote-toggle svg{transition:rotate 120ms}
  .quote-toggle[aria-expanded=true] svg{rotate:180deg}
  tbody tr.quote{border-block-start:0}
  .quote td{padding:var(--ui-space-sm) var(--ui-space-md) var(--ui-space-md);background:var(--ui-color-surface-sunken);border-radius:var(--ui-radius-sm);font-size:var(--ui-text-sm)}
  blockquote{margin:0 0 var(--ui-space-xs);max-inline-size:72ch;white-space:pre-line;color:var(--ui-color-ink-soft)}
  @media(prefers-reduced-motion:reduce){.quote-toggle svg{transition:none}}
  .more{margin-block-start:var(--ui-space-md)}
  .credits{margin-block-start:var(--ui-space-xl)}
  @media(max-width:640px){
    table,tbody{display:block}
    thead{position:absolute;clip-path:inset(50%);inline-size:1px;block-size:1px;overflow:hidden}
    tbody tr{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:var(--ui-space-md);padding-block:var(--ui-space-sm)}
    tbody :is(th,td){padding:0}
    .etymon{grid-area:1/2;text-align:end}
    .quote td{grid-column:1/-1;padding:var(--ui-space-sm)}
    .chars,.source{grid-column:1/-1}
  }
</style>
