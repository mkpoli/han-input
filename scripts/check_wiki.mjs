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
  const hunPage = 'https://test.invalid/hun?c=4EBA'
  await a.goto(hunPage)
  await edit(a)
  await save(a)
  await b.goto(hunPage)
  await b.getByRole('button', {name:/My drafts/}).click()
  for (const page of [a,b]) {
    await page.getByRole('button', {name:'Publish draft'}).waitFor()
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
  await a.getByRole('button', {name:/My drafts/}).click()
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
  // A shared draft opens on another device without changing either browser's saved copy.
  await context.grantPermissions(['clipboard-read','clipboard-write'])
  await b.getByRole('button', { name:'Copy draft link' }).click()
  const link = await b.evaluate(() => navigator.clipboard.readText())
  assert.match(link, /^https:\/\/test\.invalid\/hun#draft=/)
  const other = await browser.newContext({ viewport:{width:1350,height:870}, locale:'en-US' })
  await serveDist(other, resolve(process.env.SITE_DIR ?? 'dist'))
  await other.routeWebSocket('**/*', () => {})
  let writes = 0
  await other.route('**/api/wiki?*', route => {
    if (route.request().method() === 'POST') writes++
    return route.fulfill({json:[]})
  })
  const recipient = await other.newPage()
  recipient.setDefaultTimeout(8000)
  // Even a link carrying the server's current revision must not preapprove an overwrite.
  const payload = JSON.parse(Buffer.from(new URL(link).hash.slice(7), 'base64url').toString())
  payload.base = 9
  await recipient.goto('https://test.invalid/hun#draft=' + Buffer.from(JSON.stringify(payload)).toString('base64url'))
  await editor(recipient).getByText(/Shared draft/).waitFor()
  assert.equal(await editor(recipient).getByLabel('Meaning', {exact:true}).inputValue(), 'Newer draft')
  assert.equal(await recipient.evaluate(() => localStorage.getItem('han-input:hun:v1')), null)
  assert.equal(new URL(recipient.url()).hash, '')
  assert.equal(writes, 0)
  await recipient.goto('https://test.invalid/hun#draft=bad')
  await recipient.waitForFunction(() => !location.hash)
  await save(recipient)
  await recipient.getByText('This draft link is invalid.').waitFor()
  assert.equal(await recipient.evaluate(() => JSON.parse(localStorage.getItem('han-input:hun:v1') ?? '[]')[0].base), 0)
  await recipient.getByRole('button', { name:'Publish draft' }).waitFor()
  assert.equal(writes, 0)
  await other.close()

  b.once('dialog', dialog => dialog.dismiss())
  await b.getByRole('button', { name:'Publish draft' }).click()
  await b.locator('aside').getByText('Newer draft', {exact:true}).waitFor()
  b.once('dialog', dialog => dialog.accept())
  const publication = b.waitForRequest(req => req.method() === 'POST')
  await b.getByRole('button', { name:'Publish draft' }).click()
  const change = (await publication).postDataJSON()
  assert.equal(change.action, 'publish')
  assert.equal(change.data.gloss, 'Newer draft')
  await b.getByRole('button', { name:'Publish draft' }).waitFor({state:'hidden'})
  await context.close()
} finally {
  await browser.close()
}
