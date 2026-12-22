<script>
  import { t } from '../lib/i18n.svelte.js'
  import { qieyunDetails } from '../lib/qieyun.js'

  /** @typedef {import('../lib/qieyun.js').ReadingIpa} ReadingIpa */
  /** @typedef {{ char: string, note?: string, readings?: ReadingIpa[], x: number, y: number, above: boolean }} TipTarget */
  /** @type {{ target: TipTarget | null, tables: import('../lib/qieyun.js').QieyunTables, id?: string, onenter?: () => void, onleave?: () => void, ondismiss?: () => void }} */
  let { target, tables, id = 'qieyun-tip', onenter, onleave, ondismiss } = $props()

  const rows = $derived(target ? qieyunDetails(target.char, tables) : [])
  const readingRows = $derived(target?.readings?.filter(r => r.ipa || r.varieties?.length) ?? [])
</script>

<svelte:window
  onscroll={ondismiss}
  onresize={ondismiss}
  onkeydown={event => { if (event.key === 'Escape' && target) ondismiss?.() }}
/>

{#if target && (rows.length || readingRows.length || target.note)}
  <div
    {id}
    class="qieyun-tip"
    class:above={target.above}
    role="tooltip"
    style:--tip-x="{target.x}px"
    style:--tip-y="{target.y}px"
    onpointerenter={onenter}
    onpointerleave={onleave}
  >
    <div class="head">
      <span class="glyph" lang="und-Hani">{target.char}</span>
      {#if target.note}<span class="note">{target.note}</span>{/if}
    </div>
    {#if readingRows.length}
      <div class="reading-rows">
        {#each readingRows as item (item.reading)}
          {#if item.varieties?.length}
            <div class="reading-group">
              <span class="reading-head" lang="vi">{item.reading}</span>
              <dl class="rows">
                {#each item.varieties as v (v.labelKey)}
                  <div class="row">
                    <dt>{t(v.labelKey)}</dt>
                    <dd lang="und-fonipa">[{v.ipa}]</dd>
                  </div>
                {/each}
              </dl>
            </div>
          {:else if item.ipa}
            <dl class="rows">
              <div class="row">
                <dt>{item.reading}</dt>
                <dd lang="und-fonipa">[{item.ipa}]</dd>
              </div>
            </dl>
          {/if}
        {/each}
      </div>
    {/if}
    {#if rows.length}
      <dl class="rows">
        {#each rows as row (row.scheme.id)}
          <div class="row">
            <dt>{t(row.scheme.labelKey)}</dt>
            <dd lang={row.scheme.kind === 'han' ? 'zh-Hant' : undefined}>{row.value}</dd>
          </div>
        {/each}
      </dl>
    {/if}
  </div>
{/if}

<style>
  .qieyun-tip{position:fixed;inset-block-start:var(--tip-y);inset-inline-start:var(--tip-x);z-index:var(--ui-z-hint);display:grid;gap:var(--ui-space-2xs);inline-size:max-content;max-inline-size:min(320px,calc(100vw - 16px));padding:var(--ui-space-sm) var(--ui-space-md);border:1px solid var(--ui-color-border-strong);border-radius:var(--ui-radius-md);background:var(--ui-color-surface);color:var(--ui-color-ink);box-shadow:var(--ui-shadow-2);font-size:var(--ui-text-xs);line-height:1.45}
  .qieyun-tip.above{transform:translateY(-100%)}
  .head{display:flex;align-items:baseline;gap:var(--ui-space-sm)}
  .glyph{font-family:var(--ui-font-script);font-size:22px;line-height:1.1}
  .note{color:var(--ui-color-ink-soft);overflow-wrap:anywhere}
  .rows{display:grid;gap:2px;margin:0}
  .reading-rows{display:grid;gap:var(--ui-space-2xs);padding-block-end:var(--ui-space-2xs);border-block-end:1px solid var(--ui-color-border)}
  .reading-group{display:grid;gap:1px}
  .reading-head{font-weight:600;color:var(--ui-color-ink)}
  .row{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:var(--ui-space-sm);align-items:baseline}
  dt{color:var(--ui-color-ink-muted);white-space:nowrap}
  dd{margin:0;color:var(--ui-color-ink);overflow-wrap:anywhere}
</style>
