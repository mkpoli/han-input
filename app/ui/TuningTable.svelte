<script>
  // The signs that each tuning (管位) of 南管 uses, one row per pitch.
  import RccGlyph from './RccGlyph.svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { open, route } from '../lib/route.svelte.js'
  import { tuningTable } from '../../src/music-tunings.js'

  /** @type {{ entries: readonly import('../../src/music.js').MusicEntry[], sources: ReadonlyMap<string, import('../../src/music.js').MusicSource>, drawings: Record<string, string> | null }} */
  let { entries, sources, drawings } = $props()

  const table = $derived(tuningTable(entries))
  const source = $derived(sources.get(table.sourceId))
  const pitchSource = $derived(sources.get(table.pitchSourceId))
</script>

{#snippet cite(/** @type {import('../../src/music.js').MusicSource | undefined} */ src)}
  {#if src}<a lang="zh-Hant" href={src.url} title={src.label} target="_blank" rel="noopener noreferrer">{src.shortLabel}</a>{/if}
{/snippet}

<section>
  <h2 id="tunings">{t('music.tunings')}</h2>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class="wrap" tabindex="0" role="region" aria-labelledby="tunings">
    <table>
      <thead>
        <tr>
          <th scope="col">{t('music.pitchName')}</th>
          {#each table.tunings as tuning (tuning.name)}
            <th scope="col"><span lang="zh-Hant">{tuning.name}</span><span class="key">{t('music.key')} {tuning.key}</span></th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each table.pitches as pitch, index (pitch)}
          <tr>
            <th scope="row">{pitch}</th>
            {#each table.tunings as tuning (tuning.name)}
              {@const entry = tuning.signs[index]}
              <td>
                {#if entry?.char}
                  <button
                    type="button"
                    class="sign"
                    class:selected={route.c === entry.char}
                    lang="zh-Hant"
                    title={entry.reading}
                    aria-label={`${entry.char} ${entry.reading} ${pitch}`}
                    onclick={() => { if (entry.char) open(entry.char) }}
                  >{entry.char}</button>
                {:else if entry?.ids}
                  <a
                    class="sign"
                    href={`https://ids.mkpo.li/${encodeURIComponent(entry.ids)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    lang="zh-Hant"
                    title={entry.reading}
                    aria-label={`${entry.reading} ${pitch}`}
                  ><span class="drawn"><RccGlyph ids={entry.ids} path={drawings && (drawings[entry.ids] ?? '')} size="sm" /></span></a>
                {/if}
              </td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
  <dl class="note">
    <div><dt>{t('music.col.source')}</dt><dd>{@render cite(source)}</dd></div>
    <div><dt>{t('music.pitchName')}</dt><dd>{@render cite(pitchSource)}</dd></div>
  </dl>
</section>

<style>
  section {
    display: grid;
    gap: var(--ui-space-xs);
    min-width: 0;
    margin-block-start: var(--ui-space-xl);
  }
  h2 {
    margin: 0;
    font-size: var(--ui-text-md);
    font-weight: 600;
  }
  .wrap {
    overflow-x: auto;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    scrollbar-width: thin;
    scrollbar-color: var(--ui-color-border) transparent;
  }
  table {
    width: 100%;
    min-width: 16.5rem;
    table-layout: fixed;
    border-collapse: separate;
    border-spacing: 0;
  }
  th,
  td {
    padding: 2px 4px;
    text-align: center;
    border-block-end: 1px solid var(--ui-color-border);
  }
  tbody tr:last-child > * {
    border-block-end: 0;
  }
  td,
  thead th + th {
    border-inline-start: 1px solid color-mix(in srgb, var(--ui-color-border) 50%, transparent);
  }
  thead th {
    padding-block: 6px;
    font-family: var(--ui-font-sans), var(--ui-font-script);
    font-size: var(--ui-text-xs);
    font-weight: 600;
    vertical-align: bottom;
    background: var(--ui-color-canvas);
  }
  th:first-child {
    inline-size: 4rem;
    padding-inline: 10px;
    text-align: start;
  }
  tbody th {
    font-size: var(--ui-text-sm);
    font-weight: 600;
  }
  .key {
    display: block;
    font-weight: 400;
    color: var(--ui-color-ink-muted);
  }
  .sign {
    display: inline-grid;
    place-items: center;
    inline-size: 1.85rem;
    block-size: 1.85rem;
    vertical-align: middle;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--ui-color-ink);
    font-family: var(--ui-font-script);
    font-size: 1.5rem;
    line-height: 1.15;
    text-decoration: none;
    cursor: pointer;
  }
  .sign:hover {
    color: var(--ui-color-accent);
    background: color-mix(in srgb, var(--ui-color-accent) 8%, transparent);
  }
  .sign.selected {
    background: color-mix(in srgb, var(--ui-color-accent) 14%, transparent);
  }
  .sign:focus-visible {
    outline: 2px solid var(--ui-color-accent);
    outline-offset: -2px;
  }
  .drawn {
    display: block;
    inline-size: 1.7rem;
    block-size: 1.7rem;
  }
  .note {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 16px;
    margin: 0;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .note div {
    display: flex;
    gap: 6px;
  }
  .note dd {
    margin: 0;
  }
  .note a {
    color: var(--ui-color-accent);
    text-decoration: none;
  }
  .note a:hover {
    text-decoration: underline;
  }
</style>
