<script>
  import Wiki from '../ui/Wiki.svelte'
  import {
    FINAL_TABLE,
    INITIAL_TABLE,
    TONE_TABLE,
    convertText,
  } from '../../src/bouyei-zhuang.js'
  import { copy } from '../lib/clip.svelte.js'
  import { t } from '../lib/i18n.svelte.js'

  const params = new URLSearchParams(location.search)
  let input = $state(params.get('q') ?? '')
  /** @type {import('../../src/bouyei-zhuang.js').Direction} */
  let direction = $state(params.get('dir') === 'zhuang-to-bouyei' ? 'zhuang-to-bouyei' : 'bouyei-to-zhuang')

  const result = $derived(convertText(input, direction))
  const sourceLang = $derived(direction === 'bouyei-to-zhuang' ? 'pcc' : 'za')
  const targetLang = $derived(direction === 'bouyei-to-zhuang' ? 'za' : 'pcc')

  const EXAMPLES = {
    'bouyei-to-zhuang': 'Saelxuangh ndaml ramx raanz mengz Buxqyaix paoy biel',
    'zhuang-to-bouyei': 'Sawcuengh ndaem raemx ranz mwngz banhaet vaen ndei dak',
  }

  function fillExample() {
    input = EXAMPLES[direction]
  }

  function swap() {
    const nextText = result.text
    direction = direction === 'bouyei-to-zhuang' ? 'zhuang-to-bouyei' : 'bouyei-to-zhuang'
    if (nextText) input = nextText
  }
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('bouyeiZhuang.title')}</h1>
      <Wiki />
    </div>
    <p class="ui-page-intro">{t('bouyeiZhuang.intro')}</p>
  </header>

  <div class="direction-bar">
    <div class="direction" role="group" aria-label={t('bouyeiZhuang.direction')}>
      <button class="ui-button" data-size="sm" type="button" aria-pressed={direction === 'bouyei-to-zhuang'} onclick={() => { direction = 'bouyei-to-zhuang' }}>
        {t('bouyeiZhuang.dir.b2z')}
      </button>
      <button class="ui-button" data-size="sm" type="button" aria-pressed={direction === 'zhuang-to-bouyei'} onclick={() => { direction = 'zhuang-to-bouyei' }}>
        {t('bouyeiZhuang.dir.z2b')}
      </button>
    </div>
    <button class="ui-button" data-size="sm" type="button" onclick={swap}>{t('bouyeiZhuang.swap')}</button>
  </div>

  <div class="editors">
    <div class="ui-field">
      <div class="field-head">
        <label class="ui-label" for="bz-input">{direction === 'bouyei-to-zhuang' ? t('bouyeiZhuang.bouyei') : t('bouyeiZhuang.zhuang')}</label>
        <span class="field-tools">
          <button class="ui-button" data-size="sm" type="button" disabled={!!input} onclick={fillExample}>{t('composition.example')}</button>
          <button class="ui-button" data-size="sm" type="button" disabled={!input} onclick={() => { input = '' }}>{t('writing.clear')}</button>
        </span>
      </div>
      <textarea
        id="bz-input"
        class="ui-textarea roman-field"
        data-primary
        rows="5"
        lang={sourceLang}
        bind:value={input}
        placeholder={direction === 'bouyei-to-zhuang' ? t('bouyeiZhuang.placeholder.bouyei') : t('bouyeiZhuang.placeholder.zhuang')}
        spellcheck="false"
        autocomplete="off"
        autocapitalize="off"
      ></textarea>
    </div>

    <div class="ui-field">
      <div class="field-head">
        <label class="ui-label" for="bz-output">{direction === 'bouyei-to-zhuang' ? t('bouyeiZhuang.zhuang') : t('bouyeiZhuang.bouyei')}</label>
        <button class="ui-button" data-size="sm" type="button" disabled={!result.text} onclick={() => copy(result.text, t('bouyeiZhuang.output'))}>{t('common.copy')}</button>
      </div>
      <div
        id="bz-output"
        class="ui-textarea roman-field output"
        role="textbox"
        tabindex="0"
        aria-readonly="true"
        aria-multiline="true"
        aria-label={direction === 'bouyei-to-zhuang' ? t('bouyeiZhuang.zhuang') : t('bouyeiZhuang.bouyei')}
        lang={targetLang}
      >
        {#if result.tokens.length}
          {#each result.tokens as token, index (index)}
            {#if token.kind === 'other'}{token.target}{:else if token.status === 'flagged'}<mark class="tok tok-flagged" title={token.reasons.map(r => t(`bouyeiZhuang.reason.${r}`)).join(' · ')}>{token.target}</mark>{:else if token.status === 'caveat'}<mark class="tok tok-caveat" title={token.reasons.map(r => t(`bouyeiZhuang.reason.${r}`)).join(' · ')}>{token.target}</mark>{:else}{token.target}{/if}
          {/each}
        {:else}
          <span class="placeholder">{t('bouyeiZhuang.outputPlaceholder')}</span>
        {/if}
      </div>
    </div>
  </div>

  <div class="ui-toolbar counts" role="status" aria-live="polite" aria-atomic="true">
    <span>{t('bouyeiZhuang.converted', { count: result.converted })}</span>
    {#if result.caveats}<span>{t('bouyeiZhuang.caveats', { count: result.caveats })}</span>{/if}
    {#if result.flagged}<span>{t('bouyeiZhuang.flagged', { count: result.flagged })}</span>{/if}
  </div>

  {#if result.issues.length}
    <details class="issues" open>
      <summary class="ui-label">{t('bouyeiZhuang.issues', { count: result.issues.length })}</summary>
      <ul>
        {#each result.issues as issue, index (index)}
          <li>
            <span class="ui-mono issue-token" class:is-flagged={issue.status === 'flagged'} class:is-caveat={issue.status === 'caveat'}>{issue.syllable}</span>
            {#if issue.status === 'caveat'}
              <span class="arrow" aria-hidden="true">→</span>
              <span class="ui-mono">{issue.output}</span>
              {#if issue.alternative}
                <span class="ui-hint">({t('bouyeiZhuang.or')} <span class="ui-mono">{issue.alternative}</span>)</span>
              {/if}
            {/if}
            {#each issue.reasons as reason (reason)}
              <span class="tag" class:tag-flagged={issue.status === 'flagged'} class:tag-caveat={issue.status === 'caveat'}>{t(`bouyeiZhuang.reason.${reason}`)}</span>
            {/each}
          </li>
        {/each}
      </ul>
    </details>
  {/if}

  <details class="legend">
    <summary class="ui-label">{t('bouyeiZhuang.table.tones')}</summary>
    <div class="ui-table-wrap">
      <table class="ui-table">
        <thead>
          <tr>
            <th scope="col">{t('bouyeiZhuang.col.tone')}</th>
            <th scope="col">{t('bouyeiZhuang.zhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.bouyei')}</th>
            <th scope="col">{t('bouyeiZhuang.col.bouyeiLoan')}</th>
          </tr>
        </thead>
        <tbody>
          {#each TONE_TABLE as row (row.tone)}
            <tr>
              <td>{row.tone} · {t(`bouyeiZhuang.${row.category}`)}</td>
              <td class="ui-mono">{row.zhuang}</td>
              <td class="ui-mono">{row.bouyei}</td>
              <td class="ui-mono">{row.bouyeiLoan}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>

  <details class="legend">
    <summary class="ui-label">{t('bouyeiZhuang.table.initials')}</summary>
    <div class="ui-table-wrap">
      <table class="ui-table">
        <thead>
          <tr>
            <th scope="col">{t('bouyeiZhuang.zhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.bouyei')}</th>
            <th scope="col">IPA</th>
            <th scope="col">{t('bouyeiZhuang.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {#each INITIAL_TABLE as row (row.bouyei + row.zhuang)}
            <tr>
              <td class="ui-mono">{row.zhuang}</td>
              <td class="ui-mono">{row.bouyei}</td>
              <td class="ui-mono">{row.ipa}</td>
              <td><span class="tag" class:tag-caveat={row.status === 'caveat'} class:tag-flagged={row.status === 'loanword' || row.status === 'dialect'}>{t(`bouyeiZhuang.status.${row.status}`)}</span></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>

  <details class="legend">
    <summary class="ui-label">{t('bouyeiZhuang.table.finals')}</summary>
    <div class="ui-table-wrap">
      <table class="ui-table">
        <thead>
          <tr>
            <th scope="col">{t('bouyeiZhuang.zhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.bouyei')}</th>
            <th scope="col">IPA</th>
            <th scope="col">{t('bouyeiZhuang.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {#each FINAL_TABLE as row (row.group + row.zhuang + row.bouyei)}
            <tr>
              <td class="ui-mono">{row.zhuang}</td>
              <td class="ui-mono">{row.bouyei}</td>
              <td class="ui-mono">{row.ipa}</td>
              <td><span class="tag" class:tag-flagged={row.status !== 'regular'}>{t(`bouyeiZhuang.status.${row.status}`)}</span></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>

  <footer class="ui-section attribution">
    <p>{t('bouyeiZhuang.citation.bouyei')}</p>
    <p>{t('bouyeiZhuang.citation.zhuang')}</p>
  </footer>
</div>

<style>
  .direction-bar{display:flex;align-items:center;justify-content:space-between;gap:var(--ui-space-sm);flex-wrap:wrap;margin-block-end:var(--ui-space-md)}
  .direction{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .direction [aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);font-weight:var(--ui-weight-semibold)}
  .editors{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:var(--ui-space-lg)}
  .field-head{display:flex;align-items:center;justify-content:space-between;gap:var(--ui-space-sm);flex-wrap:wrap}
  .field-tools{display:flex;align-items:center;gap:var(--ui-space-2xs)}
  .roman-field{font-family:var(--ui-font-sans);font-size:var(--ui-text-lg);line-height:1.6;min-block-size:160px;max-block-size:380px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere}
  .output{background:var(--ui-color-surface-sunken);cursor:text;user-select:text}
  .placeholder{color:var(--ui-color-ink-muted)}
  .tok{background:none;color:inherit;padding:0 2px;border-radius:2px}
  .tok-flagged{background:color-mix(in srgb,var(--ui-color-danger, #b83b3b) 16%,transparent);text-decoration:underline wavy var(--ui-color-danger, #b83b3b);text-underline-offset:3px}
  .tok-caveat{background:color-mix(in srgb,var(--ui-color-accent) 14%,transparent);text-decoration:underline dotted var(--ui-color-accent);text-underline-offset:3px}
  .counts{color:var(--ui-color-ink-soft);font-size:var(--ui-text-sm);font-variant-numeric:tabular-nums}
  .issues,.legend{margin-block-start:var(--ui-space-sm)}
  .issues summary,.legend summary{cursor:pointer;padding-block:var(--ui-space-xs)}
  .issues ul{list-style:none;display:grid;gap:6px;margin:var(--ui-space-xs) 0 0;padding:0}
  .issues li{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-xs);font-size:var(--ui-text-sm)}
  .issue-token{padding:1px 6px;border-radius:2px;font-weight:var(--ui-weight-semibold)}
  .issue-token.is-flagged{background:color-mix(in srgb,var(--ui-color-danger, #b83b3b) 14%,transparent)}
  .issue-token.is-caveat{background:color-mix(in srgb,var(--ui-color-accent) 14%,transparent)}
  .arrow{color:var(--ui-color-ink-muted)}
  .tag{padding:1px 6px;border:1px solid var(--ui-color-border);border-radius:2px;font-size:11px;line-height:16px;color:var(--ui-color-ink-soft);white-space:nowrap}
  .tag-flagged{border-color:color-mix(in srgb,var(--ui-color-danger, #b83b3b) 45%,var(--ui-color-border));color:var(--ui-color-ink)}
  .tag-caveat{border-color:color-mix(in srgb,var(--ui-color-accent) 45%,var(--ui-color-border));color:var(--ui-color-ink)}
  .legend .ui-table-wrap{margin-block-start:0}
  .attribution{gap:var(--ui-space-xs);margin-block-start:var(--ui-space-lg);padding-block-start:var(--ui-space-lg);border-block-start:1px solid var(--ui-color-border);color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);overflow-wrap:anywhere}
</style>
