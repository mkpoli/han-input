<script>
  // The songs of two districts in 清化觀風 (1904): the local text and its 譯 from the print, the Quốc Ngữ of 1973, a Chinese translation.
  import { t } from '../lib/i18n.svelte.js'
  import { cellAt, loadThanhHoa } from '../lib/thanh-hoa.js'

  let districts = $state.raw(/** @type {import('../lib/thanh-hoa.js').District[] | null} */ (null))
  let failed = $state(false)
  function load() {
    failed = false
    loadThanhHoa().then(list => { districts = list }).catch(() => { failed = true })
  }
  load()
</script>

{#snippet cut(/** @type {import('../lib/thanh-hoa.js').Cut} */ image, /** @type {string} */ label)}
  <figure>
    <figcaption class="ui-hint">{label}</figcaption>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="scroll" tabindex="0" role="region" aria-label={label}>
      <img class="ink" src={`/thanh-hoa/${image.src}.webp`} width={image.w} height={image.h} alt="" loading="lazy" style:inline-size={`${image.w / 32}rem`} />
    </div>
  </figure>
{/snippet}

{#snippet glyph(/** @type {import('../lib/thanh-hoa.js').Cut} */ sheet, /** @type {number} */ n, /** @type {string} */ label)}
  {@const at = cellAt(sheet, n)}
  <span class="ink cell" role="img" aria-label={label} style:background-image={`url(/thanh-hoa/${sheet.src}.webp)`} style:background-size={at.size} style:background-position={at.position}></span>
{/snippet}

{#snippet text(/** @type {import('../lib/thanh-hoa.js').Song} */ song)}
  <div class="text">
    <p lang="vi">{#each song.vi as line, i (i)}{#if i}<br />{/if}{line}{/each}</p>
    <details>
      <summary>{t('thanhHoa.chinese')}</summary>
      <p lang="zh-Hant">{#each song.zh as line, i (i)}{#if i}<br />{/if}{line}{/each}</p>
    </details>
  </div>
{/snippet}

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('thanhHoa.title')}</h1>
    <p class="ui-page-intro">{t('thanhHoa.intro')}</p>
  </header>

  {#if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {:else if !districts}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else}
    {#each districts as district (district.id)}
      <section class="ui-section" aria-labelledby={`th-${district.id}`}>
        <h2 id={`th-${district.id}`}><span lang="zh-Hant">{district.han}</span> <span class="ui-hint" lang="vi">{district.vi}</span></h2>
        <ol class="songs">
          {#each district.songs as song, i (song.id)}
            <li>
              <h3 class="ui-label">{t('thanhHoa.song', { n: i + 1 })} <span class="ui-hint">{t('thanhHoa.place', { leaf: song.leaf, page: song.page })}</span></h3>
              <div class="cuts">
                {@render cut(song.local, song.gloss || district.id === 'nx' ? t('thanhHoa.local') : t('thanhHoa.verse'))}
                {#if song.gloss}{@render cut(song.gloss, t('thanhHoa.gloss'))}{/if}
              </div>
              {@render text(song)}
            </li>
          {/each}
        </ol>
        {#if district.note}
          <div class="note">
            <h3 class="ui-label">{t('thanhHoa.note')} <span class="ui-hint">{t('thanhHoa.place', { leaf: district.note.leaf, page: district.note.page })}</span></h3>
            <div class="cuts">{@render cut(district.note.local, t('thanhHoa.print'))}</div>
            {@render text(district.note)}
          </div>
        {/if}
        <h3 class="ui-label">{t('thanhHoa.words')} <span class="ui-hint">{t('thanhHoa.local')} · {t('thanhHoa.gloss')}</span></h3>
        <ul class="words">
          {#each district.words as word (word.at)}
            <li>
              <span class="mean" lang="zh-Hant">{word.zh}</span>
              <span class="pair">
                {@render glyph(district.sheet, word.at, `${t('thanhHoa.local')}: ${word.read ?? word.vi}`)}
                <span class="read" lang="vi">{word.read ?? ''}</span>
              </span>
              <span class="pair">
                {#if word.by !== undefined}{@render glyph(district.sheet, word.by, `${t('thanhHoa.gloss')}: ${word.vi}`)}{:else}<span class="cell"></span>{/if}
                <span class="vi" lang="vi">{word.vi}</span>
              </span>
            </li>
          {/each}
        </ul>
      </section>
    {/each}
    <section class="sources" aria-labelledby="th-sources">
      <h2 id="th-sources" class="ui-label">{t('thanhHoa.sources')}</h2>
      <ul>
        <li><span lang="zh-Hant">王維貞《清化觀風》，成泰甲辰（1904）</span></li>
        <li><span lang="vi">Vương Duy Trinh, <cite>Thanh Hóa quan phong</cite>, phiên âm và dịch: Nguyễn Duy Tiếu, Sài Gòn, 1973</span></li>
        <li>{t('thanhHoa.machine')}</li>
      </ul>
    </section>
  {/if}
</div>

<style>
  h2{font-size:var(--ui-text-xl);margin-block:0 var(--ui-space-md)}
  h2 .ui-hint{font-weight:400}
  h3{margin-block:0 var(--ui-space-sm)}
  h3 .ui-hint{font-weight:400;text-transform:none;margin-inline-start:var(--ui-space-xs)}
  .songs{list-style:none;padding:0;margin:0 0 var(--ui-space-xl);display:grid;gap:var(--ui-space-xl)}
  .songs>li,.note{display:grid;grid-template-columns:minmax(0,max-content) minmax(18rem,1fr);gap:0 var(--ui-space-xl);align-items:start;border-block-start:1px solid var(--ui-color-border);padding-block-start:var(--ui-space-md)}
  .songs h3,.note h3{grid-column:1/-1}
  .note{margin-block-end:var(--ui-space-xl)}
  .cuts{display:flex;gap:var(--ui-space-lg);min-inline-size:0}
  figure{margin:0;min-inline-size:0}
  figcaption{font-size:var(--ui-text-xs);margin-block-end:var(--ui-space-xs)}
  .scroll{overflow-x:auto;scrollbar-width:thin}
  img{display:block;max-inline-size:none;block-size:auto}
  .text{max-inline-size:62ch;line-height:1.75}
  .text p{margin:0}
  details{margin-block-start:var(--ui-space-sm)}
  summary{inline-size:fit-content;min-block-size:2.75rem;align-content:center;cursor:pointer;color:var(--ui-color-accent)}
  .words{list-style:none;padding:0;margin:0 0 var(--ui-space-xl);display:grid;grid-template-columns:repeat(auto-fill,minmax(18rem,1fr));gap:0 var(--ui-space-xl)}
  .words li{display:grid;grid-template-columns:1.2fr 1fr 1fr;align-items:center;gap:var(--ui-space-sm);border-block-end:1px solid var(--ui-color-border);padding-block:var(--ui-space-xs)}
  .pair{display:grid;justify-items:center;font-size:var(--ui-text-sm);text-align:center}
  .read:empty::before{content:'\00a0'}
  .cell{display:block;inline-size:3.25rem;block-size:3.25rem}
  .sources{font-size:var(--ui-text-sm)}
  .sources ul{padding-inline-start:1.2em;margin-block:var(--ui-space-sm) 0}
  @media(max-width:760px){.songs>li,.note{grid-template-columns:minmax(0,1fr);gap:var(--ui-space-md)}}
  @media (prefers-color-scheme:dark){:global(:root:not([data-theme='light'])) .ink{filter:invert(1)}}
  :global(:root[data-theme='dark']) .ink{filter:invert(1)}
</style>
