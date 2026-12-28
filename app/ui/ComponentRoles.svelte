<script>
  import { ROLE_SOURCE, WIKTIONARY_ROLES, readingLanguages } from '../../src/role-source.js'
  import { componentLabel } from '../lib/role-labels.js'
  import { i18n, nameOf, t } from '../lib/i18n.svelte.js'
  import { hideSheet } from '../lib/ui.svelte.js'
  import { link, route, setQuery } from '../lib/route.svelte.js'
  import { seriesFilters, seriesQuery } from '../lib/series.js'
  import { mergeRules } from '../lib/merge-rules.svelte.js'
  import { roleSearch } from '../lib/roles.js'
  import { CURATED, CURATED_DOCS } from '../lib/curated-roles.js'
  import { TWO_PHONETICS } from '../lib/two-phonetics.js'

  /** @type {{composition: import('../lib/roles.js').Composition, char?:string, methods?:import('../lib/data.js').Method[], onmethod?:(event:MouseEvent, id:string)=>void}} */
  let { composition, char = '', methods = [], onmethod } = $props()
  /** @param {MouseEvent} event @param {string} q @param {boolean} series */
  function follow(event, q, series) {
    if ((route.page && !series) || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    hideSheet()
    setQuery(q, {push:true, reset:true})
  }
</script>

<section class="structure">
  <h3 class="ui-label">{t('roles.title')} {#if composition.formation}<span class="ui-hint">{componentLabel(composition.formation)}</span>{/if}</h3>
  {#if composition.parts.length}
    <div class="parts">
      {#each composition.parts as p}
        {#if p.role}
          {@const series = route.page === 'series' && p.role !== 'symbol'}
          {@const q = series ? (mergeRules(), seriesQuery({...seriesFilters(route.q), [p.role]:p.part})) : roleSearch(p.role, p.part, i18n.locale)}
          <a href={link(series ? 'series' : '', {q, set:route.page ? '' : route.set})} onclick={event => follow(event,q,series)} class:tentative={p.inferred}>
            <b lang="und-Hani">{p.part}</b>
            <span>{componentLabel(p.role)}{#if p.inferred} · {t('roles.inferred')}{/if}</span>
          </a>
        {:else}
          <span class="part"><b lang="und-Hani">{p.part}</b>{componentLabel(p.label)}</span>
        {/if}
      {/each}
    </div>
  {/if}
  {#if composition.evidence}
    <div class="ui-hint">
      {#if composition.evidence === ROLE_SOURCE.id}
        <a href={ROLE_SOURCE.url} target="_blank" rel="noreferrer">Make Me a Hanzi</a>
      {:else if composition.evidence === WIKTIONARY_ROLES.id}
        <a href={char ? 'https://en.wiktionary.org/wiki/' + encodeURIComponent(char) : WIKTIONARY_ROLES.url} target="_blank" rel="noreferrer">Wiktionary</a>
      {:else if composition.evidence === TWO_PHONETICS}
        <span lang="zh-Hant">{composition.match}</span>
      {:else if composition.evidence === CURATED}
        <a href={CURATED_DOCS} target="_blank" rel="noreferrer">{t('roles.curated')}</a>
      {:else}
        Unihan
        <a href="https://www.unicode.org/reports/tr38/#kRSUnicode" target="_blank" rel="noreferrer">kRSUnicode</a> ·
        {#if composition.evidence === 'cns-zhuyin'}
          <a href="https://www.cns11643.gov.tw/" target="_blank" rel="noreferrer">CNS11643</a>
        {:else if readingLanguages.has(composition.evidence)}
          {@const id = composition.evidence}
          {@const source = methods.find(m => m.id === id)}
          <a href={link('m',{method:id,c:route.c})} onclick={event => onmethod?.(event,id)}>{source ? nameOf(source.names) : id}</a>
          {#if composition.match} · <span lang={readingLanguages.get(id)}>{composition.match}</span>{/if}
        {:else}
          <a href={'https://www.unicode.org/reports/tr38/#'+composition.evidence} target="_blank" rel="noreferrer">{composition.evidence}</a>
        {/if}
      {/if}
    </div>
  {/if}
  {#each composition.parts as p}
    {#if p.note}<p class="ui-hint">{p.part} · {p.note}</p>{/if}
  {/each}
</section>
<style>
  .structure{display:grid;gap:var(--ui-space-xs);overflow-wrap:anywhere}
  h3,.parts,.parts>*{display:flex;align-items:center;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .parts>*{padding:3px var(--ui-space-sm);font-size:var(--ui-text-xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm)}
  .parts a{color:var(--ui-color-accent-ink);text-decoration:none;background:var(--ui-color-accent-soft)}
  .parts a:hover{text-decoration:underline}
  .parts .tentative{border-style:dashed;border-color:var(--ui-color-accent)}
  b{font:1.35rem var(--ui-font-script)}
</style>
