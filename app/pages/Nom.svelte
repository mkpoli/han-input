<script>
  // How dated dictionaries write a Vietnamese word in Chữ Nôm, in the order of the books.
  import { t } from '../lib/i18n.svelte.js'
  import { follow, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import { findNom, loadNom, scanUrl } from '../lib/nom.js'

  let table = $state.raw(/** @type {import('../lib/nom.js').NomTable | null} */ (null))
  let failed = $state(false)
  function load() {
    failed = false
    loadNom().then(file => { table = file }).catch(() => { failed = true })
  }
  load()

  const list = $derived(findNom(table?.words ?? [], route.q))
  $effect(() => { void loadGlyphs(list.flatMap(row => Object.values(row.uses).flatMap(use => use.char ?? []))) })
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('nom.title')}</h1>
    <p class="ui-page-intro">{t('nom.intro')}</p>
  </header>

  <input class="ui-input" type="search" data-primary spellcheck="false" autocomplete="off" autocapitalize="off"
    aria-label={t('nom.search')} placeholder={t('nom.search')} value={route.q}
    oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) setQuery(event.currentTarget.value) }}
    oncompositionend={event => setQuery(event.currentTarget.value)} />

  {#if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {:else if !table}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else if !list.length}
    <p role="status" class="ui-hint">{t('find.none')}</p>
  {:else}
    <!-- The phone layout sets display on the rows, which can take their table roles away. -->
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <table role="table" aria-label={t('nom.title')}>
      <thead role="rowgroup"><tr role="row">
        <th scope="col" role="columnheader">{t('etymons.word')}</th>
        {#each table.books as book (book.id)}
          <th scope="col" role="columnheader"><span lang="zh-Hant">{book.title}</span><span class="year">{book.year}</span></th>
        {/each}
      </tr></thead>
      <tbody role="rowgroup">
        {#each list as row (row.word)}
          <tr role="row">
            <th scope="row" role="rowheader" class="word" lang="vi">{row.word}</th>
            {#each table.books as book (book.id)}
              {@const use = row.uses[book.id]}
              <td role="cell">
                {#if use}
                  <span class="book" aria-hidden="true"><span lang="zh-Hant">{book.title}</span><span class="year">{book.year}</span></span>
                  {#if use.char}
                  {@const char = use.char}
                  <a class="glyph" lang="und-Hani" aria-label={`${char} ${row.word}, ${book.title}`} href={link('nom', { q: route.q, c: char })}
                    aria-current={route.c === char ? 'true' : undefined} onclick={event => follow(event, () => choose(char))}>{char}</a>
                  {:else if use.ids}
                  <a class="glyph" aria-label={`${use.ids} ${row.word}, ${book.title}`} title={use.ids} href={`https://ids.mkpo.li/${encodeURIComponent(use.ids)}`} target="_blank" rel="noopener noreferrer">
                    <span class="drawn"><RccGlyph ids={use.ids} size="sm" /></span></a>
                  {/if}
                  <span class="ui-hint place">{#if use.head}<span lang="zh-Hant">{use.head}</span>{/if}
                    <a href={scanUrl(book, use)} aria-label={`${book.title} ${row.word}, ${t(`nom.${book.place}`, { n: use.page ?? use.n })}`} target="_blank" rel="noopener noreferrer">{t(`nom.${book.place}`, { n: use.page ?? use.n })}</a></span>
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
  <p class="ui-hint credits">
    <a href="https://archive.org/details/chi-nam-ngoc-am-giai-nghia-hia">Internet Archive</a> ·
    <a lang="vi" href="https://viet-dien.com/">Việt Điển</a> (CC BY 4.0) ·
    <a href="https://vi.wikisource.org/wiki/M%E1%BB%A5c_l%E1%BB%A5c:%C4%90%E1%BA%A1i_Nam_qu%E1%BA%A5c_%C3%A2m_t%E1%BB%B1_v%E1%BB%8B_1.pdf">Wikisource</a> (CC BY-SA 4.0)
  </p>
</div>

<style>
  input[type=search]{inline-size:100%;min-inline-size:0;margin-block-end:var(--ui-space-lg)}
  table{border-collapse:collapse;inline-size:100%;table-layout:fixed}
  th,td{text-align:start;vertical-align:top;padding:var(--ui-space-sm) var(--ui-space-sm) var(--ui-space-sm) 0;overflow-wrap:anywhere}
  thead th{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  thead th:first-child{inline-size:22%}
  thead .year{display:block;font-weight:inherit}
  .year{font-variant-numeric:tabular-nums}
  tbody tr{border-block-start:1px solid var(--ui-color-border)}
  tbody th{font-weight:inherit;font-size:var(--ui-text-lg)}
  .book{display:none}
  .glyph{display:inline-grid;place-items:center;min-inline-size:2.75rem;min-block-size:2.75rem;margin-inline-start:-.4rem;font:1.9rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  .glyph:hover,.glyph[aria-current=true]{background:var(--ui-color-accent-soft)}
  .drawn{display:block;inline-size:2.3rem;block-size:2.3rem}
  .place{display:flex;flex-wrap:wrap;gap:0 var(--ui-space-sm);font-size:var(--ui-text-sm)}
  .credits{margin-block-start:var(--ui-space-xl)}
  @media(max-width:640px){
    table,tbody{display:block}
    thead{position:absolute;clip-path:inset(50%);inline-size:1px;block-size:1px;overflow:hidden}
    tbody tr{display:grid;grid-template-columns:1fr 1fr;gap:var(--ui-space-sm);padding-block:var(--ui-space-sm)}
    tbody :is(th,td){padding:0}
    tbody th{grid-column:1/-1}
    td:not(:has(*)){display:none}
    .book{display:grid;font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  }
</style>
