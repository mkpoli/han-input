<script>
  // The Han etymon (本字) a source gives for the word a character writes. Nothing shows without one.
  import { untrack } from 'svelte'
  import { etymonsOf, loadEtymons, onlyProposed, PROPOSAL_SOURCES, wiktionaryUrl, woldUrl } from '../lib/etymons.js'
  import { link, route } from '../lib/route.svelte.js'
  import { t } from '../lib/i18n.svelte.js'
  import Note from './Note.svelte'

  /** @type {{ char: string, onpick: (event: MouseEvent, char: string) => void }} */
  let { char, onpick } = $props()

  let rows = $state.raw(/** @type {import('../lib/etymons.js').EtymonEntry[]} */ ([]))
  $effect(() => {
    // The next character tries again after a failed load; a loaded table is not asked for twice.
    void char
    if (untrack(() => rows.length)) return
    let active = true
    // The card's own data comes first; the table waits for an idle moment.
    const run = () => { loadEtymons().then(list => { if (active) rows = list }).catch(() => {}) }
    if (typeof requestIdleCallback === 'function') {
      const idle = requestIdleCallback(run, { timeout: 1200 })
      return () => { active = false; cancelIdleCallback(idle) }
    }
    const timer = setTimeout(run, 150)
    return () => { active = false; clearTimeout(timer) }
  })
  const found = $derived(etymonsOf(rows, char))
</script>

{#if found.length}
  <dl class="etymons">
    <dt class="ui-label" style:grid-row={`1 / span ${found.length}`}>{t('etymons.etymon')}</dt>
    {#each found as row (`${row.lang}\t${row.word}\t${row.etymon}`)}
      {@const name = `${row.word} ${row.etymon}`}
      <dd>
        <a class="etymon" lang="und-Hani" href={link(route.page, { method: route.method, c: row.etymon })} onclick={event => onpick(event, row.etymon)}>{row.etymon}</a>
        <span class="word"><span lang={row.lang}>{row.word}</span> <span class="script">{t(row.lang === 'vi' ? 'series.nom' : 'series.zhuang')}</span></span>
        {#if onlyProposed(row)}<Note label={t('etymons.proposed')} text={t('etymons.proposedNote')} tag />{/if}
        {#if row.unsettled}<Note label={t('etymons.unsettled')} text={t('etymons.unsettledNote')} tag />{/if}
        <span class="sources">
          {#if row.wold}<a href={woldUrl(row.wold.id)} aria-label={`WOLD: ${name}`} target="_blank" rel="noopener noreferrer">WOLD</a>{/if}
          {#if row.text}<a href={wiktionaryUrl(row)} aria-label={`Wiktionary: ${name}`} target="_blank" rel="noopener noreferrer">Wiktionary</a>{/if}
          {#each row.proposals ?? [] as id (id)}<a lang="zh" href={PROPOSAL_SOURCES[id].url} title={PROPOSAL_SOURCES[id].title} aria-label={`${PROPOSAL_SOURCES[id].author}: ${name}`} target="_blank" rel="noopener noreferrer">{PROPOSAL_SOURCES[id].author}</a>{/each}
        </span>
      </dd>
    {/each}
  </dl>
{/if}

<style>
  .etymons{display:grid;grid-template-columns:max-content minmax(0,1fr);column-gap:var(--ui-space-md);margin:0}
  dt{grid-column:1;line-height:2.25rem}
  dd{grid-column:2;margin:0;display:flex;flex-wrap:wrap;align-items:center;column-gap:var(--ui-space-sm);min-block-size:2.25rem;font-size:var(--ui-text-sm)}
  .etymon{display:grid;place-items:center;min-inline-size:2.25rem;min-block-size:2.25rem;margin-inline-start:-.3rem;border-radius:var(--ui-radius-sm);font:1.6rem/1 var(--ui-font-script);color:var(--ui-color-accent-ink);text-decoration:none}
  .etymon:hover{background:var(--ui-color-accent-soft)}
  .script{font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft)}
  .sources{display:flex;flex-wrap:wrap;gap:var(--ui-space-sm);margin-inline-start:auto;font-size:var(--ui-text-xs)}
  .sources a{color:var(--ui-color-accent-ink);text-underline-offset:3px;padding-block:.3rem}
  @media(max-width:640px){dt{max-inline-size:min-content;padding-block-start:.5rem;line-height:1.3;word-break:keep-all}}
</style>
