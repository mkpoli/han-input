<script>
  // The official tables that list a character, each with its level and a way into the set.
  import { tablesOf } from '../lib/char-tables.js'
  import { i18n, nameOf, t } from '../lib/i18n.svelte.js'
  import { link, goCharset } from '../lib/route.svelte.js'
  import { hideSheet } from '../lib/ui.svelte.js'

  /** @type {{ char: string }} */
  let { char } = $props()
  /** @type {import('../lib/char-tables.js').CharTable[]} */
  let rows = $state([])
  $effect(() => {
    const shown = char
    let active = true
    rows = []
    tablesOf(shown).then(found => { if (active) rows = found }, () => {})
    return () => { active = false }
  })

  const REGIONS = /** @type {Record<string, string>} */ ({ J: 'JP', G: 'CN', H: 'HK', T: 'TW', K: 'KR', SG: 'SG' })
  const regionName = $derived(new Intl.DisplayNames(i18n.locale, { type: 'region', style: 'short' }))
  // The tables come region by region; one that no single region issued stands under the shared heading.
  const regions = $derived([...new Set(rows.map(row => row.group))].map(group => ({
    name: REGIONS[group] ? regionName.of(REGIONS[group]) : t('card.tablesShared'), rows: rows.filter(row => row.group === group),
  })))

  /** @param {MouseEvent} event @param {import('../lib/char-tables.js').CharTable} row */
  function browse(event, row) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    if (/** @type {HTMLElement} */ (event.currentTarget).closest('dialog')) hideSheet()
    goCharset(row.id, row.level)
  }
</script>

{#if rows.length}
  <section class="family">
    <h3 class="ui-label">{t('card.tables')} <span class="ui-count">{rows.length}</span></h3>
    {#each regions as region (region.name)}
      <h4>{region.name}</h4>
      <ul>
        {#each region.rows as row (row.id)}
          <li><a href={link('', { set: row.id, level: row.level })} onclick={event => browse(event, row)}>
            <span>{nameOf(row.names)}</span>{#if row.levelNames}<span class="level">{nameOf(row.levelNames)}</span>{/if}
          </a></li>
        {/each}
      </ul>
    {/each}
  </section>
{/if}

<style>
  h4{margin-block:var(--ui-space-sm) 0;font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  ul{margin:0;padding:0;list-style:none}
  li+li{border-block-start:1px solid var(--ui-color-border)}
  a{display:flex;justify-content:space-between;align-items:baseline;gap:var(--ui-space-md);padding-block:var(--ui-space-xs);color:var(--ui-color-ink);font-size:var(--ui-text-sm);text-decoration:none}
  a:hover span:first-child{text-decoration:underline}
  a span:first-child{min-inline-size:0;overflow-wrap:anywhere}
  .level{flex:none;max-inline-size:45%;color:var(--ui-color-ink-soft);text-align:end}
</style>
