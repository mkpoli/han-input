<script>
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { setQuery } from '../lib/route.svelte.js'
  import { directory } from '../lib/tradition-list.svelte.js'
  import { exampleKind, listQuery } from '../lib/tradition-list.js'
  import { selectTradition } from '../lib/tradition-navigation.js'
  import { downloadCsv, exampleCsv } from '../lib/traditions.js'
  import TraditionGlyph from './TraditionGlyph.svelte'
  import TraditionNotes from './TraditionNotes.svelte'

  /** @type {{notesInCard:boolean}} */
  let { notesInCard } = $props()
  /** @param {string} key */
  const name = key => t('traditions.' + key)
  const rows = $derived(directory.rows.map(item => item.row))
  /** @param {string} key */
  function toggle(key) {
    if (!notesInCard && directory.chosen?.row.key === key) {
      setQuery(listQuery('', directory.filter))
    } else selectTradition(key, 'list')
  }

  const count = $derived(rows.reduce((n, row) => n + row.examples.length, 0))
</script>

<div class="ui-section list">
  <div class="search">
    <input class="ui-input" type="search" data-primary value={directory.filter}
      aria-label={name('listSearch')} placeholder={name('listSearch')}
      oninput={event => setQuery(listQuery(directory.chosen?.row.key ?? '', event.currentTarget.value))} />
    <button class="ui-button" type="button" data-size="sm" disabled={!count}
      onclick={() => downloadCsv(exampleCsv(i18n.locale, rows, name), 'tradition-examples.csv')}>{name('exampleCsv')}</button>
  </div>
  <div class="totals ui-count" aria-live="polite">
    {#if count}{name('list')} · {rows.length}　{name('examples')} · {count}
    {:else}{name('noMatch')}{/if}
  </div>
  {#each ['genealogy', 'proposals'] as view}
    {@const group = directory.rows.filter(item => item.view === view)}
    {#if group.length}
      <section>
        <h2 class="ui-label">{name(view)} · {group.length}</h2>
        {#each group as item (item.row.key)}
          {@const row = item.row}
          {@const selected = (notesInCard ? directory.selected : directory.chosen) === item}
          <button type="button" class="entry" aria-pressed={notesInCard ? selected : undefined} aria-expanded={notesInCard ? undefined : selected}
            onclick={() => toggle(row.key)}>
            <span class="title">{item.title.map(name).join(' · ')}<small>{name(exampleKind(row))}</small></span>
            <span class="samples">
              {#each row.examples as example}
                {@const text = [example.cantonese, example.reading, example.gloss && name(example.gloss)].filter(Boolean).join(' · ')}
                <span class="sample">
                  <span class="forms ui-script">
                    {#if example.components}<span>{example.components.join(' + ')} =</span>{/if}
                    {#if example.paired}<span>{example.paired} {row.directed ? '→' : '·'}</span>{/if}
                    <TraditionGlyph {example} />
                    {#if example.form}<span class="glyph-text">{example.form}</span>{/if}
                  </span>
                  {#if text}<small>{text}</small>{/if}
                </span>
              {/each}
            </span>
          </button>
          {#if selected && !notesInCard}<TraditionNotes />{/if}
        {/each}
      </section>
    {/if}
  {/each}
</div>

<style>
  .list { container-type:inline-size }
  .glyph-text { position:absolute; inline-size:1px; block-size:1px; overflow:hidden; clip-path:inset(50%) }
  .search, .entry { display:flex; align-items:center; gap:var(--ui-space-md) }
  .search input { flex:1; min-width:0 }
  .totals { color:var(--ui-color-ink-soft) }
  section { margin-top:var(--ui-space-sm) }
  h2 { padding-block-end:var(--ui-space-sm) }
  .entry { width:100%; text-align:start; cursor:pointer; padding:10px; border:1px solid transparent; border-top-color:var(--ui-color-border); background:transparent; color:var(--ui-color-ink) }
  .entry:hover { background:var(--ui-color-surface-sunken) }
  .entry:is([aria-pressed=true],[aria-expanded=true]) { color:var(--ui-color-accent-ink); border-color:var(--ui-color-accent); border-radius:var(--ui-radius-sm); background:var(--ui-color-accent-soft) }
  .title { flex:0 0 31%; font-size:var(--ui-text-sm); font-weight:var(--ui-weight-semibold) }
  small { display:block; font-size:var(--ui-text-xs); font-weight:normal; color:var(--ui-color-ink-soft); overflow-wrap:anywhere }
  .samples { display:flex; align-items:center; flex-wrap:wrap; gap:8px 20px; min-width:0 }
  .sample { display:grid; justify-items:start; gap:2px; max-width:100% }
  .forms { display:flex; gap:3px; align-items:center; font-size:23px; line-height:1.2 }
  .list :global(.notes) { padding:var(--ui-space-md) }
  @container (width < 510px) {
    .entry { align-items:start; flex-direction:column; gap:6px }
    .title { flex:auto }
    .title small { display:inline; margin-inline-start:8px }
    .samples { gap:6px 14px }
    .forms { font-size:21px }
  }
</style>
