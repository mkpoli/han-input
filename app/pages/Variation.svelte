<script>
  // Every registered variation sequence of a Han character, by character, with its forms side by side.
  import Wiki from '../ui/Wiki.svelte'
  import VariationRow from '../ui/VariationRow.svelte'
  import VariationText from '../ui/VariationText.svelte'
  import { findPart, loadChars, loadVariationIndex } from '../lib/data.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, go, link, route, setQuery } from '../lib/route.svelte.js'
  import { KANGXI_RADICALS } from '../../src/radicals.js'
  import { filterRows, parseQuery, partQuery, queryText, withOwn } from '../../src/variation.js'

  const CHUNK = 8
  const FORMS = [2, 3, 5, 10, 20]
  const GROUNDS = /** @type {const} */ ([
    ['variation.same', 'variation.ground.font'],
    ['variation.sameWiki', 'variation.ground.glyphwiki'],
    ['variation.sameDescription', 'variation.ground.description'],
    ['variation.samePlain', 'variation.ground.plain'],
    ['variation.shared', 'variation.ground.shared'],
    ['variation.count.forms', 'variation.ground.forms'],
  ])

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
  let view = $state(/** @type {import('../../src/variation.js').View} */ ('all'))
  const VIEWS = /** @type {const} */ ([['all', 'variation.view.all'], ['different', 'variation.onlyDifferent'], ['collections', 'variation.view.collections']])
  /** The collections whose counts are compared, by their place in the index; none while `first` is -1. */
  let first = $state('-1')
  let second = $state('-1')
  let relation = $state(/** @type {import('../../src/variation.js').Relation} */ ('differ'))
  let both = $state(false)
  const RELATIONS = /** @type {const} */ ([['differ', '≠'], ['more', '>'], ['fewer', '<']])

  const asked = $derived(parseQuery(route.q))
  const inPart = $derived(queryText(route.q) !== route.q)
  /** @type {{ char: string, holders: ReadonlySet<string> | null, failed?: boolean }} */
  let part = $state.raw({ char: '', holders: null })
  const partChar = $derived(asked.part)
  $effect(() => {
    const char = partChar
    if (!char) return
    let active = true
    findPart(char).then(found => { if (active) part = { char, holders: new Set([char, ...found]) } }, () => { if (active) part = { char, holders: new Set(), failed: true } })
    return () => { active = false }
  })
  const partFailed = $derived(Boolean(asked.part) && part.char === asked.part && Boolean(part.failed))
  const waiting = $derived(Boolean(asked.part) && (part.char !== asked.part || !part.holders))
  const nothingAsked = $derived(Boolean(route.q.trim()) && !asked.part && !asked.chars.length)
  const single = $derived(asked.part || (asked.chars.length === 1 ? asked.chars[0] : ''))

  const all = $derived(index ? withOwn(index) : [])
  const known = $derived(new Set(all.map(([char]) => char)))
  const own = $derived.by(() => {
    const font = index?.fonts.find(({ id }) => id === collection)
    return font ? new Set(font.chars) : null
  })
  const compare = $derived(first === '-1' ? null : { a: Number(first), b: Number(second), relation, both })
  const rows = $derived(!index || waiting || nothingAsked ? [] : filterRows(all, {
    chars: asked.chars,
    part: asked.part ? part.holders : null,
    collection: own ? -1 : Number(collection),
    own,
    radical: Number(radical),
    strokes: Number(strokes),
    forms: own ? 0 : Number(forms),
    compare,
  }, char => about.get(char)))
  const collectionName = (/** @type {string} */ name) => name === 'Standardized' ? t('variation.standardized') : name
  /** Two different collections always stand beside each other: a choice of the other’s takes its place. @param {'first' | 'second'} side @param {string} value */
  function setSide(side, value) {
    if (side === 'second') {
      if (value === first) first = second
      second = value
      return
    }
    if (value === second) second = first
    first = value
    const names = index?.collections ?? []
    if (value !== '-1' && second === '-1') second = String(names.indexOf(names[Number(value)] === 'Adobe-Japan1' ? 'Moji_Joho' : 'Adobe-Japan1'))
  }
  const strokeCounts = $derived([...new Set(all.map(([char]) => about.get(char)?.strokes ?? 0))].filter(Boolean).sort((a, b) => a - b))

  let shown = $state(CHUNK)
  $effect(() => { void rows; shown = CHUNK })
  /** @type {HTMLElement | undefined} */
  let end = $state()
  $effect(() => {
    if (!end) return
    void shown
    void rows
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
    <a class="topic" href={link('variation', { method: 'collections' })} onclick={event => follow(event, () => go('variation', 'collections'))}>{t('variationTopic.link')}</a>
    {#if counts}
      <dl class="counts">
        <div><dt>{t('variation.count.sequences')}</dt><dd>{number(counts.sequences)}</dd></div>
        <div><dt>{t('variation.count.characters')}</dt><dd>{number(counts.characters)}</dd></div>
        <div><dt>{t('variation.count.forms')}</dt><dd>{t('variation.atMost', { count: number(counts.forms) })}</dd></div>
        <div><dt>{t('variation.same')}</dt><dd>{number(counts.same.font[0])}</dd></div>
        <div><dt>{t('variation.sameWiki')}</dt><dd>{number(counts.same.glyphwiki[0])}</dd></div>
        <div><dt>{t('variation.sameDescription')}</dt><dd>{number(counts.same.description[0])}</dd></div>
        <div><dt>{t('variation.without')}</dt><dd>{number(counts.without)}</dd></div>
        {#each index?.fonts ?? [] as font (font.id)}<div class="own"><dt>{font.name}</dt><dd>{number(font.sequences)}</dd></div>{/each}
      </dl>
      <details class="grounds">
        <summary>{t('variation.grounds')}</summary>
        <dl>
          {#each GROUNDS as [label, ground] (label)}<div><dt>{t(label)}</dt><dd>{t(ground)}</dd></div>{/each}
        </dl>
      </details>
    {/if}
  </header>

  {#if index}<VariationText {index} chars={known} />{/if}

  <div class="tools">
    <input class="ui-input search ui-script" type="search" data-primary lang="und-Hani" value={queryText(route.q)} placeholder={t('variation.search')} aria-label={t('variation.search')}
      oninput={event => setQuery(inPart && event.currentTarget.value ? partQuery(event.currentTarget.value) : event.currentTarget.value)} />
    <label class="ui-switch-row"><input class="ui-switch" type="checkbox" role="switch" checked={inPart} disabled={!single && !inPart} onchange={() => setQuery(inPart ? asked.part : partQuery(single))} />{t('variation.asPart')}</label>
    <select class="ui-select" aria-label={t('variation.collection')} bind:value={collection}>
      <option value="-1">{t('variation.allCollections')}</option>
      {#each index?.collections ?? [] as name, at (name)}<option value={String(at)}>{collectionName(name)}</option>{/each}
      {#each index?.fonts ?? [] as font (font.id)}<option value={font.id}>{font.name} {font.version}</option>{/each}
    </select>
    <select class="ui-select" aria-label={t('variation.radical')} bind:value={radical} disabled={!about.size}>
      <option value="0">{t('variation.allRadicals')}</option>
      {#each KANGXI_RADICALS as glyph, at (glyph)}<option value={String(at + 1)}>{at + 1} {glyph.normalize('NFKC')}</option>{/each}
    </select>
    <select class="ui-select" aria-label={t('variation.strokes')} bind:value={strokes} disabled={!about.size}>
      <option value="0">{t('variation.anyStrokes')}</option>
      {#each strokeCounts as count (count)}<option value={String(count)}>{t('variation.strokeCount', { count })}</option>{/each}
    </select>
    <select class="ui-select" aria-label={t('variation.count.forms')} bind:value={forms} disabled={Boolean(own)}>
      <option value="0">{t('variation.anyForms')}</option>
      {#each FORMS as count (count)}<option value={String(count)}>{t('variation.atLeast', { count })}</option>{/each}
    </select>
    <div class="comparison" role="group" aria-label={t('variation.compareCounts')}>
      <select class="ui-select" aria-label={t('variation.firstCollection')} value={first} onchange={event => setSide('first', event.currentTarget.value)}>
        <option value="-1">{t('variation.compareCounts')}</option>
        {#each index?.collections ?? [] as name, at (name)}<option value={String(at)}>{collectionName(name)}</option>{/each}
      </select>
      {#if compare}
        <select class="ui-select relation" aria-label={t('variation.relation')} bind:value={relation}>
          {#each RELATIONS as [id, sign] (id)}<option value={id} aria-label={t(`variation.relation.${id}`)}>{sign}</option>{/each}
        </select>
        <select class="ui-select" aria-label={t('variation.secondCollection')} value={second} onchange={event => setSide('second', event.currentTarget.value)}>
          {#each index?.collections ?? [] as name, at (name)}<option value={String(at)}>{collectionName(name)}</option>{/each}
        </select>
        <label class="ui-switch-row"><input class="ui-switch" type="checkbox" role="switch" bind:checked={both} />{t('variation.inBoth')}</label>
      {/if}
    </div>
    <div class="ui-segmented views" role="radiogroup" aria-label={t('variation.view')}>
      {#each VIEWS as [id, label] (id)}<label class="ui-segment"><input type="radio" name="variation-view" value={id} bind:group={view} /><span class="ui-segment-face">{t(label)}</span></label>{/each}
    </div>
    <span class="ui-count found" role="status">{index && !waiting && !partFailed ? t('variation.found', { count: number(rows.length) }) : ''}</span>
  </div>

  {#if failed || partFailed}
    <p class="ui-hint">{t('variation.unavailable')}</p>
  {:else if index}
    {#each rows.slice(0, shown) as row (row[0])}<VariationRow {row} {index} {view} compared={compare ? [compare.a, compare.b] : []} />{/each}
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
      <a href="https://github.com/nomfoundation/font/releases/tag/v5.21" target="_blank" rel="noopener noreferrer">Nom Na Tong 5.21 (MIT)</a>
      <a href="https://747.codeberg.page/vsselector/" target="_blank" rel="noopener noreferrer" lang="ja">異体字セレクタセレクタ</a>
    </footer>
  {/if}
</div>

<style>
  .topic{inline-size:fit-content;font-size:var(--ui-text-sm)}
  .counts{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-lg);margin:var(--ui-space-md) 0 0}
  .counts div{display:flex;flex-direction:column-reverse}
  .counts dt{color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs)}
  .counts dd{margin:0;font-size:var(--ui-text-lg);font-variant-numeric:tabular-nums}
  .counts .own{padding-inline-start:var(--ui-space-lg);border-inline-start:1px solid var(--ui-color-border-strong)}
  .grounds{margin-block-start:var(--ui-space-sm);font-size:var(--ui-text-sm)}
  .grounds summary{inline-size:fit-content;color:var(--ui-color-ink-muted);cursor:pointer}
  .grounds dl{display:grid;gap:4px;margin:var(--ui-space-xs) 0 0}
  .grounds dl div{display:flex;flex-wrap:wrap;gap:0 var(--ui-space-sm)}
  .grounds dt{min-inline-size:9em;font-weight:600}
  .grounds dd{margin:0;color:var(--ui-color-ink-soft)}
  .tools{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-sm);margin-block-start:var(--ui-space-md)}
  .search{inline-size:min(18rem,100%)}
  .tools .ui-switch-row{inline-size:auto;flex-direction:row-reverse;gap:var(--ui-space-xs);white-space:nowrap}
  .tools .ui-select{inline-size:auto;max-inline-size:min(12rem,100%)}
  .views{flex-wrap:wrap}
  .comparison{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-xs)}
  .tools .relation{min-inline-size:5.5rem;font-family:"Noto Sans JP","Noto Sans CJK JP",system-ui,sans-serif}
  .found{margin-inline-start:auto}
  footer{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs) var(--ui-space-md);margin-block-start:var(--ui-space-xl);font-size:var(--ui-text-xs)}
</style>
