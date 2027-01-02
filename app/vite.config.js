import { createHash } from 'node:crypto'
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import { deployGapScript } from './lib/deploy-gap.js'
import { LOCALE_KEY, firstLocale } from './lib/locale.js'
import { BOUYEI_FORMS } from './lib/bouyei-forms.js'
import { svelte } from '@sveltejs/vite-plugin-svelte'

/** Starts fetching the language, and the script and style files of the page an address names, while the main script is still on its way.
 * @returns {import('vite').Plugin} */
const preloadPages = () => ({
  name: 'preload-pages',
  transformIndexHtml: {
    order: 'post',
    handler(html, { bundle }) {
      if (!bundle) return
      const chunks = Object.values(bundle).filter(item => item.type === 'chunk')
      const entry = chunks.find(chunk => chunk.isEntry)
      const pages = readFileSync(join(import.meta.dirname, 'lib/pages.js'), 'utf8').matchAll(/^ {2}'?([\w-]*)'?: \(\) => import\('\.\.\/(pages\/\w+\.svelte)'\)/gmu)
      /** @type {Record<string, string[]>} */
      const files = {}
      for (const [, name, source] of pages) {
        const page = chunks.find(chunk => chunk.facadeModuleId?.endsWith(`/app/${source}`))
        if (!page) throw new Error(`no script file for ${source}`)
        /** @type {Set<string>} */
        const seen = new Set()
        const add = (/** @type {typeof page} */ chunk) => {
          if (chunk === entry || seen.has(chunk.fileName)) return
          seen.add(chunk.fileName)
          for (const style of chunk.viteMetadata?.importedCss ?? []) seen.add(style)
          for (const file of chunk.imports) { const next = chunks.find(item => item.fileName === file); if (next) add(next) }
        }
        add(page)
        files[name] = [...seen]
      }
      const languages = Object.fromEntries(['en', 'ja', 'zh-Hans', 'zh-Hant', 'ko'].map(locale => {
        const file = chunks.find(chunk => chunk.facadeModuleId?.endsWith(`/messages/${locale}.json`))
        if (!file) throw new Error(`no file for the language ${locale}`)
        return [locale, file.fileName]
      }))
      const script = `${firstLocale};let k=null;try{k=localStorage.getItem('${LOCALE_KEY}')}catch{};for(const f of [(${JSON.stringify(languages)})[firstLocale(new URLSearchParams(location.search).get('lang'),k,navigator.language)],...((m,p)=>m[/^\\/series\\/?$/.test(location.pathname)&&${BOUYEI_FORMS}.test(new URLSearchParams(location.search).get('q')??'')?'bouyei-forms':p.join('-')]??m[p[0]??'']??[])(${JSON.stringify(files)},location.pathname.split('/').filter(Boolean))]){const l=document.createElement('link');l.rel=f.endsWith('.css')?'preload':'modulepreload';if(l.rel=='preload')l.as='style';l.href='/'+f;document.head.append(l)}`
      return [{ tag: 'script', children: deployGapScript(), injectTo: 'head-prepend' }, { tag: 'script', children: script, injectTo: 'head' }]
    },
  },
})

/** A digest of the set lists, codes and tables, for `lib/charset-url.js`. */
const charsetsVersion = () => {
  const digest = createHash('sha256')
  const base = join(import.meta.dirname, 'public/charsets')
  for (const file of globSync(['*.{json,txt,tsv}', 'tables/*'], { cwd: base }).sort()) digest.update(file).update(readFileSync(join(base, file)))
  return JSON.stringify(digest.digest('hex').slice(0, 12))
}

// The Han Input site, a static build served at the root of its address.
export default defineConfig({
  root: import.meta.dirname,
  base: '/',
  // `scripts/deploy.mjs` names the version of the data it uploads; a local build has none.
  define: { __CHARSETS_VERSION__: charsetsVersion(), __DATA_VERSION__: JSON.stringify(process.env.HAN_INPUT_DATA_VERSION ?? '') },
  plugins: [svelte(), preloadPages()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    // The IDS editor fetches its tables as files of their own, gzip ones included. A font stays a file, so that it is
    // fetched only when a character needs it.
    assetsInlineLimit: file => file.includes('ids-input') || file.endsWith('.woff2') ? false : undefined,
  },
  // The IDS editor's description search runs in a module worker that imports the adapter.
  worker: { format: 'es' },
  // Both packages resolve their workers and data from their own files, so they stay out of pre-bundling.
  optimizeDeps: { exclude: ['ids-input', 'han-compose', '@han-compose/composer'] },
})
