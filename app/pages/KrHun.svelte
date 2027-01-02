<script>
  import { onMount } from 'svelte'
  import Wiki from '../ui/Wiki.svelte'
  import { krHunCatalogue, krHunDialectKey, krHunDialects } from '../lib/kr-hun-catalogue.js'
  import { t } from '../lib/i18n.svelte.js'
  import { follow, go, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose, ui } from '../lib/ui.svelte.js'
  import { canGoBackDetail } from '../lib/scroll.js'
  import { mergeKrHun, searchHun } from '../lib/hun.js'
  import { Room, pageRoom } from '../lib/wiki.svelte.js'

  const legacyHunRoom = new Room('page:/hun')

  onMount(() => {
    if (route.c && canGoBackDetail() && matchMedia('(max-width: 900px)').matches) ui.sheet = true
  })

  let dialect = $state('')
  const query = $derived(route.q)

  const entries = $derived(mergeKrHun([
    ...legacyHunRoom.active.flatMap(row => row.data.kind === 'hun' ? [row.data] : []),
    ...pageRoom().active.flatMap(row => row.data.kind === 'hun' ? [row.data] : []),
  ]))

  const dialectCounts = $derived.by(() => {
    /** @type {Map<string, number>} */
    const map = new Map()
    for (const row of entries) map.set(row.dialect, (map.get(row.dialect) ?? 0) + 1)
    return map
  })

  const filtered = $derived(
    searchHun(entries, query, dialect).flatMap(group => group.rows),
  )

  /** @param {MouseEvent} event @param {string} ch */
  function pickChar(event, ch) {
    follow(event, () => choose(ch))
  }

  /** @param {MouseEvent} event */
  function openAtlas(event) {
    follow(event, () => go('atlas'))
  }
</script>

<div class="kr-hun-page">
  <header class="page-head">
    <div class="title-row">
      <div class="title-main">
        <h1>{t('krHun.title')}</h1>
        <span class="ui-count">{filtered.length} / {entries.length}</span>
      </div>
      <div class="title-actions">
        <a class="ui-button" data-size="sm" href={link('atlas', {})} onclick={openAtlas}>{t('krHun.atlasLink')}</a>
        <Wiki />
      </div>
    </div>
    <p class="intro">{t('krHun.intro')}</p>

    <div class="controls">
      <div class="ui-chip-row" role="group" aria-label={t('krHun.filter')}>
        <button
          type="button"
          class="ui-chip"
          aria-pressed={dialect === ''}
          onclick={() => { dialect = '' }}
        >{t('krHun.all')} <span class="ui-count">{entries.length}</span></button>
        {#each krHunDialects as d (d)}
          <button
            type="button"
            class="ui-chip"
            aria-pressed={dialect === d}
            onclick={() => { dialect = dialect === d ? '' : d }}
          >{t(krHunDialectKey(d))} <span class="ui-count">{dialectCounts.get(d) ?? 0}</span></button>
        {/each}
      </div>

      <input
        type="search"
        class="ui-input search-input"
        value={query}
        oninput={e => setQuery(/** @type {HTMLInputElement} */ (e.currentTarget).value)}
        placeholder={t('krHun.search')}
        aria-label={t('krHun.search')}
      />
    </div>
  </header>

  <div class="table-wrap">
    <table>
      <caption class="sr-only">{t('krHun.title')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('krHun.col.char')}</th>
          <th scope="col">{t('krHun.col.dialect')}</th>
          <th scope="col">{t('krHun.col.reading')}</th>
          <th scope="col">{t('krHun.col.example')}</th>
          <th scope="col">{t('krHun.col.gloss')}</th>
          <th scope="col">{t('krHun.col.source')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filtered as row (row.id)}
          <tr>
            <td class="cell-char">
              <a
                class="char-btn ui-script"
                lang="und-Hani"
                href={link('kr-hun', { q: route.q, c: row.char })}
                onclick={e => pickChar(e, row.char)}
              >{row.char}</a>
            </td>
            <td class="cell-dialect">{t(krHunDialectKey(row.dialect))}</td>
            <td class="cell-reading" lang="ko">{row.reading}</td>
            <td class="cell-example">{row.example ?? '—'}</td>
            <td class="cell-gloss">{row.gloss ?? '—'}</td>
            <td class="cell-source">{row.source ?? '—'}</td>
          </tr>
        {:else}
          <tr><td colspan="6" class="empty-msg">{t('krHun.empty')}</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .kr-hun-page { display: grid; gap: var(--ui-space-lg); }
  .page-head { display: grid; gap: var(--ui-space-sm); }
  .title-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: var(--ui-space-sm); }
  .title-main { display: flex; align-items: baseline; gap: var(--ui-space-sm); }
  .title-main h1 { margin: 0; font-size: var(--ui-text-xl); }
  .title-actions { display: flex; align-items: center; gap: var(--ui-space-xs); }
  .intro { margin: 0; color: var(--ui-color-ink-soft); font-size: var(--ui-text-sm); line-height: 1.55; max-inline-size: 68ch; }
  .controls { display: grid; gap: var(--ui-space-sm); margin-block-start: var(--ui-space-xs); }
  .search-input { max-inline-size: 360px; }
  .table-wrap { overflow-x: auto; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); }
  table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
  th, td { padding: var(--ui-space-xs) var(--ui-space-sm); border-bottom: 1px solid var(--ui-color-border); text-align: left; vertical-align: top; }
  thead th { background: var(--ui-color-canvas); color: var(--ui-color-ink-soft); font-size: var(--ui-text-xs); font-weight: var(--ui-weight-semibold); white-space: nowrap; }
  tbody tr:last-child td { border-bottom: none; }
  tbody tr:hover { background: var(--ui-color-surface-hover); }
  .cell-char { width: 48px; text-align: center; vertical-align: middle; }
  .char-btn { display: inline-grid; place-items: center; min-inline-size: 36px; block-size: 36px; border-radius: var(--ui-radius-sm); font-size: 24px; line-height: 1; color: var(--ui-color-ink); text-decoration: none; }
  .char-btn:hover { background: var(--ui-color-accent-soft); color: var(--ui-color-accent-ink); }
  .cell-dialect { white-space: nowrap; font-size: var(--ui-text-xs); color: var(--ui-color-ink-soft); }
  .cell-reading { font-weight: var(--ui-weight-semibold); white-space: nowrap; }
  .cell-example, .cell-gloss, .cell-source { font-size: var(--ui-text-xs); line-height: 1.5; }
  .cell-source { color: var(--ui-color-ink-soft); }
  .empty-msg { padding: var(--ui-space-xl); text-align: center; color: var(--ui-color-ink-muted); }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; }
</style>
