<script>
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { seriesLinks } from '../lib/series-links.js'
  import { seriesQuery } from '../lib/series.js'
  import { link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { rccEntryUrl } from '../lib/rcc.js'

  /** @typedef {import('../lib/roles.js').Entry} Entry */
  /** @type {{source:Entry[], entries:Entry[], filters:import('../lib/series.js').Filters}} */
  let {source,entries,filters} = $props()
  const links = $derived(seriesLinks(source,entries,filters))
  let limit = $state(6)
  const visible = $derived(links.slice(0,limit))
  $effect(() => { void links; limit = 6 })
  $effect(() => { void loadGlyphs(visible.flatMap(row => [row.first,row.second])) })

  /** @param {MouseEvent} event @param {() => void} action */
  function follow(event, action) {
    if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    action()
  }
</script>

{#snippet component(part = '', count = 0)}
  {#if part === filters.phonetic}
    <b lang="und-Hani">{part}</b>
  {:else}
    {@const q = seriesQuery({...filters,phonetic:part})}
    <a class="ui-button" href={link('series',{q,c:route.c})}
      onclick={event => follow(event, () => setQuery(q,{push:true,reset:true}))}>
      <b lang="und-Hani">{part}</b>{#if count}<span class="ui-count">{count}</span>{/if}
    </a>
  {/if}
{/snippet}

{#if links.length}
  <div class="links">
    <table class="chain">
      <thead><tr>
        <th class="ui-label" scope="col">{t('series.first')}</th>
        <th class="ui-label" scope="col">{t('traditions.evidence')}</th>
        <th class="ui-label" scope="col">{t('series.second')}</th>
      </tr></thead>
      <tbody>
        {#each visible as row}
          {@const label = row.inferred ? t('roles.inferred') : t('roles.listed')}
          <tr>
            <td>{@render component(row.first,row.count)}</td>
            <td>
              {#if typeof row.sourceId === 'number'}
                <a class="edge" class:inferred={row.inferred} href={rccEntryUrl(row.sourceId,i18n.locale)}>{label}</a>
              {:else}
                <a class="edge" class:inferred={row.inferred} href={link('series',{q:route.q,c:row.first,p:route.p})}
                  onclick={event => follow(event, () => choose(row.first))}>{label}</a>
              {/if}
              <span aria-hidden="true">→</span>
            </td>
            <td>{@render component(row.second)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if links.length > limit}
      <button type="button" class="ui-button" onclick={() => limit += 12}>＋ {Math.min(12,links.length-limit)}</button>
    {/if}
  </div>
{/if}

<style>
  .links{display:grid;gap:var(--ui-space-xs);justify-items:start;border-top:1px solid var(--ui-color-border);padding-top:var(--ui-space-sm)}
  .chain{max-width:100%;border-collapse:collapse}
  th,td{text-align:center;padding:var(--ui-space-xs);overflow-wrap:anywhere}
  td:nth-child(2),.ui-button{white-space:nowrap}
  .edge{font-size:.85rem;padding:.2rem}
  .inferred{border:1px dashed currentColor;border-radius:var(--ui-radius-sm)}
  b{font:1.4rem var(--ui-font-script)}
</style>
