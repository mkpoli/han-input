<script>
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, route, setQuery, link, pageHref, setPage } from '../lib/route.svelte.js'
  import { loadBouyeiForms, loadSeriesTable } from '../lib/data.js'
  import { loadRccDataset, rccEntryToProposal } from '../lib/rcc-data.js'
  import { RCC_ORIGIN, rccEntryUrl } from '../lib/rcc.js'
  import { choose, showRecord, ui } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { indexReadings } from '../lib/series.js'
  import { compareForms, filterForms, formFilters, formQuery } from '../lib/bouyei-forms.js'
  import { traditionReadingIpa } from '../../src/bouyei-zhuang.js'
  import Pager from '../ui/Pager.svelte'

  let forms = $state.raw(/** @type {ReturnType<typeof compareForms> | null} */ (null))
  let catalogue = $state.raw(/** @type {import('../lib/rcc-data.js').RccDataset | null} */ (null))
  let failed = $state(false)
  let catalogueFailed = $state(false)
  function loadForms() {
    failed = false
    Promise.all([loadBouyeiForms(),loadSeriesTable('bouyei')]).then(([rows,table]) => {
      forms = compareForms(rows,indexReadings(table))
    }).catch(() => { failed = true })
  }
  function loadCatalogue() {
    catalogueFailed = false
    loadRccDataset().then(data => { catalogue = data }).catch(() => { catalogueFailed = true })
  }
  loadForms()
  loadCatalogue()

  const filters = $derived(formFilters(route.q))
  const {results,total,shared,linked} = $derived(filterForms(forms ?? [],filters,catalogue))
  let top = $state(/** @type {HTMLTableElement | undefined} */ (undefined))
  const size = 24
  const pages = $derived(Math.ceil(results.length / size))
  const page = $derived(Math.max(1,Math.min(route.p,pages)))
  const visible = $derived(results.slice((page-1)*size,page*size))
  $effect(() => { void loadGlyphs(visible.flatMap(row => [...row.form])) })

  /** @param {Partial<ReturnType<typeof formFilters>>} change */
  function update(change) {
    setQuery(formQuery({...filters,...change}), {push:change.text === undefined})
  }
  /** @param {import('../lib/rcc-data.js').RccEntry} entry */
  function selectRecord(entry) {
    const {record,document} = rccEntryToProposal(entry)
    showRecord(record,document)
  }
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <a href={link('series',{q:'bouyei',c:route.c})}
      onclick={event => follow(event, () => setQuery('bouyei',{push:true,reset:true}))}>← {t('roles.series')}</a>
    <h1 class="ui-page-title">{t('series.forms')}</h1>
  </header>
  <div class="controls">
    <input class="ui-input" type="search" data-primary spellcheck="false" autocomplete="off" autocapitalize="off"
      aria-label={t('series.formsSearch')} placeholder={t('series.formsSearch')} value={filters.text}
      oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) update({text:event.currentTarget.value}) }}
      oncompositionend={event => update({text:event.currentTarget.value})} />
    <div class="ui-chip-row">
      <button type="button" class="ui-chip" aria-pressed={!filters.same && !filters.catalogue}
        onclick={() => update({same:false,catalogue:false})}>{t('roles.all')} {forms ? total : '…'}</button>
      <button type="button" class="ui-chip" aria-pressed={filters.same}
        onclick={() => update({same:!filters.same})}>{t('series.sameReading')} {forms ? shared : '…'}</button>
      <button type="button" class="ui-chip" aria-pressed={filters.catalogue} disabled={!catalogue && !filters.catalogue}
        onclick={() => update({catalogue:!filters.catalogue})}>{t('series.catalogueMatch')} {forms && linked !== undefined ? linked : '…'}</button>
    </div>
    <details class="ui-hint">
      <summary>{t('traditions.source')}</summary>
      <p>{t('series.formsNote')}</p>
      <p>{t('series.ipaNote')}</p>
      <a href="https://zi.tools/?secondary=character_set&amp;set=G%E5%B8%83%E4%BE%9D">字統網 · G布依</a> · <a href={RCC_ORIGIN}>{t('rcc.name')}</a>
    </details>
  </div>
  {#if catalogueFailed}
    <div role="status" class="ui-hint">{t('rcc.name')} · {t('charset.error')}
      <button class="ui-button" onclick={loadCatalogue}>{t('charset.retry')}</button>
    </div>
  {/if}
  {#if failed}
    <div role="status" class="ui-hint">{t('charset.error')}
      <button class="ui-button" onclick={loadForms}>{t('charset.retry')}</button>
    </div>
  {:else if !forms || filters.catalogue && !catalogue}
    {#if !forms || !catalogueFailed}<p role="status">{t('charset.loading')}</p>{/if}
  {:else if !results.length}
    <p role="status">{t('find.none')}</p>
  {:else}
    <table bind:this={top}>
      <thead><tr>
        <th scope="col">{t('series.form')} <span class="ui-count" aria-live="polite">{results.length}</span></th>
        <th scope="col">{t('hun.reading')}</th>
        <th scope="col">{t('series.matchPart')}</th>
      </tr></thead>
      {#each visible as row (row.form)}
        <tbody>
          {#each row.matches as match,i}
            {@const ipa = traditionReadingIpa('bouyei', match.code)}
            <tr>
              {#if i === 0}
                <th scope="rowgroup" rowspan={row.matches.length}>
                  <span class="form" lang="und-Hani">{row.form}</span>
                  {#each catalogue?.byIds.get(row.form) ?? [] as record}
                    <a class="record" href={rccEntryUrl(record.id,i18n.locale)}
                      aria-current={ui.record?.record.rcc?.id === record.id ? 'true' : undefined}
                      onclick={event => follow(event, () => selectRecord(record))}>{record.code}</a>
                  {/each}
                </th>
              {/if}
              <td><span lang="pcc">{match.code}</span>{#if ipa} <span class="tradition-ipa" lang="und-fonipa">[{ipa}]</span>{/if}</td>
              <td>
                {#each match.parts as part}
                  <a class="part" lang="und-Hani" href={link('series',{q:route.q,c:part,p:page})}
                    aria-current={!ui.record && route.c === part ? 'true' : undefined}
                    onclick={event => follow(event, () => choose(part))}>{part}</a>
                {:else}
                  <span class="ui-hint">—</span>
                {/each}
              </td>
            </tr>
          {/each}
        </tbody>
      {/each}
    </table>
    <Pager {page} {pages} href={pageHref} onchange={n => { setPage(n); top?.scrollIntoView({block:"start"}) }} />
  {/if}
</div>

<style>
  .controls{display:grid;gap:var(--ui-space-sm)}
  input[type=search]{width:100%;min-width:0}
  summary{cursor:pointer}
  table{border-collapse:collapse;width:100%;table-layout:fixed}
  th,td{text-align:start;padding:var(--ui-space-xs);overflow-wrap:anywhere}
  thead{font-size:var(--ui-text-sm);word-break:keep-all}
  tbody{border-top:1px solid var(--ui-color-border)}
  .form,.part{font:1.4rem var(--ui-font-script)}
  .tradition-ipa{font-family:var(--ui-font-sans);font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .part{display:inline-grid;place-items:center;min-width:2rem;min-height:2rem}
  a[aria-current=true]{color:var(--ui-color-accent-ink);text-decoration-thickness:3px}
  .record{display:inline-block;margin-inline-start:var(--ui-space-xs);font-size:var(--ui-text-sm)}
  @media(max-width:600px){.record{display:block;margin:0}.form{font-size:1.2rem}}
</style>
