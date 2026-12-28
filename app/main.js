// Han Input: find a Chinese character through whatever way in the reader has, then go on to the
// sites that say more about it.
import { mount } from 'svelte'
import App from './App.svelte'
import { startLocale } from './lib/i18n.svelte.js'
import './app.css'

// An `await` at the top of this file would make the build split the main script into dozens of small ones.
startLocale().then(() => mount(App, { target: /** @type {HTMLElement} */ (document.getElementById('app')) }))
