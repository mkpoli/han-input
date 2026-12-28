<script>
  // The written shapes of each radical, one line per shape, with the source that names it.
  import data from '../../data/radical-forms.json' with { type: 'json' }
  import { filterRadicalForms, formSource, formatFormsQuery, radicalChar } from '../../src/radical-forms.js'
  import { t } from '../lib/i18n.svelte.js'
  import { setQuery } from '../lib/route.svelte.js'
  import { choose } from '../lib/ui.svelte.js'

  /** @type {{ filter: string, onradical: (radical: number) => void }} */
  let { filter, onradical } = $props()
  const all = /** @type {import('../../src/radical-forms.js').RadicalFormRow[]} */ (data.radicals)
  const rows = $derived(filterRadicalForms(all, filter))

  /** The slash keeps left and bottom (左 / 下) apart from bottom left (左下). @param {import('../../src/radical-forms.js').RadicalForm} form */
  const tagOf = form => [
    form.simplified ? t('radicals.forms.simplified') : '',
    form.places.map(place => t(`radicals.forms.place.${place}`).replaceAll(' ', '\u00a0')).join('\u00a0/ '),
  ].filter(Boolean).join('\u00a0· ')
</script>

{#snippet char(/** @type {string} */ value)}
  <button type="button" class="char ui-script" lang="und-Hani" onclick={() => choose(value)}>{value}</button>
{/snippet}

<input
  class="ui-input filter ui-script"
  type="search"
  lang="und-Hani"
  value={filter}
  placeholder={t('radicals.forms.filter')}
  aria-label={t('radicals.forms.filter')}
  oninput={event => setQuery(formatFormsQuery(event.currentTarget.value))}
/>

{#if rows.length}
  <div class="ui-table-wrap wrap">
    <table class="ui-table">
      <thead>
        <tr>
          <th scope="col">{t('radicals.title')}</th>
          <th scope="col">{t('radicals.forms.shape')}</th>
          <th scope="col">{t('radicals.forms.examples')}</th>
          <th scope="col">{t('radicals.forms.source')}</th>
        </tr>
      </thead>
      {#each rows as row (row.radical)}
        <tbody>
          {#each row.forms as form, i (i)}
            <tr>
              {#if i === 0}
                <th scope="rowgroup" rowspan={row.forms.length}>
                  <button type="button" class="char head ui-script" lang="und-Hani" onclick={() => onradical(row.radical)}>{radicalChar(row.radical)}</button>
                  <span class="ui-count">{row.radical}</span>
                </th>
              {/if}
              <td class="shape">
                {#if form.drawings}
                  <span class="drawings">
                    {#each form.drawings as { glyph, d } (glyph)}
                      <svg class="drawn" viewBox="0 0 1000 1000" role="img" aria-label="{form.char} {glyph}"><title>{form.char} · GlyphWiki {glyph}</title><path {d} fill="currentColor" /></svg>
                    {/each}
                  </span>
                {:else}
                  {@render char(form.char)}
                {/if}
                {#if form.simplified || form.places.length}<span class="tag">{tagOf(form)}</span>{/if}
              </td>
              <td>
                <div class="examples">
                  {#each form.pairs as [regular, variant] (regular + variant)}
                    <span class="pair">{@render char(regular)}<span class="arrow" aria-hidden="true">→</span>{@render char(variant)}</span>
                  {/each}
                  {#each form.chars as example (example)}{@render char(example)}{/each}
                </div>
              </td>
              <td>
                <div class="sources">
                  {#each form.sources as source (source)}
                    {@const link = formSource(source, data.sources)}
                    <a href={link.href} target="_blank" rel="noopener">{link.label}</a>
                  {/each}
                </div>
              </td>
            </tr>
          {/each}
        </tbody>
      {/each}
    </table>
  </div>
{:else}
  <p class="none">{t('radicals.forms.none')}</p>
{/if}

<style>
  .filter{inline-size:min(100%,16rem);margin-block-start:var(--ui-space-md)}
  .wrap{margin-block-start:var(--ui-space-md);max-inline-size:52rem}
  .ui-table :is(th,td){padding-inline:var(--ui-space-md);vertical-align:middle}
  .ui-table tbody th{vertical-align:top;white-space:nowrap}
  .ui-table tbody:not(:last-child) tr:last-child > *{border-block-end:1px solid var(--ui-color-border)}
  .ui-table tbody tr:not(:last-child) td{border-block-end-color:transparent}
  .char{padding:2px 3px;border:0;border-radius:var(--ui-radius-sm);background:none;color:inherit;font-size:24px;line-height:1.2;cursor:pointer}
  .char:hover{background:var(--ui-color-surface-hover);color:var(--ui-color-accent-ink)}
  .char:focus-visible{outline:2px solid var(--ui-color-accent);outline-offset:1px}
  .head,.shape .char{font-size:30px}
  .shape{white-space:nowrap}
  .drawings{display:inline-grid;vertical-align:middle;grid-template-columns:repeat(2,max-content);inline-size:max-content}
  .drawn{display:block;inline-size:30px;block-size:30px;margin:3px}
  .tag{display:inline-block;word-break:keep-all;max-inline-size:7em;padding-inline:3px;vertical-align:middle;white-space:normal;text-wrap:balance;color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs)}
  .examples{display:flex;flex-wrap:wrap;align-items:center;gap:2px var(--ui-space-md)}
  .pair{display:inline-flex;align-items:center;white-space:nowrap}
  .arrow{color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs)}
  .sources{display:flex;flex-wrap:wrap;gap:0 var(--ui-space-sm);font-size:var(--ui-text-xs)}
  .sources a{white-space:nowrap}
  .none{margin-block-start:var(--ui-space-md);color:var(--ui-color-ink-muted);font-size:var(--ui-text-sm)}
  @media (max-width:520px){
    .ui-table :is(th,td){padding-inline:var(--ui-space-xs)}
    .char{font-size:21px}
    .head,.shape .char{font-size:26px}
    .examples{column-gap:var(--ui-space-xs)}
    .drawings{display:grid}
    .tag{max-inline-size:5.5em}
  }
</style>
