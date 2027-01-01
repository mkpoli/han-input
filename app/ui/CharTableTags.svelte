<script>
  // Compact one-line charset tags for key official tables a character belongs to.
  import { compactTableTags } from '../lib/char-tables.js'
  import { nameOf, t } from '../lib/i18n.svelte.js'
  import { link, goCharset } from '../lib/route.svelte.js'
  import { hideSheet } from '../lib/ui.svelte.js'

  /** @type {{ rows: import('../lib/char-tables.js').CharTable[] }} */
  let { rows } = $props()
  const tags = $derived(compactTableTags(rows))

  /** @param {import('../lib/char-tables.js').CharTable} row */
  const fullTitle = row => row.levelNames ? `${nameOf(row.names)} · ${nameOf(row.levelNames)}` : nameOf(row.names)

  /** @param {MouseEvent} event @param {import('../lib/char-tables.js').CharTable} row */
  function browse(event, row) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    if (/** @type {HTMLElement} */ (event.currentTarget).closest('dialog')) hideSheet()
    goCharset(row.id, row.level)
  }
</script>

{#if tags.length}
  <ul class="table-tags" aria-label={t('card.tables')}>
    {#each tags as { row, labels } (row.id)}
      <li><a class="table-tag" href={link('', { set: row.id, level: row.level })} title={fullTitle(row)} onclick={event => browse(event, row)}>{nameOf(labels)}</a></li>
    {/each}
  </ul>
{/if}

<style>
  .table-tags{display:flex;flex-wrap:nowrap;align-items:center;gap:4px;margin:-2px;padding:2px;list-style:none;overflow-x:auto;scrollbar-width:none;min-inline-size:0}
  .table-tags::-webkit-scrollbar{display:none}
  .table-tags li{flex:none;display:flex}
  .table-tag{padding:1px 6px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-canvas);color:var(--ui-color-ink-soft);font-size:var(--ui-text-2xs);line-height:1.5;white-space:nowrap;text-decoration:none}
  .table-tag:hover{border-color:var(--ui-color-border-strong);color:var(--ui-color-ink);background:var(--ui-color-surface-hover)}
  .table-tag:focus-visible{outline-offset:-1px}
</style>
