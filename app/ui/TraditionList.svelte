<script>
  import { onMount } from 'svelte'
  import { isRestoringHistory } from '../lib/scroll.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { directory } from '../lib/tradition-list.svelte.js'
  import { categoryKeys, exampleKind, listQuery } from '../lib/tradition-list.js'
  import { browseCategory, selectTradition } from '../lib/tradition-navigation.js'
  import { choose } from '../lib/ui.svelte.js'
  import TraditionInventory from './TraditionInventory.svelte'
  import { downloadCsv, exampleCsv, exampleSource, inIndex } from '../lib/traditions.js'
  import TraditionGlyph from './TraditionGlyph.svelte'
  import TraditionNotes from './TraditionNotes.svelte'

  /** @type {{notesInCard:boolean}} */
  let { notesInCard } = $props()
  /** @param {string} key */
  const name = key => t('traditions.' + key)
  const rows = $derived(directory.rows.map(item => item.row))

  /** @type {HTMLDivElement | undefined} */
  let list = $state()
  onMount(() => {
    const tables = route.tables
    const container = list
    if (!container || !tables.length || isRestoringHistory()) return
    // Earlier tables can grow by a full page of tiles before the destination settles.
    const open = Array.from(container.querySelectorAll('details[open][data-table]'))
    const byId = new Map(open.map(el => [el.getAttribute('data-table'), el]))
    const target = tables.slice().reverse().map(value => byId.get(value.split(':')[0])).find(Boolean)
    if (!target) return
    const observer = new MutationObserver(() => {
      if (tables !== route.tables || isRestoringHistory() || !target.isConnected) {
        observer.disconnect()
      } else if (open.every(el => el.querySelector('.ui-count, [role=alert]'))) {
        observer.disconnect()
        target.scrollIntoView({ block:'start' })
      }
    })
    observer.observe(container, { childList:true, subtree:true })
    return () => observer.disconnect()
  })

  /** @param {string} key */
  function toggle(key) {
    if (!notesInCard && directory.chosen?.row.key === key) {
      setQuery(listQuery('', directory.filter, directory.category), {tables:route.tables})
    } else selectTradition(key, 'list')
  }

  const count = $derived(rows.reduce((n, row) => n + row.examples.length, 0))
</script>

<div class="ui-section list" bind:this={list}>
  <div class="search">
    <span class="ui-select-wrap">
      <select id="tradition-category" class="ui-select" aria-label={name('category')} value={directory.category}
        onchange={event => browseCategory(event.currentTarget.value)}>
        <option value="">{name('allCategories')}</option>
        {#each categoryKeys as key}
          <option value={key}>{name(key)}</option>
        {/each}
      </select>
    </span>
    <input class="ui-input" type="search" data-primary value={directory.filter}
      aria-label={name('listSearch')} placeholder={name('listSearch')}
      oninput={event => setQuery(listQuery(directory.chosen?.row.key ?? '', event.currentTarget.value, directory.category), {tables:route.tables})} />
    <button class="ui-button" type="button" data-size="sm" disabled={!count}
      onclick={() => downloadCsv(exampleCsv(i18n.locale, rows, name), 'tradition-examples.csv')}>{name('exampleCsv')}</button>
  </div>
  <div class="totals ui-count" aria-live="polite">
    {#if count}{name(directory.category || 'list')} · {rows.length}　{name('examples')} · {count}
    {:else}{name('noMatch')}{/if}
  </div>
  {#each ['genealogy', 'proposals'] as view}
    {@const group = directory.rows.filter(item => item.view === view)}
    {#if group.length}
      <section>
        {#if !directory.category}<h2 class="ui-label">{name(view)} · {group.length}</h2>{/if}
        {#each group as item (item.row.key)}
          {@const row = item.row}
          {@const selected = (notesInCard ? directory.selected : directory.chosen) === item}
          <div class="entry" class:selected>
            <button type="button" class="title" aria-pressed={notesInCard ? selected : undefined} aria-expanded={notesInCard ? undefined : selected}
              onclick={() => toggle(row.key)}>
              {item.title.map(name).join(' · ')}<small>{name(exampleKind(row))}</small>
            </button>
            <span class="samples">
              {#each row.examples as example}
                {@const paired = example.paired}
                {@const text = [example.cantonese, example.reading, example.gloss && name(example.gloss)].filter(Boolean).join(' · ')}
                <span class="sample">
                  <span class="forms ui-script">
                    {#each example.components ?? [] as part, index}
                      {#if index}+{/if}
                      <button type="button" aria-current={route.c === part} onclick={() => choose(part)}>{part}</button>
                    {/each}
                    {#if example.components}={/if}
                    {#if paired}
                      <button type="button" aria-current={route.c === paired} onclick={() => choose(paired)}>{paired}</button>
                      {row.directed ? '→' : '·'}
                    {/if}
                    {#if inIndex(example.form)}
                      <button type="button" aria-label={example.form} aria-current={route.c === example.form} onclick={() => choose(example.form)}>
                        <TraditionGlyph {example} />
                      </button>
                    {:else}
                      <a aria-label={example.form || example.reading} href={exampleSource(example, row.url, i18n.locale)} target="_blank" rel="noopener noreferrer">
                        <TraditionGlyph {example} />
                      </a>
                    {/if}
                    {#if example.form}<span class="glyph-text" aria-hidden="true">{example.form}</span>{/if}
                  </span>
                  {#if text}<small>{text}</small>{/if}
                </span>
              {/each}
            </span>
            {#if item.view === 'genealogy'}
              <TraditionInventory id={row.b} entry={row.key} {notesInCard} />
            {/if}
          </div>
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
  .ui-select-wrap { max-width:36%; min-width:0 }
  .ui-select { width:100%; text-overflow:ellipsis }
  .search input { flex:1; min-width:0 }
  .totals { color:var(--ui-color-ink-soft) }
  section { margin-top:var(--ui-space-sm) }
  h2 { padding-block-end:var(--ui-space-sm) }
  .entry { position:relative; flex-wrap:wrap; width:100%; text-align:start; padding:10px; border:1px solid transparent; border-top-color:var(--ui-color-border); background:transparent; color:var(--ui-color-ink) }
  .entry:hover { background:var(--ui-color-surface-sunken) }
  .entry.selected { color:var(--ui-color-accent-ink); border-color:var(--ui-color-accent); border-radius:var(--ui-radius-sm); background:var(--ui-color-accent-soft) }
  .title { flex:0 0 31%; text-align:start; background:transparent; color:inherit; padding:0; border:0; cursor:pointer; font-size:var(--ui-text-sm); font-weight:var(--ui-weight-semibold) }
  .title::after { content:''; position:absolute; inset:0 }
  .title:hover { text-decoration:underline }
  .forms button, .forms a { position:relative; display:grid; place-items:center; min-width:32px; min-height:36px; font:inherit; background:var(--ui-color-surface); border:1px solid var(--ui-color-border); border-radius:var(--ui-radius-sm); color:var(--ui-color-ink); padding:0; cursor:pointer; text-decoration:none }
  .forms :is(button,a):hover, .forms [aria-current=true] { border-color:var(--ui-color-accent); background:var(--ui-color-accent-soft) }
  small { display:block; font-size:var(--ui-text-xs); font-weight:normal; color:var(--ui-color-ink-soft); overflow-wrap:anywhere }
  .samples { flex:1; display:flex; align-items:center; flex-wrap:wrap; gap:8px 20px; min-width:0 }
  .sample { display:grid; justify-items:start; gap:2px; max-width:100% }
  .forms { display:flex; gap:3px; align-items:center; font-size:23px; line-height:1.2 }
  .list :global(.notes) { padding:var(--ui-space-md) }
  @container (width < 560px) {
    .search { flex-wrap:wrap; gap:6px }
    .ui-select-wrap { flex-basis:100%; max-width:100% }
    .samples { flex:auto }
    .entry { align-items:start; flex-direction:column; gap:6px }
    .title { flex:auto }
    .title small { display:inline; margin-inline-start:8px }
    .samples { gap:6px 14px }
    .forms { font-size:21px }
  }
</style>
