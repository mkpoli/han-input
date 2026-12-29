<script>
  // One sequence of a text, with the forms of its character to choose from.
  import { loadVariationBlock } from '../lib/data.js'
  import { t } from '../lib/i18n.svelte.js'
  import { COMPOSER_NAME, WITNESS_NAMES, selectorNumber, shownOutline } from '../../src/variation.js'

  /** @type {{ row: { char: string, vs: string, count: number }, index: import('../../src/variation.js').Index, known: boolean, onuse: (vs: string) => void }} */
  let { row, index, known, onuse } = $props()

  let block = $state.raw(/** @type {import('../../src/variation.js').Block | null} */ (null))
  let failed = $state(false)
  const char = $derived(row.char)
  /** The forms are on their way: an empty box, since a dash says that there is no picture. */
  const waiting = $derived(known && !block)
  $effect(() => {
    if (!known) return
    let active = true
    loadVariationBlock(char).then(found => { if (active) block = found }, () => { if (active) failed = true })
    return () => { active = false }
  })

  /** @typedef {{ vs: string, name: string, path: string, note: string, own: boolean }} Choice */
  const nameOf = (/** @type {string} */ vs) => vs ? `VS${selectorNumber(vs)}` : t('variation.plain')
  const choices = $derived.by(() => {
    const entry = block?.chars[char]
    const path = (/** @type {number | null | undefined} */ at) => (at == null ? '' : block?.outlines[at] ?? '')
    /** @type {Choice[]} */
    const list = [{ vs: '', name: nameOf(''), path: path(entry?.plain), note: '', own: false }]
    for (const { vs, wiki, drawn, font, in: held } of entry?.sequences ?? []) {
      list.push({ vs, name: nameOf(vs), path: path(shownOutline({ drawn, wiki }) ?? font?.[1]), note: [...held.map(([at, id]) => `${index.collections[at] === 'Standardized' ? t('variation.standardized') : index.collections[at]} ${id}`), ...(drawn == null ? [] : [COMPOSER_NAME])].join(' · '), own: false })
    }
    for (const { vs, font } of entry?.own ?? []) {
      if (!list.some(choice => choice.vs === vs)) list.push({ vs, name: nameOf(vs), path: path(font[1]), note: WITNESS_NAMES[font[0]], own: true })
    }
    // A selector no source gives the character still stands in the text.
    if (row.vs && !list.some(({ vs }) => vs === row.vs)) list.push({ vs: row.vs, name: nameOf(row.vs), path: '', note: waiting ? '' : t('variation.unregistered'), own: !waiting })
    return list
  })
  const now = $derived(choices.find(({ vs }) => vs === row.vs))
</script>

<div class="head">
  <b>{char}</b> <span>{nameOf(row.vs)}</span> <span class="count">×{row.count}</span>
  {#if now?.note}<span class="note">{now.note}</span>{/if}
</div>
{#if failed}
  <p class="ui-hint">{t('variation.unavailable')}</p>
{:else}
  <div class="choices" role="group" aria-label={`${char} ${nameOf(row.vs)}`} aria-busy={waiting}>
    {#each choices as { vs, name, path, note, own } (vs)}
      <button type="button" class:own aria-pressed={vs === row.vs} aria-label={[`${char} ${name}`, note].filter(Boolean).join(', ')} aria-disabled={waiting || undefined} title={note || undefined} onclick={() => { if (vs !== row.vs && !waiting) onuse(vs) }}>
        {#if path}<svg viewBox="0 0 1000 1000" aria-hidden="true"><path d={path} /></svg>{:else}<span class="missing" aria-hidden="true">{waiting ? '' : '—'}</span>{/if}
        <span>{name}</span>
      </button>
    {/each}
  </div>
{/if}

<style>
  .head{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--ui-space-xs);font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  b{font-family:var(--ui-font-script);font-size:var(--ui-text-lg);color:var(--ui-color-ink)}
  .note{min-inline-size:0;overflow-wrap:anywhere}
  .count,.note{color:var(--ui-color-ink-muted)}
  .choices{display:grid;grid-template-columns:repeat(auto-fill,minmax(3.75rem,1fr));gap:4px;margin-block-start:4px}
  button{display:grid;justify-items:center;gap:2px;min-inline-size:0;padding:4px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs);cursor:pointer}
  button:not([aria-disabled='true']):hover{background:var(--ui-color-surface-hover)}
  button[aria-disabled='true']{cursor:progress}
  button.own{border-style:dashed;border-color:var(--ui-color-border-strong)}
  button[aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);color:var(--ui-color-ink);font-weight:600}
  svg,.missing{inline-size:48px;block-size:48px;color:var(--ui-color-ink)}
  svg path{fill:currentColor}
  .missing{display:grid;place-items:center;color:var(--ui-color-ink-muted)}
</style>
