<script>
  // A term that opens a short explanation of itself.
  /** @type {{ label: string, text: string, tag?: boolean }} */
  let { label, text, tag = false } = $props()
  const id = $props.id()
</script>

<button type="button" class="note" class:ui-tag={tag} popovertarget={id}>{label}</button><span {id} class="tip" popover="auto">{text}</span>

<style>
  .note{border:0;font:inherit;font-size:inherit;cursor:pointer}
  .note:not(.ui-tag){padding:0;background:none;color:inherit;text-decoration:underline dotted;text-underline-offset:3px}
  .ui-tag.note{font-size:var(--ui-text-xs)}
  .tip{text-align:start;overflow-wrap:break-word;inline-size:max-content;max-inline-size:min(18rem,calc(100vw - 2rem));padding:var(--ui-space-sm) var(--ui-space-md);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink);font-size:var(--ui-text-sm)}
  @supports(position-area:block-end){.tip{margin:var(--ui-space-xs) 0;inset:auto;position-area:block-end span-inline-end;position-try-fallbacks:flip-inline,flip-block}}
</style>
