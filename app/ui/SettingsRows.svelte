<script>
  // The reader's settings: the light or dark side, the interface language and the account. The same
  // rows serve the desktop popover and the phone's settings sheet.
  import { i18n, LOCALES, setLocale, t } from '../lib/i18n.svelte.js'
  import { setTheme, ui } from '../lib/ui.svelte.js'
  import { account, loadAccount, signInHref, signOut } from '../lib/account.svelte.js'

  loadAccount()
  const signIn = $derived(signInHref())
  let signingIn = $state(false)
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let signInReset

  function resetSignIn() {
    clearTimeout(signInReset)
    signInReset = undefined
    signingIn = false
  }

  $effect(() => () => clearTimeout(signInReset))

  /** @param {MouseEvent} event */
  function startSignIn(event) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    if (signingIn) { event.preventDefault(); return }
    signingIn = true
    clearTimeout(signInReset)
    // Recover if the user cancels navigation with browser Stop or the request stalls out.
    signInReset = setTimeout(resetSignIn, 15_000)
  }
</script>

<svelte:window onpageshow={resetSignIn} />

<div class="settings-rows">
  <label class="settings-row">
    <span class="ui-label">{t('theme.label')}</span>
    <span class="ui-select-wrap">
      <select class="ui-select" value={ui.theme}
        onchange={(/** @type {Event & { currentTarget: HTMLSelectElement }} */ event) => setTheme(/** @type {'auto' | 'light' | 'dark'} */ (event.currentTarget.value))}>
        <option value="auto">{t('theme.auto')}</option>
        <option value="light">{t('theme.light')}</option>
        <option value="dark">{t('theme.dark')}</option>
      </select>
    </span>
  </label>

  <label class="settings-row">
    <span class="ui-label">{t('lang.label')}</span>
    <span class="ui-select-wrap">
      <select class="ui-select" value={i18n.locale}
        onchange={async (/** @type {Event & { currentTarget: HTMLSelectElement }} */ event) => {
          const select = event.currentTarget
          await setLocale(/** @type {any} */ (select.value))
          // A language that could not be fetched leaves the present one, and the box says so.
          select.value = i18n.locale
        }}>
        {#each LOCALES as locale (locale.key)}<option value={locale.key} lang={locale.key}>{locale.name}</option>{/each}
      </select>
    </span>
  </label>

  {#if account.person || account.offered}
    <div class="settings-row">
      <span class="ui-label">{t('account.label')}</span>
      {#if account.person}
        <span class="person"><span class="name">{account.person.name || t('account.unnamed')}</span>
          <button type="button" class="ui-button" data-size="sm" onclick={signOut}>{t('account.signOut')}</button></span>
      {:else}
        <a class="ui-button" class:signing-in={signingIn} data-size="sm" href={signIn} aria-busy={signingIn || undefined} onclick={startSignIn}>{t('account.signIn')}{#if signingIn}…{/if}</a>
      {/if}
    </div>
  {/if}
</div>

<style>
  .settings-rows{display:grid}
  .settings-row{display:grid;grid-template-columns:92px minmax(0,1fr);align-items:center;gap:var(--ui-space-md);padding-block:var(--ui-space-md);border-bottom:1px solid var(--ui-color-border)}
  .settings-row:last-child{border-bottom:0}
  .settings-row > :global(.ui-select-wrap){inline-size:100%}
  .settings-row > a{justify-self:start}
  .settings-row > a.signing-in{opacity:.65;cursor:progress}
  .person{display:flex;align-items:center;justify-content:space-between;gap:var(--ui-space-sm);min-width:0}
  .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
