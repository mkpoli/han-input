<script>
  // Zhuang words with the characters (Sawndip) that write them, their meanings and the sources.
  import { zhuangToIpa } from '../../src/bouyei-zhuang.js'
  import { hasHan, SIMPLIFIED } from '../../src/script.js'
  import { findPart } from '../lib/data.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, link, route, setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import SawndipPlaces from '../ui/SawndipPlaces.svelte'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import { findSawndip, isDescription, loadSawndip, sawndipTerms } from '../lib/sawndip.js'

  /** @typedef {import('../lib/sawndip.js').SawndipEntry} SawndipEntry */
  /** @typedef {import('../lib/sawndip.js').SawndipForm} SawndipForm */
  const PAGE = 60
  const MATCHES = /** @type {const} */ ([['form', 'sawndip.byForm'], ['meaning', 'sawndip.byMeaning'], ['part', 'sawndip.byPart']])

  let rows = $state.raw(/** @type {SawndipEntry[] | null} */ (null))
  let failed = $state(false)
  let limit = $state(PAGE)
  let by = $state(/** @type {import('../lib/sawndip.js').SawndipMatch | ''} */ (''))
  let simple = $state.raw((/** @type {string} */ text) => text)
  let partsFailed = $state(false)
  let partsAsked = $state(0)
  let parts = $state.raw(/** @type {Map<string, ReadonlySet<string>>} */ (new Map()))
  function load() {
    failed = false
    loadSawndip().then(list => { rows = list }).catch(() => { failed = true })
  }
  load()

  // A Han query is compared in simplified form, so either script finds a meaning.
  $effect(() => {
    if (!hasHan(route.q)) return
    void import('opencc-js/t2cn').then(({ Converter }) => { simple = Converter(SIMPLIFIED) }).catch(() => {})
  })
  $effect(() => {
    const asked = sawndipTerms(route.q).filter(term => [...term].length === 1 && hasHan(term))
    void partsAsked
    let current = true
    partsFailed = false
    void Promise.all(asked.map(async term => /** @type {const} */ ([term, new Set(await findPart(term))])))
      .then(found => { if (current) parts = new Map(found) }).catch(() => { if (current) { parts = new Map(); partsFailed = true } })
    return () => { current = false }
  })
  $effect.pre(() => { void route.q; limit = PAGE; by = '' })

  const matches = $derived(findSawndip(rows ?? [], route.q, parts, simple))
  const list = $derived(by ? matches.filter(item => item.by === by) : matches)
  const shown = $derived(list.slice(0, limit))
  $effect(() => { void loadGlyphs(shown.flatMap(({ row }) => row.forms.flatMap(item => (isDescription(item.form) ? [] : item.form)))) })

  const chinese = $derived(i18n.locale.startsWith('zh'))
  const simplifiedPage = $derived(i18n.locale === 'zh-Hans')
  const zhLang = $derived(simplifiedPage ? 'zh-Hans' : 'zh-Hant')
  /** @param {import('../../scripts/sources/sawndip-words.mjs').SawndipNote | undefined} note */
  const zhNote = note => (simplifiedPage && note?.hans) || note?.zh || ''
  /** The meaning stated for one character, in English where the source has no Chinese one, unless it only repeats the one meaning of the row.
   * @param {SawndipForm['note']} note @param {{ lang: string, list: string[], rest: string[] }} meanings @param {SawndipEntry} row */
  function noteOf(note, { lang, list, rest }, row) {
    const zh = lang === 'en' ? '' : zhNote(note)
    const text = zh || (note?.en ?? '')
    const repeats = list.length + rest.length === 1 && [...list, ...rest, ...(row.en.length === 1 ? row.en : [])].some(meaning => meaning.includes(text))
    return { text: repeats ? '' : text, lang: zh ? lang : 'en' }
  }
  /** The meanings of a word in the language of the page, or in the other one; without either, those stated for its characters.
   * @param {SawndipEntry} row */
  function meaningsOf(row) {
    const zh = chinese ? row.zh.length > 0 : !row.en.length && row.zh.length > 0
    if (zh) return { lang: zhLang, list: simplifiedPage ? row.hans : row.zh, rest: chinese ? row.rest : [] }
    if (row.en.length) return { lang: 'en', list: row.en, rest: [] }
    const notes = row.forms.flatMap(item => (item.note ? [item.note] : []))
    const inChinese = notes.map(zhNote).filter(Boolean)
    if (inChinese.length && (chinese || !notes.some(note => note.en))) return { lang: zhLang, list: [...new Set(inChinese)], rest: [] }
    return { lang: 'en', list: [...new Set(notes.map(note => note.en).filter(Boolean))], rest: [] }
  }
  /** @param {SawndipForm} item */
  const sourcesOf = item => [zhNote(item.note), item.note?.en, item.sources.map(id => (id === 'table' ? 'DracoLoong' : 'Wiktionary')).join(', ')].filter(Boolean).join(' · ')
  /** The characters not yet judged to go with a reading of some place. @param {SawndipEntry} row */
  function unplaced(row) {
    const placed = new Set(row.senses?.flatMap(sense => [...sense.lines.flatMap(line => line.by.flatMap(item => item.forms)), ...sense.kun ?? []]))
    return row.forms.filter(item => !placed.has(item.form))
  }
  /** @param {string} word */
  const ipaOf = word => word.split(' ').map(zhuangToIpa).filter(Boolean).join(' ')
</script>

{#snippet glyph(/** @type {SawndipForm} */ item, /** @type {SawndipEntry} */ row)}
  {#if isDescription(item.form)}
    <a class="glyph" aria-label={`${item.form} ${row.word}`} title={`${item.form} · ${sourcesOf(item)}`} href={`https://ids.mkpo.li/${encodeURIComponent(item.form)}`} target="_blank" rel="noopener noreferrer"><span class="drawn"><RccGlyph ids={item.form} size="sm" /></span></a>
  {:else}
    <a class="glyph" lang="und-Hani" title={sourcesOf(item)} href={link('sawndip', { q: route.q, c: item.form })}
      aria-current={route.c === item.form ? 'true' : undefined} onclick={event => follow(event, () => choose(item.form))}>{item.form}</a>
  {/if}
{/snippet}

{#snippet character(/** @type {SawndipForm} */ item, /** @type {SawndipEntry} */ row, /** @type {{ lang: string, list: string[], rest: string[] }} */ meanings)}
  {@const note = noteOf(item.note, meanings, row)}
  <span class="form">
    {@render glyph(item, row)}
    {#if note.text}<span class="note" lang={note.lang}>{note.text}</span>{/if}
  </span>
{/snippet}

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <h1 class="ui-page-title">{t('sawndip.title')}</h1>
    <p class="ui-page-intro">{t('sawndip.intro')}</p>
  </header>

  <div class="controls">
    <input class="ui-input" type="search" data-primary spellcheck="false" autocomplete="off" autocapitalize="off"
      aria-label={t('sawndip.search')} placeholder={t('sawndip.search')} value={route.q}
      oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) setQuery(event.currentTarget.value) }}
      oncompositionend={event => setQuery(event.currentTarget.value)} />
    {#if route.q.trim()}
      <div class="ui-chip-row" role="group" aria-label={t('sawndip.search')}>
        <button type="button" class="ui-chip" aria-pressed={!by} onclick={() => { by = '' }}>{t('roles.all')}<span class="ui-count">{rows ? matches.length : '…'}</span></button>
        {#each MATCHES as [kind, label] (kind)}
          <button type="button" class="ui-chip" aria-pressed={by === kind} onclick={() => { by = kind }}>{t(label)}<span class="ui-count">{rows ? matches.filter(item => item.by === kind).length : '…'}</span></button>
        {/each}
      </div>
      {#if partsFailed && !failed}
        <p role="status" class="ui-hint">{t('sawndip.byPart')}: {t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={() => { partsAsked += 1 }}>{t('charset.retry')}</button></p>
      {/if}
    {/if}
  </div>

  {#if failed}
    <p role="status" class="ui-hint">{t('charset.error')} <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button></p>
  {:else if !rows}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else if !list.length}
    <p role="status" class="ui-hint">{t('find.none')}</p>
  {:else}
    <!-- The phone layout sets display on the rows, which can take their table roles away. -->
    <!-- svelte-ignore a11y_no_redundant_roles -->
    <table role="table" aria-label={t('sawndip.title')}>
      <thead role="rowgroup"><tr role="row">
        <th scope="col" role="columnheader">{t('etymons.word')}</th>
        <th scope="col" role="columnheader">{t('sawndip.meaning')}</th>
        <th scope="col" role="columnheader">{t('etymons.characters')}</th>
      </tr></thead>
      <tbody role="rowgroup">
        {#each shown as { row } (row.word)}
          {@const meanings = meaningsOf(row)}
          {@const ipa = ipaOf(row.word)}
          <tr role="row">
            <th scope="row" role="rowheader"><span class="word" lang="za">{row.word}</span>{#if ipa}<span class="ui-hint ipa" lang="za-fonipa">{ipa}</span>{/if}</th>
            <td class="meaning" role="cell">
              {#if meanings.list.length + meanings.rest.length > 1}<ol>{#each meanings.list as text (text)}<li lang={meanings.lang} class:other={chinese && meanings.lang === 'en'}>{text}</li>{/each}{#each meanings.rest as text (text)}<li lang="en" class="other">{text}</li>{/each}</ol>
              {:else if meanings.list.length}<span lang={meanings.lang} class:other={chinese && meanings.lang === 'en'}>{meanings.list[0]}</span>
              {:else}<span class="ui-hint">{t('sawndip.noMeaning')}</span>{/if}
            </td>
            <td class="chars" role="cell"><div>{#each unplaced(row) as item (item.form)}{@render character(item, row, meanings)}{/each}</div></td>
          </tr>
          {#if row.senses}
            <tr role="row" class="places"><td role="cell" colspan="3">
              <SawndipPlaces senses={row.senses} forms={row.forms}>
                {#snippet character(item)}{@render glyph(item, row)}{/snippet}
              </SawndipPlaces>
            </td></tr>
          {/if}
        {/each}
      </tbody>
    </table>
    {#if list.length > limit}<button class="ui-button more" type="button" onclick={() => { limit += PAGE }}>{t('etymons.more', { count: Math.min(PAGE, list.length - limit) })}</button>{/if}
  {/if}
  <p class="ui-hint credits">
    <a href="https://github.com/DracoLoong/sawndip-tables">DracoLoong, Sawndip table</a> (<a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL-3.0</a>) ·
    <a href="https://en.wiktionary.org/wiki/Category:Zhuang_language">Wiktionary</a>, <a lang="zh" href="https://zh.wiktionary.org/wiki/Category:壯語">維基詞典</a> (<a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>) ·
    <a href="https://abvd.eva.mpg.de/austronesian/">ABVD</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), <span lang="zh">張均如等《壯語方言研究》1999</span> ·
    <a href="http://sealang.net/sala/archives/pdf8/gregerson1998puzzles.pdf">Gregerson & Edmondson 1998</a> ·
    <a href="https://doi.org/10.16726/j.cnki.bsxb.2022.06.018">{t('sawndip.liShenglan')}</a> ·
    {t('sawndip.langSonSource')} ·
    {t('sawndip.wangYuzhou')} ·
    <a lang="zh" href="https://github.com/osfans/MCPDict">漢字音典</a> ·
    <a lang="zh" href="https://zi.tools/?secondary=character_set&set=G%E5%B8%83%E4%BE%9D">字統網</a>（<span lang="zh">荔波《布依方塊古文字》</span>） ·
    <a lang="vi" href="https://nomfoundation.org/nom-tools/Tu-Dien-Chu-Nom-Tay?uiLang=en">Từ điển chữ Nôm Tày</a>, Hoàng Triều Ân 2003, © VNPF
  </p>
</div>

<style>
  .controls{display:grid;gap:var(--ui-space-sm);margin-block-end:var(--ui-space-lg)}
  input[type=search]{inline-size:100%;min-inline-size:0}
  table{border-collapse:collapse;inline-size:100%;table-layout:fixed}
  th,td{text-align:start;vertical-align:top;padding:var(--ui-space-sm) var(--ui-space-md) var(--ui-space-sm) 0;overflow-wrap:anywhere}
  thead th{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  thead th:first-child{inline-size:18%}
  thead th:nth-child(2){inline-size:30%}
  tbody tr{border-block-start:1px solid var(--ui-color-border)}
  tbody th{font-weight:inherit}
  .word{font-size:var(--ui-text-lg)}
  .ipa{display:block}
  ol{margin:0;padding-inline-start:1.4em}
  .meaning{line-height:1.5}
  .other{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .chars>div{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-sm)}
  .form{display:inline-grid;justify-items:center;align-content:start;max-inline-size:5rem}
  .glyph{position:relative;display:grid;place-items:center;min-inline-size:2.5rem;min-block-size:2.75rem;font:1.75rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  .glyph:hover,.glyph[aria-current=true]{background:var(--ui-color-accent-soft)}
  .drawn{display:block;inline-size:2.1rem;block-size:2.1rem}
  .note{font-size:var(--ui-text-xs);line-height:1.3;text-align:center;color:var(--ui-color-ink-soft)}
  .places td{padding-block:0 var(--ui-space-lg);border:0}
  tbody tr.places{border:0}
  .more{margin-block-start:var(--ui-space-md)}
  .credits{margin-block-start:var(--ui-space-xl)}
  @media(max-width:640px){
    table,tbody{display:block}
    thead{position:absolute;clip-path:inset(50%);inline-size:1px;block-size:1px;overflow:hidden}
    tbody tr{display:grid;gap:var(--ui-space-xs);padding-block:var(--ui-space-sm)}
    tbody :is(th,td){padding:0}
    .ipa{display:inline;margin-inline-start:var(--ui-space-sm)}
    td:not(:has(*)){display:none}
  }
</style>
