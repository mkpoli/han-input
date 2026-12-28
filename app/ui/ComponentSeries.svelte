<script>
  import { componentLabel, evidenceLabel, layerLabel, traditionLabel } from '../lib/role-labels.js'
  import { i18n, t } from '../lib/i18n.svelte.js'
  import { ui } from '../lib/ui.svelte.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { link, route, setQuery, pageHref, setPage } from '../lib/route.svelte.js'
  import { roleGroups, focusPart, replacePhonetic } from '../lib/roles.js'
  import { seriesFilters, seriesQuery } from '../lib/series.js'
  import { formatQieyun } from '../lib/qieyun.js'
  import { readingIpa } from '../lib/tay-ipa.js'
  import { DEFAULT_NOM_IPA_VARIETY, NOM_IPA_VARIETIES, nomReadingIpas } from '../../src/vietnamese-ipa.js'
  import { followRules, hierarchyRules, mergeRules, quickUnlinkHierarchy } from '../lib/merge-rules.svelte.js'
  import { isHan } from '../../src/fold.js'
  import RccGlyph from './RccGlyph.svelte'
  import Pager from './Pager.svelte'
  import QieyunTip from './QieyunTip.svelte'

  /** @typedef {import('../lib/roles.js').Entry} Entry */
  /** @typedef {import('../lib/roles.js').Evidence} Evidence */
  /** @type {{entries:Entry[], extraFilters?:import('svelte').Snippet, evidence:Evidence, clues:import('../lib/roles.js').RoleClue[], onselect:(item: Entry) => void, onedit?:(draft: import('../lib/merge-rules.svelte.js').HierarchyDraft) => void, comparison?:import('../lib/roles.js').Comparison, traditions?:import('../lib/series.js').Tradition[], readingSources?:(tradition: import('../lib/series.js').Tradition) => {id:string, title:string, full:string}[], kunReadings?:import('../lib/series.js').Readings, qieyunReadings?:import('../lib/qieyun.js').QieyunMap, qieyunAll?:import('../lib/qieyun.js').QieyunTables, qieyunKind?:'han' | 'latin', onqieyunmore?:() => void, nomIpa?:import('../../src/vietnamese-ipa.js').NomIpaVariety, phoneticLevels?:ReadonlyMap<string, number>, onfocuspart?:(part:string) => void, onevidence?:(evidence:Evidence) => void}} */
  let { entries, clues, extraFilters, evidence = $bindable(), onselect, onedit, comparison = 'all', traditions, readingSources, kunReadings, qieyunReadings, qieyunAll = {}, qieyunKind, onqieyunmore, nomIpa = DEFAULT_NOM_IPA_VARIETY, phoneticLevels, onfocuspart, onevidence } = $props()
  /** @param {string | undefined} char @param {number} max */
  const qieyunOf = (char, max) => char && qieyunKind && qieyunReadings?.size ? formatQieyun(qieyunReadings.get(char), { max, kind: qieyunKind }) : null
  const qieyunLang = $derived(qieyunKind === 'han' ? 'zh-Hant' : undefined)

  /** @typedef {import('../lib/qieyun.js').ReadingIpa} ReadingIpa */

  /** @param {string | undefined} tradition @param {ReadonlySet<string>} values */
  function readingIpas(tradition, values) {
    /** @type {ReadingIpa[]} */
    const pairs = []
    /** @type {string[]} */
    const unique = []
    const seen = new Set()
    const isNom = tradition === 'nom' || tradition === 'vi'
    for (const reading of values) {
      if (isNom) {
        if (nomIpa === 'off') continue
        const set = nomReadingIpas(reading)
        const varieties = NOM_IPA_VARIETIES
          .map(v => ({ labelKey: v.labelKey, ipa: set[v.id] }))
          .filter(/** @returns {item is { labelKey: string, ipa: string }} */ item => Boolean(item.ipa))
        if (varieties.length) pairs.push({ reading, varieties })
        const active = set[nomIpa]
        if (active && !seen.has(active)) {
          seen.add(active)
          unique.push(active)
        }
      } else {
        const ipa = readingIpa(tradition, reading)
        pairs.push({ reading, ipa })
        if (ipa && !seen.has(ipa)) {
          seen.add(ipa)
          unique.push(ipa)
        }
      }
    }
    const truncated = unique.length > 2
    const shown = truncated ? unique.slice(0, 2) : unique
    return {
      pairs,
      inline: unique.length ? `[${shown.join(' · ')}${truncated ? '…' : ''}]` : '',
    }
  }

  /** @type {{ char: string, note?: string, readings?: ReadingIpa[], x: number, y: number, above: boolean } | null} */
  let tip = $state(null)
  /** @type {ReturnType<typeof setTimeout> | null} */
  let tipTimer = null
  const cancelTipClose = () => { if (tipTimer) { clearTimeout(tipTimer); tipTimer = null } }
  const hideTip = () => { cancelTipClose(); tip = null }
  const leaveTip = () => { cancelTipClose(); tipTimer = setTimeout(() => { tip = null }, 120) }
  /** @param {PointerEvent | FocusEvent} event @param {string | undefined} char @param {ReadingIpa[]} [readings] */
  function showTip(event, char, readings) {
    const hasReadingIpa = readings?.some(r => r.ipa || r.varieties?.length)
    if ((!qieyunKind && !hasReadingIpa) || !char) return
    if (event.type === 'pointerenter' && typeof matchMedia === 'function' && !matchMedia('(hover: hover)').matches) return
    cancelTipClose()
    if (qieyunKind) onqieyunmore?.()
    const rect = /** @type {HTMLElement} */ (event.currentTarget).getBoundingClientRect()
    const width = Math.min(320, innerWidth - 16)
    const x = Math.max(8, Math.min(innerWidth - width - 8, rect.left + rect.width / 2 - width / 2))
    const above = rect.bottom + 240 > innerHeight
    tip = { char, readings, x, y: above ? rect.top - 8 : rect.bottom + 8, above }
  }
  $effect(() => () => cancelTipClose())
  const role = $derived(clues[0].role)
  const options = /** @type {const} */ (['all','listed','inferred'])
  $effect(followRules)
  const result = $derived((mergeRules(), hierarchyRules(), roleGroups(entries, clues, evidence, {comparison, traditions, byCharacter:route.page === 'series', kunReadings, phoneticLevels})))
  const size = $derived(onfocuspart ? 6 : 12)
  const chunk = $derived(onfocuspart && !clues[0].part ? 8 : 48)
  let expanded = $state(new Map())
  let localPage = $state(1)
  const pages = $derived(Math.ceil(result.series.length / size))
  const page = $derived(onfocuspart ? Math.max(1,Math.min(route.p,pages)) : localPage)
  const visible = $derived(result.series.slice((page-1)*size, page*size))
  $effect(() => { void clues; localPage = 1 })
  $effect(() => { void page; void result; expanded = new Map() })
  $effect(() => {
    const glyphs = visible.flatMap(group => group.buckets.flatMap(bucket =>
      [...bucket.members.values()].slice(0,expanded.get(bucket) ?? chunk).map(m => m.entry.mappedChar)))
    void loadGlyphs(glyphs)
  })
  let top = $state(/** @type {HTMLElement | null} */ (null))
</script>

<section class="ui-section" bind:this={top}>
  <div class="toolbar">
    {#if onfocuspart}
      <h2 class="ui-label">{t('series.groups')} <span class="ui-count">{result.series.length.toLocaleString(i18n.locale)}</span> · {t('find.characters')} <span class="ui-count">{result.count.toLocaleString(i18n.locale)}</span></h2>
    {:else}
      <h2 class="ui-label">{role === 'phonetic' ? t('roles.series') : componentLabel(role)} <span class="ui-count">{result.count}</span></h2>
    {/if}
    <div class="filters">
      {#each options as option}
        <button type="button" class="ui-button" data-size="sm" aria-pressed={evidence === option}
          onclick={() => { if (onevidence) onevidence(option); else evidence = option; localPage = 1 }}>{option === 'all' ? t('roles.all') : option === 'listed' ? t('roles.listed') : t('roles.inferred')}</button>
      {/each}
      {@render extraFilters?.()}
    </div>
  </div>
  {#each visible as group (group.part)}
    {@const level = phoneticLevels?.get(group.part)}
    {@const headReading = qieyunOf(group.part, 3)}
    <div class="series">
      <h3>
        {#if !clues[0].part || (phoneticLevels?.size && group.part !== clues[0].part)}
          <button type="button" class="ui-button"
            aria-describedby={tip?.char === group.part ? 'series-qieyun-tip' : undefined}
            onpointerenter={event => showTip(event, group.part)}
            onpointerleave={leaveTip}
            onfocus={event => showTip(event, group.part)}
            onblur={hideTip}
            onclick={() => onfocuspart ? onfocuspart(group.part) : setQuery(focusPart(route.q,role,group.part), {push:true})}><b lang="und-Hani">{group.part}</b></button>
        {:else if qieyunKind}
          <button type="button" class="head-tip"
            aria-describedby={tip?.char === group.part ? 'series-qieyun-tip' : undefined}
            onpointerenter={event => showTip(event, group.part)}
            onpointerleave={leaveTip}
            onfocus={event => showTip(event, group.part)}
            onblur={hideTip}><b lang="und-Hani">{group.part}</b></button>
        {:else}
          <b lang="und-Hani">{group.part}</b>
        {/if}
        {#if headReading}<button type="button" class="head-tip qieyun head-qieyun" lang={qieyunLang}
          aria-describedby={tip?.char === group.part ? 'series-qieyun-tip' : undefined}
          onpointerenter={event => showTip(event, group.part)}
          onpointerleave={leaveTip}
          onfocus={event => showTip(event, group.part)}
          onblur={hideTip}>{headReading.text}</button>{/if}
        <span class="ui-hint">{level === 1 ? t('series.first') : level === 2 ? t('series.second') : level === 3 ? t('series.third') : componentLabel(role)}</span>
        <span class="ui-count">{group.count}</span>
      </h3>
      {#each group.buckets as bucket}
        {@const limit = expanded.get(bucket) ?? chunk}
        {#if role === 'phonetic'}
          <div class="metadata ui-hint">
            {#if bucket.tradition}<strong class="tradition">{traditionLabel(bucket.tradition)} <span class="ui-count">{bucket.members.size}</span></strong>{/if}
            {#if bucket.tradition && bucket.hasReading}
              {@const listed = [...bucket.members.values()].map(m => m.entry)}
              {#if listed.some(e => !('allIds' in e) || e.mappedChar)}
                {#each readingSources?.(bucket.tradition) ?? [] as source (source.id)}
                  <a href={link('m',{method:source.id})} title={source.full}>{source.title}</a>
                {/each}
              {/if}
              {#if readingSources && listed.some(e => 'allIds' in e)}<a href="https://rare.glyphatlas.org/">{t('rcc.name')}</a>{/if}
            {/if}
            {#if !bucket.hasReading}
              {t('roles.unread')}
            {:else}
              {#if !bucket.tradition}<span>{t('roles.language')} · {bucket.language || t('roles.unknown')}</span>{/if}
              {#if bucket.layer}<span>{t('roles.layer')} · {layerLabel(bucket.layer)}</span>{/if}
              {#if bucket.rhyme}<span>{t('roles.rhyme')} · {bucket.rhyme}</span>{/if}
            {/if}
          </div>
        {/if}
        <div class="members">
          {#each [...bucket.members.values()].slice(0,limit) as member (member.entry.id)}
            {@const entry = member.entry}
            {@const tipKey = entry.mappedChar || entry.ids || entry.code}
            {@const memberReading = qieyunOf(entry.mappedChar, 2)}
            {@const ipaInfo = readingIpas(bucket.tradition || bucket.language, member.values)}
            {@const editableChar = role === 'phonetic' && onedit && entry.mappedChar && [...entry.mappedChar].length === 1 && isHan(entry.mappedChar) && entry.mappedChar !== group.part ? entry.mappedChar : ''}
            <div class="member-wrap">
              <button type="button" class="ui-tile member" class:tentative={member.inferred}
                aria-current={('allIds' in entry ? ui.record?.record.rcc?.id === entry.id : !ui.record && route.c === entry.mappedChar) ? 'true' : undefined}
                aria-describedby={tipKey && tip?.char === tipKey ? 'series-qieyun-tip' : undefined}
                onpointerenter={event => showTip(event, tipKey, ipaInfo.pairs)}
                onpointerleave={leaveTip}
                onfocus={event => showTip(event, tipKey, ipaInfo.pairs)}
                onblur={hideTip}
                onclick={() => { hideTip(); onselect(entry) }} title={!qieyunKind && !ipaInfo.inline ? (entry.ids || entry.code) : undefined}>
                <span class="glyph"><RccGlyph ids={entry.ids} mappedChar={entry.mappedChar} coverKey={'coverKey' in entry ? entry.coverKey : null} size="sm" /></span>
                <span class="details">
                  <span class="ui-mono">{entry.code}</span>
                  <span class="ui-hint">{evidenceLabel(entry.composition?.evidence, member.inferred)}</span>
                  {#if member.values.size}<span>{[...member.values].join(' · ')}</span>{/if}
                  {#if ipaInfo.inline}<span class="tradition-ipa" lang="und-fonipa">{ipaInfo.inline}</span>{/if}
                  {#if memberReading}<span class="qieyun member-qieyun" lang={qieyunLang}>{memberReading.text}</span>{/if}
                </span>
              </button>
              {#if member.others.length}
                <span class="twice ui-hint">{t('series.twice')}
                  {#each member.others as other}
                    {@const q = onfocuspart ? seriesQuery({...seriesFilters(route.q), phonetic:other}) : replacePhonetic(route.q, other, i18n.locale)}
                    <a href={link(onfocuspart ? 'series' : '', {q})} lang="und-Hani"
                      onclick={event => { if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); if (onfocuspart) onfocuspart(other); else setQuery(q, {push:true}) }}>{other}</a>
                  {/each}
                </span>
              {/if}
              {#if editableChar && onedit}
                <span class="member-actions">
                  <button type="button" class="member-action"
                    title={`${t('wiki.edit')}: ${editableChar} → ${group.part}`}
                    aria-label={`${t('wiki.edit')}: ${editableChar} → ${group.part}`}
                    onclick={() => onedit({ part: editableChar, parent: group.part, previousParent: group.part, link: true, source: '', note: '' })}>✎</button>
                  <button type="button" class="member-action"
                    title={`${t('phonetics.unlink')}: ${editableChar} → ${group.part}`}
                    aria-label={`${t('phonetics.unlink')}: ${editableChar} → ${group.part}`}
                    onclick={async () => { if (!await quickUnlinkHierarchy(editableChar, group.part)) onedit({ part: editableChar, parent: group.part, link: false, source: '', note: '' }) }}>✕</button>
                </span>
              {/if}
            </div>
          {/each}
        </div>
        {#if bucket.members.size > limit}
          <button type="button" class="ui-button" onclick={() => expanded = new Map(expanded).set(bucket,limit + chunk)}>＋ {Math.min(chunk, bucket.members.size - limit)}</button>
        {/if}
      {/each}
    </div>
  {:else}
    <p class="ui-hint">{t('find.none')}</p>
  {/each}
  {#if pages > 1}<Pager {page} {pages} href={onfocuspart ? pageHref : null} onchange={n => { if (onfocuspart) setPage(n); else localPage = n; top?.scrollIntoView({block:'start'}) }} />{/if}
</section>
<QieyunTip id="series-qieyun-tip" target={tip} tables={qieyunAll} onenter={cancelTipClose} onleave={leaveTip} ondismiss={hideTip} />
<style>
  .toolbar,.filters,h3,.metadata{display:flex;align-items:center;gap:var(--ui-space-xs);flex-wrap:wrap}
  .toolbar{justify-content:space-between}
  .series{border-block-start:1px solid var(--ui-color-border);padding-block:var(--ui-space-sm);overflow-wrap:anywhere}
  h3{margin:0}
  b{font:1.6rem var(--ui-font-script)}
  .head-tip{background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;line-height:inherit}
  .metadata{column-gap:var(--ui-space-md);margin-block:var(--ui-space-xs)}
  .members + button{margin-top:var(--ui-space-xs)}
  .tradition{color:var(--ui-color-accent-ink)}
  .members{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(8.25rem,100%),1fr));gap:var(--ui-space-xs);margin-top:var(--ui-space-sm)}
  .member-wrap{position:relative;display:flex;flex-direction:column}
  .member{display:flex;width:100%;flex:1;aspect-ratio:auto;min-block-size:64px;align-items:center;gap:var(--ui-space-xs);text-align:start;padding:6px;font-size:var(--ui-text-sm);color:var(--ui-color-ink)}
  .member-actions{position:absolute;top:2px;right:2px;display:flex;gap:2px;opacity:.55;transition:opacity .12s}
  .member-wrap:hover .member-actions,.member-wrap:focus-within .member-actions{opacity:1}
  .member-action{width:18px;height:18px;padding:0;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink-muted);font-size:11px;line-height:1;display:grid;place-items:center;cursor:pointer}
  .member-action:hover,.member-action:focus-visible{color:var(--ui-color-accent-ink);border-color:var(--ui-color-accent)}
  @media(hover:none){.member-actions{opacity:.85}}
  .twice{padding:2px 6px}
  .twice a{font-family:var(--ui-font-script);padding:4px}
  .glyph{flex:none;inline-size:44px;block-size:44px}
  .details{display:grid;min-width:0;overflow-wrap:anywhere}
  .details .ui-hint{text-wrap:balance}
  .qieyun,.tradition-ipa{font-family:var(--ui-font-sans);color:var(--ui-color-ink-soft);font-weight:normal}
  .head-qieyun{font-size:var(--ui-text-sm)}
  .member-qieyun,.tradition-ipa{font-size:var(--ui-text-xs)}
  .tentative{border-style:dashed}
  .tentative .ui-hint{color:var(--ui-color-accent-ink)}
</style>
