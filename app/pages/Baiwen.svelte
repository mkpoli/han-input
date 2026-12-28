<script>
  // The made and borrowed characters of the Bai (方塊白文) in 韋韌 2017, with reading, meaning, parts and page.
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import { findBaiwen, KINDS, loadBaiwen } from '../lib/baiwen.js'

  /** @typedef {import('../lib/baiwen.js').BaiwenEntry} BaiwenEntry */
  const PAGE = 60

  let entries = $state.raw(/** @type {BaiwenEntry[] | null} */ (null))
  let failed = $state(false)
  let limit = $state(PAGE)
  let kind = $state(/** @type {import('../lib/baiwen.js').BaiwenKind | ''} */ (''))
  function load() {
    failed = false
    loadBaiwen().then(list => { entries = list }).catch(() => { failed = true })
  }
  load()
  $effect.pre(() => { void route.q; limit = PAGE; kind = '' })

  const matches = $derived(findBaiwen(entries ?? [], route.q))
  const list = $derived(kind ? matches.filter(entry => entry.kind === kind) : matches)
  const shown = $derived(list.slice(0, limit))
  $effect(() => { void loadGlyphs(shown.flatMap(entry => entry.char ?? [])) })

  const simplified = $derived(i18n.locale === 'zh-Hans')
  const zhLang = $derived(simplified ? 'zh-Hans' : 'zh-Hant')
  /** @param {BaiwenEntry} entry */
  const meaning = entry => (simplified ? entry.hans : entry.zh) ?? ''
  /** @param {BaiwenEntry} entry */
  const word = entry => (simplified ? entry.wordHans : entry.word) ?? ''
  /** @param {BaiwenEntry} entry */
  const partsOf = entry => /** @type {const} */ ([['baiwen.sense', entry.sense], ['baiwen.sound', entry.sound], ['baiwen.mark', entry.mark]])
    .flatMap(([label, parts]) => (parts ? [{ label, text: parts.join('、') }] : []))
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('baiwen.title')}</h1>
    <p class="ui-page-intro">{t('baiwen.intro')}</p>
  </header>

  <div class="controls">
    <input class="ui-input" type="search" data-primary spellcheck="false" autocomplete="off" autocapitalize="off"
      aria-label={t('baiwen.search')} placeholder={t('baiwen.search')} value={route.q}
      oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) setQuery(event.currentTarget.value) }}
      oncompositionend={event => setQuery(event.currentTarget.value)} />
    {#if entries}
      <div class="ui-chip-row" role="group" aria-label={t('baiwen.made')}>
        <button type="button" class="ui-chip" aria-pressed={!kind} onclick={() => { kind = ''; limit = PAGE }}>{t('roles.all')}<span class="ui-count">{matches.length}</span></button>
        {#each KINDS as id (id)}
          {@const count = matches.filter(entry => entry.kind === id).length}
          {#if count}<button type="button" class="ui-chip" aria-pressed={kind === id} onclick={() => { kind = id; limit = PAGE }}>{t(`baiwen.kind.${id}`)}<span class="ui-count">{count}</span></button>{/if}
        {/each}
      </div>
    {/if}
  </div>

  {#if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {:else if !entries}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else if !list.length}
    <p role="status" class="ui-hint">{t('find.none')}</p>
  {:else}
    <!-- The phone layout sets display on the rows, which can take their table roles away. -->
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <table role="table" aria-label={t('baiwen.title')}>
      <thead role="rowgroup"><tr role="row">
        <th scope="col" role="columnheader">{t('baiwen.character')}</th>
        <th scope="col" role="columnheader">{t('baiwen.reading')}</th>
        <th scope="col" role="columnheader">{t('sawndip.meaning')}</th>
        <th scope="col" role="columnheader">{t('baiwen.made')}</th>
        <th scope="col" role="columnheader">{t('baiwen.page')}</th>
      </tr></thead>
      <tbody role="rowgroup">
        {#each shown as entry (entry.at)}
          <tr role="row">
            <th scope="row" role="rowheader">
              {#if entry.char}
                {@const char = entry.char}
                <a class="glyph" lang="und-Hani" title={entry.ids} href={link('baiwen', { q: route.q, c: char })} aria-current={route.c === char ? 'true' : undefined} onclick={event => follow(event, () => choose(char))}>{char}</a>
              {:else if entry.ids}
                <a class="glyph" aria-label={entry.ids} title={entry.ids} href={`https://ids.mkpo.li/${encodeURIComponent(entry.ids)}`} target="_blank" rel="noopener noreferrer"><span class="drawn"><RccGlyph ids={entry.ids} size="sm" /></span></a>
              {/if}
            </th>
            <td class="ipa" role="cell" lang="bca-fonipa">{entry.ipa}</td>
            <td class="meaning" role="cell">
              {#if meaning(entry)}<span lang={zhLang}>{meaning(entry)}</span>{#if word(entry)}<span class="word" lang={zhLang}>{word(entry)}</span>{/if}
              {:else}<span class="ui-hint">{t('sawndip.noMeaning')}</span>{/if}
            </td>
            <td class="made" role="cell"><span class="kind">{t(`baiwen.kind.${entry.kind}`)}</span>{#if entry.short}<span class="part"><small>{t('baiwen.short')}</small></span>{/if}{#each partsOf(entry) as part (part.label)}<span class="part"><small>{t(part.label)}</small><span lang="und-Hani">{part.text}</span></span>{/each}</td>
            <td class="page" role="cell" title={t('baiwen.row', { at: entry.at })}>{entry.page}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if list.length > limit}<button class="ui-button more" type="button" onclick={() => { limit += PAGE }}>{t('etymons.more', { count: Math.min(PAGE, list.length - limit) })}</button>{/if}
  {/if}
  <p class="ui-hint credits" lang="zh-Hant">韋韌《〈雲龍白曲殘本〉文字整理與研究》，社會科學文獻出版社，2017年，68–99、108–135頁</p>
</div>

<style>
  .controls{display:grid;gap:var(--ui-space-sm);margin-block-end:var(--ui-space-lg)}
  input[type=search]{inline-size:100%;min-inline-size:0}
  table{border-collapse:collapse;inline-size:100%;table-layout:fixed}
  th,td{text-align:start;vertical-align:middle;padding:var(--ui-space-sm) var(--ui-space-md) var(--ui-space-sm) 0;overflow-wrap:anywhere}
  thead th{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  thead th:first-child{inline-size:5.5rem}
  thead th:nth-child(2){inline-size:16%}
  thead th:nth-child(3){inline-size:26%}
  thead th:last-child{inline-size:4.5rem}
  tbody tr{border-block-start:1px solid var(--ui-color-border)}
  tbody th{font-weight:inherit}
  .glyph{display:grid;place-items:center;inline-size:3rem;block-size:3rem;font:2rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  .glyph:hover,.glyph[aria-current=true]{background:var(--ui-color-accent-soft)}
  .drawn{display:block;inline-size:2.3rem;block-size:2.3rem}
  .ipa{font-size:var(--ui-text-lg)}
  .word{margin-inline-start:var(--ui-space-sm);font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .kind{margin-inline-end:var(--ui-space-md)}
  .part{display:inline-block;margin-inline-end:var(--ui-space-md)}
  .part small{margin-inline-end:.35em;font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .page{font-variant-numeric:tabular-nums;color:var(--ui-color-ink-soft)}
  .more{margin-block-start:var(--ui-space-md)}
  .credits{margin-block-start:var(--ui-space-xl)}
  @media(max-width:640px){
    table,tbody{display:block}
    thead{position:absolute;clip-path:inset(50%);inline-size:1px;block-size:1px;overflow:hidden}
    tbody tr{display:grid;grid-template-columns:3.5rem 1fr auto;column-gap:var(--ui-space-sm);padding-block:var(--ui-space-sm)}
    tbody :is(th,td){padding:0}
    tbody th{grid-row:1/4}
    .meaning{grid-column:2/4;grid-row:2}
    .made{grid-column:2/4;grid-row:3;font-size:var(--ui-text-sm)}
    .page{grid-column:3;grid-row:1}
  }
</style>
