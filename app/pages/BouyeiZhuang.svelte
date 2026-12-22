<script>
  import Wiki from '../ui/Wiki.svelte'
  import {
    FINAL_TABLE,
    INITIAL_TABLE,
    SCHEMES,
    TONE_TABLE,
    convertBetween,
  } from '../../src/bouyei-zhuang.js'
  import { copy } from '../lib/clip.svelte.js'
  import { t } from '../lib/i18n.svelte.js'

  /** @typedef {import('../../src/bouyei-zhuang.js').SchemeId} SchemeId */

  const VALID_SCHEMES = new Set(SCHEMES.map(s => s.id))
  /** @param {string | null} val @param {SchemeId} fallback @returns {SchemeId} */
  function parseScheme(val, fallback) {
    return val && VALID_SCHEMES.has(/** @type {SchemeId} */ (val)) ? /** @type {SchemeId} */ (val) : fallback
  }

  const params = new URLSearchParams(location.search)
  const legacyDir = params.get('dir')
  const defaultFrom = legacyDir === 'zhuang-to-bouyei' ? 'zhuang' : 'bouyei'
  const defaultTo = legacyDir === 'zhuang-to-bouyei' ? 'bouyei' : 'zhuang'

  let input = $state(params.get('q') ?? '')
  /** @type {SchemeId} */
  let from = $state(parseScheme(params.get('from'), defaultFrom))
  /** @type {SchemeId} */
  let to = $state(parseScheme(params.get('to'), defaultTo))

  const fromMeta = $derived(SCHEMES.find(s => s.id === from) ?? SCHEMES[1])
  const toMeta = $derived(SCHEMES.find(s => s.id === to) ?? SCHEMES[2])
  const result = $derived(convertBetween(input, from, to))

  /** @type {Record<SchemeId, string>} */
  const EXAMPLES = {
    'old-zhuang': 'Səɯcueŋƅ ƌəm rəmч ranƨ mɯŋƨ Son hɯnз maч gvaƽ daƅ',
    bouyei: 'Saelxuangh ndaml ramx raanz mengz Buxqyaix paoy biel',
    zhuang: 'Sawcuengh ndaem raemx ranz mwngz banhaet vaen ndei dak',
    'tay-nung': 'slam pja nhả nặm cáy bươn rườn ta̱ mạ slí phja',
    ipa: 'θoːn˨˦ mɯŋ˧˩ hɯn˥ maː˦˨ kʷaː˧˥ taː˧ ɗam˨˦ ɣam˦˨',
  }

  /** @param {SchemeId} next */
  function selectFrom(next) {
    if (next === to) to = from
    from = next
  }

  /** @param {SchemeId} next */
  function selectTo(next) {
    if (next === from) from = to
    to = next
  }

  function fillExample() {
    input = EXAMPLES[from]
  }

  function swap() {
    const nextText = result.text
    const prevFrom = from
    from = to
    to = prevFrom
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

  <div class="scheme-bar">
    <div class="scheme-group" role="group" aria-label={t('bouyeiZhuang.source')}>
      <span class="scheme-label">{t('bouyeiZhuang.source')}</span>
      <div class="scheme-pills">
        {#each SCHEMES as scheme (scheme.id)}
          <button
            class="ui-button"
            data-size="sm"
            type="button"
            aria-pressed={from === scheme.id}
            onclick={() => selectFrom(scheme.id)}
          >
            {t(scheme.labelKey)}
          </button>
        {/each}
      </div>
    </div>

    <button class="ui-button swap-btn" data-size="sm" type="button" onclick={swap}>
      ⇄ {t('bouyeiZhuang.swap')}
    </button>

    <div class="scheme-group" role="group" aria-label={t('bouyeiZhuang.target')}>
      <span class="scheme-label">{t('bouyeiZhuang.target')}</span>
      <div class="scheme-pills">
        {#each SCHEMES as scheme (scheme.id)}
          <button
            class="ui-button"
            data-size="sm"
            type="button"
            aria-pressed={to === scheme.id}
            onclick={() => selectTo(scheme.id)}
          >
            {t(scheme.labelKey)}
          </button>
        {/each}
      </div>
    </div>
  </div>

  <div class="editors">
    <div class="ui-field">
      <div class="field-head">
        <label class="ui-label" for="bz-input">{t(fromMeta.labelKey)}</label>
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
        lang={fromMeta.lang}
        bind:value={input}
        placeholder={t(fromMeta.placeholderKey)}
        spellcheck="false"
        autocomplete="off"
        autocapitalize="off"
      ></textarea>
    </div>

    <div class="ui-field">
      <div class="field-head">
        <label class="ui-label" for="bz-output">{t(toMeta.labelKey)}</label>
        <button class="ui-button" data-size="sm" type="button" disabled={!result.text} onclick={() => copy(result.text, t('bouyeiZhuang.output'))}>{t('common.copy')}</button>
      </div>
      <div
        id="bz-output"
        class="ui-textarea roman-field output"
        role="textbox"
        tabindex="0"
        aria-readonly="true"
        aria-multiline="true"
        aria-label={t(toMeta.labelKey)}
        lang={toMeta.lang}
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
            <th scope="col">{t('bouyeiZhuang.oldZhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.zhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.bouyei')}</th>
            <th scope="col">{t('bouyeiZhuang.col.bouyeiLoan')}</th>
            <th scope="col">{t('bouyeiZhuang.tayNung')}</th>
            <th scope="col">IPA</th>
          </tr>
        </thead>
        <tbody>
          {#each TONE_TABLE as row (row.tone)}
            <tr>
              <td>{row.tone} · {t(`bouyeiZhuang.${row.category}`)}</td>
              <td class="ui-mono">{row.oldZhuang}</td>
              <td class="ui-mono">{row.zhuang}</td>
              <td class="ui-mono">{row.bouyei}</td>
              <td class="ui-mono">{row.bouyeiLoan}</td>
              <td class="ui-mono">{row.tayNung}</td>
              <td class="ui-mono">{row.ipa}</td>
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
            <th scope="col">{t('bouyeiZhuang.oldZhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.zhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.bouyei')}</th>
            <th scope="col">{t('bouyeiZhuang.tayNung')}</th>
            <th scope="col">IPA</th>
            <th scope="col">{t('bouyeiZhuang.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {#each INITIAL_TABLE as row (row.bouyei + row.zhuang + row.tayNung)}
            <tr>
              <td class="ui-mono">{row.oldZhuang}</td>
              <td class="ui-mono">{row.zhuang}</td>
              <td class="ui-mono">{row.bouyei}</td>
              <td class="ui-mono">{row.tayNung}</td>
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
            <th scope="col">{t('bouyeiZhuang.oldZhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.zhuang')}</th>
            <th scope="col">{t('bouyeiZhuang.bouyei')}</th>
            <th scope="col">{t('bouyeiZhuang.tayNung')}</th>
            <th scope="col">IPA</th>
            <th scope="col">{t('bouyeiZhuang.col.status')}</th>
          </tr>
        </thead>
        <tbody>
          {#each FINAL_TABLE as row (row.group + row.zhuang + row.bouyei)}
            <tr>
              <td class="ui-mono">{row.oldZhuang}</td>
              <td class="ui-mono">{row.zhuang}</td>
              <td class="ui-mono">{row.bouyei}</td>
              <td class="ui-mono">{row.tayNung}</td>
              <td class="ui-mono">{row.ipa}</td>
              <td><span class="tag" class:tag-flagged={row.status !== 'regular'}>{t(`bouyeiZhuang.status.${row.status}`)}</span></td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </details>

  <footer class="ui-section attribution">
    <p>{t('bouyeiZhuang.citation.oldZhuang')}</p>
    <p>{t('bouyeiZhuang.citation.bouyei')}</p>
    <p>{t('bouyeiZhuang.citation.zhuang')}</p>
    <p>{t('bouyeiZhuang.citation.tayNung')}</p>
  </footer>
</div>

<style>
  .scheme-bar{display:grid;grid-template-columns:1fr auto 1fr;align-items:end;gap:var(--ui-space-sm);margin-block-end:var(--ui-space-md)}
  .scheme-group{display:flex;flex-direction:column;gap:4px;min-width:0}
  .scheme-label{font-size:var(--ui-text-xs);color:var(--ui-color-ink-muted);font-weight:var(--ui-weight-medium)}
  .scheme-pills{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .scheme-pills [aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);font-weight:var(--ui-weight-semibold)}
  .swap-btn{align-self:end;white-space:nowrap}
  @media (max-width: 780px){
    .scheme-bar{grid-template-columns:1fr;align-items:stretch}
    .swap-btn{align-self:start}
  }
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
  .legend .ui-table-wrap{margin-block-start:0;overflow-x:auto}
  .legend .ui-table th,.legend .ui-table td{padding:6px 8px;font-size:var(--ui-text-xs);white-space:nowrap}
  .attribution{gap:var(--ui-space-xs);margin-block-start:var(--ui-space-lg);padding-block-start:var(--ui-space-lg);border-block-start:1px solid var(--ui-color-border);color:var(--ui-color-ink-muted);font-size:var(--ui-text-xs);overflow-wrap:anywhere}
</style>
