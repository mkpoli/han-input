<script>
  import { t } from '../lib/i18n.svelte.js'

  /**
   * @type {{
   *   id: string,
   *   label: string,
   *   items: readonly { path: string, label: string }[],
   *   current: string,
   *   mobile: boolean,
   *   onnavigate: (event: MouseEvent, path: string) => void,
   * }}
   */
  let { id, label, items, current, mobile, onnavigate } = $props()

  const uid = $props.id()
  const menuId = $derived(`nav-${id}-${uid}`)
  const anchorName = $derived(`--nav-${id}-${uid}`)
  const active = $derived(items.some(item => item.path === current))

  let expanded = $state(false)
  let hoverPreview = false
  /** @type {HTMLLIElement | null} */
  let root = $state(null)
  /** @type {HTMLButtonElement | null} */
  let trigger = $state(null)
  /** @type {HTMLUListElement | null} */
  let menu = $state(null)

  const supportsAnchor = () => typeof CSS !== 'undefined' && CSS.supports('position-area', 'block-end')

  function positionFallback() {
    if (!trigger || !menu || supportsAnchor()) return
    const rect = trigger.getBoundingClientRect()
    const size = menu.getBoundingClientRect()
    const gap = 6
    const pad = 8
    let top = 0
    let left = 0
    if (mobile) {
      top = rect.top - size.height - gap
      if (top < pad) top = rect.bottom + gap
      left = rect.left
    } else {
      left = rect.right + gap
      if (left + size.width > innerWidth - pad) left = rect.left - size.width - gap
      top = rect.top
    }
    left = Math.max(pad, Math.min(left, innerWidth - size.width - pad))
    top = Math.max(pad, Math.min(top, innerHeight - size.height - pad))
    menu.style.left = `${left}px`
    menu.style.top = `${top}px`
  }

  /** @param {ToggleEvent} event */
  function onToggle(event) {
    const isOpen = event.newState === 'open'
    expanded = isOpen
    if (isOpen) {
      positionFallback()
    } else {
      hoverPreview = false
    }
  }

  /** @param {PointerEvent} event */
  function onPointerEnter(event) {
    if (mobile || event.pointerType === 'touch' || !matchMedia('(hover: hover)').matches) return
    if (!menu || typeof menu.showPopover !== 'function' || menu.matches(':popover-open')) return
    hoverPreview = true
    try {
      /** @type {any} */ (menu).showPopover({ source: trigger })
    } catch {
      menu.showPopover()
    }
  }

  function onPointerLeave() {
    if (!hoverPreview || !menu || typeof menu.hidePopover !== 'function') return
    if (menu.matches(':popover-open')) menu.hidePopover()
  }

  /** @param {MouseEvent} event */
  function onTriggerClick(event) {
    if (hoverPreview) {
      hoverPreview = false
      event.preventDefault()
    }
  }

  /** @param {FocusEvent} event */
  function onFocusOut(event) {
    const next = event.relatedTarget
    if (next instanceof Node && root?.contains(next)) return
    if (next && menu && typeof menu.hidePopover === 'function' && menu.matches(':popover-open')) {
      menu.hidePopover()
    }
  }

  /** @param {MouseEvent} event @param {string} path */
  function choose(event, path) {
    onnavigate(event, path)
    if (menu && typeof menu.hidePopover === 'function' && menu.matches(':popover-open')) {
      menu.hidePopover()
    }
  }
</script>

<li
  class="nav-dropdown"
  bind:this={root}
  onpointerenter={onPointerEnter}
  onpointerleave={onPointerLeave}
  onfocusout={onFocusOut}
>
  <button
    class="nav-trigger"
    class:on={active}
    class:open={expanded}
    type="button"
    bind:this={trigger}
    aria-expanded={expanded}
    aria-controls={menuId}
    popovertarget={menuId}
    popovertargetaction="toggle"
    style:anchor-name={anchorName}
    onclick={onTriggerClick}
  >
    <span>{t(label)}</span>
    <svg class="chevron" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
  <ul
    id={menuId}
    class="dropdown-list ui-menu"
    popover="auto"
    bind:this={menu}
    style:position-anchor={anchorName}
    ontoggle={onToggle}
  >
    {#each items as item (item.path)}
      {@const isCurrent = current === item.path}
      <li>
        <a
          class="ui-menu-item dropdown-item"
          href="/{item.path}"
          aria-current={isCurrent ? 'page' : undefined}
          onclick={event => choose(event, item.path)}
        >
          <span class="dropdown-label">{t(item.label)}</span>
          {#if isCurrent}
            <svg class="check" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path d="m3 8.5 3 3 7-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          {/if}
        </a>
      </li>
    {/each}
  </ul>
</li>

<style>
  .nav-dropdown {
    list-style: none;
    display: flex;
    flex-direction: column;
  }

  .nav-trigger {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--ui-space-3xs);
    inline-size: 100%;
    padding: var(--ui-space-sm) var(--ui-space-sm);
    border: 0;
    border-inline-start: 3px solid transparent;
    background: none;
    color: var(--p-rail-soft);
    font: inherit;
    font-size: var(--ui-text-sm);
    line-height: 1.25;
    text-align: center;
    cursor: pointer;
  }

  .nav-trigger:hover,
  .nav-trigger.open {
    color: var(--p-rail-ink);
    background: color-mix(in srgb, var(--p-rail-active) 55%, transparent);
  }

  .nav-trigger.on {
    color: #fff;
    background: var(--p-rail-active);
    border-inline-start-color: var(--p-seal);
    font-weight: var(--ui-weight-semibold);
  }

  .nav-trigger:focus-visible {
    outline: var(--ui-ring-width) solid var(--p-rail-ink);
    outline-offset: -2px;
  }

  .chevron {
    flex: none;
    transform: rotate(-90deg);
    transition: transform var(--ui-duration-fast) var(--ui-ease);
  }

  .nav-trigger.open .chevron {
    transform: rotate(0deg);
  }

  .dropdown-list {
    inline-size: max-content;
    min-inline-size: 10.5rem;
    max-inline-size: calc(100dvw - 2 * var(--ui-space-lg));
    block-size: auto;
    height: auto;
    overflow: visible;
    color: var(--ui-color-ink);
  }

  .dropdown-list li {
    list-style: none;
  }

  .dropdown-item {
    align-items: center;
    justify-content: space-between;
    gap: var(--ui-space-md);
  }

  .dropdown-item[aria-current='page'] {
    font-weight: var(--ui-weight-semibold);
  }

  .dropdown-label {
    flex: 1;
    min-inline-size: 0;
  }

  .check {
    flex: none;
    color: var(--ui-color-accent-ink);
  }

  @supports (position-area: block-end) {
    .dropdown-list {
      inset: auto;
      margin: 0;
      margin-inline-start: var(--ui-space-xs);
      position-area: inline-end span-block-end;
      position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline;
    }

    .dropdown-list::before {
      content: '';
      position: absolute;
      inset-block: 0;
      inset-inline-end: 100%;
      inline-size: var(--ui-space-xs);
    }
  }

  @supports not (position-area: block-end) {
    .dropdown-list {
      position: fixed;
      inset: auto;
      margin: 0;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .dropdown-list {
      opacity: 0;
      translate: -4px 0;
      transition: opacity var(--ui-duration-fast) var(--ui-ease),
        translate var(--ui-duration-fast) var(--ui-ease),
        display var(--ui-duration-fast) var(--ui-ease),
        overlay var(--ui-duration-fast) var(--ui-ease);
      transition-behavior: allow-discrete;
    }

    .dropdown-list:is(:popover-open, .\:popover-open) {
      opacity: 1;
      translate: 0 0;
      @starting-style {
        opacity: 0;
        translate: -4px 0;
      }
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .chevron {
      transition: none;
    }
  }

  @media (max-width: 900px) {
    .nav-dropdown {
      flex: none;
      flex-direction: row;
    }

    .nav-trigger {
      inline-size: auto;
      padding: var(--ui-space-xs) var(--ui-space-sm);
      border-inline-start: 0;
      border-block-end: 2px solid transparent;
      white-space: nowrap;
    }

    .nav-trigger.on {
      border-block-end-color: var(--p-seal);
    }

    .chevron {
      transform: rotate(180deg);
    }

    .nav-trigger.open .chevron {
      transform: rotate(0deg);
    }

    @supports (position-area: block-end) {
      .dropdown-list {
        margin-inline-start: 0;
        margin-block-end: var(--ui-space-xs);
        position-area: block-start span-inline-end;
        position-try-fallbacks: flip-inline, flip-block, flip-block flip-inline;
      }

      .dropdown-list::before {
        inset-block: auto;
        inset-inline: 0;
        inset-block-start: 100%;
        inline-size: auto;
        block-size: var(--ui-space-xs);
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      .dropdown-list {
        translate: 0 4px;
      }

      .dropdown-list:is(:popover-open, .\:popover-open) {
        translate: 0 0;
        @starting-style {
          opacity: 0;
          translate: 0 4px;
        }
      }
    }
  }

  @media (forced-colors: active) {
    .nav-trigger.on {
      border-inline-start-color: Highlight;
    }

    @media (max-width: 900px) {
      .nav-trigger.on {
        border-block-end-color: Highlight;
      }
    }

    .dropdown-item[aria-current='page'] {
      outline: 1px solid Highlight;
    }
  }
</style>
