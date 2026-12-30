<script>
  import { dialect, dialectView, startDialects, editUsage } from '../lib/dialects.svelte.js'
  import { dialectRoom, inDialectSet } from '../lib/wiki.svelte.js'
  import { dialectKey } from '../../src/wiki.js'
  import DialectEditor from '../ui/DialectEditor.svelte'
  import Wiki from '../ui/Wiki.svelte'
  // Find: one box for whatever the reader has. A clue is tried as a code in every method at once and
  // as a word of meaning. Several clues, split by spaces, leave the characters that fit them all.
  import { tick, untrack } from 'svelte'
  import { route, setQuery, setCharset, setLevel, setPage, pageHref, link, go } from '../lib/route.svelte.js'
  import { loadCharsets, loadCharset, loadCharsetCodes, levelMembers, loadRecords, filterAnswer, compareCodes, isPrivateUse } from '../lib/charsets.js'
  import { answer, answerChars, answerProgressive, groupHits, holdingRun, initialAnswer, intersect, partLevels, partRun, readQuery, recombineClue, tallyReadings } from '../lib/search.js'
  import { loadMethods, loadRoleRows, nestedPart } from '../lib/data.js'
  import { loadGlyphs } from '../lib/fonts.js'
  import { isHan } from '../../src/fold.js'
  import { isPuaChar } from '../../src/pua.js'
  import { NOTATIONS, convertArithmetic } from '../../src/arithmetic.js'
  import { autofocus, showRecord, choose, showDialect, ui } from '../lib/ui.svelte.js'
  import { i18n, nameOf, t } from '../lib/i18n.svelte.js'
  import { parseRccCode, formatRccCode, isIdsSequence, matchRccByIdsList, rccSearchUrl } from '../lib/rcc.js'
  import { RCC_CHARSET_ID, getCachedRccDataset, loadRccDataset, mapCharsetRccOverlap, rccEntryToProposal, withRccCharset } from '../lib/rcc-data.js'
  import { loadGlyphIdsTable } from '../lib/glyph-ids.js'
  import Tiles from '../ui/Tiles.svelte'
  import Pager from '../ui/Pager.svelte'
  import PaginatedTiles from '../ui/PaginatedTiles.svelte'
  import MethodGroups from '../ui/MethodGroups.svelte'
  import CharsetFilter from '../ui/CharsetFilter.svelte'
  import ProposalRecords from '../ui/ProposalRecords.svelte'
  import PuaReadings from '../ui/PuaReadings.svelte'
  import RecordTiles from '../ui/RecordTiles.svelte'
  import { roleCandidates } from '../lib/role-find.js'
  import { splitRoleQuery, roleSearch, unicodeCandidates } from '../lib/roles.js'
  import { followRules, hierarchyRules } from '../lib/merge-rules.svelte.js'
  import ComponentSeries from '../ui/ComponentSeries.svelte'
  import RccTiles from '../ui/RccTiles.svelte'
  import SearchSkeleton from '../ui/SearchSkeleton.svelte'
  import { findRecords } from '../lib/records.js'

  const EXAMPLES = ['ユタヘヘミ', 'jnd', 'luong', '端一東平', '30407', 'tsɿ', '氵 12畫', '口匕', 'river ジ', 'chữ', 'a-1', 'a672', 'U+5B57', '氵+青', '日*月', '⿱⿰木木⬚']
  // A browsed set and the common-results grid turn 240 characters at a time; other grids use 96.
  const GRID_LIMIT = 240

  /** @param {MouseEvent} event */
  function openSeries(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    ui.record = null
    ui.dialect = ''
    route.c = ''
    go('series')
  }

  const query = $derived(route.q)
  // The IDS editor opens with a description already in the box, and stays as the reader leaves it.
  let composing = $state(isIdsSequence(route.q.trim()))
  const roleClues = $derived(splitRoleQuery(query))
  const roleExamples = $derived([roleSearch('phonetic','也',i18n.locale), roleSearch('semantic','魚',i18n.locale), roleSearch('symbol','𠃑',i18n.locale)])
  let roleEntries = $state.raw(/** @type {import('../lib/roles.js').Entry[]} */ ([]))
  let evidence = $state(/** @type {import('../lib/roles.js').Evidence} */ ('all'))
  const inDialect = $derived(inDialectSet())
  const uses = $derived(inDialect ? dialectView() : null)
  $effect(() => {
    if (!inDialect) return
    void startDialects()
    const disconnect = dialectRoom().connect()
    return () => { disconnect(); dialect.editor = null }
  })
  // A new definition or a post leaves membership unchanged. Only restart
  // the search when a character or IDS enters or leaves this set.
  const members = $derived(uses?.entries.filter(entry => entry.sets.includes(route.set)).map(entry => entry.key).join('\n'))
  /** @param {string} key */
  function savedUsage(key) {
    if (isHan(key)) choose(key)
    else showDialect(key)
  }

  /** @type {import('../lib/search.js').Answer[]} */
  let answers = $state([])
  /** @type {string[]} */
  let common = $state([])
  /** @type {import('../lib/records.js').RecordEntry[]} */
  let recordHits = $state([])
  /** @type {string[]} */
  let browsed = $state([])
  /** @type {Map<string, string>} */
  let codes = $state(new Map())
  /** @type {'all' | 'encoded' | 'unencoded'} */
  let show = $state('all')
  let hanOnly = $state(false)
  let byCode = $state(false)
  let rccOnly = $state(false)
  let records = $state(/** @type {import('../lib/charsets.js').ProposalRecords | null} */ (null))
  /** @type {import('../lib/charsets.js').Charset[]} */
  let charsets = $state([])
  /** @type {import('../lib/rcc-data.js').RccDataset | null} */
  let rccDataset = $state(getCachedRccDataset())
  let glyphIdsTable = $state(/** @type {Map<string, import('../lib/glyph-ids.js').GlyphIds> | undefined} */ (undefined))
  const allCharsets = $derived(withRccCharset(charsets, rccDataset))
  const chosen = $derived(allCharsets.find(set => set.id === route.set))
  let busy = $state(false)
  let loadingMore = $state(false)
  let liveStatus = $state('')
  let lastStatusMessage = ''
  let failed = $state(false)
  let incomplete = $state('')
  let catalogueFailed = $state(false)
  let retry = $state(0)
  /** @type {Map<string, import('../lib/data.js').Method>} */
  let methods = $state(new Map())
  let turning = $state(false)
  /** @type {HTMLElement | null} */
  let browseTop = $state(null)
  const rccOverlap = $derived(mapCharsetRccOverlap(rccDataset, {
    setId: route.set,
    members: browsed,
    codes,
    records: records?.records ?? [],
    glyphIdsTable,
  }))
  /** @param {string[]} list @param {Map<string, string>} codeOf @param {'all' | 'encoded' | 'unencoded'} mode @param {boolean} sorted @param {boolean} hanOnly @param {boolean} onlyRcc @param {Map<string, import('../lib/rcc-data.js').RccEntry[]>} rccMap */
  function arrange(list, codeOf, mode, sorted, hanOnly, onlyRcc, rccMap) {
    let out = mode === 'all' ? list : list.filter(char => mode === 'unencoded' ? isPrivateUse(char) : !isPrivateUse(char))
    // A private-use slot is a Han record without a scalar, so it stays in the Han view.
    if (hanOnly) out = out.filter(char => isHan(char) || isPrivateUse(char))
    if (onlyRcc) out = out.filter(char => rccMap.has(char))
    if (sorted) {
      out = [...out].sort((a, b) => {
        const left = codeOf.get(a)
        const right = codeOf.get(b)
        if (left && right) return compareCodes(left, right)
        if (left) return -1
        if (right) return 1
        return (a.codePointAt(0) ?? 0) - (b.codePointAt(0) ?? 0)
      })
    }
    return out
  }
  const arranged = $derived(arrange(browsed, codes, show, byCode && codes.size > 0, hanOnly, rccOnly, rccOverlap.byChar))
  const longCodes = $derived([...codes.values()].some(code => code.length > 7))
  const pages = $derived(Math.max(1, Math.ceil(arranged.length / GRID_LIMIT)))
  const page = $derived(Math.min(pages - 1, Math.max(0, route.p - 1)))
  const pageChars = $derived(arranged.slice(page * GRID_LIMIT, (page + 1) * GRID_LIMIT))

  loadMethods().then(list => { methods = new Map(list.map(method => [method.id, method])) }).catch(() => {})

  $effect(() => {
    retry
    let active = true
    catalogueFailed = false
    loadCharsets().then(list => { if (active) charsets = list }).catch(() => { if (active) catalogueFailed = true })
    return () => { active = false }
  })

  $effect(() => {
    void route.set
    rccOnly = false
  })

  $effect(() => {
    const selected = route.set
    if (!selected || selected === RCC_CHARSET_ID || query.trim()) return
    let active = true
    loadRccDataset().then(ds => { if (active) rccDataset = ds }).catch(() => {})
    return () => { active = false }
  })

  $effect(() => {
    if (!records || route.set === RCC_CHARSET_ID || glyphIdsTable) return
    let active = true
    loadGlyphIdsTable().then(table => { if (active && table) glyphIdsTable = table }).catch(() => {})
    return () => { active = false }
  })

  $effect(() => {
    if (busy || loadingMore) {
      const message = t('charset.loading')
      const next = message === lastStatusMessage ? `${message}\u00A0` : message
      lastStatusMessage = next
      liveStatus = next
    } else {
      liveStatus = ''
    }
  })

  $effect(() => roleClues ? followRules() : undefined)
  $effect(() => {
    const components = roleClues
    const clues = components ? [] : readQuery(query)
    const live = members?.split('\n').filter(Boolean)
    const selected = route.set
    const level = route.level
    retry
    let active = true
    answers = []
    common = []
    recordHits = []
    browsed = []
    codes = new Map()
    records = null
    failed = false
    incomplete = ''
    loadingMore = false
    // Paint synchronous single-clue character results on the very first frame without waiting for network fetches.
    const immediate = !components && !selected && clues.length === 1 ? initialAnswer(clues[0]) : null
    if (immediate) {
      within = null
      answers = [immediate]
      common = answerChars(immediate)
      busy = false
      loadingMore = true
    } else {
      busy = Boolean(components || selected || clues.length)
    }
    // Readers' links decide which characters a phonetic has, and may load after the first search.
    if (components) void hierarchyRules()
    ;(async () => {
      try {
        let entry = null
        if (selected) {
          const catalogue = await loadCharsets()
          if (!active) return
          charsets = catalogue
          catalogueFailed = false
          if (selected === RCC_CHARSET_ID) {
            const ds = await loadRccDataset()
            if (!active) return
            rccDataset = ds
            entry = withRccCharset(catalogue, ds).find(set => set.id === RCC_CHARSET_ID) ?? null
          } else {
            entry = catalogue.find(set => set.id === selected) ?? null
          }
          if (!entry) throw new Error('Unknown character set')
        }
        if (components) {
          // A level holds encoded members only, so it takes the place of the whole set, records included.
          const part = !live && Boolean(selected && entry?.levels?.[level - 1])
          const within = live ?? (part ? [...await levelMembers(entry, level, await loadCharset(selected))] : undefined)
          if (!active) return
          const catalogueOnly = selected === RCC_CHARSET_ID || components.clues.some(c => c.role === 'symbol') || components.rest.some(term => parseRccCode(term) !== null)
          const pending = loadRccDataset().catch(() => null)
          const rows = catalogueOnly ? [] : await loadRoleRows().catch(() => null)
          if (!active) return
          const local = rows?.length ? await roleCandidates(null, entry, within, components.rest, unicodeCandidates(rows, components.clues)) : []
          if (!active) return
          if (local.length) {
            roleEntries = local
            busy = false
          }
          const ds = await pending
          if (!active) return
          if (!ds && (catalogueOnly || !rows)) throw new Error('Component data unavailable')
          const remote = ds ? await roleCandidates(ds, entry, within, components.rest, [], part) : []
          if (!active) return
          if (ds) rccDataset = ds
          incomplete = !ds ? 'rcc' : !rows ? 'unicode' : ''
          roleEntries = [...local, ...remote]
          return
        }
        const membership = live ? new Set(live.filter(key => isHan(key))) : selected ? await loadCharset(selected).then(all => levelMembers(entry, level, all)) : null
        if (!active) return
        if (!clues.length) {
          if (selected === RCC_CHARSET_ID) {
            const ds = await loadRccDataset()
            if (!active) return
            rccDataset = ds
            await loadGlyphs([...ds.members].slice(0, GRID_LIMIT))
            if (!active) return
            records = ds.records
            busy = false
            return
          }
          const chars = membership ? [...membership] : []
          if (!active) return
          const setCodes = selected && entry?.codes ? await loadCharsetCodes(selected) : new Map()
          if (!active) return
          const visible = arrange(chars, setCodes, untrack(() => show), untrack(() => byCode), untrack(() => hanOnly), untrack(() => rccOnly), untrack(() => rccOverlap.byChar))
          const requested = untrack(() => route.p)
          const wanted = Math.min(Math.max(1, Math.ceil(visible.length / GRID_LIMIT)), Math.max(1, requested))
          const start = (wanted - 1) * GRID_LIMIT
          await loadGlyphs(visible.slice(start, start + GRID_LIMIT))
          if (!active) return
          codes = setCodes
          browsed = chars
          if (wanted !== requested) setPage(wanted, { replace: true })
          busy = false
          if (live) {
            const ids = live.filter(key => !isHan(key))
            if (ids.length) records = { title:entry?.label ?? '', complete:true, scope:'', documents:[],
              records:ids.map(key => ({kind:'ids', document:'ids', source:key, key:selected + ':' + key})) }
          } else if (selected && entry?.records) {
            loadRecords(selected).then(data => { if (active) records = data }).catch(() => {})
          }
          return
        }
        if (clues.length === 1) {
          let streaming = true
          const applySingle = (/** @type {import('../lib/search.js').Answer} */ item) => {
            if (!active || !streaming) return
            const filtered = membership ? filterAnswer(item, membership, selected) : item
            const nextChars = answerChars(filtered)
            const hasAnything = nextChars.length > 0 || filtered.hits.length > 0 || filtered.pua.length > 0
              || filtered.described.length > 0 || filtered.contains.length > 0 || filtered.variants.length > 0
              || filtered.parts.length > 0 || filtered.meaning.length > 0 || filtered.readings.length > 0
            within = membership
            answers = [filtered]
            common = nextChars
            if (hasAnything) {
              busy = false
              loadingMore = true
            }
          }
          let final
          try {
            final = await answerProgressive(clues[0], applySingle)
          } finally {
            streaming = false
          }
          if (!active) return
          const filtered = membership ? filterAnswer(final, membership, selected) : final
          within = membership
          answers = [filtered]
          common = answerChars(filtered)
          busy = false
          loadingMore = false
          // Records arrive after the characters, so the first query does not wait for the record index.
          findRecords(clues, selected ?? '').then(hits => { if (active) recordHits = hits }).catch(() => {})
          return
        }
        const found = await Promise.all(clues.map(answer))
        if (!active) return
        const filtered = membership ? found.map(item => filterAnswer(item, membership, selected)) : found
        // Records arrive after the characters, so the first query does not wait for the record index.
        findRecords(clues, selected ?? '').then(hits => { if (active) recordHits = hits }).catch(() => {})
        const kept = await intersect(filtered)
        if (!active) return
        // `kept` is a grid only when several clues remain; one clue renders its hits instead.
        if (filtered.length > 1) await loadGlyphs(kept.slice(0, GRID_LIMIT))
        if (!active) return
        within = membership
        answers = filtered
        common = kept
      } catch {
        if (active) failed = true
      } finally {
        if (active) {
          busy = false
          loadingMore = false
        }
      }
    })()
    return () => { active = false }
  })

  const many = $derived(answers.length > 1)
  const single = $derived(answers.length === 1 ? answers[0] : null)
  const groups = $derived(single ? groupHits(single.hits) : [])
  // Each method list keeps its page when other parts of the result change.
  const exactGroups = $derived(groups.filter(group => group.literal))
  const prefixGroups = $derived(groups.filter(group => !group.literal))
  const tally = $derived(single ? tallyReadings(single.readings) : [])
  const tallyChars = $derived(tally.map(([char]) => char))
  // The tile grid draws encoded variants; loans and substitutes are different characters, and
  // PUA targets have no Unicode shape to draw.
  const variantTiles = $derived(single ? single.variants.filter(row =>
    !isPuaChar(row.char) && row.relation !== 'borrowed' && row.relation !== 'substitute') : [])
  const variantChars = $derived(variantTiles.map(row => row.char))
  const tallyNotes = $derived(new Map(tally.map(([char, count]) => [char, String(count)])))
  let recombination = $state.raw(/** @type {import('../lib/search.js').Recombination | null} */ (null))
  $effect(() => {
    const item = single
    recombination = null
    if (!item) return
    let active = true
    recombineClue(item.clue, new Set(item.shapes.flatMap(shape => shape.chars)))
      .then(found => { if (active) recombination = found })
      .catch(() => {})
    return () => { active = false }
  })
  // The characters holding every part typed, whichever way the parts are spaced.
  let held = $state.raw(/** @type {{ run: string, chars: string[] } | null} */ (null))
  let holding = $state(false)
  /** The character set the answers were narrowed to. */
  let within = $state.raw(/** @type {Set<string> | null} */ (null))
  $effect(() => {
    const run = partRun(answers.map(item => item.clue))
    held = null
    holding = !!run
    if (!run) return
    const controller = new AbortController()
    holdingRun(run, { signal: controller.signal })
      .then(chars => { if (!controller.signal.aborted) held = { run, chars } })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) holding = false })
    return () => controller.abort()
  })
  const heldChars = $derived.by(() => {
    const shown = new Set(many ? common : single?.shapes.flatMap(shape => shape.chars))
    return held ? held.chars.filter(char => !shown.has(char) && (!within || within.has(char))) : []
  })
  const recombinedChars = $derived(recombination ? recombination.recombined.map(row => row.char) : [])
  const recombinedNotes = $derived(new Map(recombination ? recombination.recombined.map(row => [row.char, row.ids]) : []))
  const containedChars = $derived(recombination ? recombination.contained.map(row => row.char) : [])
  const containedNotes = $derived(new Map(recombination ? recombination.contained.map(row => [row.char, row.ids]) : []))
  // The characters holding the query part, flat by default or grouped by how deep the part sits.
  let byLevel = $state(false)
  let nested = $state(/** @type {{ part: string, via: Map<string, string> } | null} */ (null))
  $effect(() => {
    const part = single?.parts.length ? single.clue.text : ''
    if (!byLevel || !part || nested?.part === part) return
    let active = true
    nestedPart(part).then(via => { if (active) nested = { part, via } }).catch(() => { if (active) byLevel = false })
    return () => { active = false }
  })
  const levels = $derived(single && byLevel && nested?.part === single.clue.text ? partLevels(single.parts, nested.via) : [])
  const varieties = $derived(single ? new Set(single.readings.map(hit => hit.n)).size : 0)
  const rccCode = $derived(single?.clue.kind === 'rcc' && single.clue.value ? single.clue.value : null)
  $effect(() => {
    if (!rccCode || rccDataset) return
    let active = true
    loadRccDataset().then(ds => { if (active) rccDataset = ds }).catch(() => {})
    return () => { active = false }
  })
  const rccCodeItems = $derived.by(() => {
    if (!rccCode) return []
    const full = rccDataset?.byId.get(rccCode)
    return [full
      ? { id: full.id, code: full.code, ids: full.ids, coverKey: full.coverKey, mappedChar: full.mappedChar }
      : { id: rccCode, code: formatRccCode(rccCode), ids: null, coverKey: null, mappedChar: '' }]
  })
  const rccQueryIds = $derived.by(() => {
    if (busy || failed || (route.set && route.set !== RCC_CHARSET_ID) || !single) return /** @type {string[]} */ ([])
    if (isIdsSequence(single.clue.text)) return [single.clue.text]
    if (single.clue.kind === 'arithmetic') {
      return [...new Set(NOTATIONS.map(notation => convertArithmetic(single.clue.text, notation).ids).filter(isIdsSequence))]
    }
    return []
  })
  /** @type {import('../lib/rcc.js').RccMatch[]} */
  let rccHits = $state([])
  let rccBusy = $state(false)
  $effect(() => {
    const idsList = rccQueryIds
    rccHits = []
    if (!idsList.length) {
      rccBusy = false
      return
    }
    let active = true
    const controller = new AbortController()
    rccBusy = true
    matchRccByIdsList(idsList, { signal: controller.signal }).then(found => {
      if (!active) return
      rccHits = found
      rccBusy = false
    })
    return () => { active = false; controller.abort() }
  })
  const rccHitItems = $derived(rccHits.map(hit => {
    const full = rccDataset?.byId.get(hit.id)
    return full
      ? { id: full.id, code: full.code, ids: full.ids ?? hit.ids, coverKey: full.coverKey ?? hit.coverKey, mappedChar: full.mappedChar }
      : { id: hit.id, code: hit.code, ids: hit.ids, coverKey: hit.coverKey, mappedChar: '' }
  }))
  /** Open an RCC glyph tile in the card pane, enriching with the live dataset when ready.
   * @param {{ id: number, code: string, ids?: string | null, coverKey?: string | null, mappedChar?: string }} item */
  function openRccTile(item) {
    const existing = rccDataset?.byId.get(item.id)
    const entry = existing ?? {
      id: item.id,
      code: item.code,
      ids: item.ids ?? null,
      allIds: item.ids ? [item.ids] : [],
      layout: null,
      coverKey: item.coverKey ?? null,
      status: null,
      description: null,
      radical: null,
      strokes: null,
      firstYear: null,
      sightings: 0,
      encodings: [],
      mappedChar: item.mappedChar ?? '',
      readings: [],
      meanings: [],
      tags: [],
      relations: [],
    }
    const { record, document } = rccEntryToProposal(entry)
    showRecord(record, document)
    if (!existing) {
      loadRccDataset().then(ds => {
        rccDataset = ds
        const rich = ds.byId.get(item.id)
        if (rich && ui.record?.record.key === `${RCC_CHARSET_ID}:${item.id}`) {
          const next = rccEntryToProposal(rich)
          showRecord(next.record, next.document, { replace: true })
        }
      }).catch(() => {})
    }
  }
  const hasLocalHits = $derived(common.length > 0 || groups.length > 0 || !!single?.pua.length || !!single?.described.length || !!single?.contains.length || heldChars.length > 0 || recordHits.length > 0)
  const empty = $derived(!busy && !loadingMore && !rccBusy && !holding && answers.length > 0 && !hasLocalHits && !rccCode && !rccHits.length)
  const rccFallbackQuery = $derived.by(() => {
    if (!empty || route.set || !single) return ''
    if (rccQueryIds.length) return rccQueryIds[0]
    if (single.clue.kind === 'text' || single.clue.kind === 'part') return single.clue.text
    return ''
  })

  /** A page of a browsed set arrives as one grid, so its face is fetched before the page turns.
   * @param {number} next */
  async function turnTo(next) {
    if (turning) return
    const from = arranged
    next = Math.max(0, Math.min(pages - 1, next))
    if (next === page) return
    turning = true
    try {
      await loadGlyphs(from.slice(next * GRID_LIMIT, (next + 1) * GRID_LIMIT))
      if (arranged !== from) return
      setPage(next + 1)
      await tick()
      browseTop?.scrollIntoView({ block: 'start' })
    } finally { turning = false }
  }

  /** A filter or an order starts at the first page of the new list. @param {'all' | 'encoded' | 'unencoded'} next */
  async function setShow(next) {
    if (show === next) return
    show = next
    setPage(1, { replace: true })
    await tick()
    await loadGlyphs(arranged.slice(0, GRID_LIMIT))
  }

  /** @param {boolean} next */
  async function setHan(next) {
    if (hanOnly === next) return
    hanOnly = next
    setPage(1, { replace: true })
    await tick()
    await loadGlyphs(arranged.slice(0, GRID_LIMIT))
  }

  /** @param {boolean} next */
  async function setOrder(next) {
    if (byCode === next) return
    byCode = next
    setPage(1, { replace: true })
    await tick()
    await loadGlyphs(arranged.slice(0, GRID_LIMIT))
  }

  /** @param {boolean} next */
  async function setRccOnly(next) {
    if (rccOnly === next) return
    rccOnly = next
    setPage(1, { replace: true })
    await tick()
    await loadGlyphs(arranged.slice(0, GRID_LIMIT))
  }
</script>

{#snippet heldSection()}
  {#if held && heldChars.length}
    {@const title = t('find.parts', { part: held.run })}
    <section class="ui-section">
      <h2 class="ui-label">{title} <span class="ui-count">{heldChars.length}</span></h2>
      <PaginatedTiles chars={heldChars} label={title} />
    </section>
  {/if}
{/snippet}

{#snippet recordSection()}
  {#if recordHits.length}
    <section class="ui-section">
      <h2 class="ui-label">{t('find.records')} <span class="ui-count">{recordHits.length}</span></h2>
      <RecordTiles entries={recordHits} label={t('find.records')} />
    </section>
  {/if}
{/snippet}

{#if uses && dialect.editor}
  <DialectEditor draft={dialect.editor} sets={uses.sets} saved={savedUsage} />
{/if}
<div class="ui-page">
  <header class="ui-page-head">
    <div class="wiki-heading">
      <h1 class="ui-page-title">{t('find.title')}</h1>
      <Wiki />
    </div>
    <p class="ui-page-intro">{t('find.intro')}</p>
  </header>

  <div class="search-field">
    <svg class="search-icon" viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.25" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="m12.5 12.5 4 4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>
    <input class="ui-input box" data-primary type="search" lang="und-Hani" use:autofocus value={query} aria-label={t('find.label')}
      placeholder={t('find.placeholder')} spellcheck="false" autocomplete="off" autocapitalize="off" oninput={(/** @type {Event & { currentTarget: HTMLInputElement }} */ event) => setQuery(event.currentTarget.value)}>
  </div>
  {#if inDialect}
    <section class="wiki-heading" aria-label={t('dialects.title')}>
      <h2 class="ui-label">{t('dialects.title')}</h2>
      <Wiki room={dialectRoom()} title={t('dialects.title')} revisionsOnly />
      <button class="ui-button" data-variant="primary" type="button" disabled={!uses}
        onclick={() => editUsage(dialectKey(query.trim()) ? query.trim() : '', [route.set])}>＋ {t('wiki.submit')}</button>
    </section>
  {/if}
  <div class="box-tools">
    <button class="ui-button" data-size="sm" type="button" aria-pressed={composing} aria-controls="ids-builder" onclick={() => composing = !composing}>{t('find.compose')}</button>
  </div>
  {#if composing}
    <div id="ids-builder">
      {#await import('../ui/IdsBuilder.svelte')}
        <p class="ui-hint" role="status">{t('charset.loading')}</p>
      {:then { default: IdsBuilder }}
        <IdsBuilder {query} onchange={text => setQuery(text)} />
      {:catch}
        <p class="ui-hint" role="alert">{t('charset.error')}</p>
      {/await}
    </div>
  {/if}
  <CharsetFilter charsets={allCharsets} selected={route.set} onchange={id => { ui.dialect = ''; setCharset(id) }} failed={catalogueFailed && !route.set} onretry={() => retry++}
    rccOverlapCount={rccOverlap.count} rccFilterCount={rccOverlap.matchedCount} {rccOnly} onRccOnlyChange={setRccOnly} />

  {#if chosen?.levels}
    <div class="levels" role="group" aria-label={t('charset.levels')}>
      <button class="ui-button" data-size="sm" type="button" aria-pressed={!chosen.levels[route.level - 1]} onclick={() => setLevel(0)}>{t('charset.allLevels')}</button>
      {#each chosen.levels as level, i (level.match)}
        <button class="ui-button" data-size="sm" type="button" aria-pressed={route.level === i + 1} onclick={() => setLevel(i + 1)}>{nameOf(level.names)} <span class="ui-count">{level.count.toLocaleString(i18n.locale)}</span></button>
      {/each}
    </div>
  {/if}

  <p class="sr-only" role="status">{liveStatus}</p>

  {#if failed}
    <div class="ui-section" role="alert">
      <p class="ui-hint">{t('charset.error')}</p>
      <button class="ui-button" data-size="sm" type="button" onclick={() => retry++}>{t('charset.retry')}</button>
    </div>
  {:else if busy}
    <SearchSkeleton sections={2} tiles={10} />
  {:else if roleClues}
    {#if incomplete}
      <div role="status" class="ui-hint">
        {incomplete === 'rcc' ? t('rcc.name') : 'Unicode'} · {t('charset.error')}
        <button class="ui-button" data-size="sm" type="button" onclick={() => retry++}>{t('charset.retry')}</button>
      </div>
    {/if}
    <ComponentSeries entries={roleEntries} clues={roleClues.clues} bind:evidence onselect={item => 'allIds' in item ? openRccTile(item) : choose(item.mappedChar)} />
  {:else if !query.trim() && route.set}
    {#if (browsed.length || !records) && (!rccOnly || arranged.length || !records || !rccOverlap.byRecordKey.size)}
      <section class="ui-section" bind:this={browseTop}>
        <h2 class="ui-label">{t('find.characters')} <span class="ui-count">{arranged.length.toLocaleString()}</span></h2>
        {#if chosen && chosen.group !== 'Proposals'}
          <div class="browse-tools">
            {#if chosen.codes}
              <button class="ui-button" data-size="sm" type="button" aria-pressed={byCode} onclick={() => setOrder(!byCode)}>{t('find.codeOrder')}</button>
            {/if}
            <div class="seg" role="group" aria-label={t('find.showLabel')}>
              <button class="ui-button" data-size="sm" type="button" aria-pressed={show === 'all'} onclick={() => setShow('all')}>{t('find.showAll')}</button>
              <button class="ui-button" data-size="sm" type="button" aria-pressed={show === 'encoded'} onclick={() => setShow('encoded')}>{t('find.showEncoded')}</button>
              <button class="ui-button" data-size="sm" type="button" aria-pressed={show === 'unencoded'} onclick={() => setShow('unencoded')}>{t('find.showUnencoded')}</button>
            </div>
            <div class="seg" role="group" aria-label={t('find.scriptLabel')}>
              <button class="ui-button" data-size="sm" type="button" aria-pressed={!hanOnly} onclick={() => setHan(false)}>{t('find.showAllChars')}</button>
              <button class="ui-button" data-size="sm" type="button" aria-pressed={hanOnly} onclick={() => setHan(true)}>{t('find.showHan')}</button>
            </div>
            {#if rccOverlap.byChar.size}
              <button class="ui-button" data-size="sm" type="button" aria-pressed={rccOnly} onclick={() => setRccOnly(!rccOnly)}>{t('rcc.inRcc', { count: rccOverlap.byChar.size.toLocaleString(i18n.locale) })}</button>
            {/if}
          </div>
        {/if}
        <Pager page={page + 1} {pages} disabled={turning} href={pageHref} onchange={next => turnTo(next - 1)} />
        <Tiles chars={pageChars} notes={codes} rccByChar={rccOverlap.byChar} columns={chosen?.columns ?? 0} limit={GRID_LIMIT} codeNotes={longCodes} label={chosen ? nameOf(chosen.names) : route.set} />
        {#if !arranged.length}<p class="ui-hint">{t('find.none')}</p>{/if}
        <Pager page={page + 1} {pages} disabled={turning} href={pageHref} onchange={next => turnTo(next - 1)} />
      </section>
    {/if}
    {#if chosen}
      <div class="examples">
        <button class="ui-button" data-size="sm" type="button" onclick={() => setQuery(roleSearch('phonetic','',i18n.locale), {push:true})}>{t('roles.series')}</button>
        {#each (route.set === RCC_CHARSET_ID ? roleExamples : roleExamples.slice(0,2)) as example}
          <button class="ui-button" data-size="sm" type="button" onclick={() => setQuery(example, {push:true})}>{example}</button>
        {/each}
      </div>
    {/if}
    {#if records && (!rccOnly || rccOverlap.byRecordKey.size || !arranged.length)}<ProposalRecords {records} onDialect={inDialect ? showDialect : undefined} label={chosen ? nameOf(chosen.names) : route.set} rccByRecord={rccOverlap.byRecordKey} {rccOnly} onRccOnlyChange={setRccOnly} />{/if}
  {:else if !query.trim()}
    <section class="ui-section">
      <h2 class="ui-label">{t('find.try')}</h2>
      <div class="examples">
        <a href={link('series')} onclick={openSeries} class="ui-button" data-size="sm">{t('roles.series')}</a>
        {#each [...roleExamples, ...EXAMPLES] as example (example)}
          <button class="ui-button" data-size="sm" type="button" onclick={() => setQuery(example)}>{example}</button>
        {/each}
      </div>
    </section>
  {:else if empty}
    <p class="ui-hint">{t('find.none')}</p>
    {#if rccFallbackQuery}
      <p class="rcc-fallback">
        <a class="rcc-search" href={rccSearchUrl(rccFallbackQuery, i18n.locale)} target="_blank" rel="noopener noreferrer">{t('rcc.search')} <span aria-hidden="true">↗</span></a>
      </p>
    {/if}
  {:else if many}
    {#if common.length}<section class="ui-section">
      <h2 class="ui-label">{t('find.common', { count: common.length })}</h2>
      <p class="clues">
        {#each answers as item, i (i)}
          <span class="clue">{item.clue.text} <span class="ui-count">{item.chars.length}</span></span>
        {/each}
      </p>
      <PaginatedTiles chars={common} perPage={GRID_LIMIT} label={t('find.common', { count: common.length })} />
    </section>{/if}
    {@render heldSection()}
    {@render recordSection()}
  {:else if single}
    {#if rccCode}
      <section class="ui-section">
        <h2 class="ui-label">{t('rcc.name')}</h2>
        <RccTiles items={rccCodeItems} onselect={openRccTile} />
      </section>
    {/if}
    {#if rccHits.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('rcc.name')} <span class="ui-count">{rccHits.length}</span></h2>
        <RccTiles items={rccHitItems} onselect={openRccTile} />
      </section>
    {:else if rccBusy && !hasLocalHits && !rccCode}
      <p class="ui-hint" role="status">{t('charset.loading')}</p>
    {/if}
    {#if single.pua.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('pua.readings')} <span class="ui-count">{single.pua.length}</span></h2>
        <PuaReadings readings={single.pua} label={t('pua.readings')} />
      </section>
    {/if}
    {#if single.chars.length && !single.shapes.some(shape => shape.exact) && (['text', 'point', 'strokes'].includes(single.clue.kind) || (single.clue.kind === 'pua' && !single.pua.length))}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.characters')}</h2>
        <PaginatedTiles chars={single.chars} size={72} label={t('find.characters')} />
      </section>
    {/if}
    {#if single.described.length}
      {@const title = t('find.structure', { parts: single.clue.text })}
      <section class="ui-section">
        <h2 class="ui-label">{title} <span class="ui-count">{single.described.length}</span></h2>
        <PaginatedTiles chars={single.described} size={72} label={title} />
      </section>
    {/if}
    {#if single.contains.length}
      {@const title = t('find.parts', { part: single.clue.text })}
      <section class="ui-section">
        <h2 class="ui-label">{title} <span class="ui-count">{single.contains.length}</span></h2>
        <PaginatedTiles chars={single.contains} label={title} />
      </section>
    {/if}
    {#each single.shapes as shape, at (shape.text)}
      {#if at === 1}<p class="ui-hint">{t('find.structureNote')}</p>{/if}
      {@const title = shape.exact ? t('find.structure', { parts: shape.text }) : t('find.structureVariant', { parts: shape.text })}
      <section class="ui-section">
        <h2 class="ui-label">{title} <span class="ui-count">{shape.chars.length}</span></h2>
        <PaginatedTiles chars={shape.chars} label={title} />
      </section>
    {/each}
    {@render heldSection()}
    {#if recombination && (recombination.recombined.length || recombination.contained.length)}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.recombined')} <span class="ui-count">{recombination.recombined.length}</span></h2>
        <p class="clues">{#each recombination.elements as element (element)}<span class="clue">{element}</span>{/each}</p>
        {#if recombination.recombined.length}<PaginatedTiles chars={recombinedChars} notes={recombinedNotes} label={t('find.recombined')} />{/if}
      </section>
    {/if}
    {#if recombination?.contained.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.recombinedWithin')} <span class="ui-count">{recombination.contained.length}</span></h2>
        <PaginatedTiles chars={containedChars} notes={containedNotes} label={t('find.recombinedWithin')} />
      </section>
    {/if}
    {@render recordSection()}
    {#if variantTiles.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.sameCharacter')} <span class="ui-count">{variantTiles.length}</span></h2>
        <p class="ui-hint">{t('find.sameCharacterNote')}</p>
        <PaginatedTiles chars={variantChars} label={t('find.sameCharacter')} />
      </section>
    {/if}
    <MethodGroups groups={exactGroups} {methods} {query} heading={t('find.sameCode')} />
    {#if single.meaning.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.meaning', { word: single.clue.text })} <span class="ui-count">{single.meaning.length}</span></h2>
        <PaginatedTiles chars={single.meaning} label={t('find.meaning', { word: single.clue.text })} />
      </section>
    {/if}
    {#if single.parts.length}
      {@const title = t('find.parts', { part: single.clue.text })}
      <section class="ui-section">
        <div class="ui-section-head">
          <h2 class="ui-label">{title} <span class="ui-count">{single.parts.length}</span></h2>
          {#if single.parts.length > 1}
            <button class="ui-button level-toggle" data-size="sm" type="button" aria-pressed={byLevel} title={t('find.byLevelHint', { part: single.clue.text })} onclick={() => byLevel = !byLevel}>{t('find.byLevel')}</button>
          {/if}
        </div>
        {#if levels.length}
          {#each levels as group (group.level)}
            <h3 class="ui-label">{t('find.level', { level: group.level })} <span class="ui-count">{group.chars.length}</span></h3>
            <PaginatedTiles chars={group.chars} notes={group.notes} label={`${title} · ${t('find.level', { level: group.level })}`} />
          {/each}
        {:else}
          <PaginatedTiles chars={single.parts} label={title} />
        {/if}
      </section>
    {/if}
    {#each single.partVariants as group (group.text)}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.variantOf', { part: group.text })} <span class="ui-count">{group.chars.length}</span></h2>
        <PaginatedTiles chars={group.chars} label={t('find.variantOf', { part: group.text })} />
      </section>
    {/each}
    {#if single.similarParts.length}<p class="ui-hint">{t('find.similarNote')}</p>{/if}
    {#each single.similarParts as group (group.text)}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.similarPart', { part: group.text })} <span class="ui-count">{group.chars.length}</span></h2>
        <PaginatedTiles chars={group.chars} label={t('find.similarPart', { part: group.text })} />
      </section>
    {/each}
    {#if tally.length}
      <section class="ui-section">
        <h2 class="ui-label">{t('find.readings', { count: varieties, chars: tally.length })}</h2>
        <PaginatedTiles chars={tallyChars} notes={tallyNotes} label={t('find.readings', { count: varieties, chars: tally.length })} />
      </section>
    {/if}
    <MethodGroups groups={prefixGroups} {methods} {query} heading={t('find.codePrefix')} />
    {#if loadingMore}
      <SearchSkeleton sections={1} tiles={6} compact />
    {/if}
  {/if}
</div>

<style>
  .sr-only{position:absolute;inline-size:1px;block-size:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
  .search-field{position:relative}
  .search-icon{position:absolute;inset-inline-start:var(--ui-space-xl);inset-block-start:50%;transform:translateY(-50%);color:var(--ui-color-ink-muted);pointer-events:none}
  .box{block-size:var(--ui-control-h-xl);padding-inline-start:44px;font-size:22px;background:var(--ui-color-surface);border-radius:var(--ui-radius-xl)}
  .box-tools{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .box-tools button[aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);color:var(--ui-color-accent-ink)}
  .examples{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .clues{display:flex;flex-wrap:wrap;gap:var(--ui-space-xs)}
  .clue{padding:2px var(--ui-space-sm);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm)}
  .browse-tools{display:flex;flex-wrap:wrap;align-items:center;gap:var(--ui-space-2xs)}
  .levels{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs);margin-block-start:var(--ui-space-sm)}
  .seg{display:flex;flex-wrap:wrap;gap:var(--ui-space-2xs)}
  .browse-tools button[aria-pressed='true'],.levels button[aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);color:var(--ui-color-accent-ink)}
  .level-toggle[aria-pressed='true']{border-color:var(--ui-color-accent);background:var(--ui-color-accent-soft);color:var(--ui-color-accent-ink)}
  .rcc-fallback{margin:var(--ui-space-xs) 0 0}
  .rcc-search{display:inline-flex;align-items:baseline;gap:var(--ui-space-2xs);padding:4px var(--ui-space-md);border:1px solid var(--ui-color-border);border-radius:var(--ui-radius-sm);color:var(--ui-color-ink);font-size:var(--ui-text-sm);text-decoration:none;white-space:nowrap}
  .rcc-search:hover{background:var(--ui-color-surface-hover)}
</style>
