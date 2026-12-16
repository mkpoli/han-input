<script>
  import paths from '../lib/tradition-glyphs.json' with { type: 'json' }

  /** @type {Record<string,string>} */
  const drawings = paths

  /** @type {{example:import('../lib/tradition-examples.js').Example}} */
  let { example } = $props()
</script>

<span class="glyph ui-script" aria-hidden="true">
  {#if example.image}
    <img class:stencil={example.image === 'naengh'} src="/traditions/{example.image}.png" alt=""/>
  {:else if [...example.form].length === 1}
    {example.form}
  {:else}
    <svg viewBox="0 0 1000 1000" fill="currentColor">
      <path d={drawings[example.form]} />
    </svg>
  {/if}
</span>

<style>
  .glyph { display:grid; place-items:center; inline-size:1.2em; block-size:1.2em; line-height:1; color:var(--ui-color-ink) }
  svg { inline-size:100%; block-size:100% }
  img { inline-size:100%; background:white; border-radius:3px }
  img.stencil { filter:invert(1) }
</style>
