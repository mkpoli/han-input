<script>
  import Wiki from './Wiki.svelte'
  import { cardRoom } from '../lib/wiki.svelte.js'
  // What a character is called: its code in every method, then the sites that say more. Definitions
  // live with those sites, so the card carries one line of gloss and no entry. On the dialect page it
  // also shows the dialect list's rows for the character, since comparing them is that page's purpose.
  import { tick } from 'svelte'
  import { codesOf, deriveStructuralVariants, descriptionsOf, loadHanVariants, loadMethods, loadVariants, loadVarieties, readingsOf } from '../lib/data.js'
  import { dataUrl } from '../../src/data-url.js'
  import { readingTree } from '../lib/classification.js'
  import { linksFor } from '../lib/links.js'
  import { matchRccByCode } from '../lib/rcc.js'
  import { link, route, go, goQuery, open, goDictionaryTrace } from '../lib/route.svelte.js'
  import { put, hideSheet } from '../lib/ui.svelte.js'
  import { copy } from '../lib/clip.svelte.js'
  import { i18n, nameOf, t } from '../lib/i18n.svelte.js'
  import { FAMILIES } from '../lib/families.js'
  import SourceCode from './SourceCode.svelte'
  import ComponentRoles from './ComponentRoles.svelte'
  import EtymonLine from './EtymonLine.svelte'
  import { unicodeComposition } from '../lib/roles.js'
  import { twoPhoneticComposition } from '../lib/two-phonetics.js'
  import { curatedCardRoles } from '../lib/curated-roles.js'
  import RccTiles from './RccTiles.svelte'
  import { isHan } from '../../src/fold.js'
  import { hasLxgwSeal } from '../lib/lxgw-seal.js'
  import { isSmallSeal } from '../../src/seal-cuts.js'
  import SealCuts from './SealCuts.svelte'
  import { codePoints, isPuaChar, loadPua, loadPuaCodes, readingsOf as puaReadingsOf } from '../../src/pua.js'
  import PuaReadings from './PuaReadings.svelte'
  import { HUES } from '../lib/dialects.js'
  import CharErrata from './CharErrata.svelte'
  import CharTables from './CharTables.svelte'
  import CharTableTags from './CharTableTags.svelte'
  import { tablesOf } from '../lib/char-tables.js'
  import CardVariation from './CardVariation.svelte'
  import DialectRows from './DialectRows.svelte'
  import HunRows from './HunRows.svelte'
  import { characterVariants, mergeHanIdsVariants, mergeHanVariants, variantGroupOf } from '../../src/variants.js'
  import { pieces } from '../lib/notation.js'
  const room = $derived(cardRoom())

  const char = $derived(route.c)
  const lxgwSeal = $derived(char ? hasLxgwSeal(char) : false)
  // A member may be a jamo sequence: GB 12052 spells archaic Hangul with two or three code points.
  const cp = $derived(char ? codePoints(char) : '')
  /** @type {import('../lib/char-tables.js').CharTable[]} */
  let tableRows = $state([])
  $effect(() => {
    const shown = char
    let active = true
    tableRows = []
    if (shown) tablesOf(shown).then(found => { if (active) tableRows = found }, () => {})
    return () => { active = false }
  })
  /** @type {ReturnType<import('../../src/pua.js').Pua['of']>} */
  let puaRows = $state([])
  /** @type {import('../../src/pua.js').PuaReading[]} */
  let slotReadings = $state([])
  $effect(() => {
    const shown = char
    let active = true
    puaRows = []
    slotReadings = []
    if (!shown) return
    const run = () => {
      if (!active) return
      loadPua().then(async pua => {
        if (!active) return
        puaRows = pua.of(shown)
        // A private-use character means something in each scheme that has the slot.
        if (isPuaChar(shown)) {
          const codes = await loadPuaCodes()
          if (active) slotReadings = puaReadingsOf(pua, codes, shown)
        }
      }).catch(() => {})
    }
    if (isPuaChar(shown)) {
      run()
      return () => { active = false }
    }
    // Defer the 8 PUA mapping chunks for standard Unicode characters so they do not contend with
    // the active page's critical data fetches on initial load.
    if (typeof requestIdleCallback === 'function') {
      const idleId = requestIdleCallback(run, { timeout: 1200 })
      return () => { active = false; cancelIdleCallback(idleId) }
    }
    const timerId = setTimeout(run, 150)
    return () => { active = false; clearTimeout(timerId) }
  })
  /** @param {string} code */
  const puaText = code => String.fromCodePoint(parseInt(code.slice(2), 16))

  /** @param {MouseEvent} event @param {string} to */
  function follow(event, to) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    ;(/** @type {HTMLElement} */ (event.currentTarget)).closest('dialog')?.querySelector('button')?.focus()
    open(to)
  }
  /** @param {MouseEvent} event @param {string} targetChar */
  async function openTrace(event, targetChar) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const dialog = /** @type {HTMLElement} */ (event.currentTarget).closest('dialog')
    if (dialog) hideSheet()
    goDictionaryTrace(targetChar)
    if (dialog) {
      await tick()
      const main = /** @type {HTMLElement | null} */ (document.querySelector('main'))
      if (main) { main.tabIndex = -1; main.focus() }
    }
  }
  /** @param {MouseEvent} event @param {string} page @param {string} method */
  async function visit(event, page, method) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const dialog = /** @type {HTMLElement} */ (event.currentTarget).closest('dialog')
    if (dialog) hideSheet()
    go(page, method)
    if (dialog) {
      await tick()
      const main = /** @type {HTMLElement | null} */ (document.querySelector('main'))
      if (main) { main.tabIndex = -1; main.focus() }
    }
  }
  /** @param {MouseEvent} event @param {string} targetChar */
  async function openVariation(event, targetChar) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const dialog = /** @type {HTMLElement} */ (event.currentTarget).closest('dialog')
    if (dialog) hideSheet()
    if (route.page !== 'variation' || route.q !== targetChar) goQuery('variation', targetChar)
    if (dialog) {
      await tick()
      const main = /** @type {HTMLElement | null} */ (document.querySelector('main'))
      if (main) { main.tabIndex = -1; main.focus() }
    }
  }
  /** @type {Map<string, string[]>} */
  let codes = $state(new Map())
  /** @type {import('../lib/data.js').Method[]} */
  let methods = $state([])

  /** @type {import('../lib/data.js').Variety[]} */
  let varieties = $state([])
  /** @type {{ n: number, forms: string[] }[]} */
  let readings = $state([])
  /** @type {import('../lib/data.js').Description[]} */
  let writings = $state([])
  /** @type {import('../../src/variants.js').CharacterVariant[]} */
  let variants = $state([])
  /** @type {import('../../src/variants.js').IdsVariant[]} */
  let idsVariants = $state([])
  /** @type {import('han-variants/derive').DerivedVariant[]} */
  let derivedVariants = $state([])
  /** @type {import('../lib/notation.js').Components} */
  let components = $state({ numbers: {}, entities: {} })
  /** @type {import('../lib/rcc.js').RccMatch[]} */
  let rccMatches = $state([])
  let filter = $state('')
  /** Paths of dialect-reading `<details>` branches expanded by the reader; closed branches stay unmounted. */
  let openBranches = $state(/** @type {Set<string>} */ (new Set()))
  /** @typedef {{ char: string, cp: string, relation: string, sources: string[], note?: string, x: number, y: number, above: boolean }} VariantTip */
  /** @type {VariantTip | null} */
  let variantTip = $state(null)
  function hideVariantTip() {
    variantTip = null
  }
  /** @param {PointerEvent | FocusEvent} event @param {import('../../src/variants.js').CharacterVariant} row @param {string} relation @param {string[]} sources */
  function showVariantTip(event, row, relation, sources) {
    if (typeof matchMedia !== 'function' || !matchMedia('(hover: hover)').matches) return
    const target = /** @type {HTMLElement} */ (event.currentTarget)
    const rect = target.getBoundingClientRect()
    const width = Math.min(320, innerWidth - 16)
    const x = Math.max(8, Math.min(innerWidth - width - 8, rect.left + rect.width / 2 - width / 2))
    const above = rect.bottom + 180 > innerHeight
    variantTip = { char: row.char, cp: codePoints(row.char), relation, sources, note: row.note, x, y: above ? rect.top - 8 : rect.bottom + 8, above }
  }

  /** @param {string} path @param {boolean} isOpen */
  function setBranchOpen(path, isOpen) {
    if (needle !== '') return
    if (isOpen === openBranches.has(path)) return
    const next = new Set(openBranches)
    if (isOpen) next.add(path)
    else next.delete(path)
    openBranches = next
  }

  loadMethods().then(list => { methods = list })
  // The card is empty on most page loads, and the variety list is a megabyte; it waits for a
  // character to open.
  fetch(dataUrl('ids-components.json'), /** @type {RequestInit} */ ({ priority: 'low' }))
    .then(response => response.ok ? response.json() : { numbers: {}, entities: {} })
    .then(doc => { components = doc }).catch(() => {})
  $effect(() => {
    const at = char
    openBranches = new Set()
    codes = new Map()
    writings = []
    variants = []
    idsVariants = []
    derivedVariants = []
    readings = []
    if (!at) return
    loadVarieties('low').then(list => { if (at === char) varieties = list })
    codesOf(at).then(found => { if (at === char) codes = found })
    readingsOf(at).then(found => { if (at === char) readings = found })
    const writingsReq = descriptionsOf(at).then(found => {
      if (at === char) writings = found
      return found
    }).catch(() => [])
    const hanLinksReq = loadHanVariants(at)
    hanLinksReq.then(hanLinks => {
      if (at === char) idsVariants = mergeHanIdsVariants(hanLinks)
    }).catch(() => {})
    Promise.all([loadVariants('low').catch(() => ({ sources: [], component: {}, character: {} })), hanLinksReq]).then(([found, hanLinks]) => {
      if (at === char) variants = mergeHanVariants(characterVariants(at, found), hanLinks)
    }).catch(() => {})
    Promise.all([writingsReq, hanLinksReq]).then(([found, hanLinks]) => {
      if (at !== char || !found.length) return
      const attestedIds = hanLinks.filter(link => link.kind === 'ids').map(link => link.target)
      return deriveStructuralVariants(found.map(row => row.notation), 12, attestedIds).then(derived => {
        if (at === char) derivedVariants = derived
      })
    }).catch(() => {})
  })
  $effect(() => {
    const at = char
    const code = cp
    rccMatches = []
    if (!at || !isHan(at) || !/^U\+[0-9A-F]{4,6}$/i.test(code)) return
    let active = true
    const controller = new AbortController()
    matchRccByCode(code, { signal: controller.signal }).then(found => { if (active) rccMatches = found })
    return () => { active = false; controller.abort() }
  })

  const needle = $derived(filter.trim().toLowerCase())
  const tree = $derived(readingTree(varieties, readings, needle, t('card.unclassed')))

  /** A mark's hover text, from the message it names. @param {import('../lib/notation.js').Piece} piece */
  const titleOf = piece => {
    if (!piece.title) return undefined
    const params = piece.title[1]
    switch (piece.title[0]) {
      case 'card.number': return t('card.number', params)
      case 'card.numberUnknown': return t('card.numberUnknown', params)
      case 'card.unnamed': return t('card.unnamed', params)
      case 'card.entity': return t('card.entity', params)
      case 'card.entityNumber': return t('card.entityNumber', params)
      default: return undefined
    }
  }

  const composition = $derived((char ? twoPhoneticComposition(char) : undefined) ?? unicodeComposition((char ? curatedCardRoles(char) : undefined) ?? codes.get(':roles') ?? []))
  const gloss = $derived(codes.get(':gloss')?.join(' ') ?? '')
  const VARIANT_RELATION_ORDER = ['allograph', 'variant', 'borrowed', 'substitute', 'abbreviation', 'semantic', 'seal', 'compatibility']
  const variantGroups = $derived.by(() => {
    /** @type {{ relation: string, rows: import('../../src/variants.js').CharacterVariant[] }[]} */
    const groups = []
    /** @type {Map<string, { relation: string, rows: import('../../src/variants.js').CharacterVariant[] }>} */
    const byRelation = new Map()
    for (const row of variants) {
      const relation = variantGroupOf(row.relation)
      let group = byRelation.get(relation)
      if (!group) {
        group = { relation, rows: [] }
        byRelation.set(relation, group)
        groups.push(group)
      }
      group.rows.push(row)
    }
    return groups.sort((a, b) => {
      const at = VARIANT_RELATION_ORDER.indexOf(a.relation)
      const bt = VARIANT_RELATION_ORDER.indexOf(b.relation)
      return (at === -1 ? VARIANT_RELATION_ORDER.length : at) - (bt === -1 ? VARIANT_RELATION_ORDER.length : bt)
    })
  })
  const families = $derived(FAMILIES.map(family => ({
    family,
    rows: methods.filter(method => method.family === family && codes.has(method.id)).map(method => ({ method, codes: codes.get(method.id) ?? [] })),
  })).filter(group => group.rows.length))
  const wikiFields = $derived.by(() => {
    /** @type {[string,string][]} */
    const fields = []
    if (gloss) fields.push([t('hun.gloss'),gloss])
    for (const row of writings) fields.push([t('card.writing'), row.notation])
    for (const row of variants) fields.push([t('variant.relation.' + row.relation), row.char])
    for (const group of families) {
      for (const row of group.rows) fields.push([nameOf(row.method.names), row.codes.join(' · ')])
    }
    const names = new Map(varieties.map(v => [v.n, v.name]))
    for (const row of readings) fields.push([names.get(row.n) || String(row.n), row.forms.join(' · ')])
    return fields
  })
</script>

<svelte:window onscroll={hideVariantTip} onresize={hideVariantTip} />

{#snippet draw(/** @type {import('../lib/notation.js').Piece[]} */ list)}
  {#each list as piece}
    {#if piece.children}
      <span class="mark" title={titleOf(piece)}>{@render draw(piece.children)}</span>
    {:else if piece.kind === 'plain'}
      {piece.text}
    {:else}
      <span class="mark" class:pua={piece.pua} title={titleOf(piece)}>{piece.text}</span>
    {/if}
  {/each}
{/snippet}

{#if !char}
  <div class="blank">
    <p class="blank-glyph ui-script" aria-hidden="true">字</p>
    <p>{t('card.blank')}</p>
  </div>
{:else}
  <article class="record">
    <header class="head" class:dual={lxgwSeal}>
      {#if lxgwSeal}
        <div class="specimens">
          <figure class="specimen">
            <div class="glyph ui-script" lang="und-Hani">{char}</div>
            <figcaption class="face-name">Sealie</figcaption>
          </figure>
          <figure class="specimen">
            <div class="glyph lxgw-seal" lang="und-Hani">{char}</div>
            <figcaption class="face-name">{t('card.face.lxgwSeal')}</figcaption>
          </figure>
        </div>
      {:else}
        <div class="glyph ui-script" lang="und-Hani">{char}</div>
      {/if}
      <div class="facts">
        <button class="cp ui-mono" type="button" title={t('card.copyCodePoint')} onclick={() => copy(cp)}>{cp}</button>
        {#if gloss && route.page !== 'hun'}<p class="gloss">{gloss}</p>{/if}
        <div class="acts">
          <button class="ui-button" data-variant="primary" data-size="sm" type="button" onclick={() => put(char)}>{t('card.add')}</button>
          <button class="ui-button" data-size="sm" type="button" onclick={() => copy(char)}>{t('common.copy')}</button>
        </div>
      </div>
    </header>
    <CharTableTags rows={tableRows} />
    {#if isHan(char)}<EtymonLine {char} onpick={follow} />{/if}
    {#if composition}<ComponentRoles {composition} {char} {methods} onmethod={(event,id) => visit(event, 'm', id)} />{/if}
    {#if room}<Wiki {room} title={char} fields={wikiFields} />{/if}

    {#if route.page === 'dialects' || Object.hasOwn(HUES,route.set)}<DialectRows entryKey={char} />{/if}
    {#if route.page === 'hun'}
      <HunRows {char} />
      {#key char}
        <details class="supplement">
          <summary class="ui-label">{t('card.more')}</summary>
          <div>
            {#if gloss}<p class="gloss">{gloss}</p>{/if}
            {@render supplement()}
          </div>
        </details>
      {/key}
    {:else}
      {@render supplement()}
    {/if}
  </article>
{/if}

{#snippet supplement()}
    {#if isSmallSeal(char)}<SealCuts {char} />{/if}

    {#if slotReadings.length}
      <section class="family">
        <h3 class="ui-label">{t('pua.readings')} <span class="ui-count">{slotReadings.length}</span></h3>
        <PuaReadings readings={slotReadings} label={t('pua.readings')} />
      </section>
    {/if}

    {#if puaRows.length}
      <section class="family">
        <h3 class="ui-label">{t('pua.title')} <span class="ui-count">{puaRows.length}</span></h3>
        <dl class="pua">
          {#each puaRows as row (row.code + row.char + row.relation)}
            <div class="row">
              <dt class="ui-mono"><a class="code" href={`/convert?q=${encodeURIComponent(puaText(row.code))}&s=${row.source}`}>{row.code}</a></dt>
              <dd>
                {#if row.relation === 'own'}
                  {row.char}
                {:else}
                  <a href={link(route.page, { method: route.method, c: row.char })} lang="und-Hani" onclick={event => follow(event, row.char)}>{row.char}</a> · {t(`pua.relation.${row.relation}`)}
                {/if}
                <span class="tags"><span class="tag">{t(`pua.source.${row.source}`)}</span>{#if row.relationSource}<span class="tag">{t(`pua.source.${row.relationSource}`)}</span>{/if}</span>
              </dd>
            </div>
          {/each}
        </dl>
      </section>
    {/if}

    <CharErrata {char} onfollow={follow} />

    {#if variants.length || idsVariants.length}
      <section class="family">
        <h3 class="ui-label">{t('card.variants')} <span class="ui-count">{variants.length + idsVariants.length}</span></h3>
        {#if variants.length}
          {#each variantGroups as group (group.relation)}
            <div class="variant-group">
              <h4 class="variant-group-label">{t(`variant.relation.${group.relation}`)}</h4>
              <div class="variant-glyphs">
                {#each group.rows as row (row.char + row.relation)}
                  {@const relation = t(`variant.relation.${row.relation}`)}
                  {@const sources = (row.sources ?? [row.source]).map(src => t(`variant.source.${src}`))}
                  {@const pua = isPuaChar(row.char)}
                  <a class="variant-char" class:variant-char-pua={pua} href={link(route.page, { method: route.method, c: row.char })}
                    onpointerenter={event => showVariantTip(event, row, relation, sources)}
                    onpointerleave={hideVariantTip}
                    onfocus={event => showVariantTip(event, row, relation, sources)}
                    onblur={hideVariantTip}
                    onclick={event => { hideVariantTip(); follow(event, row.char) }}>
                    {#if pua}
                      <span class="variant-char-code" aria-hidden="true">{codePoints(row.char)}</span>
                    {:else}
                      <span lang="und-Hani">{row.char}</span>
                    {/if}
                    <span class="ui-visually-hidden"> · {[codePoints(row.char), relation, ...sources, row.note].filter(Boolean).join(' · ')}</span>
                  </a>
                {/each}
              </div>
            </div>
          {/each}
          {#if variantTip}
            <div class="variant-tip" class:variant-tip-above={variantTip.above} aria-hidden="true"
              style:--tip-x={`${variantTip.x}px`} style:--tip-y={`${variantTip.y}px`}>
              <div class="variant-tip-head">
                {#if isPuaChar(variantTip.char)}
                  <span class="variant-tip-code ui-mono">{variantTip.cp}</span>
                {:else}
                  <span class="variant-tip-glyph" lang="und-Hani">{variantTip.char}</span>
                  <span class="ui-mono">{variantTip.cp}</span>
                {/if}
              </div>
              <div class="variant-tip-relation">{variantTip.relation}</div>
              <div class="variant-tip-source"><span class="variant-tip-label">{t('method.source')}</span> {variantTip.sources.join(' · ')}</div>
              {#if variantTip.note}<div class="variant-tip-note">{variantTip.note}</div>{/if}
            </div>
          {/if}
          <details class="variant-sources">
            <summary>{t('method.source')}</summary>
            <dl class="variant-source-list">
              {#each variants as row (row.char + row.relation)}
                <div class="row">
                  {#if isPuaChar(row.char)}
                    <dt class="ui-mono">{codePoints(row.char)}</dt>
                  {:else}
                    <dt lang="und-Hani">{row.char}</dt>
                  {/if}
                  <dd>{t(`variant.relation.${row.relation}`)} · {(row.sources ?? [row.source]).map(src => t(`variant.source.${src}`)).join(' · ')}{#if row.note} · {row.note}{/if}</dd>
                </div>
              {/each}
            </dl>
          </details>
        {/if}
        {#if idsVariants.length}
          <details class="derived-writing">
            <summary class="ui-label">{t('card.idsVariants')} <span class="ui-count">{idsVariants.length}</span></summary>
            <dl class="writing">
              {#each idsVariants as row (row.ids)}
                <div class="row" title={row.note || undefined}>
                  <dt class="seq" lang="und-Hani">{@render draw(pieces(row.ids, components))}</dt>
                  <dd><span class="tags">{#each row.sources as src (src)}<span class="tag">{t(`variant.source.${src}`)}</span>{/each}</span></dd>
                </div>
              {/each}
            </dl>
          </details>
        {/if}
      </section>
    {/if}

    {#if isHan(char)}<CardVariation {char} onvisit={event => openVariation(event, char)} />{/if}

    {#if writings.length}
      <section class="family">
        <h3 class="ui-label">{t('card.writing')} <span class="ui-count">{writings.length}</span></h3>
        <dl class="writing">
          {#each writings as row (row.notation + row.regions)}
            <div class="row">
              <dt class="seq" lang="und-Hani">{@render draw(pieces(row.notation, components))}</dt>
              <dd>
                {#if row.regions}<span class="regions" title={t('card.regions', { regions: row.regions })}>{row.regions}</span>{/if}
                <span class="tags">{#each row.sources as source (source)}<span class="tag">{t(`ids.source.${source}`)}</span>{/each}</span>
              </dd>
            </div>
          {/each}
        </dl>
        {#if derivedVariants.length}
          <details class="derived-writing">
            <summary class="ui-label">{t('card.derivedVariants')} <span class="ui-count">{derivedVariants.length}</span></summary>
            <dl class="writing">
              {#each derivedVariants as row (row.ids)}
                <div class="row">
                  <dt class="seq" lang="und-Hani">{@render draw(pieces(row.ids, components))}</dt>
                  <dd><span class="tag derived-rule" title={`${row.from} → ${row.to} (${row.count})`}>{row.from}→{row.to}</span></dd>
                </div>
              {/each}
            </dl>
          </details>
        {/if}
      </section>
    {/if}

    {#if rccMatches.length}
      <section class="family">
        <h3 class="ui-label">{t('rcc.name')} <span class="ui-count">{rccMatches.length}</span></h3>
        <RccTiles items={rccMatches} compact />
      </section>
    {/if}

    <section class="more">
      {#if route.page !== 'hun'}<h3 class="ui-label">{t('card.more')}</h3>{/if}
      <div class="links">
        {#if isHan(char)}
          <a href={link('dictionaries', { q: char, c: char })} onclick={event => openTrace(event, char)}>{t('dictionaries.traceLink')}</a>
        {/if}
        {#each linksFor(char) as site (site.key)}
          <a href={site.url(char, i18n.locale)} target="_blank" rel="noopener noreferrer" class:first={site.key === 'zitools'}>{site.key === 'rare' ? t('rcc.name') : site.name}</a>
        {/each}
      </div>
    </section>

    {#if readings.length}
      <section class="family">
        <h3 class="ui-label">{t('card.readings', { count: readings.length })}</h3>
        <input class="ui-input" type="search" bind:value={filter} placeholder={t('card.readingsFilter')} aria-label={t('card.readingsFilter')}>
        {#snippet branch(/** @type {import('../lib/classification.js').ReadingNode} */ node)}
          {@const expanded = needle !== '' || openBranches.has(node.path)}
          <details
            class="branch"
            open={expanded}
            ontoggle={event => setBranchOpen(node.path, /** @type {HTMLDetailsElement} */ (event.currentTarget).open)}
          >
            <summary><span>{node.name}</span> <span class="ui-count">{node.count}</span></summary>
            {#if expanded}
              {#if node.rows.length}
                <dl class="rows">
                  {#each node.rows as row (row.n)}
                    <div class="row">
                      <dt><a href={link('v', { method: String(row.n), c: char })} onclick={event => visit(event, 'v', String(row.n))}>{row.name}</a></dt>
                      <dd class="ui-mono">{row.forms.join(' · ')}</dd>
                    </div>
                  {/each}
                </dl>
              {/if}
              {#each node.children as child (child.path)}
                {@render branch(child)}
              {/each}
            {/if}
          </details>
        {/snippet}
        {#each tree as node (node.path)}
          {@render branch(node)}
        {/each}
      </section>
    {/if}

    {#each families as group (group.family)}
      <section class="family">
        <h3 class="ui-label">{t(`family.${group.family}`)}</h3>
        <dl>
          {#each group.rows as row (row.method.id)}
            <div class="row">
              <dt><a href={link('m', { method: row.method.id, c: char })} onclick={event => visit(event, 'm', row.method.id)}>{nameOf(row.method.names)}</a></dt>
              <dd class="ui-mono">
                {#if row.method.id === 'irg-g'}
                  {#each row.codes as code, i (code)}
                    {#if i}<span class="sep" aria-hidden="true"> · </span>{/if}
                    <SourceCode {code} />
                  {/each}
                {:else}
                  {row.codes.join(' · ')}
                {/if}
              </dd>
            </div>
          {/each}
        </dl>
      </section>
    {/each}

    <CharTables {char} rows={tableRows} />
{/snippet}

<style>
  .supplement summary{cursor:pointer}
  .supplement>div{display:grid;gap:var(--ui-space-xl);margin-block-start:var(--ui-space-md)}
  .blank{display:grid;gap:var(--ui-space-sm);padding:var(--ui-space-4xl) var(--ui-space-2xl);text-align:center;color:var(--ui-color-ink-soft)}
  .blank-glyph{font-size:72px;line-height:1;color:var(--ui-color-border-strong)}
  .record{display:grid;gap:var(--ui-space-xl);padding:var(--ui-space-xl)}
  .head{display:flex;gap:var(--ui-space-lg);align-items:center}
  .head.dual{display:grid;gap:var(--ui-space-md)}
  .specimens{display:flex;gap:var(--ui-space-sm);flex-wrap:wrap}
  .specimen{display:grid;gap:4px;margin:0;justify-items:center}
  .face-name{font-size:var(--ui-text-2xs);color:var(--ui-color-ink-muted);line-height:1.2}
  .glyph{flex:none;inline-size:112px;block-size:112px;display:grid;place-items:center;font-size:84px;line-height:1;background:var(--ui-color-canvas);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-md)}
  .lxgw-seal{font-family:'LXGW Seal',var(--ui-font-script);font-weight:400}
  .facts{display:grid;gap:var(--ui-space-xs);min-inline-size:0}
  .cp{justify-self:start;padding:0;border:0;background:none;color:var(--ui-color-ink-soft);cursor:pointer;font-size:var(--ui-text-sm)}
  .gloss{font-size:var(--ui-text-sm);line-height:var(--ui-leading-normal,1.5);color:var(--ui-color-ink)}
  .acts{display:flex;gap:var(--ui-space-2xs);flex-wrap:wrap}
  .more,.family{display:grid;gap:var(--ui-space-xs)}
  .links{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .links a{padding:2px var(--ui-space-sm);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);font-size:var(--ui-text-xs);color:var(--ui-color-ink);text-decoration:none;white-space:nowrap}
  .links a:hover{background:var(--ui-color-surface-hover)}
  .links a.first{background:var(--ui-color-accent);border-color:var(--ui-color-accent);color:var(--ui-color-on-accent)}
  .branch summary{cursor:pointer;padding-block:3px;font-size:var(--ui-text-sm);border-bottom:1px solid var(--ui-color-border)}
  .branch .branch{margin-inline-start:var(--ui-space-sm);padding-inline-start:var(--ui-space-2xs);border-inline-start:1px solid var(--ui-color-border)}
  .rows{margin-inline-start:var(--ui-space-sm)}
  dl{display:grid;margin:0}
  .row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:var(--ui-space-sm);padding-block:3px;border-bottom:1px solid var(--ui-color-border)}
  dt{font-size:var(--ui-text-xs);min-inline-size:0}
  dt a{color:var(--ui-color-ink-soft);text-decoration:none}
  dt a:hover{color:var(--ui-color-ink);text-decoration:underline}
  dd{margin:0;font-size:var(--ui-text-xs);overflow-wrap:anywhere;font-family:'Han Ext',var(--ui-font-mono),var(--ui-font-sans),'Jigmo'}
  .pua .row{grid-template-columns:max-content minmax(0,1fr);gap:var(--ui-space-sm)}
  .writing .row{grid-template-columns:max-content minmax(0,1fr);gap:var(--ui-space-sm);align-items:baseline}
  .variant-group{display:grid;gap:2px}
  .variant-group+.variant-group{margin-block-start:var(--ui-space-sm)}
  .variant-group-label{font-size:var(--ui-text-xs);font-weight:var(--ui-weight-semibold);line-height:1.4;color:var(--ui-color-ink-soft)}
  .variant-glyphs{display:flex;flex-wrap:wrap;gap:0 2px}
  .variant-char{display:grid;place-items:center;min-inline-size:34px;block-size:38px;padding:0 2px;border-radius:var(--ui-radius-sm);color:var(--ui-color-ink);font-family:var(--ui-font-script);font-size:27px;line-height:1;text-decoration:none}
  .variant-char:hover{background:var(--ui-color-accent-soft);color:var(--ui-color-accent-ink)}
  .variant-char-pua{padding-inline:4px;font-family:var(--ui-font-mono);font-size:var(--ui-text-2xs);letter-spacing:-.02em}
  .variant-sources{font-size:var(--ui-text-xs);color:var(--ui-color-ink-muted)}
  .variant-sources summary{cursor:pointer;inline-size:max-content}
  .variant-tip{position:fixed;inset-block-start:var(--tip-y);inset-inline-start:var(--tip-x);z-index:var(--ui-z-hint);display:grid;gap:2px;inline-size:max-content;max-inline-size:min(320px,calc(100vw - 16px));padding:var(--ui-space-sm) var(--ui-space-md);border:1px solid var(--ui-color-border-strong);border-radius:var(--ui-radius-md);background:var(--ui-color-surface);color:var(--ui-color-ink);box-shadow:var(--ui-shadow-2);font-size:var(--ui-text-xs);line-height:1.45;pointer-events:none}
  .variant-tip.variant-tip-above{transform:translateY(-100%)}
  .variant-tip-head{display:flex;align-items:baseline;gap:var(--ui-space-sm)}
  .variant-tip-glyph{font-family:var(--ui-font-script);font-size:24px;line-height:1.1}
  .variant-tip-code{font-size:var(--ui-text-sm);font-weight:var(--ui-weight-semibold)}
  .variant-tip-relation{font-weight:var(--ui-weight-semibold);color:var(--ui-color-ink-soft)}
  .variant-tip-source,.variant-tip-note{overflow-wrap:anywhere;color:var(--ui-color-ink-soft)}
  .variant-tip-label{font-size:var(--ui-text-2xs);letter-spacing:var(--ui-tracking-caps);text-transform:uppercase;color:var(--ui-color-ink-muted)}
  .variant-source-list{margin-block-start:var(--ui-space-2xs)}
  .variant-source-list .row{grid-template-columns:max-content minmax(0,1fr);gap:var(--ui-space-sm);padding-block:3px;font-size:var(--ui-text-2xs)}
  .variant-source-list dt{font-family:var(--ui-font-script);font-size:var(--ui-text-sm);color:var(--ui-color-ink)}
  .variant-source-list dt.ui-mono{font-family:var(--ui-font-mono);font-size:var(--ui-text-2xs)}
  .variant-source-list dd{font-size:var(--ui-text-2xs);color:var(--ui-color-ink-muted);font-family:var(--ui-font-sans)}
  .writing .seq{font-size:18px;line-height:1.3;overflow-wrap:anywhere;font-family:var(--ui-font-script)}
  .writing .mark{text-decoration:underline dotted;text-underline-offset:2px;text-decoration-color:var(--ui-color-accent);color:var(--ui-color-accent);cursor:help}
  .writing .pua{font-family:'IDS Numbered','Han Ext',serif}
  .derived-writing{margin-top:var(--ui-space-xs)}
  .derived-writing summary{cursor:pointer;list-style:none}
  .derived-writing summary::-webkit-details-marker{display:none}
  .derived-writing summary::before{content:'▸ ';font-size:11px;color:var(--ui-color-ink-soft)}
  .derived-writing[open] summary::before{content:'▾ '}
  .derived-writing .writing{margin-top:var(--ui-space-xs)}
  .derived-rule{border-style:dashed}
  .regions{margin-inline-end:4px;padding:0 4px;border-radius:2px;font-size:10px;letter-spacing:.08em;color:var(--ui-color-ink-soft);background:var(--ui-color-canvas);cursor:help}
  .code{color:inherit;text-decoration:none}
  .code:hover{text-decoration:underline}
  .tags{display:inline-flex;flex-wrap:wrap;gap:3px;margin-inline-start:6px;vertical-align:1px}
  .tag{padding:0 4px;border:1px solid var(--ui-color-border);border-radius:2px;font-size:10px;line-height:15px;color:var(--ui-color-ink-soft);white-space:nowrap}
</style>
