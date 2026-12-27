<script>
  // The filtered signs of the notation catalogue as one table per pitch scale: pitches down, notations across.
  import RccGlyph from './RccGlyph.svelte'
  import { t } from '../lib/i18n.svelte.js'
  import { open, route } from '../lib/route.svelte.js'
  import { pitchTables } from '../../src/music-pitch.js'

  /** @type {{ entries: readonly import('../../src/music.js').MusicEntry[], drawings: Record<string, string> | null, langOf: (system: string) => string }} */
  let { entries, drawings, langOf } = $props()

  const view = $derived(pitchTables(entries))

  /** Dots under a low octave and over a high one, as in numbered notation. @param {number} octave */
  const dots = octave => '•'.repeat(Math.min(Math.abs(octave), 4))
</script>

{#each view.tables as table (table.scale)}
  <section class="scale" aria-labelledby={`pitch-${table.scale}`}>
    <h2 id={`pitch-${table.scale}`}>{t(`music.scale.${table.scale}`)}</h2>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="wrap" tabindex="0" role="region" aria-labelledby={`pitch-${table.scale}`}>
      <table>
        <thead>
          <tr>
            <th scope="col">{t('music.pitchName')}</th>
            {#each table.columns as column (column.id)}
              <th scope="col">
                {t(`music.system.${column.system}`)}
                {#if column.subsystem}<span class="sub">{t(`music.subsystem.${column.subsystem}`)}</span>{/if}
              </th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each table.rows as row (row.step)}
            <tr>
              <th scope="row" lang={table.scale === 'lu' ? 'zh-Hant' : undefined}>{#each row.names as name (name)}<span class="name">{name}</span>{/each}</th>
              {#each table.columns as column (column.id)}
                {@const signs = row.cells.get(column.id)}
                <td class:blank={!signs}>
                  {#if signs}
                    <span class="column-name">{t(`music.system.${column.system}`)}{#if column.subsystem}・{t(`music.subsystem.${column.subsystem}`)}{/if}</span>
                    <div class="signs">
                      {#each signs as { entry, octave } (entry.id)}
                        {@const { char, ids } = entry}
                        {#snippet face()}
                          {#if table.scale !== 'note'}<span class="dots" aria-hidden="true">{octave > 0 ? dots(octave) : ''}</span>{/if}
                          {#if char}
                            <span class="glyph" lang={langOf(entry.system)}>{char}</span>
                          {:else}
                            <span class="glyph drawn"><RccGlyph {ids} path={drawings && (drawings[ids ?? ''] ?? '')} size="sm" /></span>
                          {/if}
                          {#if table.scale === 'note'}<span class="octave">{row.names[0]}{octave}</span>
                          {:else}<span class="dots" aria-hidden="true">{octave < 0 ? dots(octave) : ''}</span>{/if}
                        {/snippet}
                        {#if char}
                          <button
                            type="button"
                            class="sign"
                            class:selected={route.c === char}
                            title={entry.pitch}
                            aria-label={`${char} ${entry.pitch}`}
                            onclick={() => open(char)}
                          >{@render face()}</button>
                        {:else if ids}
                          <a
                            class="sign"
                            href={`https://ids.mkpo.li/${encodeURIComponent(ids)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`${ids} ${entry.pitch}`}
                            aria-label={`${ids} ${entry.pitch}`}
                          >{@render face()}</a>
                        {/if}
                      {/each}
                    </div>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>
{/each}

{#if !entries.length}
  <p class="note">{t('music.empty')}</p>
{:else}
  <div class="note">
    {#if view.tables.some(table => table.scale !== 'note')}<p>{t('music.pitchDots')}</p>{/if}
    {#if view.unplaced}<p>{t('music.pitchUnplaced', { n: view.unplaced })}</p>{/if}
  </div>
{/if}

<style>
  .scale {
    display: grid;
    gap: var(--ui-space-xs);
    min-width: 0;
    container-type: inline-size;
  }
  .scale + .scale {
    margin-block-start: var(--ui-space-xl);
  }
  h2 {
    margin: 0;
    font-size: var(--ui-text-md);
    font-weight: 600;
  }
  .wrap {
    overflow: auto;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    scrollbar-width: thin;
    scrollbar-color: var(--ui-color-border) transparent;
  }
  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
  }
  th,
  td {
    padding: 6px 7px;
    text-align: start;
    vertical-align: middle;
    border-block-end: 1px solid var(--ui-color-border);
  }
  tbody tr:last-child > * {
    border-block-end: 0;
  }
  thead th {
    font-size: var(--ui-text-xs);
    font-weight: 600;
    color: var(--ui-color-ink);
    background: var(--ui-color-canvas);
    white-space: nowrap;
    vertical-align: bottom;
  }
  .sub {
    display: block;
    font-weight: 400;
    color: var(--ui-color-ink-muted);
  }
  th:first-child {
    position: sticky;
    inset-inline-start: 0;
    z-index: 1;
    border-inline-end: 1px solid var(--ui-color-border);
  }
  tbody th {
    font-size: var(--ui-text-sm);
    font-weight: 600;
    white-space: nowrap;
    background: var(--ui-color-surface);
  }
  .name {
    display: block;
  }
  td + td,
  thead th + th {
    border-inline-start: 1px solid color-mix(in srgb, var(--ui-color-border) 50%, transparent);
  }
  .column-name {
    display: none;
  }
  /* Four signs to a line keep all notations of a scale in view on a desktop. */
  .signs {
    display: grid;
    grid-template-columns: repeat(4, max-content);
    gap: 4px 0;
  }
  .sign {
    display: grid;
    justify-items: center;
    min-inline-size: 1.85rem;
    padding: 0 1px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--ui-color-ink);
    font: inherit;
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
  .glyph {
    font-family: var(--ui-font-script);
    font-size: 1.5rem;
    line-height: 1.15;
  }
  .drawn {
    display: block;
    inline-size: 1.7rem;
    block-size: 1.7rem;
  }
  .dots {
    block-size: 0.6rem;
    font-size: 0.6rem;
    line-height: 0.6rem;
    letter-spacing: 1px;
    color: var(--ui-color-accent);
  }
  .octave {
    font-size: 0.66rem;
    color: var(--ui-color-ink-muted);
  }
  .note {
    margin: var(--ui-space-sm) 0 0;
    font-size: var(--ui-text-xs);
    color: var(--ui-color-ink-muted);
  }
  .note p {
    margin: 0;
  }

  @container (width < 680px) {
    table,
    tbody {
      display: block;
    }
    thead {
      display: none;
    }
    tbody tr {
      display: grid;
      grid-template-columns: 4.25rem minmax(0, 1fr);
      border-block-end: 1px solid var(--ui-color-border);
    }
    tbody tr:last-child {
      border-block-end: 0;
    }
    tbody th {
      grid-row: 1 / span 12;
      white-space: normal;
      border-block-end: 0;
    }
    td + td,
    td {
      grid-column: 2;
      padding: 4px 10px;
      border-inline-start: 0;
      border-block-end: 0;
    }
    td.blank {
      display: none;
    }
    .column-name {
      display: block;
      font-size: var(--ui-text-2xs);
      color: var(--ui-color-ink-muted);
    }
    .signs {
      grid-template-columns: repeat(auto-fill, 2.1rem);
    }
  }
</style>
