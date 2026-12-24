<script>
  import { onMount } from 'svelte'
  import RevisionConflict from './RevisionConflict.svelte'
  import { pageRoom, explicitSubmit, wikiError } from '../lib/wiki.svelte.js'
  import { say } from '../lib/clip.svelte.js'
  import { t } from '../lib/i18n.svelte.js'
  import { TABOO_CATEGORIES, TABOO_DYNASTY_GROUPS, TABOO_EVIDENCE_TIERS, TABOO_KINDS, TABOO_PLACES, TABOO_SCRIPTS, cleanTabooChange, entryCategory, isTabooGlyph, isVariationSelector } from '../../src/taboo.js'

  /** @typedef {import('../../src/taboo.js').TabooEntry} TabooEntry */
  /** @typedef {import('../../src/taboo.js').TabooCategory} TabooCategory */
  /** @typedef {import('../../src/taboo.js').TabooDynasty} TabooDynasty */
  /** @typedef {TabooEntry['kind']} TabooRule */

  /** @type {{ entry: TabooEntry | null, base: number, close: () => void }} */
  let { entry, base, close } = $props()

  const room = pageRoom()
  let dialog = $state(/** @type {HTMLDialogElement | undefined} */ (undefined))
  let busy = $state(false)
  let error = $state('')
  let generatedId = ''

  let char = $state(entry?.char ?? '')
  let tabooForm = $state(entry?.tabooForm ?? '')
  let altFormsText = $state((entry?.altForms ?? []).join(' '))
  let ids = $state(entry?.ids ?? '')
  let wording = $state(entry?.wording ?? '')
  let category = $state(/** @type {TabooCategory} */ (entry ? entryCategory(entry) : 'naming'))
  let dynasty = $state(/** @type {TabooDynasty} */ (entry?.dynasty ?? 'tang'))
  let ruler = $state(entry?.ruler ?? '')
  let rulerEn = $state(entry?.rulerEn ?? '')
  let rule = $state(/** @type {TabooRule} */ (entry?.kind ?? 'stroke-omission'))
  let change = $state((entry?.change ?? []).map(({ part = '', lost = '', at = '', to = '' }) => ({ part, lost, at, to })))
  let avoids = $state(entry?.avoids ?? '')
  let omissionZh = $state(entry?.omissionZh ?? '')
  let omissionEn = $state(entry?.omissionEn ?? '')
  let relatedText = $state((entry?.related ?? []).join(' '))
  let source = $state(entry?.citation ?? '')
  let evidence = $state(/** @type {import('../../src/taboo.js').TabooEvidenceTier | ''} */ (entry?.evidence ?? ''))
  let script = $state(/** @type {import('../../src/taboo.js').TabooScript | ''} */ (entry?.script ?? ''))
  let currentBase = $state(base)

  const recordId = $derived(entry ? 'taboo-' + entry.id : '')
  const latest = $derived(recordId ? room.current(recordId) : undefined)
  const conflict = $derived(latest && latest.rev !== currentBase ? latest : null)

  onMount(() => dialog?.showModal())

  /** @param {string} raw */
  function parseChars(raw) {
    /** @type {string[]} */
    const out = []
    for (const token of raw.split(/[\s,、，;/]+/).filter(Boolean)) {
      const scalars = [...token]
      for (let i = 0; i < scalars.length; i++) {
        const next = scalars[i + 1]
        if (next && isVariationSelector(next.codePointAt(0) ?? 0)) {
          out.push(scalars[i] + next)
          i++
        } else {
          out.push(scalars[i])
        }
      }
    }
    return [...new Set(out)]
  }

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault()
    if (busy || conflict) return
    const action = event.submitter?.getAttribute('value') ?? 'suggest'
    const cleanChar = char.trim()
    const cleanForm = tabooForm.trim()
    const cleanAlts = parseChars(altFormsText)
    const cleanRel = parseChars(relatedText)
    const cleanChange = cleanTabooChange(change.filter(step => step.part || step.lost || step.to))
    if (
      [...cleanChar].length !== 1 ||
      (cleanForm && !isTabooGlyph(cleanForm)) ||
      cleanAlts.length > 8 ||
      cleanAlts.some(ch => !isTabooGlyph(ch)) ||
      cleanRel.length > 20 ||
      !ruler.trim() ||
      !cleanChange ||
      [...avoids.trim()].length > 1 ||
      !source.trim()
    ) {
      error = t('wiki.invalid')
      return
    }
    const keptForms = new Set([cleanForm, ...cleanAlts].filter(Boolean))
    /** @type {Record<string, string>} */
    const preservedFormIds = {}
    for (const [k, v] of Object.entries(entry?.formIds ?? {})) {
      if (keptForms.has(k) && v) preservedFormIds[k] = v
    }
    const id = recordId || (generatedId ||= 'taboo-new-' + crypto.randomUUID().slice(0, 8))
    busy = true
    error = ''
    try {
      await room.write({
        id,
        base: currentBase,
        action,
        data: {
          kind: 'taboo',
          id: id.slice(6),
          char: cleanChar,
          tabooForm: cleanForm,
          ...(cleanAlts.length ? { altForms: cleanAlts } : {}),
          ...(ids.trim() ? { ids: ids.trim() } : {}),
          ...(rule === 'decomposition' && wording.trim() ? { wording: wording.trim() } : {}),
          ...(Object.keys(preservedFormIds).length ? { formIds: preservedFormIds } : {}),
          category,
          ...(evidence ? { evidence } : {}),
          ...(script ? { script } : {}),
          dynasty,
          ruler: ruler.trim(),
          rulerEn: rulerEn.trim(),
          rule,
          change: cleanChange,
          avoids: avoids.trim(),
          omissionZh: omissionZh.trim(),
          omissionEn: omissionEn.trim(),
          related: cleanRel,
          source: source.trim(),
        },
      })
      dialog?.close()
      say(t(action === 'suggest' ? 'wiki.sent' : 'wiki.saved'))
    } catch (e) {
      error = wikiError(e)
    } finally {
      busy = false
    }
  }

  async function removeEntry() {
    if (busy || conflict || !recordId || !latest || latest.action === 'remove') return
    if (!confirm(t('wiki.confirm'))) return
    busy = true
    error = ''
    try {
      await room.write({ id: recordId, base: currentBase, action: 'remove' })
      dialog?.close()
      say(t('wiki.saved'))
    } catch (e) {
      error = wikiError(e)
    } finally {
      busy = false
    }
  }
</script>

<dialog class="wiki-dialog" bind:this={dialog} aria-labelledby="taboo-editor-title" onclose={close}>
  <header>
    <h2 id="taboo-editor-title">{entry ? t('taboo.editEntry') : t('taboo.addEntry')}</h2>
    <button type="button" class="ui-button" data-variant="quiet" aria-label={t('wiki.close')} onclick={() => dialog?.close()}>✕</button>
  </header>
  <form novalidate onsubmit={submit}>
    <div class="row-2">
      <label>
        <span>{t('taboo.col.char')} *</span>
        <input onkeydown={explicitSubmit} readonly={busy} class="ui-input glyph" required maxlength="2" bind:value={char} />
      </label>
      <label>
        <span>{t('taboo.col.form')}</span>
        <input onkeydown={explicitSubmit} readonly={busy} class="ui-input glyph" maxlength="4" bind:value={tabooForm} />
      </label>
    </div>
    <div class="row-2">
      <label>
        <span>{t('taboo.altFormsLabel')}</span>
        <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="32" bind:value={altFormsText} />
      </label>
      <label>
        <span>{t(rule === 'decomposition' ? 'taboo.wordingLabel' : 'taboo.idsLabel')}</span>
        {#if rule === 'decomposition'}
          <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="64" placeholder="從耳從火" bind:value={wording} />
        {:else}
          <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="64" placeholder="㇯玄丶" bind:value={ids} />
        {/if}
      </label>
    </div>
    <label>
      <span>{t('taboo.relatedLabel')}</span>
      <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="64" bind:value={relatedText} />
    </label>
    <label>
      <span>{t('taboo.categoryLabel')} *</span>
      <select disabled={busy} class="ui-select" bind:value={category}>
        {#each TABOO_CATEGORIES as cat (cat)}
          <option value={cat}>{t(`taboo.category.${cat}`)}</option>
        {/each}
      </select>
    </label>
    <div class="row-2">
      <label>
        <span>{t('taboo.dynastyLabel')} *</span>
        <select disabled={busy} class="ui-select" bind:value={dynasty}>
          {#each TABOO_DYNASTY_GROUPS as group (group.id)}
            <optgroup label={t(`taboo.group.${group.id}`)}>
              {#each group.dynasties as d (d)}
                <option value={d}>{t(`taboo.dynasty.${d}`)}</option>
              {/each}
            </optgroup>
          {/each}
        </select>
      </label>
      <label>
        <span>{t('taboo.col.omission')} *</span>
        <select disabled={busy} class="ui-select" bind:value={rule}>
          {#each TABOO_KINDS as r (r)}
            <option value={r}>{t(`taboo.kind.${r}`)}</option>
          {/each}
        </select>
      </label>
    </div>
    <div class="row-2">
      <label>
        <span>{t('taboo.rulerZhLabel')} *</span>
        <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" required maxlength="160" bind:value={ruler} />
      </label>
      <label>
        <span>{t('taboo.rulerEnLabel')}</span>
        <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="160" bind:value={rulerEn} />
      </label>
    </div>
    <fieldset>
      <legend>{t('taboo.changeLabel')}</legend>
      {#each change as step, i (i)}
        <div class="step">
          <label>
            <span>{t('taboo.partLabel')}</span>
            <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="12" bind:value={step.part} />
          </label>
          <label>
            <span>{t('taboo.lostLabel')}</span>
            <input onkeydown={explicitSubmit} readonly={busy || !!step.to} class="ui-input" maxlength="12" bind:value={step.lost} />
          </label>
          <label>
            <span>{t('taboo.placeLabel')}</span>
            <select disabled={busy || !!step.to} class="ui-select" bind:value={step.at}>
              <option value="">—</option>
              {#each TABOO_PLACES as place (place)}
                <option value={place}>{t(`taboo.place.${place}`)}</option>
              {/each}
            </select>
          </label>
          <label>
            <span>{t('taboo.toLabel')}</span>
            <input onkeydown={explicitSubmit} readonly={busy || !!step.lost} class="ui-input" maxlength="12" bind:value={step.to} />
          </label>
          <button type="button" class="ui-button" data-variant="quiet" disabled={busy} aria-label={t('taboo.removeChange')} title={t('taboo.removeChange')} onclick={() => { change = change.filter((_, j) => j !== i) }}>✕</button>
        </div>
      {/each}
      {#if change.length < 4}
        <button type="button" class="ui-button" data-size="sm" disabled={busy} onclick={() => { change = [...change, { part: '', lost: '', at: '', to: '' }] }}>＋ {t('taboo.addChange')}</button>
      {/if}
    </fieldset>
    <label>
      <span>{t('taboo.avoidsLabel')}</span>
      <input onkeydown={explicitSubmit} readonly={busy} class="ui-input" maxlength="2" bind:value={avoids} />
    </label>
    <label>
      <span>{t('taboo.omissionZhLabel')}</span>
      <textarea readonly={busy} class="ui-textarea" rows="2" maxlength="500" bind:value={omissionZh}></textarea>
    </label>
    <label>
      <span>{t('taboo.omissionEnLabel')}</span>
      <textarea readonly={busy} class="ui-textarea" rows="2" maxlength="500" bind:value={omissionEn}></textarea>
    </label>
    <div class="row-2">
      <label>
        <span>{t('taboo.evidenceLabel')}</span>
        <select disabled={busy} class="ui-select" bind:value={evidence}>
          <option value="">—</option>
          {#each TABOO_EVIDENCE_TIERS as tier (tier)}
            <option value={tier}>{t(`taboo.evidence.${tier}`)}</option>
          {/each}
        </select>
      </label>
      <label>
        <span>{t('taboo.scriptLabel')}</span>
        <select disabled={busy} class="ui-select" bind:value={script}>
          <option value="">—</option>
          {#each TABOO_SCRIPTS as sc (sc)}
            <option value={sc}>{t(`taboo.script.${sc}`)}</option>
          {/each}
        </select>
      </label>
    </div>
    <label>
      <span>{t('taboo.col.source')} *</span>
      <textarea readonly={busy} class="ui-textarea" required rows="2" maxlength="500" bind:value={source}></textarea>
    </label>
    {#if conflict}
      <RevisionConflict latest={conflict} apply={() => { currentBase = latest?.rev ?? 0; error = '' }} />
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
    <footer>
      {#if latest && latest.action !== 'remove'}
        <button type="button" class="ui-button remove-btn" data-variant="quiet" disabled={busy || !!conflict} onclick={removeEntry}>{t('wiki.remove')}</button>
      {/if}
      <button type="submit" class="ui-button" value="suggest" disabled={busy || !!conflict}>{t('wiki.suggest')}</button>
      <button type="submit" class="ui-button" value="publish" data-variant="primary" disabled={busy || !!conflict}>{t('wiki.publish')}</button>
    </footer>
  </form>
</dialog>

<style>
  header, footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-sm);
    flex-wrap: wrap;
  }
  footer {
    justify-content: end;
  }
  .remove-btn {
    margin-inline-end: auto;
  }
  form {
    display: grid;
    gap: var(--ui-space-sm);
  }
  .row-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--ui-space-sm);
  }
  label {
    display: grid;
    gap: 4px;
    font-size: var(--ui-text-xs);
  }
  fieldset {
    display: grid;
    gap: var(--ui-space-sm);
    justify-items: start;
    margin: 0;
    padding: var(--ui-space-sm);
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
  }
  legend {
    font-size: var(--ui-text-xs);
  }
  .step {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr)) auto;
    align-items: end;
    gap: 6px;
    inline-size: 100%;
  }
  .step > label {
    align-self: end;
  }
  @media (max-width: 480px) {
    .step {
      grid-template-columns: 1fr 1fr;
    }
  }
  .glyph {
    font-size: 1.25rem;
    text-align: center;
  }
</style>
