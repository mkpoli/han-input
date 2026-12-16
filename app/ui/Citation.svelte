<script>
  import { citationParts } from '../lib/citation.js'

  /** @type {{ source: string }} */
  let { source } = $props()
</script>

{#each citationParts(source) as part}
  {#if part.href}<a href={part.href} target="_blank" rel="noopener noreferrer nofollow ugc">{part.text}</a>{:else}{part.text}{/if}
{/each}
