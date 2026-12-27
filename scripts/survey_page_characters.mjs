// Run with bun scripts/survey_page_characters.mjs before scripts/build_page_fonts.py. Opens every page of the menu on the
// live site and writes the rare characters each shows while it opens to scripts/sources/page-characters.json, for what no
// data file tells: members' edits and the first rows of large tables.
import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { NAV } from '../app/lib/paths.js'

const SITE = 'https://han.mkpo.li'
const SETTLE_MS = 30_000

function browserPath() {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  const cache = join(homedir(), '.cache/ms-playwright')
  for (const dir of readdirSync(cache).filter(name => name.startsWith('chromium-')).sort().reverse()) {
    for (const candidate of [join(cache, dir, 'chrome-linux64/chrome'), join(cache, dir, 'chrome-linux/chrome')]) {
      if (existsSync(candidate)) return candidate
    }
  }
  throw new Error('no Chromium under ~/.cache/ms-playwright; set CHROMIUM_PATH')
}

const browser = await chromium.launch({ executablePath: browserPath() })
/** @type {Record<string, string>} */
const out = {}
for (const { path } of NAV) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  // Rows come and go while a page loads, and each asks for its font.
  await page.addInitScript(() => {
    const seen = /** @type {any} */ (window).__seen = new Set()
    const watch = new MutationObserver(() => { for (const char of document.body.textContent ?? '') if (char >= '\u3400') seen.add(char) })
    document.addEventListener('DOMContentLoaded', () => watch.observe(document.body, { subtree: true, childList: true, characterData: true }))
  })
  await page.goto(`${SITE}/${path}`, { timeout: 60_000, waitUntil: 'domcontentloaded' })
  await page.waitForTimeout(SETTLE_MS)
  const text = await page.evaluate(() => [.../** @type {any} */ (window).__seen].join('') + document.body.textContent)
  await page.close()
  const rare = [...new Set(text)].filter(char => {
    const code = char.codePointAt(0) ?? 0
    return (code >= 0x3400 && code < 0x4dc0) || (code >= 0x9fa6 && code < 0xa000) || (code >= 0x20000 && code < 0x34000)
  }).sort()
  console.log(`/${path}: ${rare.length}`)
  if (rare.length) out[`/${path}`] = rare.join('')
}
await browser.close()
writeFileSync(new URL('sources/page-characters.json', import.meta.url), JSON.stringify(out, null, 1) + '\n')
