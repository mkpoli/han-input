<script>
  // The selectors in a text of the reader: which sequences it holds, each with the forms it can be changed to.
  import { tick } from 'svelte'
  import VariationChoice from './VariationChoice.svelte'
  import { copy } from '../lib/clip.svelte.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { changeSelector, stripSelectors, textSequences } from '../../src/variation-text.js'

  /** @type {{ index: import('../../src/variation.js').Index, chars: ReadonlySet<string> }} */
  let { index, chars } = $props()

  const CHUNK = 12
  let text = $state('')
  /** The text before each change made here, since a change by script leaves the field nothing to undo. @type {string[]} */
  let past = $state.raw([])
  /** Whether characters without a selector are listed; until chosen, only when the text holds no sequence. @type {boolean | null} */
  let chosen = $state(null)
  /** Whether the reader set the switch. A change of a selector only keeps the list as it stands until the next edit. */
  let byHand = false
  let shown = $state(CHUNK)

  const found = $derived(textSequences(text))
  const sequences = $derived(found.filter(({ vs }) => vs))
  const withPlain = $derived(chosen ?? !sequences.length)
  const rows = $derived(found.filter(({ char, vs }) => vs || (withPlain && chars.has(char))))
  const total = $derived(sequences.reduce((sum, { count }) => sum + count, 0))

  /** @param {string} next */
  function change(next) {
    if (next === text) return
    chosen = withPlain
    past = [...past, text].slice(-50)
    text = next
  }
  const focusText = () => document.getElementById('variation-text')?.focus()
  async function strip() {
    change(stripSelectors(text))
    await tick()
    // The button has nothing left to remove and is disabled, which would drop the focus.
    focusText()
  }
  async function undo() {
    const before = past.at(-1)
    if (before === undefined) return
    past = past.slice(0, -1)
    text = before
    await tick()
    if (!past.length) focusText()
  }
  function typed() {
    past = []
    shown = CHUNK
    if (!text) byHand = false
    if (!byHand) chosen = null
  }
  /** @type {HTMLElement | undefined} */
  let list = $state()
  /** @param {{ char: string, vs: string }} row @param {string} to */
  async function use(row, to) {
    change(changeSelector(text, row.char, row.vs, to))
    await tick()
    // The row may have joined another of the same sequence, or left the list with its selector.
    if (document.activeElement !== document.body) return
    const joined = rows.find(({ char, vs }) => char === row.char && vs === to)
    const target = /** @type {HTMLElement | null | undefined} */ (joined && list?.querySelector(`[data-at="${joined.at}"] [aria-pressed="true"]`))
    if (target) target.focus()
    else focusText()
  }
</script>

<details class="text">
  <summary>{t('variation.text')}</summary>
  <div class="body">
    <textarea id="variation-text" class="ui-textarea ui-script" rows="3" lang="und-Hani" bind:value={text} oninput={typed} placeholder={t('variation.text.input')} aria-label={t('variation.text.input')} spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
    <div class="acts">
      <button type="button" class="ui-button" data-variant="primary" data-size="sm" disabled={!text} onclick={() => copy(text, t('variation.text.copied'))}>{t('common.copy')}</button>
      <button type="button" class="ui-button" data-size="sm" disabled={!total} onclick={strip}>{t('variation.text.strip')}</button>
      <button type="button" class="ui-button" data-size="sm" disabled={!past.length} onclick={undo}>{t('variation.text.undo')}</button>
      <label class="ui-switch-row"><input class="ui-switch" type="checkbox" role="switch" checked={withPlain} onchange={event => { chosen = event.currentTarget.checked; byHand = true }} />{t('variation.text.plain')}</label>
      <span class="ui-count" role="status">{text ? t('variation.text.count', { count: total.toLocaleString(i18n.locale) }) : ''}</span>
    </div>
    {#if rows.length}
      <ul bind:this={list}>
        {#each rows.slice(0, shown) as row (`${row.at} ${row.char}`)}
          <li data-at={row.at}><VariationChoice {row} {index} known={chars.has(row.char)} onuse={to => use(row, to)} /></li>
        {/each}
      </ul>
      {#if rows.length > shown}<button type="button" class="ui-button more" data-size="sm" onclick={() => { shown += CHUNK }}>{t('variation.text.more', { count: Math.min(CHUNK, rows.length - shown) })}</button>{/if}
    {/if}
  </div>
</details>

<style>
  .text{margin-block-start:var(--ui-space-md)}
  summary{inline-size:fit-content;font-weight:600;cursor:pointer}
  .body{display:grid;gap:var(--ui-space-sm);margin-block-start:var(--ui-space-sm)}
  textarea{field-sizing:content;min-block-size:5.5rem;max-block-size:18rem;font-size:var(--ui-text-lg);line-height:1.6;resize:vertical}
  .acts{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-sm)}
  .acts .ui-switch-row{inline-size:auto;flex-direction:row-reverse;gap:var(--ui-space-xs)}
  .acts .ui-count{margin-inline-start:auto}
  ul{display:grid;gap:var(--ui-space-md);margin:0;padding:0;list-style:none}
  .more{justify-self:start}
</style>
