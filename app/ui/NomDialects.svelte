<script>
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { follow, link, route } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import RccGlyph from './RccGlyph.svelte'
  import NomDialectMap from './NomDialectMap.svelte'
  import { dialectGlyphs, findNomDialects, loadNomDialects } from '../lib/nom-dialects.js'

  /** @type {{ query?: string, idsMatches?: import('../lib/ids-query.js').IdsMatchMap, idsLoading?: boolean }} */
  let { query = '', idsMatches = new Map(), idsLoading = false } = $props()

  let data = $state.raw(/** @type {import('../lib/nom-dialects.js').NomDialectsTable | null} */ (null))
  let failed = $state(false)
  /** @type {import('../lib/nom-dialects.js').DialectGroupId | 'all'} */
  let activeGroup = $state('all')
  let mappedWord = $state.raw(/** @type {import('../lib/nom-dialects.js').DialectWord | null} */ (null))

  function load() {
    failed = false
    loadNomDialects().then(file => { data = file }).catch(() => { failed = true })
  }
  load()

  const filtered = $derived(data ? findNomDialects(data.words, query, activeGroup, idsMatches) : [])
  const grouped = $derived.by(() => {
    if (!data) return []
    const byId = new Map(data.groups.map(g => [g.id, /** @type {import('../lib/nom-dialects.js').DialectWord[]} */ ([])]))
    for (const word of filtered) byId.get(word.group)?.push(word)
    return data.groups
      .map(g => ({ group: g, words: byId.get(g.id) ?? [] }))
      .filter(section => section.words.length > 0)
  })

  $effect(() => {
    void loadGlyphs(dialectGlyphs(filtered))
  })

  /** @param {import('../lib/nom-dialects.js').DialectCharNote | undefined} note */
  function noteMark(note) {
    if (note === 'ambiguous-l' || note === 'nh-d-shared') return '*'
    if (note === 'dual-ngwu') return '†'
    if (note === 'dual-analogy') return '‡'
    if (note === 'jing-ngwu') return '§'
    return ''
  }

  /** @param {import('../lib/nom-dialects.js').DialectChar[]} chars */
  function uniquePhonetics(chars) {
    /** @type {string[]} */
    const out = []
    for (const c of chars) {
      if (c.phonetic && !out.includes(c.phonetic)) out.push(c.phonetic)
    }
    return out.join('；')
  }

  /** @type {Array<['hoabinh' | 'bi' | 'sonla' | 'thanhhoa', string]>} */
  const MUONG_SITES = [
    ['hoabinh', 'nom.dialects.muong.hoabinh'],
    ['bi', 'nom.dialects.muong.bi'],
    ['sonla', 'nom.dialects.muong.sonla'],
    ['thanhhoa', 'nom.dialects.muong.thanhhoa'],
  ]
</script>

<section class="dialects" aria-labelledby="nom-dialects">
  <header class="head">
    <h2 id="nom-dialects" class="ui-label section-head">{t('nom.dialects.title')}</h2>
    <p class="ui-hint intro">{t('nom.dialects.intro')}</p>
  </header>

  {#if failed}
    <p role="status" class="ui-hint">
      {t('charset.error')}
      <button class="ui-button" data-size="sm" type="button" onclick={load}>{t('charset.retry')}</button>
    </p>
  {:else if !data}
    <p role="status" class="ui-hint">{t('charset.loading')}</p>
  {:else}
    <div class="filters" role="group" aria-label={t('nom.dialects.filter')}>
      <button type="button" class="pill" class:on={activeGroup === 'all'} aria-pressed={activeGroup === 'all'}
        onclick={() => { activeGroup = 'all' }}>
        {t('nom.dialects.all')} <span class="count">{findNomDialects(data.words, query, 'all', idsMatches).length}</span>
      </button>
      {#each data.groups as g (g.id)}
        {@const n = findNomDialects(data.words, query, g.id, idsMatches).length}
        <button type="button" class="pill" class:on={activeGroup === g.id} aria-pressed={activeGroup === g.id}
          onclick={() => { activeGroup = g.id }}>
          <span class="formula">{g.formula}</span> <span class="count">{n}</span>
        </button>
      {/each}
    </div>

    {#if !grouped.length}
      <p role="status" class="ui-hint">{idsLoading ? t('charset.loading') : t('find.none')}</p>
    {:else}
      {#each grouped as { group, words } (group.id)}
        <h3 class="group-head">{t(`nom.dialects.group.${group.id}`)}</h3>
        <div class="table-wrap" role="region" aria-label={t(`nom.dialects.group.${group.id}`)}>
          <table>
            <thead>
              <tr>
                <th scope="col" class="col-word">{t('nom.dialects.col.word')}</th>
                <th scope="col" class="col-kind">{t('nom.dialects.col.stratum')}</th>
                <th scope="col" class="col-reading">{t('nom.dialects.col.reading')}</th>
                <th scope="col" class="col-phonetic">{t('nom.dialects.col.phonetic')}</th>
                <th scope="col" class="col-chars">{t('nom.dialects.col.chars')}</th>
              </tr>
            </thead>
            <tbody>
              {#each words as word (word.id)}
                {#each word.rows as row, idx (`${word.id}-${row.label}-${idx}`)}
                  {@const chars = row.chars ?? []}
                  {@const hasMuong = Boolean(row.muong && Object.values(row.muong).some(Boolean))}
                  {@const isSpan = (row.kind === 'muong' || row.kind === 'phongnha' || (row.kind === 'jing' && !chars.length))}
                  <tr class:word-start={idx === 0} data-kind={row.kind}>
                    {#if idx === 0}
                      <th scope="row" rowspan={word.rows.length} class="word-cell">
                        <span lang={word.gloss[i18n.locale] ? i18n.locale : 'en'}>
                          {word.gloss[i18n.locale] ?? word.gloss.en}
                        </span>
                        <button type="button" class="map-btn"
                          aria-label={t('nom.dialects.mapTitle', { word: word.gloss[i18n.locale] ?? word.gloss.en })}
                          onclick={() => { mappedWord = word }}>
                          {t('nom.dialects.map')}
                        </button>
                      </th>
                    {/if}
                    <td class="kind-cell" data-kind={row.kind}>
                      <span class="badge" data-kind={row.kind}>{t(`nom.dialects.row.${row.label}`)}</span>
                    </td>
                    {#if isSpan}
                      <td class="reading-cell" colspan="3">
                        {#if row.kind === 'muong'}
                          {#if hasMuong && row.muong}
                            <span class="muong-list">
                              {#each MUONG_SITES as [key, msgKey] (key)}
                                {#if row.muong[key]}
                                  <span class="muong-item"><span class="site">{t(msgKey)}</span>{row.muong[key]}</span>
                                {/if}
                              {/each}
                            </span>
                          {:else}
                            <span class="empty">—</span>
                          {/if}
                        {:else if row.reading}
                          <span>{row.reading}</span>
                        {:else}
                          <span class="empty">—</span>
                        {/if}
                        {#if row.source && (row.reading || hasMuong)}
                          <span class="src">{row.source}</span>
                        {/if}
                      </td>
                    {:else}
                      <td class="reading-cell">
                        {#if row.reading}
                          <span lang="vi">{row.reading}</span>
                        {:else}
                          <span class="empty">—</span>
                        {/if}
                        {#if row.source && row.reading}
                          <span class="src">{row.source}</span>
                        {/if}
                      </td>
                      <td class="phonetic-cell">
                        {#if chars.length}
                          {uniquePhonetics(chars)}
                        {:else}
                          <span class="empty">—</span>
                        {/if}
                      </td>
                      <td class="chars-cell">
                        {#if chars.length}
                          <span class="glyph-list">
                            {#each chars as item, cidx (`${item.char ?? item.ids ?? ''}-${cidx}`)}
                              {@const mark = noteMark(item.note)}
                              <span class="glyph-item">
                                {#if item.char}
                                  {@const ch = item.char}
                                  <a class="glyph" lang="und-Hani"
                                    aria-label={`${ch} ${word.gloss[i18n.locale] ?? word.gloss.en} (${item.phonetic})`}
                                    href={link('nom', { q: route.q, c: ch })}
                                    aria-current={route.c === ch ? 'true' : undefined}
                                    onclick={event => follow(event, () => choose(ch))}>{ch}</a>
                                {:else if item.ids}
                                  <a class="glyph"
                                    aria-label={`${item.ids} ${word.gloss[i18n.locale] ?? word.gloss.en} (${item.phonetic})`}
                                    title={item.ids}
                                    href={`https://ids.mkpo.li/${encodeURIComponent(item.ids)}`}
                                    target="_blank" rel="noopener noreferrer">
                                    <span class="drawn"><RccGlyph ids={item.ids} size="sm" /></span>
                                  </a>
                                {/if}
                                {#if mark}<sup class="mark">{mark}</sup>{/if}
                              </span>
                            {/each}
                          </span>
                        {:else}
                          <span class="empty">—</span>
                        {/if}
                      </td>
                    {/if}
                  </tr>
                {/each}
              {/each}
            </tbody>
          </table>
        </div>
      {/each}
    {/if}

    <details class="jing-initials">
      <summary class="ui-label">{t('nom.dialects.jingInitials.title')}</summary>
      <div class="table-wrap">
        <table class="mini-table">
          <thead>
            <tr>
              <th scope="col">{t('nom.dialects.jingInitials.viet')}</th>
              <th scope="col">{t('nom.dialects.jingInitials.wiki')}</th>
              <th scope="col">{t('nom.dialects.jingInitials.survey')}</th>
              <th scope="col">{t('nom.dialects.jingInitials.examples')}</th>
            </tr>
          </thead>
          <tbody>
            {#each data.jingInitials as item (item.viet)}
              <tr>
                <th scope="row" class="ini">{item.viet}</th>
                <td>{item.wikiKey ? t(item.wikiKey) : item.wiki}</td>
                <td class="jing-val">{item.surveyKey ? t(item.surveyKey) : item.survey}</td>
                <td>{item.examples}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </details>

    <aside class="notes ui-hint" aria-label={t('nom.dialects.notes.title')}>
      <p>{t('nom.dialects.notes.sources')}</p>
      <p>{t('nom.dialects.notes.marks')}</p>
    </aside>
  {/if}
  {#if mappedWord}
    <NomDialectMap word={mappedWord} onclose={() => { mappedWord = null }} />
  {/if}
</section>

<style>
  .dialects{margin-block-start:0}
  .head{margin-block-end:var(--ui-space-md)}
  .section-head{margin:0 0 var(--ui-space-2xs)}
  .intro{margin:0;font-size:var(--ui-text-sm)}
  .filters{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs);margin-block-end:var(--ui-space-md)}
  .pill{display:inline-flex;align-items:center;gap:var(--ui-space-2xs);padding:var(--ui-space-2xs) var(--ui-space-sm);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink);font:inherit;font-size:var(--ui-text-sm);cursor:pointer}
  .pill:hover{background:var(--ui-color-surface-hover)}
  .pill.on{background:var(--ui-color-accent);color:var(--ui-color-on-accent);border-color:var(--ui-color-accent)}
  .pill .count{font-size:var(--ui-text-xs);opacity:.78;font-variant-numeric:tabular-nums}
  .group-head{margin:var(--ui-space-lg) 0 var(--ui-space-xs);font-size:var(--ui-text-md);font-weight:600;color:var(--ui-color-ink)}
  .table-wrap{overflow-x:auto;max-inline-size:100%}
  table{border-collapse:collapse;inline-size:100%;min-inline-size:640px}
  th,td{text-align:start;vertical-align:middle;padding:var(--ui-space-2xs) var(--ui-space-sm) var(--ui-space-2xs) 0;overflow-wrap:anywhere}
  thead th{font-size:var(--ui-text-xs);color:var(--ui-color-ink-soft);border-block-end:1px solid var(--ui-color-border-strong);padding-block-end:var(--ui-space-xs)}
  .col-word{inline-size:10%}
  .col-kind{inline-size:13%}
  .col-reading{inline-size:29%}
  .col-phonetic{inline-size:24%}
  .col-chars{inline-size:24%}
  tbody tr{border-block-start:1px solid var(--ui-color-border)}
  tbody tr.word-start{border-block-start:2px solid var(--ui-color-border-strong)}
  .word-cell{font-weight:600;font-size:var(--ui-text-md);vertical-align:top;padding-block-start:var(--ui-space-sm);white-space:nowrap}
  .map-btn{display:block;margin-block-start:var(--ui-space-2xs);padding:2px var(--ui-space-xs);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-xs);background:var(--ui-color-surface);color:var(--ui-color-accent-ink);font:inherit;font-size:var(--ui-text-xs);font-weight:500;cursor:pointer}
  .map-btn:hover{background:var(--ui-color-accent-soft);border-color:var(--ui-color-accent)}
  .kind-cell{white-space:nowrap}
  .badge{display:inline-block;padding:1px var(--ui-space-xs);border-radius:var(--ui-radius-xs);font-size:var(--ui-text-xs);font-weight:600;background:var(--ui-color-surface-sunken);color:var(--ui-color-ink-soft);border:1px solid var(--ui-color-border)}
  .badge[data-kind=north],.badge[data-kind=old-nh],.badge[data-kind=old-d],.badge[data-kind=dialect-d]{color:var(--ui-color-chart-1);border-color:color-mix(in oklab,var(--ui-color-chart-1) 35%,var(--ui-color-border))}
  .badge[data-kind=south],.badge[data-kind=old-l]{color:var(--ui-color-chart-2);border-color:color-mix(in oklab,var(--ui-color-chart-2) 35%,var(--ui-color-border))}
  .badge[data-kind=jing]{color:var(--ui-color-chart-3);border-color:color-mix(in oklab,var(--ui-color-chart-3) 35%,var(--ui-color-border))}
  .badge[data-kind=muong]{color:var(--ui-color-chart-4);border-color:color-mix(in oklab,var(--ui-color-chart-4) 35%,var(--ui-color-border))}
  .badge[data-kind=phongnha]{color:var(--ui-color-chart-5);border-color:color-mix(in oklab,var(--ui-color-chart-5) 35%,var(--ui-color-border))}
  .reading-cell{font-size:var(--ui-text-sm)}
  .src{display:inline-block;margin-inline-start:var(--ui-space-xs);font-size:var(--ui-text-xs);color:var(--ui-color-ink-muted)}
  .phonetic-cell{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .empty{color:var(--ui-color-ink-muted)}
  .muong-list{display:inline-flex;flex-wrap:wrap;gap:0 var(--ui-space-md)}
  .muong-item .site{font-size:var(--ui-text-xs);color:var(--ui-color-ink-muted);margin-inline-end:var(--ui-space-2xs)}
  .glyph-list{display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:var(--ui-space-2xs)}
  .glyph-item{display:inline-flex;align-items:flex-start}
  .glyph{display:inline-grid;place-items:center;min-inline-size:2.1rem;min-block-size:2.1rem;font:1.55rem/1 var(--ui-font-script);color:var(--ui-color-ink);text-decoration:none;border-radius:var(--ui-radius-sm)}
  .glyph:hover,.glyph[aria-current=true]{background:var(--ui-color-accent-soft)}
  .drawn{display:block;inline-size:1.85rem;block-size:1.85rem}
  .mark{font-size:var(--ui-text-2xs);color:var(--ui-color-ink-muted);margin-inline-start:1px}
  .jing-initials{margin-block-start:var(--ui-space-lg)}
  .jing-initials summary{cursor:pointer;inline-size:fit-content;padding-block:var(--ui-space-xs)}
  .mini-table{min-inline-size:520px;margin-block-start:var(--ui-space-xs);font-size:var(--ui-text-sm)}
  .mini-table .ini{font-family:var(--ui-font-mono);font-weight:600;white-space:nowrap}
  .jing-val{color:var(--ui-color-chart-3);font-weight:600}
  .notes{margin-block-start:var(--ui-space-md);font-size:var(--ui-text-xs);line-height:1.6}
  .notes p{margin:0 0 var(--ui-space-xs)}
</style>
