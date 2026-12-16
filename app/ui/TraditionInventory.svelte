<script>
  import { listedCount, loadCharsets } from '../lib/charsets.js'
  import { loadMethods, loadScheme } from '../lib/data.js'
  import { i18n, nameOf, t } from '../lib/i18n.svelte.js'
  import { link } from '../lib/route.svelte.js'
  import { inventories } from '../lib/tradition-list.js'
  import { indexReadings } from '../lib/tradition-readings.js'
  import PaginatedTiles from './PaginatedTiles.svelte'

  /** @type {{id:string, onexpand:()=>void}} */
  let { id, onexpand } = $props()
  const inventory = $derived(inventories.get(id))
  let open = $state(false)
  let retry = $state(0)
  let filter = $state('')

  /** @param {string} method */
  async function loadIndex(method) {
    const rows = await loadScheme(method)
    if (!rows.length) throw new Error(method)
    return indexReadings(rows)
  }
</script>

{#if inventory}
  <div class="inventory">
    {#if inventory.sets}
      {#await loadCharsets()}
        <span role="status">{t('charset.loading')}</span>
      {:then sets}
        {#each inventory.sets as set}
          {@const source = sets.find(item => item.id === set)}
          {#if source}
            {@const title = set === 'block_' + id ? t('traditions.' + id) : nameOf(source.names)}
            <a href={link('', {set})}>{title} · {listedCount(source).toLocaleString(i18n.locale)} →</a>
          {/if}
        {/each}
      {:catch}
        {#each inventory.sets as set}
          <a href={link('', {set})}>{t('charset.label')} · {set} →</a>
        {/each}
      {/await}
    {/if}
    {#if inventory.method}
      {@const method = inventory.method}
      <details bind:open ontoggle={event => { if (event.currentTarget.open) onexpand() }}>
        <summary>
          {t('find.showAllChars')}
          {#await loadMethods() then methods}
            {@const source = methods.find(item => item.id === method)}
            {#if source} · {nameOf(source.names)} · {source.chars.toLocaleString(i18n.locale)}{/if}
          {:catch}
            · {method}
          {/await}
        </summary>
        {#if open}
          <div class="lookup">
            <input class="ui-input" type="search" bind:value={filter} placeholder={t('traditions.inventorySearch')}
              aria-label={t('traditions.' + id) + ' · ' + t('traditions.inventorySearch')} spellcheck="false" autocomplete="off" />
            <a href={link('m', {method})}>{t('method.source')} →</a>
          </div>
          {#key retry}
            {#await loadIndex(method)}
              <span role="status">{t('charset.loading')}</span>
            {:then search}
              {@const matches = search(filter)}
              <div aria-live="polite" class="ui-count">
                {#if !matches.chars.length}
                  {t('traditions.noCharacters')}
                {:else if matches.chars.length === 1}
                  {matches.chars[0]} · {matches.notes.get(matches.chars[0]) || t('roles.unread')}
                {:else if filter.trim()}
                  {t('find.characters')} · {matches.chars.length.toLocaleString(i18n.locale)}
                {/if}
              </div>
              {#if matches.chars.length}
                <PaginatedTiles chars={matches.chars} notes={matches.notes} size={68} label={t('traditions.' + id)} />
              {/if}
            {:catch}
              <span role="alert">{t('charset.error')}</span>
              <button class="ui-button" type="button" onclick={() => retry++}>{t('charset.retry')}</button>
            {/await}
          {/key}
        {/if}
      </details>
    {/if}
  </div>
{/if}

<style>
  .inventory { position:relative; width:100%; display:flex; flex-wrap:wrap; gap:4px 16px; font-size:var(--ui-text-xs); color:var(--ui-color-accent-ink) }
  .lookup { display:flex; align-items:center; gap:var(--ui-space-md); margin-top:var(--ui-space-xs) }
  .lookup input { min-width:0; flex:1 }
  .ui-count { margin-block:var(--ui-space-sm); overflow-wrap:anywhere }
  details { width:100%; min-width:0 }
  summary { cursor:pointer; padding-block:4px }
  summary:hover { text-decoration:underline }
  a { padding-block:4px }
  .inventory > span { padding-block:4px }
</style>
