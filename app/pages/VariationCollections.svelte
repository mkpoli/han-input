<script>
  // The characters Adobe-Japan1 registers more sequences of than Hanyo-Denshi and Moji_Joho, with the forms of each collection.
  import Wiki from '../ui/Wiki.svelte'
  import { loadVariationCollections } from '../lib/data.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, go, goQuery, link } from '../lib/route.svelte.js'
  import { NOTES, formsIn, groupCharacters } from '../../src/variation-collections.js'
  import { chartUrl, selectorNumber } from '../../src/variation.js'

  /** @typedef {import('../../src/variation-collections.js').Character} Character */
  const EXAMPLE = '逢'
  const SHORT = ['AJ1', 'HD', 'MJ']
  /** Adobe-Japan1 stands over the two others, which share their sequences. */
  const BANDS = [[0], [1, 2]]

  let data = $state.raw(/** @type {import('../../src/variation-collections.js').Compared | null} */ (null))
  let failed = $state(false)
  loadVariationCollections().then(found => { data = found }, () => { failed = true })

  const example = $derived(data?.fewer.find(({ char }) => char === EXAMPLE))
  const groups = $derived(groupCharacters(data?.fewer ?? []))
  const number = (/** @type {number} */ value) => value.toLocaleString(i18n.locale)
  const code = (/** @type {string} */ char) => `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase()}`
</script>

{#snippet character(/** @type {string} */ char)}
  <a class="char ui-script" lang="und-Hani" href={link('variation', { q: char })} title={t('variationTopic.open')} onclick={event => follow(event, () => goQuery('variation', char))}>{char}</a>
{/snippet}

{#snippet tally(/** @type {Character} */ row)}
  <span class="tally">{#each SHORT as name, at (name)}<span class:none={!row.counts[at]}><abbr title={data?.collections[at]}>{name}</abbr> <b>{row.counts[at]}</b></span>{/each}</span>
{/snippet}

{#snippet picture(/** @type {import('../../src/variation-collections.js').Form} */ form)}
  {#if form.path === null}<span class="missing">{t('variation.without')}</span>{:else}<svg viewBox="0 0 1000 1000" aria-hidden="true"><path d={data?.outlines[form.path]} /></svg>{/if}
{/snippet}

{#snippet bands(/** @type {Character} */ row)}
  <dl class="bands">
    {#each BANDS as band (band[0])}
      <div>
        <dt>{band.filter(at => row.counts[at]).map(at => data?.collections[at]).join(' · ')}</dt>
        <dd>
          {#each formsIn(row, band) as form (form.vs)}
            <figure>
              {@render picture(form)}
              <figcaption><b title={form.vs}>VS{selectorNumber(form.vs)}</b>{#each form.in as [at, name] (at)}<span class="ui-mono" class:long={name.length > 9}>{name}</span>{/each}</figcaption>
            </figure>
          {/each}
        </dd>
      </div>
    {/each}
  </dl>
{/snippet}

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <a class="back" href={link('variation')} onclick={event => follow(event, () => go('variation'))}>{t('variation.title')}</a>
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('variationTopic.title')}</h1>
      <Wiki />
    </div>
    <p class="ui-page-intro">{t('variationTopic.intro')}</p>
    {#if data}
      <dl class="counts">
        <div><dt>{t('variationTopic.count.all')}</dt><dd>{number(data.counts.all)}</dd></div>
        <div><dt>{t('variationTopic.count.aj1')}</dt><dd>{number(data.counts.aj1OverMj)}</dd></div>
        <div><dt>{t('variationTopic.count.mj')}</dt><dd>{number(data.counts.mjOverAj1)}</dd></div>
        <div><dt>{t('variationTopic.count.fewer')}</dt><dd>{number(data.fewer.length)}</dd></div>
        <div><dt>{t('variationTopic.partlyTitle')}</dt><dd>{number(data.partly.length)}</dd></div>
        <div><dt>{t('variationTopic.count.absent')}</dt><dd>{number(data.absent.length)}</dd></div>
      </dl>
    {/if}
  </header>

  {#if failed}
    <p class="ui-hint">{t('variation.unavailable')}</p>
  {:else if data}
    {#if example}
      <section class="example" aria-label={EXAMPLE}>
        <h2>{@render character(EXAMPLE)}<span class="ui-mono code">{code(EXAMPLE)}</span>{@render tally(example)}</h2>
        {@render bands(example)}
        <p>{t(`variationTopic.note.${EXAMPLE}`)}</p>
      </section>
    {/if}

    <section>
      <h2>{t('variationTopic.groups')} <span class="ui-count">{data.fewer.length}</span> <small>{t('variationTopic.editorial')}</small></h2>
      {#each groups as group (group.id)}
        <h3>{t(`variationTopic.group.${group.id}`)} <span class="ui-count">{group.characters.length}</span></h3>
        <div class="cards">
          {#each group.characters as { row, parts } (row.char)}
            <article>
              <header>{@render character(row.char)}<span class="ui-mono code">{code(row.char)}</span>{@render tally(row)}</header>
              {#if parts.length}<p class="parts">{t('variationTopic.parts')} <span class="ui-script" lang="und-Hani">{parts.join('・')}</span></p>{/if}
              {@render bands(row)}
              {#if NOTES[row.char] && row.char !== EXAMPLE}<p>{t(`variationTopic.note.${NOTES[row.char]}`)}</p>{/if}
            </article>
          {/each}
        </div>
      {/each}
    </section>

    <section>
      <h2>{t('variationTopic.partlyTitle')} <span class="ui-count">{data.partly.length}</span></h2>
      <div class="cards partly">
        {#each data.partly as row (row.char)}
          <article>
            <header>{@render character(row.char)}<span class="ui-mono code">{code(row.char)}</span>{@render tally(row)}</header>
            {@render bands(row)}
          </article>
        {/each}
      </div>
    </section>

    <section>
      <h2>{t('variationTopic.absentTitle')} <span class="ui-count">{data.absent.length}</span></h2>
      <div class="absent">
        {#each data.absent as row (row.char)}
          <article>
            <header>{@render character(row.char)}<span class="ui-mono code">{code(row.char)}</span></header>
            <div class="row">
              {#each row.sequences as form (form.vs)}
                <figure>{@render picture(form)}<figcaption><b title={form.vs}>VS{selectorNumber(form.vs)}</b><span class="ui-mono">{form.in[0][1]}</span></figcaption></figure>
              {/each}
            </div>
            <p class="lack">HD · MJ：{t('variationTopic.none')}</p>
          </article>
        {/each}
      </div>
    </section>

    <footer>
      <h2>{t('variationTopic.sources')}</h2>
      <ul>
        <li><a href="https://x.com/taka50901763" target="_blank" rel="noopener noreferrer">{t('variationTopic.quoted')}</a></li>
        <li><a href={`https://www.unicode.org/ivd/data/${data.ivd}/IVD_Sequences.txt`} target="_blank" rel="noopener noreferrer">Ideographic Variation Database {data.ivd}</a></li>
        {#each data.collections as name (name)}<li><a href={chartUrl(data.ivd, name, '')} target="_blank" rel="noopener noreferrer">{t('variationTopic.chart')}: {name}</a></li>{/each}
        <li><a href="https://glyphwiki.org/" target="_blank" rel="noopener noreferrer">GlyphWiki</a> · <a href="https://kamichikoichi.github.io/jigmo/" target="_blank" rel="noopener noreferrer">Jigmo (CC0)</a></li>
      </ul>
      <p>{t('variationTopic.credit')}</p>
    </footer>
  {/if}
</div>

<style>
  .back{inline-size:fit-content;font-size:var(--ui-text-sm)}
  .counts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--ui-space-md);margin:var(--ui-space-md) 0 0}
  .counts div{display:flex;flex-direction:column-reverse;justify-content:flex-end}
  .counts dt{color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);overflow-wrap:anywhere;word-break:auto-phrase;text-wrap:balance}
  .counts dt:lang(ko){word-break:keep-all}
  .counts dd{margin:0;font-size:var(--ui-text-lg);font-variant-numeric:tabular-nums}
  section{margin-block-start:var(--ui-space-xl)}
  h2{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--ui-space-xs) var(--ui-space-sm);margin:0;font-size:var(--ui-text-lg);font-weight:600}
  h2 small{padding:1px 6px;border:1px dashed var(--ui-color-border-strong);border-radius:var(--ui-radius-sm);font-size:var(--ui-text-xs);font-weight:400;color:var(--ui-color-ink-soft)}
  h3{margin:var(--ui-space-lg) 0 var(--ui-space-sm);font-size:var(--ui-text-md,1rem);font-weight:600}
  p{margin:var(--ui-space-xs) 0 0;font-size:var(--ui-text-sm);line-height:1.6;color:var(--ui-color-ink-soft)}
  .char{color:var(--ui-color-ink);font-size:30px;font-weight:400;line-height:1.2;text-decoration:none}
  .char:hover{color:var(--ui-color-accent-ink)}
  .code{color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);font-weight:400}
  .tally{display:flex;flex-wrap:wrap;gap:4px;margin-inline-start:auto;font-size:var(--ui-text-xs);font-weight:400;color:var(--ui-color-ink-soft)}
  .example .tally{margin-inline-start:0}
  .tally > span{padding:1px 6px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);white-space:nowrap}
  .tally abbr{text-decoration:none}
  .tally b{color:var(--ui-color-ink);font-variant-numeric:tabular-nums}
  .cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(17rem,100%),1fr));gap:var(--ui-space-sm)}
  .partly{margin-block-start:var(--ui-space-sm)}
  .absent{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(10.5rem,100%),1fr));gap:var(--ui-space-sm);margin-block-start:var(--ui-space-sm)}
  article{min-inline-size:0;padding:var(--ui-space-sm);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface)}
  article header{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 var(--ui-space-sm)}
  .parts .ui-script{color:var(--ui-color-ink);font-size:var(--ui-text-md,1rem)}
  .bands{display:grid;gap:var(--ui-space-sm);margin:var(--ui-space-xs) 0 0}
  .bands > div + div{padding-block-start:var(--ui-space-xs);border-block-start:1px solid var(--ui-color-border)}
  .bands dt{font-size:var(--ui-text-xs);color:var(--ui-color-ink-muted)}
  .bands dd,.row{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs);margin:0}
  figure{display:grid;align-content:start;gap:2px;inline-size:4.25rem;margin:0;color:var(--ui-color-ink)}
  figure svg,.missing{display:block;inline-size:100%;aspect-ratio:1}
  figure svg path{fill:currentColor}
  .missing{display:grid;place-items:center;font-size:var(--ui-text-xs);color:var(--ui-color-ink-muted)}
  figcaption{display:grid;font-size:var(--ui-text-xs);line-height:1.35;color:var(--ui-color-ink-muted);overflow-wrap:anywhere}
  .long{letter-spacing:-.05em}
  figcaption b{color:var(--ui-color-ink-soft)}
  .example figure{inline-size:clamp(5.5rem,28vw,9rem)}
  .lack{font-size:var(--ui-text-xs);color:var(--ui-color-ink-muted)}
  footer{margin-block-start:var(--ui-space-xl);font-size:var(--ui-text-sm)}
  footer ul{margin:var(--ui-space-xs) 0 0;padding-inline-start:1.2em;line-height:1.7}
</style>
