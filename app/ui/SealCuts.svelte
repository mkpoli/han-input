<script>
  // Edition cuts for one Small Seal character (U+3D000–U+3FC3F), sliced from its 10-column WebP sheet.
  import { loadSealCuts } from '../lib/data.js'
  import { t } from '../lib/i18n.svelte.js'
  import { link, route } from '../lib/route.svelte.js'
  import { cutsForRecord, isSmallSeal, smallSealHex } from '../../src/seal-cuts.js'

  /** @type {{ char: string }} */
  let { char } = $props()

  let index = $state(/** @type {import('../../src/seal-cuts.js').SealCutIndex | null} */ (null))
  let activeIdx = $state(-1)
  /** @type {HTMLDialogElement | undefined} */
  let dialogEl = $state()

  $effect(() => {
    if (!isSmallSeal(char) || index) return
    let alive = true
    void loadSealCuts().then(loaded => {
      if (alive && loaded) index = loaded
    })
    return () => { alive = false }
  })

  const hex = $derived(smallSealHex(char))
  const record = $derived(hex && index ? index.byCp.get(hex) ?? null : null)
  const cuts = $derived(cutsForRecord(record))
  const activeCut = $derived(activeIdx >= 0 && activeIdx < cuts.length ? cuts[activeIdx] : null)
  const colCount = $derived(index?.cols ?? 10)

  /** @param {number} idx */
  function openZoom(idx) {
    activeIdx = idx
    if (dialogEl && !dialogEl.open) dialogEl.showModal()
  }

  function closeZoom() {
    if (dialogEl?.open) dialogEl.close()
    activeIdx = -1
  }

  /** @param {KeyboardEvent} event */
  function onDialogKey(event) {
    if (!dialogEl?.open) return
    if (event.key === 'ArrowLeft' && activeIdx > 0) {
      activeIdx -= 1
      event.preventDefault()
    } else if (event.key === 'ArrowRight' && activeIdx < cuts.length - 1) {
      activeIdx += 1
      event.preventDefault()
    }
  }
</script>

{#if cuts.length}
  <section class="seal-cuts" aria-label={t('seal.cutsTitle')}>
    <div class="cuts-head">
      <h3 class="ui-label">
        {t('seal.cutsTitle')}
        <span class="ui-count">{cuts.length}</span>
      </h3>
      {#if route.page !== 'seal' && hex}
        <a class="table-link" href={link('seal', { q: `U+${hex}`, c: char })}>{t('seal.openTable')}</a>
      {/if}
    </div>
    <div class="cut-grid">
      {#each cuts as cut, i (cut.edition.id)}
        <button
          class="cut-tile"
          type="button"
          title={`${t(cut.edition.labelKey)} · ${cut.volume || t(cut.edition.subKey)}`}
          onclick={() => openZoom(i)}
        >
          <span
            class="cut-glyph"
            style={`background-image:url(${cut.sheetUrl});background-size:calc(${colCount} * var(--cut-cell)) auto;background-position:calc(${-cut.col} * var(--cut-cell)) calc(${-cut.row} * var(--cut-cell))`}
            aria-hidden="true"
          ></span>
          <span class="cut-name">{t(cut.edition.labelKey)}</span>
          <span class="cut-sub ui-mono">{cut.volume || cut.edition.code}</span>
        </button>
      {/each}
    </div>
  </section>

  <dialog
    bind:this={dialogEl}
    class="seal-dialog"
    aria-labelledby="seal-cut-dialog-title"
    onclose={() => { activeIdx = -1 }}
    onclick={event => { if (event.target === dialogEl) closeZoom() }}
    onkeydown={onDialogKey}
  >
    {#if activeCut && record}
      <header class="dlg-head">
        <span class="dlg-char ui-script" lang="und-Hani">{char}</span>
        <div class="dlg-meta">
          <strong id="seal-cut-dialog-title">{t(activeCut.edition.labelKey)}</strong>
          <span class="ui-mono">U+{record.cp}{#if record.han} · {record.han}{/if} · {activeCut.volume || t(activeCut.edition.subKey)}</span>
        </div>
        <div class="dlg-acts">
          <button class="ui-button" data-size="sm" type="button" disabled={activeIdx <= 0} onclick={() => { activeIdx -= 1 }} aria-label={t('seal.prev')}>←</button>
          <button class="ui-button" data-size="sm" type="button" disabled={activeIdx >= cuts.length - 1} onclick={() => { activeIdx += 1 }} aria-label={t('seal.next')}>→</button>
          <button class="ui-button" data-size="sm" type="button" onclick={closeZoom}>{t('seal.close')}</button>
        </div>
      </header>
      <div class="dlg-stage">
        <div
          class="dlg-glyph"
          style={`background-image:url(${activeCut.sheetUrl});background-size:calc(${colCount} * var(--dlg-cell)) auto;background-position:calc(${-activeCut.col} * var(--dlg-cell)) calc(${-activeCut.row} * var(--dlg-cell))`}
          role="img"
          aria-label={`${char} ${t(activeCut.edition.labelKey)}`}
        ></div>
      </div>
      <footer class="dlg-foot">
        <span class="dlg-source">
          {activeCut.edition.group === 'unicode18'
            ? t('seal.sourceUnicode18')
            : activeCut.edition.group === 'waseda'
              ? t('seal.sourceWasedaTang')
              : activeCut.edition.group === 'waseda-guwen'
                ? t('seal.sourceWasedaGuwen')
                : t('seal.sourceCodh')}
        </span>
      </footer>
    {/if}
  </dialog>
{/if}

<style>
  .seal-cuts { display: grid; gap: var(--ui-space-xs); }
  .cuts-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .table-link { font-size: var(--ui-text-2xs); color: var(--ui-color-accent); text-decoration: none; }
  .table-link:hover { text-decoration: underline; }
  .cut-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(78px, 1fr));
    gap: 6px;
  }
  .cut-tile {
    --cut-cell: 66px;
    display: grid;
    justify-items: center;
    gap: 3px;
    padding: 5px 4px 6px;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    cursor: pointer;
    text-align: center;
  }
  .cut-tile:hover { border-color: var(--ui-color-accent); }
  .cut-tile:focus-visible { outline: 2px solid var(--ui-color-accent); outline-offset: 1px; }
  .cut-glyph {
    display: block;
    width: var(--cut-cell);
    height: var(--cut-cell);
    background-repeat: no-repeat;
    mix-blend-mode: multiply;
  }
  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme='light'])) .cut-glyph,
    :global(:root:not([data-theme='light'])) .dlg-glyph {
      filter: invert(1) brightness(0.92);
      mix-blend-mode: screen;
    }
  }
  :global(:root[data-theme='dark']) .cut-glyph,
  :global(:root[data-theme='dark']) .dlg-glyph {
    filter: invert(1) brightness(0.92);
    mix-blend-mode: screen;
  }
  .cut-name {
    font-size: var(--ui-text-2xs);
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
  }
  .cut-sub {
    font-size: 0.64rem;
    color: var(--ui-color-ink-muted);
    line-height: 1.15;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .seal-dialog {
    padding: 0;
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-lg, 10px);
    background: var(--ui-color-surface);
    color: var(--ui-color-ink);
    width: min(92vw, 400px);
    box-shadow: 0 18px 44px rgba(0, 0, 0, 0.35);
  }
  .seal-dialog::backdrop { background: rgba(0, 0, 0, 0.52); }
  .dlg-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 14px;
    border-bottom: 1px solid var(--ui-color-border);
  }
  .dlg-char { font-size: 2rem; line-height: 1; }
  .dlg-meta { display: grid; gap: 2px; min-width: 0; font-size: var(--ui-text-xs); }
  .dlg-meta span { color: var(--ui-color-ink-muted); font-size: var(--ui-text-2xs); }
  .dlg-acts { margin-left: auto; display: flex; gap: 4px; }
  .dlg-stage {
    padding: 20px;
    display: grid;
    place-items: center;
    background: var(--ui-color-canvas);
  }
  .dlg-glyph {
    --dlg-cell: 200px;
    width: var(--dlg-cell);
    height: var(--dlg-cell);
    background-repeat: no-repeat;
    mix-blend-mode: multiply;
  }
  .dlg-foot {
    padding: 8px 14px;
    border-top: 1px solid var(--ui-color-border);
    font-size: var(--ui-text-2xs);
    color: var(--ui-color-ink-muted);
  }
</style>
