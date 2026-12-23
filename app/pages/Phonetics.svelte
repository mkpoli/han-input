<script>
  import Wiki from '../ui/Wiki.svelte'
  import PhoneticRuleEditor from '../ui/PhoneticRuleEditor.svelte'
  import PhoneticHierarchyEditor from '../ui/PhoneticHierarchyEditor.svelte'
  import PhoneticPedigree from '../ui/PhoneticPedigree.svelte'
  import QieyunSelector from '../ui/QieyunSelector.svelte'
  import NomIpaSelector from '../ui/NomIpaSelector.svelte'
  import QieyunTip from '../ui/QieyunTip.svelte'
  import { NOM_IPA_VARIETIES, nomReadingIpas, vietnameseToIpa } from '../../src/vietnamese-ipa.js'
  import { t, i18n, nameOf } from '../lib/i18n.svelte.js'
  import { follow, goQuery, link, route, setQuery } from '../lib/route.svelte.js'
  import { loadMethods, loadPhoneticCandidates } from '../lib/data.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { formatQieyun } from '../lib/qieyun.js'
  import { QieyunSource } from '../lib/qieyun.svelte.js'
  import { traditionLabel } from '../lib/role-labels.js'
  import { roleGroups } from '../lib/roles.js'
  import { seriesEntries, seriesFilters, seriesQuery, traditions } from '../lib/series.js'
  import { SeriesSource } from '../lib/series-source.svelte.js'
  import { hierarchyRuleRows, hierarchyRules, mergeRules, quickUnlinkHierarchy, removeCommunityRule, ruleRows } from '../lib/merge-rules.svelte.js'
  import { hierarchyId, mergeId } from '../../src/wiki.js'
  import { currentMerges, editorialSources, mergedPhonetics, seriesHead } from '../lib/merged-phonetics.js'
  import { applyHierarchyRules, buildBaseHierarchy, isHierarchyRuleInForce } from '../lib/phonetic-hierarchy.js'
  import { buildPedigree } from '../lib/phonetic-pedigree.js'

  /** @typedef {import('../lib/merge-rules.svelte.js').RuleDraft} RuleDraft */
  /** @typedef {import('../lib/merge-rules.svelte.js').HierarchyDraft} HierarchyDraft */
  /** @typedef {import('../lib/data.js').PhoneticCandidate} Candidate */

  const PAGE = 240
  const tiers = /** @type {const} */ (['A','B','C'])
  const tierText = $derived({
    A: [t('phonetics.tierA'), t('phonetics.tierAHelp')],
    B: [t('phonetics.tierB'), t('phonetics.tierBHelp')],
    C: [t('phonetics.tierC'), t('phonetics.tierCHelp')],
  })
  // The index opens on the vernacular traditions, where the merges were asked for.
  const filters = $derived((mergeRules(), seriesFilters(route.q || 'zhuang nom bouyei')))
  const data = new SeriesSource(() => filters)
  const qieyun = new QieyunSource(() => filters.qieyun)
  /** @param {string} char @param {number} [max] */
  const qieyunOf = (char, max) => qieyun.scheme
    ? formatQieyun(qieyun.readings.get(char), { max: max ?? (qieyun.scheme.kind === 'han' ? 1 : 2), kind: qieyun.scheme.kind })
    : null
  const qieyunLang = $derived(qieyun.scheme?.kind === 'han' ? 'zh-Hant' : undefined)

  /** @typedef {import('../lib/qieyun.js').ReadingIpa} ReadingIpa */
  const showNomIpa = $derived(!filters.traditions.length || filters.traditions.includes('nom'))

  /** @param {string} char @returns {ReadingIpa[]} */
  function nomTipReadings(char) {
    if (!showNomIpa || filters.nomIpa === 'off' || !char) return []
    const values = data.readings.nom?.get(char)
    if (!values?.size) return []
    /** @type {ReadingIpa[]} */
    const out = []
    for (const reading of [...values].slice(0, 4)) {
      const set = nomReadingIpas(reading)
      const varieties = NOM_IPA_VARIETIES
        .map(v => ({ labelKey: v.labelKey, ipa: set[v.id] }))
        .filter(/** @returns {item is { labelKey: string, ipa: string }} */ item => Boolean(item.ipa))
      if (varieties.length) out.push({ reading, varieties })
    }
    return out
  }

  /** @param {string} raw @returns {string} */
  function nomCandidateIpa(raw) {
    if (filters.nomIpa === 'off' || !raw) return ''
    /** @type {string[]} */
    const unique = []
    const seen = new Set()
    for (const token of raw.split(/\s*[·,]\s*|\s+/u)) {
      if (!token) continue
      const ipa = vietnameseToIpa(token, filters.nomIpa)
      if (ipa && !seen.has(ipa)) {
        seen.add(ipa)
        unique.push(ipa)
      }
    }
    if (!unique.length) return ''
    const truncated = unique.length > 3
    const shown = truncated ? unique.slice(0, 3) : unique
    return `[${shown.join(' · ')}${truncated ? '…' : ''}]`
  }

  /** @type {{ char: string, note?: string, readings?: ReadingIpa[], x: number, y: number, above: boolean } | null} */
  let tip = $state(null)
  /** @type {ReturnType<typeof setTimeout> | null} */
  let tipTimer = null
  const cancelTipClose = () => { if (tipTimer) { clearTimeout(tipTimer); tipTimer = null } }
  const hideTip = () => { cancelTipClose(); tip = null }
  const leaveTip = () => { cancelTipClose(); tipTimer = setTimeout(() => { tip = null }, 120) }
  /** @param {PointerEvent | FocusEvent} event @param {string} char @param {string} [note] */
  function showTip(event, char, note) {
    const readings = nomTipReadings(char)
    if ((!qieyun.scheme && !readings.length) || !char) return
    if (event.type === 'pointerenter' && typeof matchMedia === 'function' && !matchMedia('(hover: hover)').matches) return
    cancelTipClose()
    if (qieyun.scheme) qieyun.loadMore()
    const rect = /** @type {HTMLElement} */ (event.currentTarget).getBoundingClientRect()
    const width = Math.min(320, innerWidth - 16)
    const x = Math.max(8, Math.min(innerWidth - width - 8, rect.left + rect.width / 2 - width / 2))
    const above = rect.bottom + 240 > innerHeight
    tip = { char, note, readings, x, y: above ? rect.top - 8 : rect.bottom + 8, above }
  }
  $effect(() => () => cancelTipClose())
  let methods = $state.raw(/** @type {import('../lib/data.js').Method[]} */ ([]))
  loadMethods().then(list => { methods = list }).catch(() => {})
  /** @param {string} id */
  const methodName = id => { const method = methods.find(m => m.id === id); return method ? nameOf(method.names) : id }
  const failures = $derived([...(data.needRoles && data.unicodeFailed ? ['Unicode'] : []), ...data.missingTables.map(methodName)])
  const entries = $derived((mergeRules(), seriesEntries(data.entries, filters, data.readings)))
  const groups = $derived((mergeRules(), roleGroups(entries, [{role:'phonetic', part:''}], 'all',
    {comparison:filters.comparison, traditions:filters.traditions, byCharacter:true, kunReadings:data.readings['ja-kun']}).series))

  /** Components filed under each head, with how many characters each brings. */
  const absorbed = $derived.by(() => {
    mergeRules()
    /** @type {Map<string, Map<string, Set<string>>>} */
    const out = new Map()
    for (const entry of entries) {
      for (const part of entry.composition?.parts ?? []) {
        if (part.role !== 'phonetic') continue
        const head = seriesHead(part.part)
        if (head === part.part) continue
        if (!out.has(head)) out.set(head, new Map())
        const chars = out.get(head)
        if (!chars?.has(part.part)) chars?.set(part.part, new Set())
        chars?.get(part.part)?.add(String(entry.mappedChar ?? entry.id))
      }
    }
    return out
  })

  let view = $state(/** @type {'pedigree' | 'grid'} */ ('pedigree'))
  let search = $state('')
  let limit = $state(PAGE)
  let familyLimit = $state(24)
  let singleLimit = $state(120)
  const effectiveHierarchy = $derived((mergeRules(), hierarchyRules(), applyHierarchyRules(buildBaseHierarchy(data.entries))))
  const pedigreeMetrics = $derived(
    qieyun.scheme?.kind === 'han' ? { nodeWidth: 92, nodeHeight: 78 }
      : qieyun.scheme?.kind === 'latin' ? { nodeWidth: 82, nodeHeight: 78 }
      : { nodeWidth: 72, nodeHeight: 68 }
  )
  const pedigree = $derived(buildPedigree(groups, effectiveHierarchy, pedigreeMetrics))
  const shown = $derived(search ? groups.filter(group => group.part === search || absorbed.get(group.part)?.has(search)) : groups)
  const shownFamilies = $derived(search
    ? pedigree.families.filter(f => f.nodes.some(n => n.part === search || absorbed.get(n.part)?.has(search)))
    : pedigree.families)
  const shownSingles = $derived(search
    ? pedigree.singles.filter(group => group.part === search || absorbed.get(group.part)?.has(search))
    : pedigree.singles)
  $effect(() => { void filters; void search; limit = PAGE; familyLimit = 24; singleLimit = 120 })
  $effect(() => {
    if (view === 'pedigree') {
      const famChars = shownFamilies.slice(0, familyLimit).flatMap(f => f.nodes.flatMap(n => [n.part, ...absorbed.get(n.part)?.keys() ?? []]))
      const singleChars = shownSingles.slice(0, singleLimit).flatMap(group => [group.part, ...absorbed.get(group.part)?.keys() ?? []])
      void loadGlyphs([...famChars, ...singleChars])
    } else {
      void loadGlyphs(shown.slice(0, limit).flatMap(group => [group.part, ...absorbed.get(group.part)?.keys() ?? []]))
    }
  })

  /** Every pair a rule touches: editorial pairs and published decisions, newest decision first. */
  const rules = $derived.by(() => {
    mergeRules()
    const merges = currentMerges()
    const decided = ruleRows()
    const seen = new Set(decided.map(row => row.data.kind === 'merge' ? row.data.part + row.data.head : ''))
    return [
      ...decided.flatMap(row => row.data.kind === 'merge' ? [{...row.data, community:true, rev:row.rev}] : []),
      ...[...mergedPhonetics].filter(([part, head]) => !seen.has(part + head))
        .map(([part, head]) => ({part, head, merge:true, source:editorialSources.get(part) ?? '', note:'', community:false, rev:0})),
    ].map(rule => ({...rule, inForce: rule.merge ? merges.get(rule.part) === rule.head : merges.get(rule.part) !== rule.head}))
  })

  let candidates = $state.raw(/** @type {Candidate[] | null} */ (null))
  let candidatesFailed = $state(false)
  $effect(() => {
    let active = true
    loadPhoneticCandidates().then(rows => { if (active) candidates = rows }).catch(() => { if (active) candidatesFailed = true })
    return () => { active = false }
  })
  let selectedTier = $state(/** @type {'A'|'B'|'C'|null} */ (null))
  const open = $derived.by(() => {
    mergeRules()
    const merges = currentMerges()
    const decided = new Set(rules.map(rule => rule.part + rule.head))
    return (candidates ?? []).filter(row => !decided.has(row[0] + row[1]) && merges.get(row[0]) !== row[1]
      && (!filters.traditions.length || filters.traditions.includes(/** @type {any} */ (row[2]))))
  })
  const tier = $derived(selectedTier ?? tiers.find(key => open.some(row => row[3] === key)) ?? 'A')
  const tierRows = $derived(open.filter(row => row[3] === tier))
  const shownRules = $derived(search ? rules.filter(rule => rule.part === search || rule.head === search) : rules)
  let ruleLimit = $state(60)
  $effect(() => { void search; ruleLimit = 60 })

  const hierarchyList = $derived.by(() => {
    const edges = effectiveHierarchy
    return hierarchyRuleRows()
      .flatMap(row => row.data.kind === 'hierarchy' ? [{...row.data, rev: row.rev}] : [])
      .map(rule => ({...rule, inForce: isHierarchyRuleInForce(edges, rule)}))
  })
  const shownHierarchy = $derived(search ? hierarchyList.filter(rule => rule.part === search || rule.parent === search) : hierarchyList)
  let hierarchyLimit = $state(60)
  $effect(() => { void search; hierarchyLimit = 60 })

  let candidateLimit = $state(60)
  $effect(() => { void tier; candidateLimit = 60 })
  $effect(() => {
    void loadGlyphs([
      ...shownRules.slice(0, ruleLimit).flatMap(row => [row.part, row.head]),
      ...shownHierarchy.slice(0, hierarchyLimit).flatMap(row => [row.part, row.parent]),
      ...tierRows.slice(0, candidateLimit).flatMap(row => [row[0], row[1]]),
    ])
  })

  let draft = $state(/** @type {RuleDraft | null} */ (null))
  /** @param {string} part @param {string} head @param {boolean} merge @param {string} [source] */
  const edit = (part, head, merge, source = '') => { draft = {part, head, merge, source, note:''} }
  let hierarchyDraft = $state(/** @type {HierarchyDraft | null} */ (null))
  /** @param {string} part @param {string} parent @param {boolean} link @param {string} [source] @param {string} [note] @param {string} [previousParent] */
  const editHierarchy = (part, parent, link, source = '', note = '', previousParent = undefined) => {
    hierarchyDraft = { part, parent, link, source, note, previousParent }
  }

  /** @param {string} part */
  const seriesLink = part => {
    const q = seriesQuery({...filters, phonetic:part})
    return { href:link('series', {q}), onclick:(/** @type {MouseEvent} */ event) => follow(event, () => goQuery('series', q)) }
  }
  /** @param {import('../lib/series.js').Filters['traditions']} next */
  const choose = next => setQuery(seriesQuery({...filters, traditions:next, phonetic:''}) || 'all', {push:true})
</script>

<div class="ui-page" data-width="wide">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('phonetics.title')}</h1>
      <Wiki />
    </div>
  </header>

  <section class="controls">
    <div class="row" role="group" aria-label={t('nav.traditions')}>
      <span class="ui-label">{t('nav.traditions')}</span>
      <div class="ui-chip-row">
        <button type="button" class="ui-chip" aria-pressed={!filters.traditions.length} onclick={() => filters.traditions.length && choose([])}>{t('find.showAllChars')}</button>
        {#each traditions as key}
          {@const active = filters.traditions.includes(key)}
          <button type="button" class="ui-chip" aria-pressed={active}
            onclick={() => choose(active ? filters.traditions.filter(k => k !== key) : [...filters.traditions, key])}>
            <span class="check" aria-hidden="true"></span>{traditionLabel(key)}
          </button>
        {/each}
      </div>
    </div>
    <label class="row"><span class="ui-label">{t('phonetics.part')}</span>
      <input class="ui-input" type="search" lang="und-Hani" placeholder={t('roles.all')} spellcheck="false" autocomplete="off"
        value={search} oninput={event => { if (!(event instanceof InputEvent && event.isComposing)) search = event.currentTarget.value.trim() }}
        oncompositionend={event => search = event.currentTarget.value.trim()} />
    </label>
    <QieyunSelector value={filters.qieyun} failed={qieyun.failed}
      onselect={next => setQuery(seriesQuery({...filters, qieyun:next, phonetic:''}) || 'all', {push:true})}
      onretry={() => qieyun.retry++} />
    {#if showNomIpa}
      <NomIpaSelector value={filters.nomIpa}
        onselect={next => setQuery(seriesQuery({...filters, nomIpa:next, phonetic:''}) || 'all', {push:true})} />
    {/if}
  </section>

  {#if failures.length}
    <div role="status" class="ui-hint">{failures.join(' · ')} · {t('charset.error')}
      <button type="button" class="ui-button" data-size="sm" onclick={() => data.retry++}>{t('charset.retry')}</button>
    </div>
  {:else if data.loading || data.rolesLoading}<p class="ui-hint" role="status">{t('charset.loading')}</p>{/if}

  <section class="ui-section" aria-labelledby="components-title">
    <div class="section-head">
      <h2 class="ui-label" id="components-title">{t('phonetics.components')} <span class="ui-count">{shown.length.toLocaleString(i18n.locale)}</span></h2>
      <div class="ui-chip-row" role="group" aria-label={t('phonetics.components')}>
        <button type="button" class="ui-chip" aria-pressed={view === 'pedigree'} onclick={() => view = 'pedigree'}>{t('phonetics.viewPedigree')}</button>
        <button type="button" class="ui-chip" aria-pressed={view === 'grid'} onclick={() => view = 'grid'}>{t('phonetics.viewGrid')}</button>
      </div>
    </div>
    {#if view === 'pedigree'}
      {#if shownFamilies.length}
        <h3 class="ui-hint subhead">{t('phonetics.families')} <span class="ui-count">{shownFamilies.length.toLocaleString(i18n.locale)}</span></h3>
        <div class="pedigree-list">
          {#each shownFamilies.slice(0, familyLimit) as family (family.id)}
            <PhoneticPedigree
              {family}
              {absorbed}
              {qieyunOf}
              qieyunKind={qieyun.scheme?.kind}
              {qieyunLang}
              highlight={search}
              tipChar={tip?.char}
              {seriesLink}
              onedit={next => hierarchyDraft = next}
              onshowtip={showTip}
              onleavetip={leaveTip}
              onhidetip={hideTip}
            />
          {/each}
        </div>
        {#if shownFamilies.length > familyLimit}
          <button type="button" class="ui-button" onclick={() => familyLimit += 24}>＋ {Math.min(24, shownFamilies.length - familyLimit)}</button>
        {/if}
      {/if}
      {#if shownSingles.length}
        <h3 class="ui-hint subhead">{t('phonetics.isolated')} <span class="ui-count">{shownSingles.length.toLocaleString(i18n.locale)}</span></h3>
        <ul class="ui-tiles components" data-qieyun={qieyun.scheme?.kind}>
          {#each shownSingles.slice(0, singleLimit) as group (group.part)}
            {@const merged = absorbed.get(group.part)}
            {@const partReading = qieyunOf(group.part)}
            {@const mergedNote = merged ? `${t('phonetics.merged')}: ${[...merged].map(([part, chars]) => `${part} ${chars.size}`).join(' · ')}` : undefined}
            <li class="tile-wrap">
              <a class="ui-tile" data-merged={merged ? '' : undefined} {...seriesLink(group.part)}
                aria-describedby={tip?.char === group.part ? 'phonetics-qieyun-tip' : undefined}
                title={!qieyun.scheme ? mergedNote : undefined}
                onpointerenter={event => showTip(event, group.part, mergedNote)}
                onpointerleave={leaveTip}
                onfocus={event => showTip(event, group.part, mergedNote)}
                onblur={hideTip}>
                <span class="ui-tile-glyph" lang="und-Hani">{group.part}</span>
                {#if partReading}<span class="qieyun" lang={qieyunLang}>{partReading.text}</span>{/if}
                <span class="ui-tile-note">{#if merged}<span class="absorbed" lang="und-Hani">{[...merged.keys()].join(' ')}</span>{' '}{/if}{group.count}</span>
              </a>
              <button type="button" class="tile-edit" title={`${group.part} · ${t('phonetics.hierarchy')}`}
                aria-label={`${group.part} · ${t('phonetics.hierarchy')}`}
                onclick={() => editHierarchy(group.part, '', true)}>＋</button>
            </li>
          {/each}
        </ul>
        {#if shownSingles.length > singleLimit}
          <button type="button" class="ui-button" onclick={() => singleLimit += 120}>＋ {Math.min(120, shownSingles.length - singleLimit)}</button>
        {/if}
      {/if}
    {:else}
      <ul class="ui-tiles components" data-qieyun={qieyun.scheme?.kind}>
        {#each shown.slice(0, limit) as group (group.part)}
          {@const merged = absorbed.get(group.part)}
          {@const partReading = qieyunOf(group.part)}
          {@const mergedNote = merged ? `${t('phonetics.merged')}: ${[...merged].map(([part, chars]) => `${part} ${chars.size}`).join(' · ')}` : undefined}
          <li>
            <a class="ui-tile" data-merged={merged ? '' : undefined} {...seriesLink(group.part)}
              aria-describedby={tip?.char === group.part ? 'phonetics-qieyun-tip' : undefined}
              title={!qieyun.scheme ? mergedNote : undefined}
              onpointerenter={event => showTip(event, group.part, mergedNote)}
              onpointerleave={leaveTip}
              onfocus={event => showTip(event, group.part, mergedNote)}
              onblur={hideTip}>
              <span class="ui-tile-glyph" lang="und-Hani">{group.part}</span>
              {#if partReading}<span class="qieyun" lang={qieyunLang}>{partReading.text}</span>{/if}
              <span class="ui-tile-note">{#if merged}<span class="absorbed" lang="und-Hani">{[...merged.keys()].join(' ')}</span>{' '}{/if}{group.count}</span>
            </a>
          </li>
        {/each}
      </ul>
      {#if shown.length > limit}
        <button type="button" class="ui-button" onclick={() => limit += PAGE}>＋ {Math.min(PAGE, shown.length - limit)}</button>
      {/if}
    {/if}
  </section>

  <section class="ui-section" aria-labelledby="rules-title">
    <div class="section-head">
      <h2 class="ui-label" id="rules-title">{t('phonetics.rules')} <span class="ui-count">{shownRules.length}</span></h2>
      <button type="button" class="ui-button" data-size="sm" onclick={() => edit('', '', true)}>＋ {t('phonetics.add')}</button>
    </div>
    <table class="rules">
      <thead><tr><th scope="col">{t('phonetics.part')}</th><th scope="col"></th><th scope="col">{t('phonetics.head')}</th><th scope="col">{t('phonetics.status')}</th><th scope="col">{t('hun.sourceLabel')}</th><th scope="col"></th></tr></thead>
      <tbody>
        {#each shownRules.slice(0, ruleLimit) as rule (rule.part + rule.head)}
          {@const partReading = qieyunOf(rule.part, 2)}
          {@const headReading = qieyunOf(rule.head, 2)}
          <tr data-apart={!rule.merge || undefined} data-idle={!rule.inForce || undefined}>
            <td><span class="glyph-cell"><a class="glyph" lang="und-Hani" {...seriesLink(rule.part)}
              aria-describedby={tip?.char === rule.part ? 'phonetics-qieyun-tip' : undefined}
              onpointerenter={event => showTip(event, rule.part)} onpointerleave={leaveTip} onfocus={event => showTip(event, rule.part)} onblur={hideTip}>{rule.part}</a>{#if partReading}<span class="qieyun" lang={qieyunLang}>{partReading.text}</span>{/if}</span></td>
            <td class="arrow" aria-hidden="true">→</td>
            <td><span class="glyph-cell"><a class="glyph" lang="und-Hani" {...seriesLink(rule.head)}
              aria-describedby={tip?.char === rule.head ? 'phonetics-qieyun-tip' : undefined}
              onpointerenter={event => showTip(event, rule.head)} onpointerleave={leaveTip} onfocus={event => showTip(event, rule.head)} onblur={hideTip}>{rule.head}</a>{#if headReading}<span class="qieyun" lang={qieyunLang}>{headReading.text}</span>{/if}</span></td>
            <td><span class="status">{t(rule.merge ? 'phonetics.merged' : 'phonetics.apart')}</span>
              <span class="ui-hint">{t(rule.community ? 'phonetics.community' : 'phonetics.editorial')}{#if !rule.inForce} · {t('phonetics.idle')}{/if}</span></td>
            <td class="source">{rule.source}{#if rule.note}<span class="ui-hint">{rule.source ? ' · ' : ''}{rule.note}</span>{/if}</td>
            <td class="action">
              <button type="button" class="ui-button" data-size="sm"
                onclick={() => edit(rule.part, rule.head, !rule.merge)}>{t(rule.merge ? 'phonetics.keepApart' : 'phonetics.merge')}</button>
              {#if rule.community}
                <button type="button" class="ui-button" data-size="sm" data-variant="quiet"
                  onclick={() => confirm(t('wiki.confirm')) && removeCommunityRule(mergeId(rule.part, rule.head))}>{t('wiki.remove')}</button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if shownRules.length > ruleLimit}
      <button type="button" class="ui-button" onclick={() => ruleLimit += 60}>＋ {Math.min(60, shownRules.length - ruleLimit)}</button>
    {/if}
  </section>

  <section class="ui-section" aria-labelledby="hierarchy-title">
    <div class="section-head">
      <h2 class="ui-label" id="hierarchy-title">{t('phonetics.hierarchy')} <span class="ui-count">{shownHierarchy.length}</span></h2>
      <button type="button" class="ui-button" data-size="sm" onclick={() => editHierarchy('', '', true)}>＋ {t('phonetics.addHierarchy')}</button>
    </div>
    {#if shownHierarchy.length}
      <table class="rules">
        <thead><tr><th scope="col">{t('phonetics.subPhonetic')}</th><th scope="col"></th><th scope="col">{t('phonetics.parentPhonetic')}</th><th scope="col">{t('phonetics.status')}</th><th scope="col">{t('hun.sourceLabel')}</th><th scope="col"></th></tr></thead>
        <tbody>
          {#each shownHierarchy.slice(0, hierarchyLimit) as rule (rule.part + rule.parent)}
            {@const partReading = qieyunOf(rule.part, 2)}
            {@const parentReading = qieyunOf(rule.parent, 2)}
            <tr data-apart={!rule.link || undefined} data-idle={!rule.inForce || undefined}>
              <td><span class="glyph-cell"><a class="glyph" lang="und-Hani" {...seriesLink(rule.part)}
                aria-describedby={tip?.char === rule.part ? 'phonetics-qieyun-tip' : undefined}
                onpointerenter={event => showTip(event, rule.part)} onpointerleave={leaveTip} onfocus={event => showTip(event, rule.part)} onblur={hideTip}>{rule.part}</a>{#if partReading}<span class="qieyun" lang={qieyunLang}>{partReading.text}</span>{/if}</span></td>
              <td class="arrow" aria-hidden="true">→</td>
              <td><span class="glyph-cell"><a class="glyph" lang="und-Hani" {...seriesLink(rule.parent)}
                aria-describedby={tip?.char === rule.parent ? 'phonetics-qieyun-tip' : undefined}
                onpointerenter={event => showTip(event, rule.parent)} onpointerleave={leaveTip} onfocus={event => showTip(event, rule.parent)} onblur={hideTip}>{rule.parent}</a>{#if parentReading}<span class="qieyun" lang={qieyunLang}>{parentReading.text}</span>{/if}</span></td>
              <td><span class="status">{t(rule.link ? 'phonetics.linked' : 'phonetics.unlinked')}</span>
                <span class="ui-hint">{t('phonetics.community')}{#if !rule.inForce} · {t('phonetics.idle')}{/if}</span></td>
              <td class="source">{rule.source}{#if rule.note}<span class="ui-hint">{rule.source ? ' · ' : ''}{rule.note}</span>{/if}</td>
              <td class="action">
                <button type="button" class="ui-button" data-size="sm" data-variant="quiet"
                  onclick={() => editHierarchy(rule.part, rule.parent, true, rule.source, rule.note ?? '', rule.link ? rule.parent : undefined)}>{t('wiki.edit')}</button>
                <button type="button" class="ui-button" data-size="sm"
                  onclick={async () => {
                    if (rule.link) {
                      if (!await quickUnlinkHierarchy(rule.part, rule.parent)) editHierarchy(rule.part, rule.parent, false)
                    } else {
                      editHierarchy(rule.part, rule.parent, true)
                    }
                  }}>{t(rule.link ? 'phonetics.unlink' : 'phonetics.linkHierarchy')}</button>
                <button type="button" class="ui-button" data-size="sm" data-variant="quiet"
                  onclick={() => confirm(t('wiki.confirm')) && removeCommunityRule(hierarchyId(rule.part, rule.parent))}>{t('wiki.remove')}</button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if shownHierarchy.length > hierarchyLimit}
        <button type="button" class="ui-button" onclick={() => hierarchyLimit += 60}>＋ {Math.min(60, shownHierarchy.length - hierarchyLimit)}</button>
      {/if}
    {/if}
  </section>

  <section class="ui-section" aria-labelledby="candidates-title">
    <div class="section-head">
      <h2 class="ui-label" id="candidates-title">{t('phonetics.candidates')} <span class="ui-count">{open.length}</span></h2>
      <div class="ui-chip-row" role="group" aria-label={t('phonetics.candidates')}>
        {#each tiers as key}
          <button type="button" class="ui-chip" aria-pressed={tier === key} title={tierText[key][1]}
            onclick={() => selectedTier = key}>{tierText[key][0]} <span class="ui-count">{open.filter(row => row[3] === key).length}</span></button>
        {/each}
      </div>
    </div>
    {#if candidatesFailed}<p class="ui-hint">{t('charset.error')}</p>
    {:else if !candidates}<p class="ui-hint" role="status">{t('charset.loading')}</p>
    {:else}
      <table class="candidates">
        <thead><tr><th scope="col">{t('phonetics.part')}</th><th scope="col"></th><th scope="col">{t('phonetics.head')}</th><th scope="col">{t('nav.traditions')}</th><th scope="col">{t('phonetics.shared')}</th><th scope="col">{t('phonetics.members')}</th><th scope="col"></th></tr></thead>
        <tbody>
          {#each tierRows.slice(0, candidateLimit) as row (row[0] + row[1])}
            {@const partReading = qieyunOf(row[0], 2)}
            {@const headReading = qieyunOf(row[1], 2)}
            {@const candIpa = row[2] === 'nom' && row[4] > 0 ? nomCandidateIpa(row[8]) : ''}
            <tr>
              <td><span class="glyph-cell"><a class="glyph" lang="und-Hani" {...seriesLink(row[0])}
                aria-describedby={tip?.char === row[0] ? 'phonetics-qieyun-tip' : undefined}
                onpointerenter={event => showTip(event, row[0])} onpointerleave={leaveTip} onfocus={event => showTip(event, row[0])} onblur={hideTip}>{row[0]}</a>{#if partReading}<span class="qieyun" lang={qieyunLang}>{partReading.text}</span>{/if}</span></td>
              <td class="arrow" aria-hidden="true">→</td>
              <td><span class="glyph-cell"><a class="glyph" lang="und-Hani" {...seriesLink(row[1])}
                aria-describedby={tip?.char === row[1] ? 'phonetics-qieyun-tip' : undefined}
                onpointerenter={event => showTip(event, row[1])} onpointerleave={leaveTip} onfocus={event => showTip(event, row[1])} onblur={hideTip}>{row[1]}</a>{#if headReading}<span class="qieyun" lang={qieyunLang}>{headReading.text}</span>{/if}</span></td>
              <td>{traditionLabel(/** @type {any} */ (row[2]))}</td>
              <td title={row[4] ? undefined : t('phonetics.toneless')}><span class="ui-count">{row[4] ? row[4] : '≈' + row[5]}</span> <span class="readings">{row[8]}</span>{#if candIpa} <span class="nom-ipa" lang="und-fonipa">{candIpa}</span>{/if}</td>
              <td class="ui-count">{row[6]} / {row[7]}</td>
              <td class="action">
                <button type="button" class="ui-button" data-size="sm" onclick={() => edit(row[0], row[1], true)}>{t('phonetics.merge')}</button>
                <button type="button" class="ui-button" data-size="sm" data-variant="quiet" onclick={() => edit(row[0], row[1], false)}>{t('phonetics.keepApart')}</button>
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if tierRows.length > candidateLimit}
        <button type="button" class="ui-button" onclick={() => candidateLimit += 60}>＋ {Math.min(60, tierRows.length - candidateLimit)}</button>
      {/if}
    {/if}
  </section>
</div>

{#if draft}<PhoneticRuleEditor {draft} close={() => draft = null} />{/if}
{#if hierarchyDraft}<PhoneticHierarchyEditor draft={hierarchyDraft} source={data.entries} close={() => hierarchyDraft = null} />{/if}
<QieyunTip id="phonetics-qieyun-tip" target={tip} tables={qieyun.all} onenter={cancelTipClose} onleave={leaveTip} ondismiss={hideTip} />

<style>
  .controls{display:grid;gap:var(--ui-space-md);padding:var(--ui-space-md);background:var(--ui-color-surface);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .row{display:grid;grid-template-columns:8rem 1fr;align-items:center;gap:var(--ui-space-xs)}
  .check{display:inline-grid;place-items:center;width:.85em;height:.85em;border:1px solid currentColor;border-radius:2px}
  [aria-pressed=true] .check::after{content:'';width:.28em;height:.52em;border:solid currentColor;border-width:0 .12em .12em 0;transform:translateY(-.06em) rotate(45deg)}
  input[type=search]{width:100%;min-width:0;max-width:16rem}
  .section-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--ui-space-sm)}
  .subhead{margin:var(--ui-space-sm) 0 0;font-weight:500}
  .pedigree-list{display:flex;flex-wrap:wrap;gap:var(--ui-space-md);align-items:start}
  .pedigree-list > :global(.pedigree-card){flex:1 1 auto;max-width:100%}
  .tile-wrap{position:relative}
  .tile-edit{position:absolute;top:2px;right:2px;width:18px;height:18px;padding:0;border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);background:var(--ui-color-surface);color:var(--ui-color-ink-muted);font-size:11px;line-height:1;display:grid;place-items:center;cursor:pointer;opacity:0;transition:opacity .12s,color .12s,border-color .12s}
  .tile-wrap:hover .tile-edit,.tile-wrap:focus-within .tile-edit{opacity:1}
  .tile-edit:hover,.tile-edit:focus-visible{color:var(--ui-color-accent-ink);border-color:var(--ui-color-accent)}
  @media(hover:none){.tile-edit{opacity:.75}}
  .components{--ui-tile-size:72px;list-style:none;margin:0;padding:0}
  .components[data-qieyun=latin]{--ui-tile-size:84px}
  .components[data-qieyun=han]{--ui-tile-size:96px}
  .components[data-qieyun] .ui-tile{padding-inline:4px}
  .components a{text-decoration:none}
  .components [data-merged]{border-color:var(--ui-color-accent)}
  .absorbed{font-family:var(--ui-font-script);font-size:var(--ui-text-sm);color:var(--ui-color-accent-ink)}
  .qieyun{font-family:var(--ui-font-sans);font-size:var(--ui-text-xs);line-height:1.2;color:var(--ui-color-ink-soft);max-inline-size:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .glyph-cell{display:inline-flex;flex-direction:column;align-items:flex-start;gap:2px}
  table{border-collapse:collapse;width:100%}
  th,td{text-align:start;padding:var(--ui-space-xs) var(--ui-space-sm);vertical-align:middle;border-bottom:1px solid var(--ui-color-border)}
  thead{font-size:var(--ui-text-sm);color:var(--ui-color-ink-muted)}
  a.glyph{font:1.6rem var(--ui-font-script);text-decoration:none;color:inherit}
  a.glyph:hover{color:var(--ui-color-accent-ink)}
  .arrow{color:var(--ui-color-ink-muted);padding-inline:0}
  .status{display:block;white-space:nowrap}
  tr[data-idle] :is(a.glyph,.status,.source,.qieyun){opacity:.55}
  tr[data-apart] .status{color:var(--ui-color-ink-muted);text-decoration:line-through}
  .source{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft);overflow-wrap:anywhere}
  td:has(> .glyph-cell),.arrow{width:1%;white-space:nowrap}
  th{white-space:nowrap}
  .readings,.nom-ipa{font-size:var(--ui-text-sm);color:var(--ui-color-ink-soft)}
  .nom-ipa{font-size:var(--ui-text-xs)}
  .action{text-align:end;white-space:nowrap}
  @media(max-width:700px){
    .row{grid-template-columns:1fr}
    .rules .source,.rules thead th:nth-child(5),.candidates td:nth-child(6),.candidates thead th:nth-child(6){display:none}
  }
</style>
