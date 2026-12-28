// Han Input: find a Chinese character through whatever way in the reader has, then go on to the
// sites that say more about it.
import { mount } from 'svelte'
import App from './App.svelte'
import { i18n, loadLocale } from './lib/i18n.svelte.js'
import './app.css'

// A language that cannot be fetched gives way to English; without that too, the keys themselves are shown. An `await` at
// the top of this file would make the build split the main script into dozens of small ones.
loadLocale(i18n.locale).catch(() => loadLocale('en').then(() => { i18n.locale = 'en' })).catch(() => {})
  .then(() => mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')) }))
