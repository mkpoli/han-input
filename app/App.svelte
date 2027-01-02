<script>
  // The frame: a dark rail of pages down the side, the finder in the middle, the card of the open
  // character on the right (a sheet on a phone), and the text being written docked along the bottom.
  import { onMount, tick, untrack } from 'svelte'
  import { pageOf } from './lib/paths.js'
  import { NAV_SECTIONS, navGroupOf, backDetailOr, go, route } from './lib/route.svelte.js'
  import { installScroll } from './lib/scroll.js'
  import { pageRoom, cardRoom, inDialectSet } from './lib/wiki.svelte.js'
  import { pageMetadata } from './lib/title.js'
  import { applySeo, localeOf } from './lib/seo.js'
  import { ui, applyTheme, closeRecord, hideSheet } from './lib/ui.svelte.js'
  import { toast } from './lib/clip.svelte.js'
  import { i18n, t } from './lib/i18n.svelte.js'
  import { COMMUNITY_LABEL, communityUrl } from './lib/community.js'
  import Writing from './ui/Writing.svelte'
  import SettingsRows from './ui/SettingsRows.svelte'
  import Card from './ui/Card.svelte'
  import SiteSelect from './ui/SiteSelect.svelte'
  import { loadPage, pageComponent } from './lib/pages.svelte.js'
  import { isBouyeiFormsQuery } from './lib/bouyei-forms.js'
  import { traditionView } from './lib/traditions.js'

  const traditionNotes = () => import('./ui/TraditionNotes.svelte')
  const dialectCard = () => import('./ui/DialectCard.svelte')
  const proposalCard = () => import('./ui/ProposalCard.svelte')
  const musicCard = () => import('./ui/MusicCard.svelte')

  $effect(() => route.page === 'notfound' ? undefined : pageRoom().connect())
  $effect(() => cardRoom()?.connect())
  applyTheme()
  let settings = $state(false)
  let mobile = $state(matchMedia('(max-width: 900px)').matches)
  let railHeight = $state(0)
  /** @type {Record<string, boolean>} */
  let openGroups = $state({})
  /** @type {string | null} */
  let mobileGroup = $state(null)
  /** @type {HTMLElement} */
  let railEl
  /** @type {HTMLDialogElement} */
  let sheet
  /** @type {HTMLElement} */
  let card
  /** @type {HTMLElement} */
  let shell
  let sheetHeaderHeight = $state(0)
  let sheetStatusHeight = $state(0)
  /** @type {number | null} */
  let savedScroll = null
  /** @type {HTMLElement | null} */
  let resumeFocus = null

  onMount(() => {
    const media = matchMedia('(max-width: 900px)')
    const resize = () => {
      const next = media.matches
      const scroll = savedScroll ?? card.scrollTop
      if (next) {
        const active = document.activeElement
        if (!notesInCard && active instanceof HTMLElement && card.contains(active)) {
          resumeFocus = active
          const main = document.querySelector('main')
          if (main) { main.tabIndex = -1; main.focus() }
          ui.sheet = true
        }
        savedScroll = scroll
        sheet.append(card)
      } else {
        const active = document.activeElement
        const focused = sheet.open && active instanceof HTMLElement && active !== card && card.contains(active) && !active.closest('.back') ? active : null
        if (sheet.open) sheet.close()
        shell.insertBefore(card, sheet)
        const restored = document.activeElement
        savedScroll = scroll
        hideSheet()
        void tick().then(() => {
          if (!media.matches) {
            card.scrollTop = scroll
            savedScroll = null
            if (focused?.isConnected && card.contains(focused) && document.activeElement === restored) focused.focus({ preventScroll: true })
          }
        })
      }
      mobile = next
    }
    if (media.matches) resize()
    media.addEventListener('change', resize)
    return () => {
      media.removeEventListener('change', resize)
      if (sheet.open) sheet.close()
      if (card.parentElement !== shell && sheet.parentElement === shell) shell.insertBefore(card, sheet)
      hideSheet()
    }
  })

  $effect(() => {
    if (!mobile) return
    if (ui.sheet && !sheet.open) {
      sheet.showModal()
      if (savedScroll !== null) { card.scrollTop = savedScroll; savedScroll = null }
      if (resumeFocus?.isConnected) resumeFocus.focus({ preventScroll: true })
      resumeFocus = null
    } else if (!ui.sheet && sheet.open) {
      savedScroll = card.scrollTop
      sheet.close()
    }
  })

  $effect(() => {
    if (ui.sheet && toast.message) ui.sheetNoticeId = toast.id
  })

  function keepFocusVisible() {
    if (!sheet.open || !mobile) return
    const active = document.activeElement
    if (!(active instanceof HTMLElement) || !card.contains(active) || active.closest('.back')) return
    const bounds = active.getBoundingClientRect()
    const view = card.getBoundingClientRect()
    if (bounds.top < view.top + sheetHeaderHeight) card.scrollTop -= view.top + sheetHeaderHeight - bounds.top + 4
    else if (bounds.bottom > view.bottom - sheetStatusHeight) card.scrollTop += bounds.bottom - (view.bottom - sheetStatusHeight) + 4
  }

  $effect(() => {
    void sheetHeaderHeight
    void sheetStatusHeight
    if (mobile && ui.sheet) void tick().then(keepFocusVisible)
  })

  function dismissSheet() {
    backDetailOr(() => {
      if (ui.record && !route.c) closeRecord()
      else { ui.dialect = ''; ui.music = null; hideSheet() }
    })
  }

  const showBouyeiForms = $derived(route.page === 'series' && isBouyeiFormsQuery(route.q))
  const pageName = $derived(showBouyeiForms ? 'bouyei-forms' : pageOf(`/${route.page}${route.method && `/${route.method}`}`))
  const Page = $derived(pageComponent(pageName))
  $effect(() => { const name = pageName; untrack(() => void loadPage(name)) })
  $effect(() => {
    void route.method
    const { title, description } = showBouyeiForms
      ? {title:'series.forms',description:'series.formsNote'}
      : pageMetadata(pageName)
    const name = t('app.name')
    applySeo(route.page, location.pathname, {
      title: route.page === '' ? `${name} — ${t(title)}` : `${t(title)} — ${name}`,
      description: t(description),
    }, localeOf(new URLSearchParams(location.search).get('lang')))
  })
  const OWNER = /** @type {Record<string, string>} */ ({ m: 'methods', v: 'readings' })
  const notesInCard = $derived(route.page === 'traditions' && ['genealogy', 'proposals', 'list'].includes(traditionView(route.q).view) && !mobile && !route.c && !ui.record)
  /** What stands in the card's place on some pages, each a script file of its own. @type {(() => Promise<{ default: import('svelte').Component<any> }>) | null} */
  const sidePanel = $derived(notesInCard ? traditionNotes
    : (route.page === 'dialects' || inDialectSet()) && ui.dialect && !route.c ? dialectCard
    : route.page === 'music' && ui.music && !route.c ? musicCard
    : ui.record && !route.c ? proposalCard : null)
  const current = $derived(OWNER[route.page] ?? route.page)
  const activeGroup = $derived(navGroupOf(current))

  $effect(() => {
    if (activeGroup) untrack(() => { openGroups[activeGroup] = true })
  })

  $effect(() => {
    if (!mobile) mobileGroup = null
  })

  $effect(() => {
    if (!mobile) return
    void current
    void tick().then(() => {
      const target = railEl?.querySelector('.nav-link[aria-current="page"], .group-toggle.has-active')
      if (target instanceof HTMLElement) target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
  })

  /** @param {string} id */
  function toggleGroup(id) {
    if (mobile) {
      settings = false
      mobileGroup = mobileGroup === id ? null : id
    } else {
      openGroups[id] = !openGroups[id]
    }
  }

  /** @param {string} id */
  function focusGroupTrigger(id) {
    const trigger = railEl?.querySelector(`button[data-group="${id}"]`)
    if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true })
  }

  /** @param {MouseEvent} event @param {string} page */
  function nav(event, page) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return
    event.preventDefault()
    const closed = mobileGroup
    const fromSubmenu = Boolean(closed && document.activeElement instanceof Node && railEl?.querySelector(`#nav-group-${closed}`)?.contains(document.activeElement))
    mobileGroup = null
    settings = false
    ui.dialect = ''
    ui.music = null
    go(page)
    if (closed && fromSubmenu) focusGroupTrigger(closed)
  }

  /** @param {FocusEvent} event */
  function railFocusOut(event) {
    if (!mobile || !mobileGroup) return
    const next = event.relatedTarget
    if (next instanceof Node && !railEl?.contains(next)) mobileGroup = null
  }

  /** @param {PointerEvent} event */
  function outsideClick(event) {
    if (!mobileGroup && !settings) return
    const target = event.target
    if (target instanceof Node && railEl?.contains(target)) return
    mobileGroup = null
    settings = false
  }

  /** @param {KeyboardEvent} event */
  function keys(event) {
    const target = /** @type {HTMLElement} */ (event.target)
    if (event.key === '/' && !ui.sheet && !target.closest('input, textarea, [contenteditable]')) {
      const input = /** @type {HTMLElement | null} */ (document.querySelector('[data-primary]'))
      if (input) { event.preventDefault(); input.focus() }
    }
    if (event.key === 'Escape') {
      settings = false
      if (mobileGroup) {
        const closed = mobileGroup
        mobileGroup = null
        focusGroupTrigger(closed)
      }
    }
  }
</script>

<svelte:window onkeydown={keys} onpointerdown={outsideClick} />

<div class="shell" bind:this={shell}>
  <nav class="rail" bind:this={railEl} bind:clientHeight={railHeight} style:--rail-h="{railHeight}px" onfocusout={railFocusOut} aria-label={t('nav.label')}>
    <div class="site">
      <SiteSelect home={event => nav(event, '')}><span class="seal ui-script" aria-hidden="true">字</span></SiteSelect>
    </div>
    <ul class="pages">
      {#each NAV_SECTIONS as section (section.kind === 'link' ? section.path : section.id)}
        {#if section.kind === 'link'}
          <li class="nav-item" class:nav-bottom={section.path === 'about'}>
            <a
              class="nav-link"
              href="/{section.path}"
              class:on={current === section.path}
              aria-current={current === section.path ? 'page' : undefined}
              onpointerenter={() => loadPage(section.path)}
              onfocus={() => loadPage(section.path)}
              onclick={event => nav(event, section.path)}
            >{t(section.label)}</a>
          </li>
        {:else}
          {@const open = mobile ? mobileGroup === section.id : Boolean(openGroups[section.id])}
          {@const hasActive = activeGroup === section.id}
          <li class="nav-group" class:open class:has-active={hasActive}>
            <button
              type="button"
              class="group-toggle"
              class:has-active={hasActive}
              data-group={section.id}
              aria-expanded={open}
              aria-controls="nav-group-{section.id}"
              onclick={() => toggleGroup(section.id)}
            >
              <span class="group-label">{t(section.label)}</span>
              <svg class="chevron" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true">
                <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
            <ul id="nav-group-{section.id}" class="subpages" hidden={!open}>
              {#each section.items as entry (entry.path)}
                <li>
                  <a
                    class="sub-link"
                    href="/{entry.path}"
                    class:on={current === entry.path}
                    aria-current={current === entry.path ? 'page' : undefined}
                    onpointerenter={() => loadPage(entry.path)}
                    onfocus={() => loadPage(entry.path)}
                    onclick={event => nav(event, entry.path)}
                  >{t(entry.label)}</a>
                </li>
              {/each}
            </ul>
          </li>
        {/if}
      {/each}
    </ul>
    <div class="settings">
      <button class="gear" type="button" aria-label={t('settings.label')} title={t('settings.label')} aria-expanded={settings} onclick={() => { mobileGroup = null; settings = !settings }}>
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>
      </button>
      {#if settings}<div class="pop ui-popover" role="dialog" aria-label={t('settings.label')}><SettingsRows /></div>{/if}
    </div>
  </nav>

  <main class="finder" {@attach installScroll}>
    {#if Page}{#key pageName + route.method}<Page {notesInCard} />{/key}
    {:else if Page === null}
      <div role="status" class="ui-hint">{t('charset.error')}
        <button type="button" class="ui-button" data-size="sm" onclick={() => location.reload()}>{t('charset.retry')}</button>
      </div>
    {:else}<p class="ui-hint" role="status">{t('charset.loading')}</p>{/if}
    {#if route.page !== 'notfound'}
      <footer class="foot ui-hint">
        <a href={communityUrl(i18n.locale)} target="_blank" rel="noopener noreferrer">{COMMUNITY_LABEL}</a> ·
        <a href="#feedback" data-feedback-open data-feedback-label>Feedback</a>
      </footer>
    {/if}
  </main>

  <aside class="card" class:in-sheet={mobile} bind:this={card} onfocusin={() => requestAnimationFrame(keepFocusVisible)} style:scroll-padding-block-start={mobile ? `calc(${sheetHeaderHeight}px + 4px)` : undefined} style:scroll-padding-block-end={mobile ? `calc(${sheetStatusHeight}px + 4px)` : undefined} style:padding-block-end={mobile ? `${sheetStatusHeight}px` : undefined} aria-label={t('card.label')}>
    {#if mobile}
      <div class="back" bind:clientHeight={sheetHeaderHeight}>
        <button class="ui-button" data-variant="quiet" data-size="sm" type="button" onclick={dismissSheet}>{t('card.back')}</button>
        <div class="sheet-status ui-hint ui-glyph-text" class:show={ui.sheet && !!toast.message} bind:clientHeight={sheetStatusHeight} role="status" aria-live="polite">{#if ui.sheet}{#key toast.id}{toast.message}{/key}{/if}</div>
      </div>
    {/if}
    {#if sidePanel}
      {#await sidePanel()}<p class="ui-hint panel-note" role="status">{t('charset.loading')}</p>
      {:then { default: Panel }}<Panel inCard />
      {:catch}<p class="ui-hint panel-note" role="status">{t('charset.error')}</p>{/await}
    {:else}<Card />{/if}
  </aside>
  <dialog class="sheet" bind:this={sheet} aria-label={t('card.label')} oncancel={event => { event.preventDefault(); dismissSheet() }}></dialog>

  <div class="dock"><Writing /></div>

  <div class="toast" role="status" aria-live="polite">{#if toast.message && !ui.sheet}{#key toast.id}<span class="ui-toast">{toast.message}</span>{/key}{/if}</div>
</div>

<style>
  .shell{--rail-w:148px;--card-w:440px;--dock-h:56px;display:grid;grid-template-columns:var(--rail-w) minmax(0,1fr) var(--card-w);grid-template-rows:minmax(0,1fr) var(--dock-h);block-size:100dvh}
  .rail{grid-row:1 / span 2;display:flex;flex-direction:column;align-items:stretch;background:var(--p-rail);color:var(--p-rail-ink);padding-block:var(--ui-space-lg)}
  .pages :is(a,button):focus-visible,.gear:focus-visible{outline-color:var(--p-rail-ink);outline-offset:-2px}
  .site{position:relative;display:flex;justify-content:center}
  .seal{display:grid;place-items:center;inline-size:48px;block-size:48px;border-radius:2px;background:var(--p-seal);color:#fff8f2;font-size:34px;line-height:1;text-decoration:none}
  .pages{list-style:none;margin:var(--ui-space-xl) 0 0;padding:0;display:flex;flex-direction:column;gap:2px}
  .nav-item,.nav-group{display:flex;flex-direction:column}
  .nav-bottom{margin-block-start:var(--ui-space-xs);padding-block-start:var(--ui-space-xs);border-block-start:1px solid color-mix(in srgb,var(--p-rail-soft) 22%,transparent)}
  .nav-link,.group-toggle{display:flex;align-items:center;inline-size:100%;min-block-size:32px;padding:var(--ui-space-xs) var(--ui-space-md);color:var(--p-rail-soft);text-decoration:none;font-size:var(--ui-text-sm);font-weight:var(--ui-weight-medium);border:0;border-inline-start:3px solid transparent;background:none;text-align:start;line-height:1.25}
  .group-toggle{justify-content:space-between;gap:var(--ui-space-2xs)}
  .nav-link:hover,.group-toggle:hover{color:var(--p-rail-ink);background:color-mix(in srgb,var(--p-rail-active) 55%,transparent)}
  .nav-link[aria-current='page']{color:#fff;background:var(--p-rail-active);border-inline-start-color:var(--p-seal);font-weight:var(--ui-weight-semibold)}
  .group-toggle.has-active{color:#fff;font-weight:var(--ui-weight-semibold)}
  .nav-group.has-active:not(.open) > .group-toggle{background:color-mix(in srgb,var(--p-rail-active) 65%,transparent);border-inline-start-color:var(--p-seal)}
  .chevron{flex:none;opacity:.72;rotate:-90deg;transition:rotate var(--ui-duration-fast) var(--ui-ease),opacity var(--ui-duration-fast) var(--ui-ease)}
  .nav-group.open > .group-toggle .chevron{rotate:0deg;opacity:1}
  .subpages{list-style:none;margin:2px 0 var(--ui-space-2xs);padding:2px 0;background:color-mix(in srgb,#000 18%,transparent)}
  .subpages[hidden]{display:none}
  .sub-link{display:flex;align-items:center;min-block-size:28px;padding:5px var(--ui-space-sm) 5px var(--ui-space-xl);color:var(--p-rail-soft);text-decoration:none;font-size:var(--ui-text-xs);line-height:1.3;border-inline-start:3px solid transparent}
  .sub-link:hover{color:var(--p-rail-ink);background:color-mix(in srgb,var(--p-rail-active) 50%,transparent)}
  .sub-link[aria-current='page']{color:#fff;background:var(--p-rail-active);border-inline-start-color:var(--p-seal);font-weight:var(--ui-weight-semibold)}
  .settings{position:relative;margin-block-start:auto;align-self:center}
  .gear{display:grid;place-items:center;inline-size:40px;block-size:40px;border:0;border-radius:var(--ui-radius-sm);background:none;color:var(--p-rail-soft);cursor:pointer}
  .gear:hover{color:var(--p-rail-ink);background:var(--p-rail-active)}
  .pop{position:absolute;inset-inline-start:calc(100% + var(--ui-space-sm));inset-block-end:0;z-index:var(--ui-z-menu);inline-size:320px;padding:var(--ui-space-2xs) var(--ui-space-lg);color:var(--ui-color-ink)}
  .finder{grid-column:2;grid-row:1;min-inline-size:0;overflow:auto;padding:var(--ui-space-3xl) clamp(var(--ui-space-xl),4vw,72px) var(--ui-space-3xl)}
  .foot{margin-top:var(--ui-space-4xl);font-size:var(--ui-text-2xs);color:var(--ui-color-ink-soft)}
  .foot a{color:inherit;text-underline-offset:2px}
  .card{grid-column:3;grid-row:1;overflow:auto;background:var(--ui-color-surface);border-inline-start:1px solid var(--ui-color-border);overscroll-behavior:contain}
  .panel-note{padding:var(--ui-space-lg)}
  .back{position:sticky;top:0;z-index:1;padding:var(--ui-space-sm);background:var(--ui-color-surface)}
  .sheet-status{position:fixed;inset-block-end:0;inset-inline:0;overflow-wrap:anywhere;background:var(--ui-color-surface)}
  .sheet-status.show{padding:var(--ui-space-sm) var(--ui-space-lg)}
  .card.in-sheet{grid-column:auto;block-size:100%;border:0}
  .sheet{position:fixed;inset:0;inline-size:100%;block-size:100%;max-inline-size:none;max-block-size:none;margin:0;padding:0;border:0;overflow:hidden}
  .sheet::backdrop{overflow:hidden;overscroll-behavior:contain}
  .dock{grid-column:2 / span 2;grid-row:2;min-inline-size:0}
  .toast{position:fixed;left:50%;bottom:calc(var(--dock-h) + var(--ui-space-lg));transform:translateX(-50%);z-index:var(--ui-z-toast);pointer-events:none}
  @media (min-width:901px){.pages{min-block-size:0;overflow-y:auto}}
  @media (max-width:1200px){.shell{--card-w:360px;--rail-w:132px}}
  @media (max-width:900px){
    .shell{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) var(--dock-h) auto}
    .rail{grid-column:1;grid-row:3;flex-direction:row;align-items:center;padding:var(--ui-space-2xs) var(--ui-space-xs) calc(var(--ui-space-2xs) + env(safe-area-inset-bottom));min-inline-size:0;z-index:var(--ui-z-menu)}
    .site{display:none}
    .pages{flex-direction:row;flex:1;align-items:stretch;gap:2px;margin:0;overflow-x:auto;scrollbar-width:none}
    .nav-item,.nav-group{flex:none;flex-direction:row}
    .nav-bottom{margin-block-start:0;padding-block-start:0;border-block-start:0;margin-inline-start:var(--ui-space-2xs);padding-inline-start:var(--ui-space-2xs);border-inline-start:1px solid color-mix(in srgb,var(--p-rail-soft) 24%,transparent)}
    .nav-link,.group-toggle{inline-size:auto;min-block-size:36px;padding:var(--ui-space-xs) var(--ui-space-sm);border-inline-start:0;border-block-end:2px solid transparent;white-space:nowrap}
    .nav-link[aria-current='page'],.group-toggle.has-active{border-block-end-color:var(--p-seal);color:#fff;background:var(--p-rail-active);font-weight:var(--ui-weight-semibold)}
    .nav-group.has-active:not(.open) > .group-toggle{border-inline-start-color:transparent;border-block-end-color:var(--p-seal)}
    .group-toggle[aria-expanded='true']{color:#fff;background:var(--p-rail-active)}
    .chevron{rotate:180deg}
    .nav-group.open > .group-toggle .chevron{rotate:0deg}
    .subpages:not([hidden]){position:fixed;inset-inline:0;inset-block-end:var(--rail-h,48px);z-index:var(--ui-z-menu);display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:var(--ui-space-2xs);margin:0;padding:var(--ui-space-sm) var(--ui-space-md);max-block-size:min(45dvh,280px);overflow-y:auto;background:var(--p-rail);border-block-start:1px solid color-mix(in srgb,var(--p-rail-soft) 26%,transparent);box-shadow:0 -8px 24px var(--ui-shadow-color-2)}
    .sub-link{min-block-size:36px;padding:var(--ui-space-xs) var(--ui-space-md);border-radius:var(--ui-radius-xs);font-size:var(--ui-text-sm)}
    .settings{margin:0}
    .pop{inset-inline-start:auto;inset-inline-end:0;inset-block-end:calc(100% + var(--ui-space-sm));inline-size:min(320px,calc(100vw - 32px))}
    .finder{grid-column:1;padding:var(--ui-space-xl) var(--ui-space-lg)}
    .dock{grid-column:1;grid-row:2}
  }
  @media (forced-colors:active){
    .nav-link[aria-current='page'],.sub-link[aria-current='page'],.group-toggle.has-active{border-color:Highlight}
    .subpages:not([hidden]){border:1px solid CanvasText}
  }
</style>
