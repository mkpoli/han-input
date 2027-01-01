<script>
  // An unencoded musical notation sign shown in place of the character card, with its IDS,
  // pitch metadata, components, RCC matches, and external links (including IDS Workshop).
  import Wiki from './Wiki.svelte'
  import Citation from './Citation.svelte'
  import RccGlyph from './RccGlyph.svelte'
  import RccTiles from './RccTiles.svelte'
  import { cardRoom } from '../lib/wiki.svelte.js'
  import { copy } from '../lib/clip.svelte.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { matchRccByIds, rccSearchUrl } from '../lib/rcc.js'
  import { choose, closeMusic, ui } from '../lib/ui.svelte.js'

  const room = $derived(cardRoom())
  const held = $derived(ui.music)
  const entry = $derived(held?.entry ?? null)
  const sources = $derived(held?.sources ?? [])
  /** @type {Record<string, string> | null} */
  let drawings = $state.raw(null)
  import('../lib/music-glyphs.json').then(file => { drawings = file.default }, () => { drawings = {} })
  const useZhRole = $derived(i18n.locale === 'zh-Hant' || i18n.locale === 'zh-Hans')
  const role = $derived(entry ? (useZhRole ? entry.roleZh : entry.roleEn) : '')

  /** @type {import('../lib/rcc.js').RccMatch[]} */
  let rccMatches = $state([])

  $effect(() => {
    const seq = entry?.ids ?? ''
    rccMatches = []
    if (!seq) return
    let active = true
    const controller = new AbortController()
    matchRccByIds(seq, { signal: controller.signal }).then(found => { if (active) rccMatches = found })
    return () => { active = false; controller.abort() }
  })

  const wikiFields = $derived.by(() => {
    /** @type {[string, string][]} */
    const fields = []
    if (!entry) return fields
    fields.push([t('music.col.system'), `${t(`music.system.${entry.system}`)} · ${t(`music.subsystem.${entry.subsystem}`)}`])
    if (entry.pitch) fields.push([t('music.col.pitch'), entry.reading ? `${entry.pitch} · ${entry.reading}` : entry.pitch])
    if (role) fields.push([t('music.col.role'), role])
    if (entry.ids) fields.push([t('card.writing'), entry.ids])
    return fields
  })
</script>

{#if entry}
  <article class="music-card">
    <header class="head">
      <div class="glyph">
        <RccGlyph ids={entry.ids} path={drawings && (drawings[entry.ids ?? ''] ?? '')} size="card" />
      </div>
      <div class="facts">
        {#if entry.ids}
          <p class="ids ui-glyph-text" lang="und-Hani">{entry.ids}</p>
        {/if}
        <p class="ui-hint">{t('music.unencoded')}</p>
        <div class="acts">
          {#if entry.ids}
            <button class="ui-button" data-size="sm" type="button" onclick={() => { if (entry.ids) copy(entry.ids) }}>{t('common.copy')}</button>
          {/if}
          <button class="ui-button" data-variant="quiet" data-size="sm" type="button" onclick={closeMusic}>{t('dialects.close')}</button>
        </div>
      </div>
    </header>

    {#if room}<Wiki {room} title={entry.ids ?? entry.id} fields={wikiFields} />{/if}

    <dl class="meta">
      <div class="row">
        <dt>{t('music.col.system')}</dt>
        <dd>{t(`music.system.${entry.system}`)} · {t(`music.subsystem.${entry.subsystem}`)}</dd>
      </div>
      <div class="row">
        <dt>{t('music.col.pitch')}</dt>
        <dd>
          <span>{entry.pitch}</span>
          {#if entry.reading}<span class="sub">{entry.reading}</span>{/if}
        </dd>
      </div>
      {#if role}
        <div class="row">
          <dt>{t('music.col.role')}</dt>
          <dd lang={useZhRole ? 'zh-Hant' : 'en'}>{role}</dd>
        </div>
      {/if}
      {#if entry.citation || sources.length}
        <div class="row">
          <dt>{t('music.col.source')}</dt>
          <dd class="sources">
            {#if entry.citation}<span><Citation source={entry.citation} /></span>{/if}
            {#each sources as src (src.id)}
              {#if src.url}
                <a href={src.url} title={src.label} target="_blank" rel="noopener noreferrer">{src.shortLabel}</a>
              {:else}
                <span title={src.label}>{src.shortLabel}</span>
              {/if}
            {/each}
          </dd>
        </div>
      {/if}
    </dl>

    {#if entry.components?.length}
      <section class="section">
        <h3 class="ui-label">{t('card.writing')}</h3>
        <div class="chips">
          {#each entry.components as comp (comp)}
            <button type="button" class="chip" lang="und-Hani" onclick={() => choose(comp)}>{comp}</button>
          {/each}
        </div>
      </section>
    {/if}

    {#if entry.variants?.length}
      <section class="section">
        <h3 class="ui-label">{t('card.variants')}</h3>
        <div class="chips">
          {#each entry.variants as variant (variant)}
            <button type="button" class="chip" lang="und-Hani" onclick={() => choose(variant)}>{variant}</button>
          {/each}
        </div>
      </section>
    {/if}

    {#if rccMatches.length}
      <section class="section">
        <h3 class="ui-label">{t('rcc.name')} <span class="ui-count">{rccMatches.length}</span></h3>
        <RccTiles items={rccMatches} compact />
      </section>
    {/if}

    {#if entry.ids}
      <section class="section">
        <h3 class="ui-label">{t('card.more')}</h3>
        <div class="links">
          <a
            class="first"
            href={`https://ids.mkpo.li/${encodeURIComponent(entry.ids)}`}
            target="_blank"
            rel="noopener noreferrer"
          >{t('music.idsLabel')} <span aria-hidden="true">↗</span></a>
          <a
            href={rccSearchUrl(entry.ids, i18n.locale)}
            target="_blank"
            rel="noopener noreferrer"
          >{t('rcc.search')} <span aria-hidden="true">↗</span></a>
        </div>
      </section>
    {/if}
  </article>
{/if}

<style>
  .music-card{display:grid;gap:var(--ui-space-xl);padding:var(--ui-space-xl)}
  .head{display:flex;gap:var(--ui-space-lg);align-items:center}
  .glyph{flex:none;display:grid;place-items:center;inline-size:112px;block-size:112px;padding:4px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md);background:var(--ui-color-canvas)}
  .facts{display:grid;gap:var(--ui-space-xs);min-inline-size:0}
  .ids{margin:0;font-size:24px;line-height:1.2;overflow-wrap:anywhere}
  .acts{display:flex;gap:var(--ui-space-2xs);flex-wrap:wrap}
  .meta{display:grid;grid-template-columns:max-content minmax(0,1fr);column-gap:var(--ui-space-md);margin:0}
  .row{display:contents}
  dt,dd{padding-block:6px;border-bottom:1px solid var(--ui-color-border)}
  .row:last-child dt,.row:last-child dd{border-bottom:0}
  dt{font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft);white-space:nowrap}
  dd{margin:0;font-size:var(--ui-text-xs);line-height:1.5;color:var(--ui-color-ink);overflow-wrap:anywhere}
  .sub{display:block;color:var(--ui-color-ink-muted)}
  .sources{display:flex;flex-wrap:wrap;gap:4px 10px}
  .sources a{color:var(--ui-color-accent);text-decoration:none}
  .sources a:hover{text-decoration:underline}
  .section{display:grid;gap:var(--ui-space-xs)}
  .section h3{margin:0}
  .chips{display:flex;flex-wrap:wrap;gap:4px}
  .chip{display:grid;place-items:center;min-inline-size:34px;block-size:36px;padding:0 6px;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-canvas);color:var(--ui-color-ink);font-family:var(--ui-font-script);font-size:22px;line-height:1;cursor:pointer}
  .chip:hover{border-color:var(--ui-color-accent);color:var(--ui-color-accent-ink);background:var(--ui-color-accent-soft)}
  .chip:focus-visible{outline:2px solid var(--ui-color-accent);outline-offset:1px}
  .links{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .links a{display:inline-flex;align-items:baseline;gap:var(--ui-space-2xs);padding:2px var(--ui-space-sm);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);font-size:var(--ui-text-xs);color:var(--ui-color-ink);text-decoration:none;white-space:nowrap}
  .links a:hover{background:var(--ui-color-surface-hover)}
  .links a.first{background:var(--ui-color-accent);border-color:var(--ui-color-accent);color:var(--ui-color-on-accent)}
  .links a.first:hover{filter:brightness(1.06)}
</style>
