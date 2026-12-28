<script>
  import rawData from '../../data/peoples.json' with { type: 'json' }
  import RccGlyph from '../ui/RccGlyph.svelte'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { rccEntryUrl } from '../lib/rcc.js'
  import { choose } from '../lib/ui.svelte.js'
  import { COLUMNS, namesOf, signsOf } from '../../src/peoples.js'

  const data = /** @type {import('../../src/peoples.js').PeopleDataset} */ (/** @type {unknown} */ (rawData))
  /** Stored drawings by sequence; null until they load. @type {Record<string, string> | null} */
  let drawings = $state.raw(null)
  import('../lib/people-glyphs.json').then(file => { drawings = file.default }, () => { drawings = {} })

  const sources = new Map(data.sources.map(source => [source.id, source]))
  const total = data.groups.flatMap(namesOf).length
  const presentNames = new Map(data.groups.map(({ id, now }) => [id, now?.names.join('、')]))
  const wantedGroups = [...new Set(data.wanted.map(({ group }) => group))].sort((a, b) => a - b)
  const wanted = COLUMNS.map(column => ({ column, names: wantedGroups.flatMap(id => data.wanted.filter(name => name.group === id && name.column === column)) })).filter(({ names }) => names.length)
</script>

{#snippet written(/** @type {string} */ text)}
  <span class="written" lang="zh-Hant">
    {#each signsOf(text) as sign, index (index)}
      {#if [...sign].length === 1}
        <button type="button" class="sign" onclick={() => choose(sign)}>{sign}</button>
      {:else}
        <a class="sign drawn" href={data.records[sign] ? rccEntryUrl(data.records[sign], i18n.locale) : `https://ids.mkpo.li/${encodeURIComponent(sign)}`} target="_blank" rel="noopener noreferrer" title={sign} aria-label={sign}>
          <RccGlyph ids={sign} path={drawings && (drawings[sign] ?? '')} size="sm" />
        </a>
      {/if}
    {/each}
  </span>
{/snippet}

{#snippet cite(/** @type {import('../../src/peoples.js').Citation} */ [id, at])}
  {@const source = sources.get(id)}
  <span class="cite" lang="zh-Hant">{#if source?.url}<a href={source.url} title={source.label} target="_blank" rel="noopener noreferrer">{source.short}</a>{:else}<span title={source?.label}>{source?.short}</span>{/if} <span class="at">{at}</span></span>
{/snippet}

<div class="peoples-page">
  <header>
    <div class="title-row">
      <h1>{t('peoples.title')}</h1>
      <span class="ui-count">{total}</span>
    </div>
    <p class="history">{t('peoples.history')}</p>
  </header>

  <div class="card">
    <table>
      <thead>
        <tr>
          <th scope="col" class="group">{t('peoples.now')}</th>
          {#each COLUMNS as column (column)}
            <th scope="col" class={column}>{t(`peoples.column.${column}`)}<small>{t(`peoples.column.${column}.note`)}</small></th>
          {/each}
          <th scope="col" class="readings">{t('peoples.readings')}<small>{t('peoples.readings.note')}</small></th>
        </tr>
      </thead>
      <tbody>
        {#each data.groups as group (group.id)}
          <tr>
            <th scope="row" class="group" class:empty={!group.now}><span class="group-label">{t('peoples.now')}</span><div>
              {#if group.now}{#if group.now.names.length}{#each group.now.names as name (name)}<b lang="zh-Hant">{name}</b>{/each}{:else}<span class="open">{t('peoples.now.open')}</span>{/if}
                {#each group.now.sources as source (source.join(' '))}{@render cite(source)}{/each}{/if}
            </div></th>
            {#each COLUMNS as column (column)}
              <td data-label={t(`peoples.column.${column}`)} class:empty={!group[column]}><div class="names">
                {#each group[column] ?? [] as name (name.text)}
                  <div class="name">
                    {@render written(name.text)}{#if name.unsure}<span class="mark" role="img" aria-label={t('peoples.unsure')} title={t('peoples.unsure')}>？</span>{/if}
                    {#each name.sources as source (source.join(' '))}{@render cite(source)}{/each}
                    {#if name.note}<span class="cite" lang={i18n.locale === 'en' ? 'en' : 'zh-Hant'}>{name.note[i18n.locale === 'en' ? 'en' : 'zh']}</span>{/if}
                  </div>
                {/each}
              </div></td>
            {/each}
            <td data-label={t('peoples.readings')} class:empty={!group.readings}><div class="names">
              {#each group.readings ?? [] as reading (reading.text)}
                <div class="name reading">{@render written(reading.text)} <span class="bopomofo" lang="zh-Hant">{#each reading.sound.match(/[^ˊˇˋ˙]+[ˊˇˋ˙]?/gu) ?? [] as syllable, index (index)}<span class="at">{syllable}</span>{/each}</span></div>
              {/each}
            </div></td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>

  <details class="card">
    <summary>{t('peoples.wanted')} <span class="ui-count">{data.wanted.length}</span></summary>
    {#each wanted as { column, names } (column)}
      <h2>{t(`peoples.column.${column}`)}</h2>
      <ul class="wanted">
        {#each names as name (`${name.group} ${name.text}`)}
          <li>{#if presentNames.get(name.group)}<small lang="zh-Hant">{presentNames.get(name.group)}</small>{/if}{@render written(name.text)}{#if name.why}<small>{t(`peoples.lack.${name.why}`)}</small>{/if}</li>
        {/each}
      </ul>
    {/each}
  </details>

  <details class="card">
    <summary>{t('peoples.sources')} <span class="ui-count">{data.sources.length}</span></summary>
    <ul class="sources" lang="zh-Hant">
      <li lang={i18n.locale}>{t('peoples.credit')}</li>
      <li lang={i18n.locale}>{t('peoples.limits')}</li>
      {#each data.sources as source (source.id)}
        <li>{#if source.url}<a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}</a>{:else}{source.label}{/if}</li>
      {/each}
    </ul>
  </details>
</div>

<style>
  .peoples-page { max-width: 1280px; margin: 0 auto; padding: 24px 24px 48px; display: grid; gap: 16px; min-width: 0; }
  .title-row { display: flex; align-items: baseline; gap: 12px; }
  .title-row .ui-count { margin-inline-start: auto; }
  h1, h2, p, ul { margin: 0; }
  h1 { font-size: var(--ui-text-xl); font-weight: 600; }
  h2 { margin-block: 12px 6px; font-size: var(--ui-text-sm); font-weight: 600; }
  .history { margin-block-start: 8px; font-size: var(--ui-text-sm); line-height: 1.6; color: var(--ui-color-ink-muted); }
  small { font-size: var(--ui-text-xs); font-weight: 400; color: var(--ui-color-ink-muted); }

  .card { border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); min-width: 0; }
  details.card { padding: 12px; }
  summary { cursor: pointer; font-weight: 600; }
  summary:focus-visible { outline: 2px solid var(--ui-color-accent); outline-offset: 2px; }

  table { inline-size: 100%; table-layout: fixed; border-collapse: separate; border-spacing: 0; }
  thead th { position: sticky; inset-block-start: 0; z-index: 1; padding: 8px; background: var(--ui-color-canvas); font-size: var(--ui-text-sm); font-weight: 600; text-align: start; vertical-align: top; }
  thead small { display: block; line-height: 1.35; }
  td, tbody th { padding: 8px; border-block-start: 1px solid var(--ui-color-border); text-align: start; vertical-align: top; }
  td { border-inline-start: 1px solid var(--ui-color-border); }
  .group { inline-size: 10%; }
  .group-label { display: none; }
  .old { inline-size: 22%; }
  .guangxi { inline-size: 11%; }
  .person, .sound { inline-size: 16%; }
  .self { inline-size: 11%; }
  .readings { inline-size: 14%; }
  tbody .group { font-weight: 400; }
  .group b { display: block; font-size: var(--ui-text-lg); }
  .open { font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); }

  .names { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(5.75rem, 100%), 1fr)); gap: 8px; }
  .at { display: inline-block; }
  .written { display: inline-flex; white-space: nowrap; }
  .sign { display: inline-grid; place-items: center; padding: 0; border: 0; border-radius: 4px; background: transparent; color: var(--ui-color-ink); font-family: var(--ui-font-script); font-size: 1.65rem; line-height: 1.25; cursor: pointer; text-decoration: none; }
  .sign.drawn { inline-size: 1em; }
  .sign.drawn :global(.rcc-glyph) { color: inherit; }
  .sign.drawn :global(svg) { inline-size: 1em; block-size: 1em; }
  .sign:hover { color: var(--ui-color-accent); background: color-mix(in srgb, var(--ui-color-accent) 8%, transparent); }
  .sign:focus-visible { outline: 2px solid var(--ui-color-accent); outline-offset: 1px; }
  .cite { display: block; font-size: var(--ui-text-xs); line-height: 1.4; color: var(--ui-color-ink-muted); }
  .cite a, .sources a { color: var(--ui-color-accent); }
  .mark { color: var(--ui-color-ink-muted); font-size: var(--ui-text-sm); vertical-align: super; cursor: help; }
  .reading .sign { font-size: 1.25rem; }
  .bopomofo { display: block; font-size: var(--ui-text-sm); }

  .wanted { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
  .wanted li { display: inline-flex; align-items: center; gap: 8px; padding: 2px 8px; border: 1px solid var(--ui-color-border); border-radius: 6px; }
  .wanted .sign { font-size: 1.4rem; }
  .sources { margin-block-start: 8px; padding-inline-start: 1.2em; font-size: var(--ui-text-sm); line-height: 1.6; overflow-wrap: anywhere; }

  @media (max-width: 860px) {
    .peoples-page { padding: 16px 12px 32px; }
    .card:has(> table) { border: 0; background: transparent; }
    table, tbody { display: grid; gap: 12px; }
    thead { display: none; }
    tbody tr { display: block; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-md); background: var(--ui-color-surface); }
    tbody .group { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); inline-size: auto; padding: 8px 12px; border: 0; }
    tbody .group.empty { display: none; }
    tbody .group.empty + td { border-block-start: 0; }
    td { display: grid; grid-template-columns: 5.5rem minmax(0, 1fr); padding: 8px 12px; border-inline-start: 0; }
    td::before { content: attr(data-label); font-size: var(--ui-text-xs); font-weight: 600; line-height: 1.5; }
    .group-label { display: inline; font-size: var(--ui-text-xs); font-weight: 600; line-height: 1.5; }
    .names { grid-template-columns: repeat(auto-fill, minmax(min(8.5rem, 100%), 1fr)); }
    td.empty { display: none; }
  }
</style>
