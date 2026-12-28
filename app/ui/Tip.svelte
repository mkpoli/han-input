<script>
  // Words with a note that opens on a press, for touch and keyboard as well as the mouse.
  /** @type {{ note: string, children: import('svelte').Snippet }} */
  const { note, children } = $props()
  const id = $props.id()
</script>

<button type="button" title={note} popovertarget={id}>{@render children()}</button><span {id} popover="auto" role="note">{note}</span>

<style>
  button{font:inherit;color:inherit;text-align:start;background:none;border:0;padding:0;cursor:help;text-decoration:underline dotted;text-underline-offset:.25em}
  [popover]{max-inline-size:min(20rem,90vw);padding:var(--ui-space-sm) var(--ui-space-md);border:1px solid var(--ui-color-border-strong);background:var(--ui-color-surface);color:var(--ui-color-ink);font-size:var(--ui-text-sm);font-weight:400;line-height:1.5;white-space:normal;word-break:normal}
  @supports(position-area:block-end){
    [popover]{margin:.25rem 0;position-area:block-end span-inline-end;position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline}
  }
</style>
