import { defineConfig } from 'vite'
import { svelte } from '@sveltejs/vite-plugin-svelte'

// The Han Input site, a static build served at the root of its address.
export default defineConfig({
  root: import.meta.dirname,
  base: '/',
  plugins: [svelte()],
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
