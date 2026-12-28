<script>
  // The reader's settings: the light or dark side, the interface language and the account. The same
  // rows serve the desktop popover and the phone's settings sheet.
  import { i18n, LOCALES, setLocale, t } from '../lib/i18n.svelte.js'
  import { setTheme, ui } from '../lib/ui.svelte.js'
  import { account, loadAccount, signInHref, signOut } from '../lib/account.svelte.js'

  loadAccount()
  const signIn = $derived(signInHref())
</script>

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
        <a class="ui-button" data-size="sm" href={signIn}>{t('account.signIn')}</a>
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
  .person{display:flex;align-items:center;justify-content:space-between;gap:var(--ui-space-sm);min-width:0}
  .name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>
