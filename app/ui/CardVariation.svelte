<script>
  // The variation sequences of the character on the card: how many, and their forms when opened.
  import { copy } from '../lib/clip.svelte.js'
  import { loadVariationBlock, loadVariationIndex } from '../lib/data.js'
  import { t } from '../lib/i18n.svelte.js'
  import { link } from '../lib/route.svelte.js'
  import { COMPOSER_NAME, WITNESS_NAMES, selectorNumber, shownOutline, withOwn, withSelector } from '../../src/variation.js'

  /** @type {{ char: string, onvisit: (event: MouseEvent) => void }} */
  let { char, onvisit } = $props()

  let index = $state.raw(/** @type {import('../../src/variation.js').Index | null} */ (null))
  loadVariationIndex().then(found => { index = found }, () => {})
  const rows = $derived(new Map(index ? withOwn(index).map(row => [row[0], row]) : []))
  const row = $derived(rows.get(char))

  let opened = $state(false)
  /** @type {{ char: string, block: import('../../src/variation.js').Block | null } | null} */
  let held = $state.raw(null)
  $effect(() => {
    const at = char
    if (!opened || !row) return
    let active = true
    loadVariationBlock(at).then(block => { if (active) held = { char: at, block } }, () => { if (active) held = { char: at, block: null } })
    return () => { active = false }
  })
  const forms = $derived.by(() => {
    const block = held?.char === char ? held.block : null
    const entry = block?.chars[char]
    if (!block || !entry) return []
    const registered = entry.sequences.map(({ vs, wiki, drawn, font }) => ({ vs, at: shownOutline({ drawn, wiki }) ?? font?.[1], font: '', from: drawn == null ? '' : COMPOSER_NAME }))
    const own = (entry.own ?? []).filter(({ vs }) => !registered.some(form => form.vs === vs)).map(({ vs, font }) => ({ vs, at: /** @type {number | undefined} */ (font[1]), font: WITNESS_NAMES[font[0]], from: WITNESS_NAMES[font[0]] }))
    return [...registered, ...own].map(({ vs, at, font, from }) => ({ vs, font, from, name: `VS${selectorNumber(vs)}`, path: at === undefined ? '' : block.outlines[at] }))
  })
</script>

{#if row}
  <section>
    <details bind:open={opened}>
      <summary class="ui-label">{t('nav.variation')} {#if row[1]}<span class="ui-count">{row[1]}</span>{/if}</summary>
      {#if held?.char === char && !held.block}
        <p class="ui-hint">{t('variation.unavailable')}</p>
      {:else}
        <div class="forms" aria-busy={held?.char !== char}>
          {#each forms as { vs, name, path, font, from } (vs)}
            <button type="button" class:own={font} title={[t('common.copy'), from].filter(Boolean).join(' · ')} aria-label={[`${t('common.copy')} ${char} ${name}`, from].filter(Boolean).join(', ')} onclick={() => copy(withSelector(char, vs), `${char} ${name}`)}>
              {#if path}<svg viewBox="0 0 1000 1000" aria-hidden="true"><path d={path} /></svg>{:else}<span class="missing" aria-hidden="true">—</span>{/if}
              <span>{name}</span>
            </button>
          {/each}
        </div>
      {/if}
    </details>
    <a href={link('variation', { q: char, c: char })} onclick={onvisit}>{t('variation.open')}</a>
  </section>
{/if}

<style>
  section{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:var(--ui-space-xs) var(--ui-space-sm)}
  details{flex:1}
  details[open]{flex-basis:100%}
  summary{inline-size:fit-content;cursor:pointer}
  a{font-size:var(--ui-text-xs)}
  .forms{display:grid;grid-template-columns:repeat(auto-fill,minmax(3.5rem,1fr));gap:4px;min-block-size:4.5rem;margin-block-start:var(--ui-space-xs)}
  button{display:grid;justify-items:center;align-content:start;gap:2px;min-inline-size:0;padding:4px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:none;color:var(--ui-color-ink-soft);font-size:var(--ui-text-2xs);cursor:pointer}
  button:hover{background:var(--ui-color-surface-hover)}
  button.own{border-style:dashed;border-color:var(--ui-color-border-strong)}
  svg,.missing{inline-size:44px;block-size:44px;color:var(--ui-color-ink)}
  svg path{fill:currentColor}
  .missing{display:grid;place-items:center}
</style>
