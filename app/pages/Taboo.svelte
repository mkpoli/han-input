<script>
  import Wiki from '../ui/Wiki.svelte'
  import TabooEditor from '../ui/TabooEditor.svelte'
  import { tabooMethod } from '../lib/taboo-method.js'
  import { citationParts } from '../../src/taboo-citation.js'
  import RccGlyph from '../ui/RccGlyph.svelte'
  import { RCC_ORIGIN, rccLocale } from '../lib/rcc.js'
  import rawData from '../../data/taboo.json' with { type: 'json' }
  import moeTaboo from '../../data/moe-taboo.json' with { type: 'json' }
  import glyphPaths from '../lib/taboo-glyphs.json' with { type: 'json' }
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { open, route, setQuery } from '../lib/route.svelte.js'
  import { pageRoom } from '../lib/wiki.svelte.js'
  import {
    TABOO_CATEGORIES,
    TABOO_DYNASTY_GROUPS,
    TABOO_KINDS,
    allTabooForms,
    codePointHex,
    countByCategory,
    countByDynasty,
    countByKind,
    entriesByTabooForm,
    entryCategory,
    entryKinds,
    filterTabooEntries,
    drawnFormIds,
    idsForForm,
    moeListing,
    relatedChars,
    sharedFormPeers,
    sortTabooEntries,
    sortTabooSources,
    unencodedIds,
    withSavedEdits,
    witnessIds,
  } from '../../src/taboo.js'

  const dataset = /** @type {import('../../src/taboo.js').TabooDataset} */ (rawData)
  const sources = sortTabooSources(dataset.sources)
  const sourcesById = new Map(dataset.sources.map(src => [src.id, src]))
  const listedByMoe = moeListing(moeTaboo.rulers)
  const room = pageRoom()

  const entries = $derived(sortTabooEntries(withSavedEdits(dataset.entries, room.heads)))

  const categoryCounts = $derived(countByCategory(entries))
  const dynastyCounts = $derived(countByDynasty(entries))
  const kindCounts = $derived(countByKind(entries))
  const byForm = $derived(entriesByTabooForm(entries))
  const relatedOf = $derived(relatedChars(entries))
  const RELATED_SHOWN = 6

  let category = $state(/** @type {'all' | import('../../src/taboo.js').TabooCategory} */ ('all'))
  let dynasty = $state('all')
  let kind = $state('all')
  /** @type {Record<string, string>} */
  const drawings = glyphPaths
  let filter = $state(/** @type {'all' | 'encoded' | 'ivd' | 'witness'} */ ('all'))
  let editing = $state(/** @type {{ entry: import('../../src/taboo.js').TabooEntry | null, base: number } | null} */ (null))

  const query = $derived(route.page === 'taboo' ? route.q : '')
  const filtered = $derived(filterTabooEntries(entries, { query, category, dynasty, kind, filter, sourcesById }))
  const isEnglish = $derived(i18n.locale === 'en')

  /** Lists the entries on a character within one tradition. @param {string} char @param {string} inDynasty */
  function showChar(char, inDynasty) {
    category = 'all'
    dynasty = inDynasty
    kind = 'all'
    filter = 'all'
    setQuery(char)
  }

  /** @param {import('../../src/taboo.js').TabooEntry | null} entry */
  function openEditor(entry) {
    const rev = entry ? room.current('taboo-' + entry.id)?.rev ?? 0 : 0
    editing = { entry, base: rev }
  }
</script>

<div class="taboo-page">
  <header class="page-head">
    <div class="title-row">
      <div class="title-main">
        <h1>{t('taboo.title')}</h1>
        <span class="ui-count count-pill">{filtered.length} / {entries.length}</span>
      </div>
      <div class="title-actions">
        <button type="button" class="ui-button" data-size="sm" onclick={() => openEditor(null)}>＋ {t('taboo.addEntry')}</button>
        <Wiki />
      </div>
    </div>
    <p class="intro">{t('taboo.intro')}</p>

    <div class="ui-chip-row category-row" role="group" aria-label={t('taboo.categoryLabel')}>
      <button
        type="button"
        class="ui-chip"
        aria-pressed={category === 'all'}
        onclick={() => { category = 'all' }}
      >{t('taboo.category.all')} <span class="ui-count">{entries.length}</span></button>
      {#each TABOO_CATEGORIES as cat (cat)}
        <button
          type="button"
          class="ui-chip"
          aria-pressed={category === cat}
          onclick={() => { category = cat }}
        >{t(`taboo.category.${cat}`)} <span class="ui-count">{categoryCounts.get(cat) ?? 0}</span></button>
      {/each}
    </div>

    <div class="toolbar">
      <input
        class="ui-input search-input"
        type="search"
        data-primary
        value={query}
        oninput={e => setQuery(e.currentTarget.value)}
        placeholder={t('taboo.searchPlaceholder')}
        aria-label={t('taboo.searchPlaceholder')}
      />
      <select
        class="ui-select"
        aria-label={t('taboo.dynastyLabel')}
        bind:value={dynasty}
      >
        <option value="all">{t('taboo.dynasty.all')} ({entries.length})</option>
        {#each TABOO_DYNASTY_GROUPS as group (group.id)}
          <optgroup label={t(`taboo.group.${group.id}`)}>
            {#each group.dynasties as d (d)}
              <option value={d}>{t(`taboo.dynasty.${d}`)} ({dynastyCounts.get(d) ?? 0})</option>
            {/each}
          </optgroup>
        {/each}
      </select>
      <select
        class="ui-select"
        aria-label={t('taboo.kindLabel')}
        bind:value={kind}
      >
        <option value="all">{t('taboo.kind.all')} ({entries.length})</option>
        {#each TABOO_KINDS as k (k)}
          <option value={k}>{t(`taboo.kind.${k}`)} ({kindCounts.get(k) ?? 0})</option>
        {/each}
      </select>
      <select
        class="ui-select"
        aria-label={t('taboo.filterLabel')}
        bind:value={filter}
      >
        <option value="all">{t('taboo.filter.all')}</option>
        <option value="encoded">{t('taboo.filter.encoded')}</option>
        <option value="ivd">{t('taboo.filter.ivd')}</option>
        <option value="witness">{t('taboo.filter.witness')}</option>
      </select>
    </div>
  </header>

  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div
    tabindex="0"
    role="region"
    aria-labelledby="taboo-table-caption"
    class="table-wrapper"
    style={`--label-2:${JSON.stringify(t('taboo.col.form'))};--label-3:${JSON.stringify(t('taboo.col.ruler'))};--label-4:${JSON.stringify(t('taboo.col.omission'))};--label-5:${JSON.stringify(t('taboo.col.source'))}`}
  >
    <table>
      <caption id="taboo-table-caption" class="sr-only">{t('taboo.title')}</caption>
      <thead>
        <tr>
          <th scope="col">{t('taboo.col.char')}</th>
          <th scope="col">{t('taboo.col.form')}</th>
          <th scope="col" aria-sort="ascending" title={t('taboo.order')}>{t('taboo.col.ruler')} <span aria-hidden="true">↑</span></th>
          <th scope="col">{t('taboo.col.omission')}</th>
          <th scope="col">{t('taboo.col.source')}</th>
        </tr>
      </thead>
      <tbody>
        {#each filtered as entry (entry.id)}
          {@const src = sourcesById.get(entry.sourceId)}
          {@const forms = allTabooForms(entry)}
          {@const wIds = witnessIds(entry)}
          {@const related = relatedOf(entry)}
          {@const moe = listedByMoe(entry)}
          {@const peers = sharedFormPeers(entry, byForm)}
          <tr
            class:selected={route.c === entry.char}
            onclick={() => open(entry.char)}
          >
            <th scope="row">
              <div class="char-cell">
                <span class="glyph-main" lang="zh-Hant">{entry.char}</span>
                <span class="cp ui-mono">{codePointHex(entry.char)}</span>
                {#if related.length}
                  <span class="related" title={t('taboo.relatedLabel')}>
                    {#each related.slice(0, RELATED_SHOWN) as rel (rel)}
                      <button
                        type="button"
                        class="rel-chip"
                        lang="zh-Hant"
                        onclick={e => { e.stopPropagation(); showChar(rel, entry.dynasty) }}
                      >{rel}</button>
                    {/each}
                    {#if related.length > RELATED_SHOWN}
                      <button
                        type="button"
                        class="rel-chip more"
                        title={related.slice(RELATED_SHOWN).join('')}
                        onclick={e => { e.stopPropagation(); showChar(entry.char, entry.dynasty) }}
                      >+{related.length - RELATED_SHOWN}</button>
                    {/if}
                  </span>
                {/if}
              </div>
            </th>
            <td class="form-cell">
              <div class="form-stack">
                {#if entry.witnessImg}
                  <div class="witness-item">
                    <img
                      class="witness-img"
                      src={entry.witnessImg}
                      alt={`${entry.char} ${t('taboo.witnessAlt')}`}
                      width="56"
                      height="56"
                      loading="lazy"
                      decoding="async"
                    />
                    {#if wIds}
                      <a
                        class="ids-chip"
                        href={`https://ids.mkpo.li/${encodeURIComponent(wIds)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={t('taboo.idsLabel')}
                        onclick={e => e.stopPropagation()}
                      >{wIds}</a>
                    {/if}
                  </div>
                {/if}
                {#if forms.length}
                  <div class="form-list">
                    {#each forms as form (form)}
                      {@const fIds = idsForForm(entry, form)}
                      {@const drawnIds = drawnFormIds(entry, form)}
                      <div class="form-item">
                        <button
                          type="button"
                          class="form-btn"
                          onclick={e => { e.stopPropagation(); open([...form][0] ?? form) }}
                        >
                          {#if drawnIds}
                            <span class="glyph-form drawn" role="img" aria-label={form}><RccGlyph ids={drawnIds} path={drawings[drawnIds] ?? ''} size="sm" /></span>
                          {:else}
                            <span class="glyph-form" lang="zh-Hant">{form}</span>
                          {/if}
                          <span class="cp ui-mono">{codePointHex(form)}</span>
                          {#if entry.ivd && form === entry.tabooForm}
                            <span class="ivd-tag ui-mono">{entry.ivd}</span>
                          {/if}
                        </button>
                        {#if fIds}
                          <a
                            class="ids-chip"
                            href={`https://ids.mkpo.li/${encodeURIComponent(fIds)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={t('taboo.idsLabel')}
                            onclick={e => e.stopPropagation()}
                          >{fIds}</a>
                        {/if}
                      </div>
                    {/each}
                  </div>
                {:else if entry.wording}
                  <span class="wording" lang="zh-Hant">{entry.wording}</span>
                {:else if entry.kind === 'decomposition'}
                  <span class="unencoded-tag">{t('taboo.kind.decomposition')}</span>
                {:else if entry.kind === 'exclusion'}
                  <span class="unencoded-tag">—</span>
                {:else if !entry.witnessImg}
                  {@const drawing = drawings[unencodedIds(entry)]}
                  {#if drawing}
                    <span class="glyph-form drawn" role="img" aria-label={entry.ids}><RccGlyph ids={entry.ids} path={drawing} size="sm" /></span>
                  {/if}
                  <span class="unencoded-tag">{t(entry.kind === 'blank' ? 'taboo.kind.blank' : entry.ids ? 'taboo.unencoded' : 'taboo.unrecorded')}</span>
                {/if}
                {#if !entry.witnessImg && wIds}
                  <a
                    class="ids-chip"
                    href={`https://ids.mkpo.li/${encodeURIComponent(wIds)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t('taboo.idsLabel')}
                    onclick={e => e.stopPropagation()}
                  >{wIds}</a>
                {/if}
                {#if entry.rcc}
                  <a
                    class="rcc-chip ui-mono"
                    href={`${RCC_ORIGIN}/${rccLocale(i18n.locale)}/${entry.rcc}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t('rcc.name')}
                    onclick={e => e.stopPropagation()}
                  >{entry.rcc}</a>
                {/if}
                {#if entry.rccReview}
                  <span
                    class="rcc-review"
                    data-status={entry.rccReview.status}
                    title={entry.rccReview.reason || t(`taboo.rccReview.${entry.rccReview.status}`)}
                  >{t(`taboo.rccReview.${entry.rccReview.status}`)}</span>
                {/if}
              </div>
            </td>
            <td class="ruler-cell">
              <span class="dynasty-badge" data-dynasty={entry.dynasty}>{t(`taboo.dynasty.${entry.dynasty}`)}</span>
              {#if entryCategory(entry) === 'avoidance'}
                <span class="category-badge">{t('taboo.category.avoidanceShort')}</span>
              {/if}
              <span class="ruler-name" lang={isEnglish ? 'en' : 'zh-Hant'}>
                {isEnglish ? entry.rulerEn : entry.ruler}
              </span>
              {#if entry.avoids}
                <button
                  type="button"
                  class="avoids"
                  onclick={e => { e.stopPropagation(); showChar(entry.avoids ?? '', entry.dynasty) }}
                >{t('taboo.avoids', { char: `「${entry.avoids}」` })}</button>
              {/if}
              {#if peers.length}
                <div class="shared-peers">
                  <span class="shared-label">{t('taboo.sharedWith')}</span>
                  {#each peers as peer (peer.id)}
                    <button
                      type="button"
                      class="peer-chip"
                      onclick={e => { e.stopPropagation(); category = 'all'; dynasty = 'all'; kind = 'all'; setQuery(forms.find(form => allTabooForms(peer).includes(form)) ?? peer.char) }}
                    >{t(`taboo.dynasty.${peer.dynasty}`)}・{isEnglish ? peer.rulerEn : peer.ruler}</button>
                  {/each}
                </div>
              {/if}
            </td>
            <td class="omission-cell">
              {#each entryKinds(entry) as k (k)}<span class="kind-tag">{t(`taboo.kind.${k}`)}</span>{/each}
              {#if entry.script}
                <span class="script-tag">{t(`taboo.script.${entry.script}`)}</span>
              {/if}
              {#if tabooMethod(entry)}<span class="method ui-glyph-text">{tabooMethod(entry)}</span>{/if}
              {#if entry.omissionZh}
                <p class="method-note ui-glyph-text" lang={isEnglish ? 'en' : 'zh-Hant'}>{isEnglish ? entry.omissionEn : entry.omissionZh}</p>
              {/if}
            </td>
            <td class="source-cell">
              <div class="source-grid">
                <div class="citation" lang="zh-Hant">
                  {#each citationParts(entry.citation) as part, i (i)}
                    <div class="cite-part">
                      <p class="cite-ref"><cite>{part.work}</cite></p>
                      {#if part.locus}<p class="locus">{part.locus}</p>{/if}
                      {#each part.body as line, j (j)}
                        {#if line.quote}
                          <blockquote>{line.text}</blockquote>
                        {:else}
                          <p class="remark ui-glyph-text">{line.text}</p>
                        {/if}
                      {/each}
                    </div>
                  {/each}
                  {#if moe}
                    <p class="also-listed" lang={i18n.locale} title={t('taboo.moeNote')}>
                      {t('taboo.moeListed')}<a
                        lang="zh-Hant"
                        href={`${moeTaboo.source.url}&page=${moe.page}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onclick={e => e.stopPropagation()}
                      >避諱字參考表</a>
                    </p>
                  {/if}
                </div>
                <div class="source-actions">
                  {#if entry.evidence}
                    <span class="evidence-tag" data-tier={entry.evidence}>{t(`taboo.evidence.${entry.evidence}`)}</span>
                  {/if}
                  {#if src?.url}
                    <a
                      class="src-link"
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onclick={e => e.stopPropagation()}
                    >{t(src.scan ? 'taboo.viewScan' : 'taboo.srcCol.link')}</a>
                  {/if}
                  <button
                    type="button"
                    class="edit-row-btn"
                    onclick={e => { e.stopPropagation(); openEditor(entry) }}
                  >{t('wiki.edit')}</button>
                </div>
              </div>
            </td>
          </tr>
        {:else}
          <tr>
            <td colspan="5" class="empty-msg">{t('taboo.empty')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <section class="sources-box" aria-label={t('taboo.sourcesTitle')}>
    <h2 class="ui-label">{t('taboo.sourcesTitle')}</h2>
    <div class="sources-table-wrap">
      <table class="sources-table">
        <thead>
          <tr>
            <th scope="col">{t('taboo.srcCol.author')}</th>
            <th scope="col">{t('taboo.srcCol.work')}</th>
            <th scope="col">{t('taboo.srcCol.edition')}</th>
            <th scope="col" aria-sort="ascending" title={t('taboo.srcOrder')}>{t('taboo.srcCol.year')} <span aria-hidden="true">↑</span></th>
            <th scope="col">{t('taboo.srcCol.link')}</th>
          </tr>
        </thead>
        <tbody>
          {#each sources as src (src.id)}
            {@const creator = isEnglish
              ? [src.authorEn ?? src.author, src.dynastyEn ? `(${src.dynastyEn})` : ''].filter(Boolean).join(' ')
              : [src.dynasty, src.author].filter(Boolean).join('・')}
            {@const workTitle = isEnglish ? src.workEn : src.work}
            {@const pubEd = isEnglish
              ? [src.publisherEn ?? src.publisher, src.editionEn ?? src.edition].filter(Boolean).join('; ')
              : [src.publisher, src.edition].filter(Boolean).join('；')}
            <tr>
              <th scope="row" class="src-author">{creator}</th>
              <td class="src-work">
                <span lang={isEnglish ? (src.workEnLang ?? 'en') : (src.workLang ?? 'zh-Hant')}>{workTitle}</span>
                {#if src.pages}
                  <span class="src-pages">{isEnglish ? (src.pagesEn ?? src.pages) : src.pages}</span>
                {/if}
                {#if src.note}
                  <span class="src-note">{isEnglish ? (src.noteEn ?? src.note) : src.note}</span>
                {/if}
              </td>
              <td class="src-edition">
                {pubEd}
                {#if src.isbn}<span class="src-isbn ui-mono">ISBN {src.isbn}</span>{/if}
              </td>
              <td class="src-year ui-mono">{src.year ?? ''}</td>
              <td class="src-link-col">
                {#if src.url}
                  <a href={src.url} target="_blank" rel="noopener noreferrer">{new URL(src.url).hostname}</a>
                {/if}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  {#if editing}
    <TabooEditor entry={editing.entry} base={editing.base} close={() => { editing = null }} />
  {/if}
</div>

<style>
  .taboo-page {
    display: flex;
    flex-direction: column;
    gap: var(--ui-space-md);
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
    border: 0;
  }
  .page-head {
    display: grid;
    gap: 8px;
  }
  .title-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
  }
  .title-main {
    display: flex;
    align-items: baseline;
    gap: 10px;
    flex: 1 1 auto;
    min-width: 0;
  }
  .title-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
  }
  h1 {
    margin: 0;
    font-size: var(--ui-text-xl, 1.35rem);
    line-height: 1.25;
  }
  .intro {
    margin: 0;
    font-size: var(--ui-text-sm);
    color: var(--ui-color-ink-muted);
    max-width: 68ch;
  }
  .count-pill {
    margin-inline-start: auto;
    white-space: nowrap;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
  .category-row {
    gap: 6px;
  }
  .category-row .ui-chip {
    min-block-size: 28px;
  }
  .category-row .ui-chip[aria-pressed='true'] {
    border-color: var(--ui-color-accent);
    box-shadow: inset 0 0 0 1px var(--ui-color-accent);
  }
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
  }
  .search-input {
    width: 220px;
  }
  .toolbar select {
    width: auto;
    max-width: 200px;
  }

  .table-wrapper {
    overflow: auto;
    max-inline-size: 100%;
    max-block-size: min(68vh, 720px);
    container: taboo-entries / inline-size;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
  }
  .table-wrapper:focus-visible {
    outline: 2px solid var(--ui-color-accent);
    outline-offset: -2px;
  }

  table {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
    font-size: var(--ui-text-sm);
  }
  thead {
    position: sticky;
    inset-block-start: 0;
    z-index: 2;
  }
  thead th {
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    border-bottom: 1px solid var(--ui-color-border);
    padding: 8px 10px;
    text-align: left;
    font-size: var(--ui-text-xs);
    font-weight: 600;
    vertical-align: bottom;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover th,
  tbody tr:hover td,
  tbody tr.selected th,
  tbody tr.selected td {
    background: var(--ui-color-canvas);
  }
  tbody tr.selected th {
    box-shadow: inset 3px 0 0 var(--ui-color-accent);
  }
  tbody th {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    background: var(--ui-color-surface);
    border-bottom: 1px solid var(--ui-color-border);
    padding: 8px 10px;
    text-align: left;
    vertical-align: top;
    font-weight: 400;
    min-width: 96px;
  }
  tbody td {
    border-bottom: 1px solid var(--ui-color-border);
    padding: 8px 10px;
    vertical-align: top;
    background: var(--ui-color-surface);
  }
  tbody tr:last-child th,
  tbody tr:last-child td {
    border-bottom: 0;
  }

  .char-cell {
    display: grid;
    gap: 2px;
  }
  .glyph-main {
    font-family: var(--ui-font-script);
    font-size: 1.55rem;
    line-height: 1.15;
    font-weight: 600;
  }
  .cp {
    font-size: 0.68rem;
    color: var(--ui-color-ink-muted);
  }
  .related {
    display: flex;
    flex-wrap: wrap;
    gap: 3px;
    margin-top: 2px;
  }
  .rel-chip {
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    background: var(--ui-color-canvas);
    color: var(--ui-color-ink);
    font-size: 0.78rem;
    line-height: 1.2;
    padding: 1px 4px;
    cursor: pointer;
  }
  .rel-chip:hover {
    border-color: var(--ui-color-accent);
  }

  .form-cell {
    min-width: 152px;
  }
  .form-stack {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .form-list {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-start;
    gap: 6px;
  }
  .form-item,
  .witness-item {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 3px;
  }
  .shared-peers {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
    margin-top: 4px;
  }
  .shared-label {
    font-size: 0.65rem;
    color: var(--ui-color-ink-muted);
  }
  .peer-chip {
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    background: var(--ui-color-canvas);
    color: var(--ui-color-ink-muted);
    font-size: 0.68rem;
    line-height: 1.25;
    padding: 1px 5px;
    cursor: pointer;
    text-align: left;
  }
  .peer-chip:hover {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-ink);
  }
  .witness-img {
    display: block;
    width: 52px;
    height: 52px;
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    background: #fff;
    object-fit: contain;
    mix-blend-mode: multiply;
  }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .witness-img {
      filter: invert(1) brightness(0.92);
      mix-blend-mode: screen;
      background: #000;
    }
  }
  :global(:root[data-theme='dark']) .witness-img {
    filter: invert(1) brightness(0.92);
    mix-blend-mode: screen;
    background: #000;
  }
  .form-btn {
    display: inline-grid;
    justify-items: start;
    gap: 1px;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-sm);
    background: var(--ui-color-canvas);
    color: var(--ui-color-ink);
    padding: 3px 7px;
    cursor: pointer;
  }
  .form-btn:hover {
    border-color: var(--ui-color-accent);
  }
  .glyph-form {
    font-family: var(--ui-font-script);
    font-size: 1.4rem;
    line-height: 1.15;
  }
  .glyph-form.drawn {
    inline-size: 1.15em;
    block-size: 1.15em;
  }
  .ivd-tag {
    font-size: 0.62rem;
    color: var(--ui-color-accent);
  }
  .wording {
    font-family: var(--ui-font-script);
    font-size: 1.05rem;
    line-height: 1.3;
  }
  .unencoded-tag {
    font-size: var(--ui-text-2xs);
    color: var(--ui-color-ink-muted);
  }
  .ids-chip {
    display: inline-block;
    font-family: var(--ui-font-script);
    font-size: 0.78rem;
    line-height: 1.25;
    padding: 1px 6px;
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    background: var(--ui-color-canvas);
    color: var(--ui-color-accent);
    text-decoration: none;
    white-space: nowrap;
  }
  .ids-chip:hover {
    border-color: var(--ui-color-accent);
    text-decoration: underline;
  }
  .rcc-chip {
    display: inline-block;
    font-size: 0.75rem;
    padding: 1px 6px;
    border: 1px solid var(--ui-color-accent);
    border-radius: var(--ui-radius-xs);
    background: var(--ui-color-accent-soft);
    color: var(--ui-color-accent-ink);
    text-decoration: none;
    white-space: nowrap;
  }
  .rcc-chip:hover {
    background: var(--ui-color-accent);
    color: var(--ui-color-on-accent);
  }
  .rcc-review {
    display: inline-block;
    font-size: var(--ui-text-2xs);
    font-weight: 600;
    padding: 1px 6px;
    border-radius: var(--ui-radius-xs);
    border: 1px solid var(--ui-color-border);
    white-space: nowrap;
    cursor: help;
  }
  .rcc-review[data-status='rejected'] {
    background: color-mix(in srgb, #c62828 14%, transparent);
    border-color: color-mix(in srgb, #c62828 45%, transparent);
    color: #b71c1c;
  }
  .rcc-review[data-status='postponed'] {
    background: color-mix(in srgb, #b45309 14%, transparent);
    border-color: color-mix(in srgb, #b45309 45%, transparent);
    color: #92400e;
  }
  .rcc-review[data-status='drawing-issue'] {
    background: color-mix(in srgb, #6d28d9 14%, transparent);
    border-color: color-mix(in srgb, #6d28d9 45%, transparent);
    color: #5b21b6;
  }
  :global([data-theme='dark']) .rcc-review[data-status='rejected'] {
    color: #fca5a5;
  }
  :global([data-theme='dark']) .rcc-review[data-status='postponed'] {
    color: #fcd34d;
  }
  :global([data-theme='dark']) .rcc-review[data-status='drawing-issue'] {
    color: #c4b5fd;
  }

  .ruler-cell {
    min-width: 128px;
  }
  .dynasty-badge {
    text-wrap: balance;
    display: inline-block;
    font-size: var(--ui-text-2xs);
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 4px;
    border: 1px solid var(--ui-color-border);
    background: var(--ui-color-canvas);
    margin-inline-end: 6px;
    margin-bottom: 2px;
  }
  .category-badge {
    display: inline-block;
    font-size: var(--ui-text-2xs);
    font-weight: 600;
    padding: 1px 6px;
    border-radius: 4px;
    border: 1px solid var(--ui-color-accent);
    background: var(--ui-color-accent-soft);
    color: var(--ui-color-accent-ink);
    margin-inline-end: 6px;
    margin-bottom: 2px;
  }
  .ruler-name {
    display: block;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink);
  }

  .omission-cell {
    min-width: 180px;
    font-size: var(--ui-text-xs);
    line-height: 1.45;
  }
  .method {
    display: block;
    margin-block-start: 3px;
    font-size: var(--ui-text-sm);
  }
  .method-note {
    margin: 4px 0 0;
    color: var(--ui-color-ink-muted);
  }
  .avoids {
    display: block;
    padding: 0;
    border: 0;
    background: none;
    cursor: pointer;
    font: inherit;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .avoids:hover {
    color: var(--ui-color-accent);
    text-decoration: underline;
  }
  .kind-tag,
  .script-tag {
    display: inline-block;
    font-size: 0.65rem;
    color: var(--ui-color-ink-muted);
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    padding: 0 5px;
    margin-inline-end: 5px;
  }
  .script-tag {
    color: var(--ui-color-accent);
  }

  .source-cell {
    min-width: 220px;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
    line-height: 1.5;
  }
  .source-grid {
    display: grid;
    gap: 8px;
  }
  .citation {
    display: grid;
    align-content: start;
    gap: 8px;
  }
  .cite-ref,
  .locus,
  .remark,
  .also-listed,
  .citation blockquote {
    margin: 0;
  }
  .cite-ref cite {
    font-style: normal;
    color: var(--ui-color-ink);
  }
  .remark {
    margin-block-start: 4px;
  }
  .citation blockquote {
    margin-block-start: 4px;
    padding-inline-start: 8px;
    border-inline-start: 2px solid var(--ui-color-border);
  }
  .also-listed {
    font-size: 0.72rem;
  }
  .also-listed a {
    white-space: nowrap;
    color: inherit;
    text-decoration: underline;
    text-decoration-color: var(--ui-color-border);
    text-underline-offset: 3px;
  }
  .also-listed a:hover {
    color: var(--ui-color-accent);
    text-decoration-color: currentColor;
  }
  .source-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
  }
  .evidence-tag {
    margin-inline-end: auto;
    display: inline-block;
    font-size: 0.65rem;
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    padding: 0 5px;
    color: var(--ui-color-ink-muted);
    background: var(--ui-color-canvas);
    white-space: nowrap;
  }
  .evidence-tag:is([data-tier='inferred'], [data-tier='pending']) {
    border-style: dashed;
    color: var(--ui-color-accent);
  }
  .src-link {
    color: var(--ui-color-accent);
    text-decoration: none;
    white-space: nowrap;
  }
  .src-link:hover {
    text-decoration: underline;
  }
  .edit-row-btn {
    padding: 0 5px;
    border: 1px solid var(--ui-color-border);
    border-radius: 4px;
    background: var(--ui-color-canvas);
    color: var(--ui-color-ink-muted);
    font-size: 0.68rem;
    line-height: 1.4;
    cursor: pointer;
    white-space: nowrap;
  }
  .edit-row-btn:hover {
    border-color: var(--ui-color-accent);
    color: var(--ui-color-ink);
  }
  .empty-msg {
    text-align: center;
    padding: var(--ui-space-xl);
    color: var(--ui-color-ink-muted);
  }

  .sources-box {
    display: grid;
    gap: 8px;
    padding-top: var(--ui-space-xs);
  }
  .sources-box h2 {
    margin: 0;
  }
  .sources-table-wrap {
    container: taboo-sources / inline-size;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    overflow: hidden;
  }
  .sources-table thead {
    position: static;
  }
  .sources-table tbody th.src-author {
    position: static;
  }
  .sources-table .src-work {
    width: 40%;
  }
  .sources-table {
    font-size: var(--ui-text-xs);
  }
  .sources-table tbody tr {
    cursor: default;
  }
  .sources-table tbody th.src-author {
    font-weight: 500;
    color: var(--ui-color-ink);
  }
  .sources-table .src-work {
    font-weight: 500;
    color: var(--ui-color-ink);
  }
  .sources-table .src-pages,
  .sources-table .src-note,
  .sources-table .src-isbn {
    display: block;
    margin-top: 2px;
    font-size: 0.72rem;
    font-weight: 400;
    color: var(--ui-color-ink-muted);
  }
  .sources-table .src-edition {
    color: var(--ui-color-ink-muted);
  }
  .sources-table .src-year,
  .sources-table .src-link-col {
    white-space: nowrap;
    color: var(--ui-color-ink-muted);
  }
  .sources-box a {
    color: var(--ui-color-accent);
    text-decoration: none;
  }
  .sources-box a:hover {
    text-decoration: underline;
  }

  @container taboo-entries (width < 680px) {
    table, thead, tbody, tr, th, td {
      display: block;
    }
    thead {
      display: none;
    }
    tbody tr {
      border-bottom: 2px solid var(--ui-color-border);
      padding-bottom: 6px;
    }
    tbody th {
      position: sticky;
      inset-block-start: 0;
      z-index: 2;
      min-width: 0;
      background: var(--ui-color-canvas);
      border-bottom: 1px solid var(--ui-color-border);
      padding: 6px 10px;
    }
    .char-cell {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 4px 8px;
    }
    .char-cell .related {
      margin-top: 0;
      margin-inline-start: auto;
    }
    tbody td,
    .form-cell,
    .ruler-cell,
    .omission-cell,
    .source-cell {
      min-width: 0;
    }
    tbody td {
      border-bottom: 0;
      padding: 5px 10px;
      overflow-wrap: anywhere;
    }
    .ids-chip {
      white-space: normal;
      overflow-wrap: anywhere;
    }
    td:nth-child(2)::before { content: var(--label-2) ": "; font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 2px; }
    td:nth-child(3)::before { content: var(--label-3) ": "; font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); }
    td:nth-child(4)::before { content: var(--label-4) ": "; font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); }
    td:nth-child(5)::before { content: var(--label-5) ": "; font-weight: 600; font-size: var(--ui-text-2xs); color: var(--ui-color-ink-muted); display: block; margin-bottom: 2px; }
  }

  @media (max-width: 680px) {
    .taboo-page {
      gap: var(--ui-space-sm);
    }
    .page-head {
      gap: 6px;
    }
    .title-main {
      flex: 1 1 100%;
    }
    .toolbar {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 6px;
    }
    .search-input {
      grid-column: 1 / -1;
      width: 100%;
      min-width: 0;
    }
    .toolbar select {
      width: 100%;
      max-width: none;
      min-width: 0;
    }
    .toolbar select:last-child {
      grid-column: 1 / -1;
    }
    .table-wrapper {
      max-block-size: none;
      overflow: visible;
      border: 0;
      border-radius: 0;
      background: transparent;
    }
    .table-wrapper tbody tr {
      border: 1px solid var(--ui-color-border);
      border-radius: var(--ui-radius-md);
      background: var(--ui-color-surface);
      margin-block-end: 10px;
      padding-bottom: 4px;
    }
    .table-wrapper tbody tr:last-child {
      margin-block-end: 0;
    }
    .table-wrapper tbody th {
      position: static;
      border-radius: calc(var(--ui-radius-md) - 1px) calc(var(--ui-radius-md) - 1px) 0 0;
    }
  }

  @media (max-width: 380px) {
    .toolbar {
      grid-template-columns: 1fr;
    }
  }

  @container taboo-sources (width < 560px) {
    .sources-table,
    .sources-table tbody,
    .sources-table tr,
    .sources-table th,
    .sources-table td {
      display: block;
    }
    .sources-table thead {
      display: none;
    }
    .sources-table tbody tr {
      padding-block: 8px;
      border-bottom: 1px solid var(--ui-color-border);
    }
    .sources-table tbody tr:last-child {
      border-bottom: 0;
    }
    .sources-table tbody th,
    .sources-table tbody td,
    .sources-table tbody .src-work {
      width: auto;
      min-width: 0;
      padding: 1px 10px;
      border: 0;
      overflow-wrap: anywhere;
    }
    .sources-table .src-link-col {
      white-space: normal;
    }
    .sources-table td:empty {
      display: none;
    }
  }
</style>
