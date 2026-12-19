<script>
  // The IDS Workshop's editor over Find's query, whose box is the editor's field: a description built
  // part by part is a clue of the query, and a description typed in the box opens in the editor. The operators, the description as a tree, the
  // chosen part and the pickers a part is taken from (palette, by name or reading, from another
  // character, by template) all edit the same sequence.
  import { untrack } from 'svelte'
  import { IdsOperators, IdsPartTools, IdsPicker, IdsTree, createEditor } from 'ids-input/svelte'
  // ids-input loads a font shard for each rare character a panel shows; its entry point does not export the watcher.
  import { watchFallback } from '../../node_modules/ids-input/src/svelte/fallback-font.js'
  import en from 'ids-input/messages/en.json' with { type: 'json' }
  import ja from 'ids-input/messages/ja.json' with { type: 'json' }
  import ko from 'ids-input/messages/ko.json' with { type: 'json' }
  import hans from 'ids-input/messages/zh-Hans.json' with { type: 'json' }
  import hant from 'ids-input/messages/zh-Hant.json' with { type: 'json' }
  import { adapter } from '../lib/ids.js'
  import { i18n } from '../lib/i18n.svelte.js'

  /** @type {Record<string, Record<string, string>>} */
  const CATALOGUES = { en, ja, ko, 'zh-Hans': hans, 'zh-Hant': hant }

  /** @type {{ query: string, onchange: (text: string) => void }} */
  let { query, onchange } = $props()

  const editor = createEditor(() => ({ adapter, messages: CATALOGUES[i18n.locale] ?? en, locale: i18n.locale, tintMode: 'on' }))

  // The editor's own catalogue names its controls.
  const say = $derived(editor.t)

  // The editor holds one clue of the query, the first with an operator in it (a lone ⿱ too); the
  // query's other clues stay as they are.
  const IDC = /[\u2FF0-\u2FFF\u31EF]/u
  /** @param {string} text */
  const termsOf = text => text.trim().split(/\s+/).filter(Boolean)
  // The clue the editor last held, and the query it last wrote.
  let held = ''
  let sent = ''

  // The box leads when its description differs from the editor's: typed, pasted or an example.
  $effect(() => {
    const text = query
    if (untrack(() => text === sent)) return
    // The editor's own echo has passed; a later return to that text is the reader's.
    sent = ''
    const terms = termsOf(text)
    const term = terms.find(item => IDC.test(item)) ?? (terms.includes(held) ? held : '')
    untrack(() => {
      if (editor.draft === term) return
      held = term
      editor.reset(term)
    })
  })
  // Each edit here replaces the clue it came from, or joins the query as a clue of its own.
  $effect(() => editor.listen(text => untrack(() => {
    const before = held
    if (text === before) return
    held = text
    const terms = termsOf(query)
    let at = before ? terms.indexOf(before) : -1
    if (at < 0) at = terms.findIndex(item => IDC.test(item))
    if (at < 0) { if (text) terms.unshift(text) }
    else if (text) terms[at] = text
    else terms.splice(at, 1)
    sent = terms.join(' ')
    if (sent !== query.trim()) onchange(sent)
  })))

  /** @type {HTMLElement | null} */
  let root = $state(null)
  /** @type {HTMLInputElement | null} */
  let slot = $state(null)
  $effect(() => { if (root) return watchFallback(root) })
  /** @param {KeyboardEvent} event */
  function keydown(event) {
    editor.keydown(event, { root, slot })
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="builder" bind:this={root} onkeydown={keydown}>
  <div class="edit">
    <IdsOperators {editor} />
    <IdsTree {editor} />
    <IdsPartTools {editor} bind:slot />
    <div class="history">
      <button class="ui-button" data-size="sm" type="button" disabled={!editor.canUndo} onclick={() => editor.undo()}>{say('ids.undo.label')}</button>
      <button class="ui-button" data-size="sm" type="button" disabled={!editor.canRedo} onclick={() => editor.redo()}>{say('ids.redo.label')}</button>
    </div>
  </div>
  <div class="pick">
    <IdsPicker {editor} pickers={['parts', 'find', 'from', 'templates']} recentKey="han-input.recentParts" title={false} />
  </div>
</div>

<style>
  .builder {
    display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); gap: var(--ui-space-md); min-inline-size: 0;
    padding: var(--ui-space-md); border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface);
    --ids-ink: var(--ui-color-ink); --ids-ink-soft: var(--ui-color-ink-soft); --ids-muted: var(--ui-color-ink-muted);
    --ids-line: var(--ui-color-border); --ids-line-strong: var(--ui-color-border-strong); --ids-control-border: var(--ui-color-control-border);
    --ids-surface: var(--ui-color-surface); --ids-surface-subtle: var(--ui-color-surface-sunken); --ids-surface-selected: var(--ui-color-accent-soft);
    --ids-accent: var(--ui-color-accent); --ids-accent-light: var(--ui-color-accent-soft); --ids-focus: var(--ui-color-focus); --ids-fault: var(--ui-color-danger);
    --ids-font: var(--ui-font-ids), var(--fallback-font, "IDS Fallback"); --ids-ui-font: var(--ui-font-sans); --ids-radius-sm: var(--ui-radius-sm);
  }
  .edit, .pick { display: flex; flex-direction: column; gap: var(--ui-space-sm); min-inline-size: 0 }
  .builder :global(.ids-tree) { min-block-size: 96px; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface-sunken) }
  .history { display: flex; gap: var(--ui-space-2xs); justify-content: flex-end }
  @media (max-width: 760px) { .builder { grid-template-columns: minmax(0, 1fr) } }
</style>
