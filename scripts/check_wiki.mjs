// Browser regression checks against a built site.
//   bun run build && bun scripts/check_wiki.mjs
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { existsSync, readdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { serveDist } from './serve-dist.mjs'

const cache = join(homedir(), '.cache/ms-playwright')
const executablePath = process.env.CHROMIUM_PATH ?? readdirSync(cache).filter(name => name.startsWith('chromium-')).sort().reverse()
  .map(name => join(cache, name, 'chrome-linux64/chrome')).find(existsSync)
if (!executablePath) throw new Error('Set CHROMIUM_PATH to a Chromium executable')
const browser = await chromium.launch({ executablePath })

/** @param {import('playwright-core').Page} page */
const editor = page => page.locator('dialog[open]:not(.sheet)')
/** @param {import('playwright-core').Page} page */
const edit = page => page.locator('aside').getByRole('button', { name:'Edit', exact:true }).first().click()
/** @param {import('playwright-core').Page} page */
const save = page => editor(page).getByRole('button', { name:'Save on this device' }).click()

try {
  const context = await browser.newContext({ viewport:{width:1350,height:870}, locale:'en-US' })
  await serveDist(context, resolve(process.env.SITE_DIR ?? 'dist'))
  await context.routeWebSocket('**/*', () => {})
  /** @type {() => void} */
  let release = () => {}
  const delayed = new Promise(resolve => { release = () => resolve(undefined) })
  await context.route('**/api/wiki?*', async route => {
    const request = route.request()
    if (request.method() === 'GET') return route.fulfill({json:[]})
    await delayed
    return route.fulfill({json:{...request.postDataJSON(), rev:1, time:1, actor:'test', suggestion:0}})
  })
  const a = await context.newPage()
  const b = await context.newPage()
  context.setDefaultTimeout(8000)
  for (const page of [a,b]) {
    await page.goto('https://test.invalid/hun?c=4EBA')
    await edit(page)
    await editor(page).getByLabel('Meaning', {exact:true}).fill(page === a ? 'First draft' : 'Second draft')
  }
  await save(a)
  await editor(b).getByText(/changed in another tab/).waitFor()
  await editor(b).getByText(/First draft/).waitFor()
  await editor(b).getByRole('button', {name:/Apply my changes/}).click()
  assert.equal(await editor(b).getByLabel('Meaning', {exact:true}).inputValue(), 'Second draft')
  await save(b)
  await a.locator('aside').getByText('Second draft', {exact:true}).waitFor()

  await edit(a)
  const request = a.waitForRequest(req => req.method() === 'POST')
  await editor(a).getByRole('button', {name:'Publish'}).click()
  await request
  await edit(b)
  await editor(b).getByLabel('Meaning', {exact:true}).fill('Newer draft')
  await save(b)
  release()
  await editor(a).waitFor({state:'hidden'})
  await a.locator('aside').getByText('Newer draft', {exact:true}).waitFor()
  assert.match(await a.evaluate(() => localStorage.getItem('han-input:hun:v1') ?? ''), /Newer draft/)

  const hold = new Promise(resolve => { release = () => resolve(undefined) })
  await a.route('**/api/wiki?*', async route => {
    if (route.request().method() === 'POST') await hold
    await route.fallback()
  })
  const post = a.locator('main').getByRole('button', { name:/New post/ })
  await post.click()
  await editor(a).getByLabel('Content').fill('First post')
  await editor(a).getByLabel('Field or topic').fill('Test')
  const sent = a.waitForRequest(req => req.method() === 'POST')
  await editor(a).getByRole('button', {name:'Publish'}).click()
  await sent
  await editor(a).getByRole('button', {name:'Close'}).click()
  await post.click()
  await editor(a).getByLabel('Content').fill('Next post')
  release()
  await a.locator('main').getByRole('button', {name:/Posts · 1/}).waitFor()
  assert.equal(await editor(a).getByLabel('Content').inputValue(), 'Next post')
  await context.close()
} finally {
  await browser.close()
}
