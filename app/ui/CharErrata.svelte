<script>
  // Where the copies of a dictionary disagree on this character, headword by headword.
  import { errataOf } from '../lib/errata.js'
  import { t } from '../lib/i18n.svelte.js'
  import { link, route } from '../lib/route.svelte.js'
  import Citation from './Citation.svelte'

  /** @type {{ char: string, onfollow: (event: MouseEvent, char: string) => void }} */
  let { char, onfollow } = $props()
  const rows = $derived(errataOf(char))
</script>

{#snippet glyphs(/** @type {string} */ heads)}
  <dd lang="und-Hani">{#each [...heads] as head (head)}{#if head === char}<b>{head}</b>{:else}<a href={link(route.page, { method: route.method, c: head })} onclick={event => onfollow(event, head)}>{head}</a>{/if}{/each}</dd>
{/snippet}

{#if rows.length}
  <section class="family">
    <h3 class="ui-label">{t('errata.title')} <span class="ui-count">{rows.length}</span></h3>
    {#each rows as row (`${row.book}${row.place.volume}${row.place.leaf}${row.fanqie}`)}
      <article>
        <h4>{t('errata.place', { book: row.book, ...row.place })} <span lang="zh-Hant">{row.fanqie}</span></h4>
        <dl>
          {#each Object.entries(row.copies) as [copy, heads] (copy)}
            <div><dt>{t(`errata.copy.${copy}`)}{#if row.patched === copy}<span class="tag">{t('errata.altered')}</span>{/if}</dt>{@render glyphs(heads)}</div>
          {/each}
          {#if row.proposed}<div><dt>{t('errata.proposed')}</dt>{@render glyphs(row.proposed)}</div>{/if}
        </dl>
        <p><Citation source={row.source} /></p>
      </article>
    {/each}
  </section>
{/if}

<style>
  article+article{margin-block-start:var(--ui-space-md)}
  h4{margin-block:var(--ui-space-sm) 0;font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  dl{margin:0}
  div{display:flex;justify-content:space-between;align-items:center;gap:var(--ui-space-md);padding-block:var(--ui-space-xs)}
  div+div{border-block-start:1px solid var(--ui-color-border)}
  dt{font-size:var(--ui-text-sm);color:var(--ui-color-ink)}
  .tag{margin-inline-start:var(--ui-space-sm);color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs)}
  dd{display:flex;gap:var(--ui-space-sm);margin:0;font:28px/1.1 var(--ui-font-script)}
  dd a{color:var(--ui-color-ink)}
  dd b{font-weight:inherit;color:var(--ui-color-ink-soft)}
  p{margin:var(--ui-space-xs) 0 0;color:var(--ui-color-ink-soft);font-size:var(--ui-text-xs);overflow-wrap:anywhere}
  p :global(a){color:inherit}
</style>
