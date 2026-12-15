<script>
  import { componentLabel } from '../lib/rcc-labels.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { hideSheet } from '../lib/ui.svelte.js'
  import { link, route, setQuery } from '../lib/route.svelte.js'
  import { roleSearch } from '../lib/rcc-roles.js'

  /** @type {{composition: import('../lib/rcc-roles.js').Composition}} */
  let { composition } = $props()
  /** @param {MouseEvent} event @param {string} q */
  function follow(event, q) {
    if (route.page || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    hideSheet()
    setQuery(q, {push:true, reset:true})
  }
</script>

<section class="structure">
  <h3 class="ui-label">{t('roles.title')} {#if composition.formation}<span class="ui-hint">{componentLabel(composition.formation)}</span>{/if}</h3>
  {#if composition.parts.length}
    <div class="parts">
      {#each composition.parts as p}
        {#if p.role}
          {@const q = roleSearch(p.role, p.part, i18n.locale)}
          <a href={link('', {q, set:route.page ? '' : route.set})} onclick={event => follow(event,q)} class:tentative={p.inferred}>
            <b lang="und-Hani">{p.part}</b>
            <span>{componentLabel(p.role)}{#if p.inferred} · {t('roles.inferred')}{/if}</span>
          </a>
        {:else}
          <span class="part"><b lang="und-Hani">{p.part}</b>{componentLabel(p.label)}</span>
        {/if}
      {/each}
    </div>
  {/if}
  {#each composition.parts as p}
    {#if p.note}<p class="ui-hint">{p.part} · {p.note}</p>{/if}
  {/each}
</section>
<style>
  .structure{display:grid;gap:var(--ui-space-xs);overflow-wrap:anywhere}
  h3,.parts,.parts>*{display:flex;align-items:center;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .parts>*{padding:3px var(--ui-space-sm);font-size:var(--ui-text-xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm)}
  .parts a{color:var(--ui-color-accent-ink);text-decoration:none;background:var(--ui-color-accent-soft)}
  .parts a:hover{text-decoration:underline}
  .parts .tentative{border-style:dashed;border-color:var(--ui-color-accent)}
  b{font:1.35rem var(--ui-font-script)}
</style>
