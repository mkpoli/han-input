<script>
  // Every registered variation sequence of a Han character, by character, with its forms side by side.
  import Wiki from '../ui/Wiki.svelte'
  import VariationRow from '../ui/VariationRow.svelte'
  import { findPart, loadChars, loadVariationIndex } from '../lib/data.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { route, setQuery } from '../lib/route.svelte.js'
  import { KANGXI_RADICALS } from '../../src/radicals.js'
  import { filterRows, parseQuery, partQuery } from '../../src/variation.js'

  const CHUNK = 8
  const FORMS = [2, 3, 5, 10, 20]

  let index = $state.raw(/** @type {import('../../src/variation.js').Index | null} */ (null))
  let failed = $state(false)
  loadVariationIndex().then(found => { index = found }, () => { failed = true })
  /** @type {Map<string, import('../lib/data.js').CharRow>} */
  let about = $state.raw(new Map())
  loadChars().then(map => { about = map }, () => {})

  let collection = $state('-1')
  let radical = $state('0')
  let strokes = $state('0')
  let forms = $state('0')
  let onlyDifferent = $state(false)

  const asked = $derived(parseQuery(route.q))
  /** @type {{ char: string, holders: ReadonlySet<string> | null }} */
  let part = $state.raw({ char: '', holders: null })
  $effect(() => {
    const char = asked.part
    if (!char || part.char === char) return
    part = { char, holders: null }
    findPart(char).then(found => { if (part.char === char) part = { char, holders: new Set([char, ...found]) } }, () => { if (part.char === char) part = { char, holders: new Set() } })
  })
  const waiting = $derived(Boolean(asked.part) && (part.char !== asked.part || !part.holders))
  const nothingAsked = $derived(Boolean(route.q.trim()) && !asked.part && !asked.chars.length)
  const typed = $derived(asked.part || route.q)
  const single = $derived(asked.part || (asked.chars.length === 1 ? asked.chars[0] : ''))

  const rows = $derived(!index || waiting || nothingAsked ? [] : filterRows(index.chars, {
    chars: asked.chars,
    part: asked.part ? part.holders : null,
    collection: Number(collection),
    radical: Number(radical),
    strokes: Number(strokes),
    forms: Number(forms),
  }, char => about.get(char)))
  const strokeCounts = $derived([...new Set((index?.chars ?? []).map(([char]) => about.get(char)?.strokes ?? 0))].filter(Boolean).sort((a, b) => a - b))

  let shown = $state(CHUNK)
  $effect(() => { void rows; shown = CHUNK })
  /** @type {HTMLElement | undefined} */
  let end = $state()
  $effect(() => {
    if (!end) return
    void shown
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && shown < rows.length) shown += CHUNK
    }, { root: end.closest('main'), rootMargin: '900px' })
    observer.observe(end)
    return () => observer.disconnect()
  })

  const number = (/** @type {number} */ value) => value.toLocaleString(i18n.locale)
  const counts = $derived(index?.counts)
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('variation.title')}</h1>
      <Wiki />
    </div>
    <p class="ui-page-intro">{t('variation.intro')}</p>
    {#if counts}
      <dl class="counts">
        <div><dt>{t('variation.count.sequences')}</dt><dd>{number(counts.sequences)}</dd></div>
        <div><dt>{t('variation.count.characters')}</dt><dd>{number(counts.characters)}</dd></div>
        <div title={t('variation.ground.forms')}><dt>{t('variation.count.forms')}</dt><dd>{number(counts.forms)}</dd></div>
        <div title={t('variation.ground.font')}><dt>{t('variation.same')}</dt><dd>{number(counts.same.font[0])}</dd></div>
        <div title={t('variation.ground.glyphwiki')}><dt>{t('variation.sameWiki')}</dt><dd>{number(counts.same.glyphwiki[0])}</dd></div>
        <div title={t('variation.ground.description')}><dt>{t('variation.sameDescription')}</dt><dd>{number(counts.same.description[0])}</dd></div>
        <div><dt>{t('variation.without')}</dt><dd>{number(counts.without)}</dd></div>
      </dl>
    {/if}
  </header>

  <div class="tools">
    <input class="ui-input search ui-script" type="search" data-primary lang="und-Hani" value={typed} placeholder={t('variation.search')} aria-label={t('variation.search')}
      oninput={event => setQuery(asked.part && event.currentTarget.value ? partQuery(event.currentTarget.value) : event.currentTarget.value)} />
    <label class="ui-switch-row"><input class="ui-switch" type="checkbox" role="switch" checked={Boolean(asked.part)} disabled={!single} onchange={() => setQuery(asked.part ? asked.part : partQuery(single))} />{t('variation.asPart')}</label>
    <select class="ui-select" aria-label={t('variation.collection')} bind:value={collection}>
      <option value="-1">{t('variation.allCollections')}</option>
      {#each index?.collections ?? [] as name, at (name)}<option value={String(at)}>{name === 'Standardized' ? t('variation.standardized') : name}</option>{/each}
    </select>
    <select class="ui-select" aria-label={t('variation.radical')} bind:value={radical} disabled={!about.size}>
      <option value="0">{t('variation.allRadicals')}</option>
      {#each KANGXI_RADICALS as glyph, at (glyph)}<option value={String(at + 1)}>{at + 1} {glyph.normalize('NFKC')}</option>{/each}
    </select>
    <select class="ui-select" aria-label={t('variation.strokes')} bind:value={strokes} disabled={!about.size}>
      <option value="0">{t('variation.anyStrokes')}</option>
      {#each strokeCounts as count (count)}<option value={String(count)}>{t('variation.strokeCount', { count })}</option>{/each}
    </select>
    <select class="ui-select" aria-label={t('variation.count.forms')} bind:value={forms}>
      <option value="0">{t('variation.anyForms')}</option>
      {#each FORMS as count (count)}<option value={String(count)}>{t('variation.atLeast', { count })}</option>{/each}
    </select>
    <label class="ui-switch-row"><input class="ui-switch" type="checkbox" role="switch" bind:checked={onlyDifferent} />{t('variation.onlyDifferent')}</label>
    {#if index && !waiting}<span class="ui-count found" role="status">{t('variation.found', { count: number(rows.length) })}</span>{/if}
  </div>

  {#if failed}
    <p class="ui-hint">{t('variation.unavailable')}</p>
  {:else if index}
    {#each rows.slice(0, shown) as row (row[0])}<VariationRow {row} {index} {onlyDifferent} />{/each}
    {#if !rows.length && !waiting}<p class="ui-hint">{t('variation.none')}</p>{/if}
    <div bind:this={end}></div>
  {/if}

  {#if index}
    <footer>
      <a href={`https://www.unicode.org/ivd/data/${index.ivd}/`} target="_blank" rel="noopener noreferrer">Ideographic Variation Database {index.ivd}</a>
      <a href={`https://www.unicode.org/Public/${index.ucd}/ucd/StandardizedVariants.txt`} target="_blank" rel="noopener noreferrer">Unicode {index.ucd}</a>
      <a href="https://glyphwiki.org/" target="_blank" rel="noopener noreferrer">GlyphWiki</a>
      <a href="https://kamichikoichi.github.io/jigmo/" target="_blank" rel="noopener noreferrer">Jigmo (CC0)</a>
      <a href="https://github.com/mkpoli/han-input/blob/main/LICENSE-NotoSerifCJK.txt" target="_blank" rel="noopener noreferrer">Noto Serif CJK © Adobe (OFL)</a>
      <a href="https://747.codeberg.page/vsselector/" target="_blank" rel="noopener noreferrer" lang="ja">異体字セレクタセレクタ</a>
    </footer>
  {/if}
</div>

<style>
  .counts{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-lg);margin:var(--ui-space-md) 0 0}
  .counts div{display:flex;flex-direction:column-reverse}
  .counts dt{color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs)}
  .counts dd{margin:0;font-size:var(--ui-text-lg);font-variant-numeric:tabular-nums}
  .tools{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-sm);margin-block-start:var(--ui-space-md)}
  .search{inline-size:min(18rem,100%)}
  .tools .ui-switch-row{inline-size:auto;flex-direction:row-reverse;gap:var(--ui-space-xs);white-space:nowrap}
  .tools .ui-select{inline-size:auto;max-inline-size:100%}
  .found{margin-inline-start:auto}
  footer{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-md);margin-block-start:var(--ui-space-xl);font-size:var(--ui-text-xs)}
</style>
