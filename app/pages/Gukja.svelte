<script>
  // The Korean characters for sounds (音譯字) and 口訣 marks, set out as a rhyme table.
  import { t } from '../lib/i18n.svelte.js'
  import { follow, link, route } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { chartsOf, loadGukja, toneOf } from '../lib/gukja.js'
  import RccGlyph from '../ui/RccGlyph.svelte'

  let entries = $state.raw(/** @type {import('../lib/gukja.js').GukjaEntry[] | null} */ (null))
  let failed = $state(false)
  function load() {
    failed = false
    loadGukja().then(list => { entries = list }).catch(() => { failed = true })
  }
  load()

  const parts = $derived(chartsOf(entries ?? []))
  $effect(() => { void loadGlyphs((entries ?? []).flatMap(entry => entry.char ?? [])) })
</script>

{#snippet glyph(/** @type {import('../lib/gukja.js').GukjaEntry} */ entry)}
  {@const title = `${entry.reading ? entry.reading + ' · ' : ''}${entry.ids}${entry.gugyeol ? ' · ' + t('gukja.gugyeol') : ''}`}
  {#if entry.char}
    {@const char = entry.char}
    <a class="glyph" class:gugyeol={entry.gugyeol} lang="und-Hani" {title} href={link('gukja', { c: char })} aria-current={route.c === char ? 'true' : undefined} onclick={event => follow(event, () => choose(char))}>{char}</a>
  {:else}
    <a class="glyph" aria-label={entry.ids} {title} href={`https://ids.mkpo.li/${encodeURIComponent(entry.ids)}`} target="_blank" rel="noopener noreferrer"><span class="drawn"><RccGlyph ids={entry.ids} size="sm" /></span></a>
  {/if}
{/snippet}

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('gukja.title')}</h1>
    <p class="ui-page-intro">{t('gukja.intro')}</p>
  </header>

  {#if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {:else if !entries}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else}
    <p class="key"><span class="glyph gugyeol" lang="und-Hani" aria-hidden="true">厼</span>{t('gukja.gugyeol')}</p>
    {#each parts.charts as chart (chart.id)}
      <section class="ui-section">
        {#if chart.id !== 'tongue-s'}<h2 class="ui-label">{t(`gukja.group.${chart.id}`)}</h2>{/if}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="wrap" role="region" aria-label={chart.finals.map(head => head.final || t('gukja.none')).join(' ')} tabindex="0">
          <table>
            <thead>
              <tr><td class="corner" rowspan="3" colspan="2"></td>{#each chart.finals as head (head.final)}<th id="{chart.id}-f{head.final}" colspan={head.span}>{t(`gukja.tone.${toneOf(head.final)}`)} {head.final ? t('gukja.final', { final: head.final }) : t('gukja.none')} <span class="ui-count">{head.count}</span></th>{/each}</tr>
              <tr>{#each chart.hus as { hu, span, final }, i (i)}<th id="{chart.id}-{hu}{final}" headers="{chart.id}-f{final}" colspan={span}>{t(`gukja.hu.${hu}`)}</th>{/each}</tr>
              <tr>{#each chart.columns as column (column.final + column.vowel)}<th id="{chart.id}-v{column.vowel}{column.final}" headers="{chart.id}-f{column.final} {chart.id}-{column.hu}{column.final}" class="letter" lang="ko">{column.vowel}</th>{/each}</tr>
            </thead>
            <tbody>
              {#each chart.rows as row (row.initial)}
                <tr>
                  {#if row.span}<th id="{chart.id}-{row.place}" class="place" rowspan={row.span}>{t(`gukja.place.${row.place}`)}</th>{/if}
                  <th id="{chart.id}-i{row.initial}" headers="{chart.id}-{row.place}" class="letter" lang="ko">{row.initial}</th>
                  {#each row.cells as cell, i (i)}
                    {@const { final, hu, vowel } = chart.columns[i]}
                    <td headers={[`f${final}`, hu + final, `v${vowel}${final}`, row.place, `i${row.initial}`].map(name => `${chart.id}-${name}`).join(' ')}>{#if cell.length}<span class="reading" lang="ko">{cell[0].reading}</span><span class="glyphs">{#each cell as entry (entry.ids)}{@render glyph(entry)}{/each}</span>{/if}</td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </section>
    {/each}
    {#if parts.left.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('gukja.left')}</h2>
        <ul>
          {#each parts.left as entry (entry.ids)}<li>{@render glyph(entry)}<span class="reading" lang={entry.reading ? 'ko' : undefined}>{entry.reading || t('gukja.unread')}</span></li>{/each}
        </ul>
      </section>
    {/if}
  {/if}
  <p class="ui-hint credits"><span lang="ko">한국어 위키백과, <a href="https://ko.wikipedia.org/w/index.php?oldid=42393816" target="_blank" rel="noopener noreferrer">국자의 음역자와 구결자</a></span>, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a></p>
</div>

<style>
  .key{margin-block-end:var(--ui-space-lg);display:flex;align-items:center;gap:var(--ui-space-xs);font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .wrap{overflow-x:auto;scrollbar-width:thin;scrollbar-color:var(--ui-color-border) transparent}
  table{border-collapse:separate;border-spacing:0;border-block-start:1px solid var(--ui-color-border);border-inline-start:1px solid var(--ui-color-border)}
  th,td{padding:var(--ui-space-2xs) var(--ui-space-xs);border:solid var(--ui-color-border);border-width:0 1px 1px 0;text-align:center;font-weight:normal;font-size:var(--ui-text-sm);white-space:nowrap}
  th{color:var(--ui-color-ink-soft)}
  tbody th,.corner{background:var(--ui-color-canvas);position:sticky;z-index:1}
  .corner{inset-inline-start:0}
  .place{inset-inline-start:0;inline-size:2.25rem;min-inline-size:2.25rem}
  tbody .letter{inset-inline-start:2.25rem}
  .letter{font-size:var(--ui-text-lg);color:var(--ui-color-ink)}
  .reading{display:block;font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .glyphs{display:flex;flex-wrap:wrap;justify-content:center;max-inline-size:5rem;margin-inline:auto}
  .glyph{display:grid;place-items:center;inline-size:2.25rem;block-size:2.25rem;font:1.6rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  a.glyph:hover,.glyph[aria-current=true]{background:var(--ui-color-accent-soft)}
  .gugyeol{position:relative}
  .gugyeol::after{content:'';position:absolute;inset:auto 20% 0;block-size:2px;background:var(--ui-color-accent)}
  .drawn{display:block;inline-size:1.75rem;block-size:1.75rem}
  ul{display:flex;flex-wrap:wrap;gap:var(--ui-space-lg);margin:0;padding:0;list-style:none}
  li{text-align:center}
  li .glyph{margin-inline:auto}
  .credits{margin-block-start:var(--ui-space-xl)}
</style>
