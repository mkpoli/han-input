<script>
  import rawData from '../../data/shiwen-authors.json' with { type: 'json' }
  import rawXilian from '../../data/shiwen-xilian.json' with { type: 'json' }
  import { t } from '../lib/i18n.svelte.js'
  import { choose } from '../lib/ui.svelte.js'
  import {
    CATEGORIES,
    classicsOf,
    filterAuthors,
    filterReadings,
    migrationArc,
  } from '../../src/shiwen.js'

  /** @typedef {{ c: string, v: string, h: string, w: string, u: string, r: string, n: string, wSide: string, uSide: string, wPos: string, uPos: string }} XilianEntry */
  /** @typedef {{ directCount: number, chainCount: number, entries: XilianEntry[], chains: { a: string[], b: string[], size: number }[] }} XilianPairResult */
  /** @typedef {{ id: string, name: string, cat: import('../../src/shiwen.js').AuthorCategory, fqCount: number, cleanFqCount: number, initClassCount: number, finalClassCount: number, pairs: Record<string, XilianPairResult> }} XilianAuthor */
  /** @typedef {{ method: string, pairs: { id: string, label: string, aLabel: string, bLabel: string }[], authors: XilianAuthor[] }} XilianDataset */

  const data = /** @type {import('../../src/shiwen.js').ShiwenDataset} */ (/** @type {unknown} */ (rawData))
  const xilian = /** @type {XilianDataset} */ (/** @type {unknown} */ (rawXilian))
  const xilianById = new Map(xilian.authors.map(a => [a.id, a]))
  const xilianPairs = xilian.pairs

  /** @type {'all' | import('../../src/shiwen.js').AuthorCategory} */
  let category = $state('all')
  /** @type {string} */
  let selectedId = $state('xumiao')
  /** @type {string | null} */
  let activePairId = $state(null)
  /** @type {import('../../src/shiwen.js').ReadingKindFilter} */
  let readingKind = $state('all')
  /** @type {string} */
  let classicFilter = $state('all')
  /** @type {string} */
  let query = $state('')

  /** @type {HTMLElement | null} */
  let readingsEl = $state(null)

  const byId = new Map(data.authors.map(a => [a.id, a]))
  const visibleAuthors = $derived(filterAuthors(data.authors, category))
  const visibleSet = $derived(new Set(visibleAuthors.map(a => a.id)))
  const selected = $derived(byId.get(selectedId) ?? data.authors[0])
  const selectedXilian = $derived(xilianById.get(selected.id) ?? null)
  const visibleXilian = $derived(xilian.authors.filter(a => visibleSet.has(a.id) && xilianPairs.some(p => a.pairs[p.id].directCount > 0 || a.pairs[p.id].chainCount > 0)))
  const classics = $derived(classicsOf(selected.readings))
  const shownReadings = $derived(filterReadings(selected.readings, readingKind, classicFilter, query))

  const categoryCounts = {
    all: data.authors.length,
    north: data.authors.filter(a => a.cat === 'north').length,
    wu: data.authors.filter(a => a.cat === 'wu').length,
    qiao: data.authors.filter(a => a.cat === 'qiao').length,
    unknown: data.authors.filter(a => a.cat === 'unknown').length,
  }

  /** @param {string} id @param {boolean} [scroll] @param {string | null} [pairId] */
  function selectAuthor(id, scroll = false, pairId = null) {
    selectedId = id
    activePairId = pairId
    classicFilter = 'all'
    readingKind = 'all'
    query = ''
    if (scroll && readingsEl) {
      readingsEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }

  /** @param {KeyboardEvent} event @param {string} id */
  function onAuthorKey(event, id) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      selectAuthor(id, true)
    }
  }

  /** @param {string} id */
  function insetPos(id) {
    const a = byId.get(id)
    return { x: a?.qix ?? a?.ix ?? 150, y: a?.qiy ?? a?.iy ?? 150 }
  }

  // Inset clusters using exact projected coordinates from data/shiwen-authors.json
  const insetClusters = [
    { key: 'jiankang', title: '建康／建業', kind: 'qiao', ...insetPos('guopu'), lx: 18, ly: 138, ids: ['guopu', 'wangyi', 'caimo', 'ganbao', 'jianwen', 'liangwu', 'cuilingen', 'sheci', 'ligui'] },
    { key: 'jingkou', title: '京口', kind: 'qiao', ...insetPos('xumiao'), lx: 210, ly: 28, ids: ['xumiao', 'xuguang'] },
    { key: 'yunyang', title: '吳郡雲陽', kind: 'wu', ...insetPos('weizhao'), lx: 256, ly: 96, ids: ['weizhao'] },
    { key: 'wuxian', title: '吳郡吳縣', kind: 'both', ...insetPos('ludeming'), lx: 356, ly: 132, ids: ['huangkan', 'guyewang', 'ludeming', 'heyin'] },
    { key: 'wukang', title: '吳興武康', kind: 'wu', ...insetPos('shenzhong'), lx: 18, ly: 266, ids: ['shenzhong'] },
    { key: 'yanguan', title: '吳郡鹽官', kind: 'wu', ...insetPos('qigun'), lx: 376, ly: 260, ids: ['qigun'] },
    { key: 'shanyin', title: '會稽山陰', kind: 'both', ...insetPos('hechang'), lx: 18, ly: 356, ids: ['hechang', 'wangyuangui'] },
  ]

  // Map-level non-inset southern 僑 destinations (豫章)
  const yuzhangQiao = data.authors.filter(a => a.cat === 'qiao' && a.qmx !== undefined && a.qix === undefined)
</script>

<div class="shiwen-page">
  <header class="page-head">
    <div class="title-row">
      <h1>{t('shiwen.title')}</h1>
      <span class="ui-count">{data.authors.length}</span>
    </div>
    <p class="subtitle">{t('shiwen.intro')}</p>
  </header>

  <div class="cat-bar" role="toolbar" aria-label={t('shiwen.filterCategory')}>
    <button type="button" class="cat-pill" class:active={category === 'all'} aria-pressed={category === 'all'} onclick={() => (category = 'all')}>
      {t('shiwen.cat.all')} <span class="cnt">{categoryCounts.all}</span>
    </button>
    {#each CATEGORIES as cat (cat)}
      <button type="button" class="cat-pill cat-{cat}" class:active={category === cat} aria-pressed={category === cat} onclick={() => (category = cat)}>
        <span class="swatch swatch-{cat}" aria-hidden="true"></span>
        {t(`shiwen.cat.${cat}`)} <span class="cnt">{categoryCounts[cat]}</span>
      </button>
    {/each}
  </div>

  <div class="map-grid">
    <section class="card map-card" aria-label={t('shiwen.mapMain')}>
      <svg class="geo-svg" viewBox={`0 0 ${data.map.main.w} ${data.map.main.h}`} role="group" aria-label={t('shiwen.mapMain')}>
        <defs>
          <marker id="shiwen-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M1,1.5 L8.5,5 L1,8.5 z" class="qiao-arrow-head" />
          </marker>
        </defs>
        <rect width={data.map.main.w} height={data.map.main.h} class="ocean" />
        {#each data.map.main.land as d, i (i)}
          <path {d} class="land" />
        {/each}
        {#each data.map.main.lakes as d, i (i)}
          <path {d} class="lake" />
        {/each}
        {#each data.map.main.rivers as d, i (i)}
          <path {d} class="river" />
        {/each}

        <rect
          x={data.map.main.insetBox[0]}
          y={data.map.main.insetBox[1]}
          width={data.map.main.insetBox[2]}
          height={data.map.main.insetBox[3]}
          class="inset-rect"
        />
        <text x={data.map.main.insetBox[0] + data.map.main.insetBox[2] - 4} y={data.map.main.insetBox[1] - 6} text-anchor="end" class="inset-tag">
          {t('shiwen.insetLabel')}
        </text>

        <!-- 僑人 migration arcs (本貫 -> 僑居地) -->
        {#each data.authors.filter(a => a.cat === 'qiao' && !a.groupWith && a.mx !== undefined && a.qmx !== undefined) as a, idx (a.id)}
          {@const active = selectedId === a.id || (a.id === 'xumiao' && selectedId === 'xuguang')}
          {@const dimmed = !visibleSet.has(a.id)}
          <path
            d={migrationArc(a.mx ?? 0, a.my ?? 0, a.qmx ?? 0, a.qmy ?? 0, idx % 2 === 0 ? 1 : -1)}
            class="mig-arc"
            class:active
            class:dimmed
            marker-end="url(#shiwen-arr)"
          />
        {/each}

        <!-- 僑人 northern 本貫 clickable nodes -->
        {#each data.authors.filter(a => a.cat === 'qiao' && !a.groupWith && a.mx !== undefined) as a (a.id)}
          {@const active = selectedId === a.id || (a.id === 'xumiao' && selectedId === 'xuguang')}
          {@const dimmed = !visibleSet.has(a.id)}
          {@const label = a.id === 'xumiao' ? '徐邈・徐廣' : a.name}
          <g
            class="author-node node-qiao"
            class:active
            class:dimmed
            role="button"
            tabindex="0"
            aria-label={`${label} (${a.origin} → 僑${a.qiao ?? ''})`}
            aria-pressed={active}
            onclick={() => selectAuthor(a.id, true)}
            onkeydown={(e) => onAuthorKey(e, a.id)}
          >
            <circle cx={a.mx} cy={a.my} r={active ? 7 : 5} class="dot-qiao-origin" />
            <text x={(a.mx ?? 0) + (a.dx ?? 10)} y={(a.my ?? 0) + (a.dy ?? 0)} text-anchor={a.anc ?? 'start'} class="lbl lbl-qiao">{label}</text>
            <text x={(a.mx ?? 0) + (a.dx ?? 10)} y={(a.my ?? 0) + (a.dy ?? 0) + 13} text-anchor={a.anc ?? 'start'} class="sub-lbl">{a.origin}→僑{a.qiao}</text>
          </g>
        {/each}

        <!-- Non-inset southern 僑 destinations (豫章) -->
        {#each yuzhangQiao as a, idx (a.id)}
          {@const active = selectedId === a.id}
          {@const dimmed = !visibleSet.has(a.id)}
          <g
            class="author-node node-qiao"
            class:active
            class:dimmed
            role="button"
            tabindex="0"
            aria-label={`${a.name} (僑${a.qiao ?? ''})`}
            aria-pressed={active}
            onclick={() => selectAuthor(a.id, true)}
            onkeydown={(e) => onAuthorKey(e, a.id)}
          >
            <circle cx={a.qmx} cy={a.qmy} r={active ? 10 : 8.5} class="dot-qiao-badge" />
            <text x={a.qmx} y={(a.qmy ?? 0) + 3.5} text-anchor="middle" class="qiao-char">僑</text>
            <text x={(a.qmx ?? 0) + 12} y={(a.qmy ?? 0) + (idx === 0 ? 10 : -8)} class="lbl lbl-qiao">{a.name}（僑{a.qiao}）</text>
          </g>
        {/each}

        <!-- 北人 clickable nodes -->
        {#each data.authors.filter(a => a.cat === 'north' && !a.groupWith && a.mx !== undefined) as a (a.id)}
          {@const active = selectedId === a.id || (a.id === 'xiangxiu' && selectedId === 'simabiao')}
          {@const dimmed = !visibleSet.has(a.id)}
          {@const label = a.id === 'xiangxiu' ? '向秀・司馬彪' : a.name}
          <g
            class="author-node node-north"
            class:active
            class:dimmed
            role="button"
            tabindex="0"
            aria-label={`${label} (${a.origin})`}
            aria-pressed={active}
            onclick={() => selectAuthor(a.id, true)}
            onkeydown={(e) => onAuthorKey(e, a.id)}
          >
            <circle cx={a.mx} cy={a.my} r={active ? 7.5 : 5.5} class="dot-north" />
            <text x={(a.mx ?? 0) + (a.dx ?? 10)} y={(a.my ?? 0) + (a.dy ?? 0)} text-anchor={a.anc ?? 'start'} class="lbl lbl-north">{label}</text>
            <text x={(a.mx ?? 0) + (a.dx ?? 10)} y={(a.my ?? 0) + (a.dy ?? 0) + 13} text-anchor={a.anc ?? 'start'} class="sub-lbl">{a.origin}</text>
          </g>
        {/each}

        <!-- Subtle dots inside Jiangnan inset box on main map -->
        {#each data.authors.filter(a => a.cat === 'wu' && a.mx !== undefined) as a (a.id)}
          <rect
            x={(a.mx ?? 0) - 4}
            y={(a.my ?? 0) - 4}
            width="8"
            height="8"
            transform={`rotate(45 ${a.mx} ${a.my})`}
            class="dot-wu-mini"
            class:dimmed={!visibleSet.has(a.id)}
          />
        {/each}
      </svg>
    </section>

    <aside class="side-col">
      <section class="card inset-card" aria-label={t('shiwen.insetTitle')}>
        <div class="inset-head">{t('shiwen.insetTitle')}</div>
        <svg class="geo-svg" viewBox={`0 0 ${data.map.inset.w} ${data.map.inset.h}`} role="group" aria-label={t('shiwen.insetTitle')}>
          <rect width={data.map.inset.w} height={data.map.inset.h} class="ocean" />
          {#each data.map.inset.land as d, i (i)}
            <path {d} class="land" />
          {/each}
          {#each data.map.inset.lakes as d, i (i)}
            <path {d} class="lake" />
          {/each}
          {#each data.map.inset.rivers as d, i (i)}
            <path {d} class="river" />
          {/each}

          {#each insetClusters as cl (cl.key)}
            <line x1={cl.x} y1={cl.y} x2={cl.lx + 24} y2={cl.ly - 6} class="leader" />
            {#if cl.kind === 'qiao'}
              <circle cx={cl.x} cy={cl.y} r="8.5" class="dot-qiao-badge" />
              <text x={cl.x} y={cl.y + 3.5} text-anchor="middle" class="qiao-char">僑</text>
            {:else}
              <rect x={cl.x - 6} y={cl.y - 6} width="12" height="12" transform={`rotate(45 ${cl.x} ${cl.y})`} class="dot-wu" />
              {#if cl.kind === 'both'}
                <circle cx={cl.x + 11} cy={cl.y - 6} r="6.5" class="dot-qiao-badge" />
                <text x={cl.x + 11} y={cl.y - 3} text-anchor="middle" class="qiao-char-sm">僑</text>
              {/if}
            {/if}
            <text x={cl.lx} y={cl.ly} class="inset-place">{cl.title}</text>
            {#each cl.ids as aid, idx (aid)}
              {@const a = byId.get(aid)}
              {#if a}
                {@const active = selectedId === aid}
                {@const dimmed = !visibleSet.has(aid)}
                {@const col = idx % 3}
                {@const row = Math.floor(idx / 3)}
                <g
                  class="author-node"
                  class:active
                  class:dimmed
                  role="button"
                  tabindex="0"
                  aria-label={`${a.name} (${t(`shiwen.cat.${a.cat}`)})`}
                  aria-pressed={active}
                  onclick={() => selectAuthor(aid, true)}
                  onkeydown={(e) => onAuthorKey(e, aid)}
                >
                  <rect
                    x={cl.lx + col * 52}
                    y={cl.ly + 6 + row * 21}
                    width="48"
                    height="18"
                    rx="4"
                    class={`chip-bg chip-${a.cat}`}
                    class:active
                  />
                  <text
                    x={cl.lx + col * 52 + 24}
                    y={cl.ly + 19 + row * 21}
                    text-anchor="middle"
                    class="chip-txt"
                    class:active
                  >{a.name.replace(/（.*）/, '')}</text>
                </g>
              {/if}
            {/each}
          {/each}
        </svg>
      </section>

      <section class="card roster-card" aria-label={t('shiwen.roster')}>
        <h2>{t('shiwen.roster')}</h2>
        <div class="roster-chips">
          {#each visibleAuthors as a (a.id)}
            <button
              type="button"
              class={`author-chip cat-${a.cat}`}
              class:active={selectedId === a.id}
              onclick={() => selectAuthor(a.id, false)}
            >
              <span class={`swatch swatch-${a.cat}`} aria-hidden="true"></span>
              <span class="aname" lang="zh-Hant">{a.name}</span>
              <span class="acnt">{a.totalReadings}</span>
            </button>
          {/each}
        </div>
      </section>
    </aside>
  </div>

  <section class="card xilian-card" aria-label={t('shiwen.xilian.title')}>
    <div class="xilian-head">
      <h2>{t('shiwen.xilian.title')}</h2>
      <span class="ui-count">{visibleXilian.length} / {rawXilian.authors.length}</span>
    </div>
    <div class="table-wrap">
      <table class="xilian-table">
        <thead>
          <tr>
            <th scope="col">{t('shiwen.xilian.author')}</th>
            <th scope="col">{t('shiwen.xilian.fq')}</th>
            <th scope="col">{t('shiwen.xilian.initClasses')}</th>
            <th scope="col">{t('shiwen.xilian.finalClasses')}</th>
            {#each xilianPairs as pair (pair.id)}
              <th scope="col" lang="zh-Hant">{pair.label}</th>
            {/each}
          </tr>
        </thead>
        <tbody>
          {#each visibleXilian as xa (xa.id)}
            <tr class:active-row={selectedId === xa.id}>
              <td>
                <button type="button" class="xl-author" onclick={() => selectAuthor(xa.id, true, null)}>
                  <span class={`swatch swatch-${xa.cat}`} aria-hidden="true"></span>
                  <span lang="zh-Hant">{xa.name}</span>
                </button>
              </td>
              <td class="num">{xa.fqCount}</td>
              <td class="num">{xa.initClassCount}</td>
              <td class="num">{xa.finalClassCount}</td>
              {#each xilianPairs as pair (pair.id)}
                {@const cell = xa.pairs[pair.id]}
                <td class="num">
                  {#if cell.directCount > 0 || cell.chainCount > 0}
                    <button
                      type="button"
                      class="mix-pill"
                      class:active={selectedId === xa.id && activePairId === pair.id}
                      onclick={() => selectAuthor(xa.id, true, pair.id)}
                    >{cell.directCount}{#if cell.chainCount > 0}<small>/{cell.chainCount}</small>{/if}</button>
                  {:else}
                    <span class="clear-dot">—</span>
                  {/if}
                </td>
              {/each}
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </section>

  <section class="card readings-panel" bind:this={readingsEl} aria-live="polite">
    <div class="author-head">
      <div class="author-meta">
        <span class={`badge badge-${selected.cat}`}>{t(`shiwen.cat.${selected.cat}`)}</span>
        <h2 lang="zh-Hant">{selected.name}</h2>
        <span class="era" lang="zh-Hant">{selected.era}</span>
        <span class="origin" lang="zh-Hant">
          {selected.origin}{#if selected.qiao} → <b>僑{selected.qiao}</b>{/if}
        </span>
        <span class="src" lang="zh-Hant">{selected.source}</span>
      </div>
      <div class="author-stats">
        <span>{t('shiwen.kind.fq')}: <b>{selected.fqCount}</b></span>
        <span>{t('shiwen.kind.zy')}: <b>{selected.zyCount}</b></span>
        {#if selectedXilian}
          <span>{t('shiwen.xilian.initClasses')}: <b>{selectedXilian.initClassCount}</b></span>
          <span>{t('shiwen.xilian.finalClasses')}: <b>{selectedXilian.finalClassCount}</b></span>
        {/if}
      </div>
    </div>

    {#if selectedXilian}
      <div class="pair-strip" role="toolbar" aria-label={t('shiwen.xilian.title')}>
        {#each xilianPairs as pair (pair.id)}
          {@const pr = selectedXilian.pairs[pair.id]}
          {@const mixed = pr.directCount > 0 || pr.chainCount > 0}
          <button
            type="button"
            class="pair-flag"
            class:mixed
            class:active={activePairId === pair.id}
            aria-pressed={activePairId === pair.id}
            onclick={() => (activePairId = activePairId === pair.id ? null : pair.id)}
          >
            <span lang="zh-Hant">{pair.label}</span>
            {#if mixed}
              <b>{pr.directCount}</b>
            {:else}
              <span class="clear-lbl">{t('shiwen.xilian.allClear')}</span>
            {/if}
          </button>
        {/each}
      </div>

      {#if activePairId}
        {@const pairMeta = xilianPairs.find(p => p.id === activePairId)}
        {@const pr = selectedXilian.pairs[activePairId]}
        {#if pairMeta && pr}
          <div class="mix-detail">
            <div class="mix-detail-head">
              <strong lang="zh-Hant">{pairMeta.label}（{pairMeta.aLabel} ↔ {pairMeta.bLabel}）</strong>
              <span class="ui-count">{t('shiwen.xilian.mixedEntries')}: {pr.directCount} · {t('shiwen.xilian.mixedChains')}: {pr.chainCount}</span>
            </div>
            {#if pr.chains.length > 0}
              <div class="chain-list">
                {#each pr.chains as ch, ci (ci)}
                  <span class="chain-pill" lang="zh-Hant">
                    {pairMeta.aLabel}[{ch.a.join('')}] ↔ {pairMeta.bLabel}[{ch.b.join('')}]
                  </span>
                {/each}
              </div>
            {/if}
            {#if pr.entries.length > 0}
              <div class="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">{t('shiwen.col.classic')}</th>
                      <th scope="col">{t('shiwen.col.headword')}</th>
                      <th scope="col">{t('shiwen.col.reading')}</th>
                      <th scope="col">{t('shiwen.col.note')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {#each pr.entries as item, idx (`${item.c}-${item.h}-${item.r}-${idx}`)}
                      <tr>
                        <td class="col-c" lang="zh-Hant">{item.c}<small>{item.v}</small></td>
                        <td class="col-h" lang="zh-Hant">
                          <button type="button" class="sign" onclick={() => choose(item.w)}>{item.h}</button>
                          <small class="pos-tag">{item.wPos}</small>
                        </td>
                        <td class="col-r" lang="zh-Hant">
                          <button type="button" class="sign" onclick={() => choose(item.u)}>{item.r}</button>
                          <small class="pos-tag">{item.uPos}</small>
                        </td>
                        <td class="col-n" lang="zh-Hant">{item.n}</td>
                      </tr>
                    {/each}
                  </tbody>
                </table>
              </div>
            {:else if pr.chains.length === 0}
              <p class="empty-msg">{t('shiwen.xilian.none')}</p>
            {/if}
          </div>
        {/if}
      {/if}
    {/if}

    <div class="filter-bar">
      <div class="seg" role="group" aria-label={t('shiwen.filterKind')}>
        <button type="button" class:active={readingKind === 'all'} aria-pressed={readingKind === 'all'} onclick={() => (readingKind = 'all')}>{t('shiwen.kind.all')}</button>
        <button type="button" class:active={readingKind === 'fq'} aria-pressed={readingKind === 'fq'} onclick={() => (readingKind = 'fq')}>{t('shiwen.kind.fq')}</button>
        <button type="button" class:active={readingKind === 'zy'} aria-pressed={readingKind === 'zy'} onclick={() => (readingKind = 'zy')}>{t('shiwen.kind.zy')}</button>
      </div>
      {#if classics.length > 1}
        <select class="ui-input classic-select" aria-label={t('shiwen.filterClassic')} bind:value={classicFilter}>
          <option value="all">{t('shiwen.allClassics')}</option>
          {#each classics as c (c)}
            <option value={c}>{c}</option>
          {/each}
        </select>
      {/if}
      <input
        type="search"
        class="ui-input search-box"
        placeholder={t('shiwen.searchPlaceholder')}
        bind:value={query}
      />
      <span class="ui-count">
        {shownReadings.length} / {selected.readings.length}{#if selected.readings.length < selected.totalReadings} ({t('shiwen.sampledOf')} {selected.totalReadings}){/if}
      </span>
    </div>

    {#if shownReadings.length === 0}
      <p class="empty-msg">{selected.readings.length === 0 ? t('shiwen.noReadingsInSample') : t('shiwen.noMatches')}</p>
    {:else}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">{t('shiwen.col.classic')}</th>
              <th scope="col">{t('shiwen.col.headword')}</th>
              <th scope="col">{t('shiwen.col.kind')}</th>
              <th scope="col">{t('shiwen.col.reading')}</th>
              <th scope="col">{t('shiwen.col.note')}</th>
            </tr>
          </thead>
          <tbody>
            {#each shownReadings as item, idx (`${item.c}-${item.h}-${item.r}-${idx}`)}
              <tr>
                <td class="col-c" lang="zh-Hant">{item.c}<small>{item.v}</small></td>
                <td class="col-h" lang="zh-Hant">
                  {#each [...item.h] as ch, ci (ci)}
                    <button type="button" class="sign" onclick={() => choose(ch)}>{ch}</button>
                  {/each}
                </td>
                <td class="col-k"><span class={`ktag ktag-${item.k}`}>{t(`shiwen.kind.${item.k}`)}</span></td>
                <td class="col-r" lang="zh-Hant">
                  {#each [...item.r] as ch, ci (ci)}
                    {#if ch === '反' || ch === '切' || ch === '音'}
                      <span class="op">{ch}</span>
                    {:else}
                      <button type="button" class="sign" onclick={() => choose(ch)}>{ch}</button>
                    {/if}
                  {/each}
                </td>
                <td class="col-n" lang="zh-Hant">{item.n}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </section>

  <details class="card source-card">
    <summary>{t('shiwen.sources')}</summary>
    <p class="src-note">
      {t('shiwen.editionLabel')}: <a href={data.edition.sourceUrl} target="_blank" rel="noopener noreferrer" lang="zh-Hant">{data.edition.title}</a> ({data.edition.volumeCount} · {data.edition.totalExtracted}) — <span lang="zh-Hant">{data.edition.volumes.join('、')}</span>.
    </p>
    <p class="src-note">{t('shiwen.sourceNote')}</p>
  </details>
</div>

<style>
  .shiwen-page {
    --sw-north: light-dark(#1e4d7b, #6ea8e0);
    --sw-wu: light-dark(#1c6b4a, #5ec496);
    --sw-qiao: light-dark(#b93822, #ee7e66);
    --sw-unknown: light-dark(#6c5b7b, #b6a2c9);
    --sw-ocean: light-dark(#dce8ef, #10202e);
    --sw-land: light-dark(#f5efe2, #1b242e);
    --sw-land-stroke: light-dark(#8a9aa5, #3a4c5e);
    --sw-river: light-dark(#7aa4be, #3d6b8a);
    --sw-lake: light-dark(#c5dce9, #173044);
    --sw-halo: light-dark(#f5efe2, #1b242e);

    max-width: 1360px;
    margin: 0 auto;
    padding: 20px 24px 48px;
    display: grid;
    gap: 14px;
    min-width: 0;
  }

  .title-row { display: flex; align-items: baseline; gap: 12px; }
  .title-row .ui-count { margin-inline-start: auto; }
  h1, h2, p { margin: 0; }
  h1 { font-size: var(--ui-text-xl); font-weight: 600; }
  .subtitle { margin-top: 6px; font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); line-height: 1.55; }

  .cat-bar { display: flex; flex-wrap: wrap; gap: 8px; }
  .cat-pill {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 5px 11px; border-radius: 999px;
    border: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface); color: var(--ui-color-ink);
    font-size: var(--ui-text-sm); cursor: pointer;
  }
  .cat-pill.active { border-color: var(--ui-color-accent); background: var(--p-active); font-weight: 600; }
  .cat-pill .cnt { font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }

  .swatch { width: 9px; height: 9px; display: inline-block; flex: none; }
  .swatch-north { border-radius: 50%; background: var(--sw-north); }
  .swatch-wu { transform: rotate(45deg); background: var(--sw-wu); }
  .swatch-qiao { border-radius: 50%; background: var(--sw-qiao); }
  .swatch-unknown { border-radius: 2px; background: var(--sw-unknown); }

  .map-grid { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(320px, 1fr); gap: 14px; align-items: start; }
  @media (max-width: 980px) { .map-grid { grid-template-columns: 1fr; } }

  .card {
    border: 1px solid var(--ui-color-border);
    border-radius: var(--ui-radius-md);
    background: var(--ui-color-surface);
    min-width: 0;
  }
  .map-card, .inset-card { overflow: hidden; }
  .inset-head {
    padding: 6px 12px;
    font-size: var(--ui-text-xs);
    font-weight: 600;
    color: var(--ui-color-ink);
    border-bottom: 1px solid var(--ui-color-border);
    background: var(--p-sunken);
  }
  .side-col { display: grid; gap: 12px; min-width: 0; }

  .geo-svg { display: block; width: 100%; height: auto; font-family: var(--ui-font-script); }
  .ocean { fill: var(--sw-ocean); }
  .land { fill: var(--sw-land); stroke: var(--sw-land-stroke); stroke-width: 1; }
  .lake { fill: var(--sw-lake); stroke: var(--sw-river); stroke-width: 0.8; }
  .river { fill: none; stroke: var(--sw-river); stroke-width: 1.3; stroke-linecap: round; }
  .inset-rect { fill: var(--sw-wu); fill-opacity: 0.07; stroke: var(--sw-wu); stroke-width: 1.4; stroke-dasharray: 5,3; }
  .inset-tag { font-size: 12px; font-weight: 700; fill: var(--sw-wu); }

  .mig-arc { fill: none; stroke: var(--sw-qiao); stroke-width: 1.35; stroke-dasharray: 5,3.5; opacity: 0.45; transition: opacity .15s, stroke-width .15s; }
  .mig-arc.active { opacity: 1; stroke-width: 2.5; stroke-dasharray: none; }
  .mig-arc.dimmed { opacity: 0.1; }
  .qiao-arrow-head { fill: var(--sw-qiao); opacity: 0.85; }

  .author-node { cursor: pointer; transition: opacity .15s; }
  .author-node:focus-visible { outline: 2px solid var(--ui-color-accent); }
  .author-node.dimmed { opacity: 0.18; }
  .dot-north { fill: var(--sw-north); stroke: var(--sw-halo); stroke-width: 1.6; }
  .dot-wu { fill: var(--sw-wu); stroke: var(--sw-halo); stroke-width: 1.4; }
  .dot-wu-mini { fill: var(--sw-wu); stroke: var(--sw-halo); stroke-width: 1; }
  .dot-wu-mini.dimmed { opacity: 0.18; }
  .dot-qiao-origin { fill: var(--sw-halo); stroke: var(--sw-qiao); stroke-width: 2.2; }
  .dot-qiao-badge { fill: var(--sw-qiao); stroke: var(--sw-halo); stroke-width: 1.4; }
  .qiao-char { font-size: 10px; font-weight: 700; fill: light-dark(#fff, #111922); pointer-events: none; }
  .qiao-char-sm { font-size: 8.5px; font-weight: 700; fill: light-dark(#fff, #111922); pointer-events: none; }

  .lbl { font-size: 13px; font-weight: 700; paint-order: stroke; stroke: var(--sw-halo); stroke-width: 3.5; }
  .lbl-north { fill: var(--sw-north); }
  .lbl-qiao { fill: var(--sw-qiao); }
  .sub-lbl { font-size: 10.5px; fill: var(--ui-color-ink-muted); paint-order: stroke; stroke: var(--sw-halo); stroke-width: 3; }
  .author-node.active .lbl { font-size: 14.5px; text-decoration: underline; }

  .leader { stroke: var(--ui-color-border-strong); stroke-width: 1; stroke-dasharray: 2.5,2.5; }
  .inset-place { font-size: 11.5px; font-weight: 700; fill: var(--ui-color-ink); paint-order: stroke; stroke: var(--sw-halo); stroke-width: 3; }
  .chip-bg { fill: var(--ui-color-surface); stroke-width: 1.2; }
  .chip-wu { stroke: var(--sw-wu); }
  .chip-qiao { stroke: var(--sw-qiao); }
  .chip-bg.active.chip-wu { fill: var(--sw-wu); }
  .chip-bg.active.chip-qiao { fill: var(--sw-qiao); }
  .chip-txt { font-size: 11.5px; font-weight: 600; fill: var(--ui-color-ink); pointer-events: none; }
  .chip-txt.active { fill: light-dark(#fff, #111922); }

  .roster-card { padding: 10px 12px; }
  .roster-card h2 { font-size: var(--ui-text-sm); font-weight: 600; margin-bottom: 8px; }
  .roster-chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .author-chip {
    display: inline-flex; align-items: center; gap: 5px;
    padding: 3px 8px; border-radius: var(--ui-radius-sm);
    border: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface); color: var(--ui-color-ink);
    font-size: var(--ui-text-xs); cursor: pointer;
  }
  .author-chip.active { border-color: var(--ui-color-accent); background: var(--p-active); font-weight: 700; }
  .author-chip .acnt { color: var(--ui-color-ink-muted); font-size: 11px; }

  .readings-panel { padding: 14px 16px; display: grid; gap: 12px; }
  .author-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; }
  .author-meta { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
  .author-meta h2 { font-size: var(--ui-text-lg); font-weight: 700; }
  .era, .src { font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .origin { font-size: var(--ui-text-sm); }
  .author-stats { display: flex; gap: 12px; font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); }
  .author-stats b { color: var(--ui-color-ink); }

  .badge { padding: 2px 7px; border-radius: 4px; font-size: 11px; font-weight: 700; color: light-dark(#fff, #111922); }
  .badge-north { background: var(--sw-north); }
  .badge-wu { background: var(--sw-wu); }
  .badge-qiao { background: var(--sw-qiao); }
  .badge-unknown { background: var(--sw-unknown); }

  .filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .seg { display: inline-flex; border: 1px solid var(--ui-color-border); border-radius: var(--ui-radius-sm); overflow: hidden; }
  .seg button {
    border: 0; background: var(--ui-color-surface); color: var(--ui-color-ink);
    padding: 5px 10px; font-size: var(--ui-text-xs); cursor: pointer;
  }
  .seg button + button { border-inline-start: 1px solid var(--ui-color-border); }
  .seg button.active { background: var(--p-active); font-weight: 600; }
  .classic-select { padding: 4px 8px; font-size: var(--ui-text-xs); }
  .search-box { padding: 4px 10px; font-size: var(--ui-text-xs); min-width: 180px; }
  .filter-bar .ui-count { margin-inline-start: auto; }

  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: var(--ui-text-sm); }
  th, td { padding: 6px 8px; border-bottom: 1px solid var(--ui-color-border); text-align: left; vertical-align: middle; }
  th { font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); font-weight: 500; white-space: nowrap; }
  .col-c { white-space: nowrap; }
  .col-c small { margin-inline-start: 4px; color: var(--ui-color-ink-muted); font-size: 11px; }
  .col-h, .col-r { white-space: nowrap; font-family: var(--ui-font-script); font-size: 17px; }
  .col-n { font-family: var(--ui-font-script); color: var(--ui-color-ink-muted); font-size: var(--ui-text-xs); }
  .op { color: var(--ui-color-ink-muted); font-size: 13px; margin-inline: 1px; }
  .sign {
    border: 0; background: transparent; color: inherit; font: inherit;
    padding: 0 1px; cursor: pointer; border-radius: 3px;
  }
  .sign:hover { background: var(--p-hover); color: var(--ui-color-accent); }

  .ktag { padding: 1px 6px; border-radius: 3px; font-size: 11px; font-weight: 600; white-space: nowrap; }
  .ktag-fq { background: light-dark(#e6eff8, #1a3047); color: var(--sw-north); }
  .ktag-zy { background: light-dark(#e4f3ec, #17362a); color: var(--sw-wu); }

  .empty-msg { font-size: var(--ui-text-sm); color: var(--ui-color-ink-muted); padding: 12px 0; }
  .xilian-card { padding: 14px 16px; display: grid; gap: 10px; }
  .xilian-head { display: flex; align-items: baseline; gap: 8px; }
  .xilian-head h2 { font-size: var(--ui-text-base); font-weight: 700; }
  .xilian-table .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .xilian-table tr.active-row { background: var(--p-active); }
  .xl-author {
    display: inline-flex; align-items: center; gap: 6px;
    border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; padding: 2px 0;
  }
  .xl-author:hover { color: var(--ui-color-accent); }
  .mix-pill {
    display: inline-flex; align-items: baseline; gap: 1px;
    padding: 1px 7px; border-radius: 999px;
    border: 1px solid light-dark(#d97706, #b45309);
    background: light-dark(#fef3c7, #3b2406);
    color: light-dark(#92400e, #fcd34d);
    font-size: 12px; font-weight: 600; cursor: pointer;
  }
  .mix-pill small { font-weight: 400; opacity: 0.8; font-size: 10px; }
  .mix-pill.active { border-color: var(--ui-color-accent); outline: 1px solid var(--ui-color-accent); }
  .clear-dot { color: var(--ui-color-ink-muted); opacity: 0.45; }

  .pair-strip { display: flex; flex-wrap: wrap; gap: 6px; }
  .pair-flag {
    display: inline-flex; align-items: center; gap: 6px;
    padding: 4px 10px; border-radius: 999px;
    border: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface); color: var(--ui-color-ink);
    font-size: var(--ui-text-xs); cursor: pointer;
  }
  .pair-flag.mixed {
    border-color: light-dark(#d97706, #b45309);
    background: light-dark(#fffbeb, #2a1a05);
    color: light-dark(#92400e, #fcd34d);
  }
  .pair-flag.active { border-color: var(--ui-color-accent); box-shadow: 0 0 0 1px var(--ui-color-accent); }
  .clear-lbl { color: var(--ui-color-ink-muted); font-size: 11px; }

  .mix-detail {
    padding: 10px 12px; border-radius: var(--ui-radius-sm);
    border: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface-subtle, var(--ui-color-surface));
    display: grid; gap: 8px;
  }
  .mix-detail-head { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; font-size: var(--ui-text-sm); }
  .chain-list { display: flex; flex-wrap: wrap; gap: 6px; }
  .chain-pill {
    padding: 2px 8px; border-radius: var(--ui-radius-sm);
    border: 1px solid var(--ui-color-border);
    background: var(--ui-color-surface);
    font-size: var(--ui-text-xs); font-family: var(--ui-font-script);
  }
  .pos-tag { margin-inline-start: 4px; font-size: 11px; font-family: var(--ui-font-sans, sans-serif); color: var(--ui-color-ink-muted); }

  .source-card { padding: 10px 14px; }
  .source-card summary { cursor: pointer; font-weight: 600; font-size: var(--ui-text-sm); }
  .src-note { margin-top: 8px; font-size: var(--ui-text-xs); color: var(--ui-color-ink-muted); line-height: 1.55; }
</style>
