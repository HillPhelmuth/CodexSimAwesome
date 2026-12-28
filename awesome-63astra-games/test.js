import { existsSync } from 'node:fs'
import { server } from './preview.js'
import { chromium } from '../awesome-boxing/node_modules/playwright/index.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH ||
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find((path) => existsSync(path)),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  server.listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const page = await browser.newPage({ viewport: { width: 1366, height: 870 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto('http://127.0.0.1:' + server.address().port)
  await page.evaluate(() => document.fonts.ready)
  const github = page.getByRole('link', { name: 'View repository on GitHub' })
  assert.equal(await github.getAttribute('href'), 'https://github.com/HillPhelmuth/CodexSimAwesome')
  assert(await github.isVisible())
  assert(await github.locator('img').evaluate((image) => image.complete && image.naturalWidth > 0))
  if (process.env.SHOTS) await page.screenshot({ path: 'desktop.jpg' })
  await page.click('#next')
  assert.equal(await page.textContent('h1'), 'Ringside')
  await page.click('#like')
  await page.click('#saved')
  await page.reload()
  assert.equal(await page.locator('article').count(), 1)
  await page.click('#all')
  await page.waitForSelector('#hero:visible')
  await page.selectOption('select', 'Shooter')
  assert.equal(await page.textContent('h3'), 'Iron Vespers')
  await page.selectOption('select', 'Snowboarding')
  const snowboard = page.getByRole('link', { name: 'Fall Line Snowboarding' })
  assert.equal(await snowboard.getAttribute('href'), '#play/snowboard')
  assert(await snowboard.locator('img').evaluate((image) => image.decode().then(() => image.naturalWidth > 0)))
  await page.selectOption('select', '')
  for (const link of await page.locator('article a').all()) {
    console.log(await link.textContent())
    const route = await link.getAttribute('href')
    await link.click()
    const frame = page.frameLocator('iframe')
    await frame
      .locator('#root :is(button,canvas):visible')
      .first()
      .waitFor({ timeout: 10000 })
    if (route === '#play/snowboard') {
      assert.equal(await page.textContent('#player small'), 'Local modes only')
      await frame.getByRole('button', { name: 'Local ride' }).waitFor()
      await frame.getByRole('button', { name: 'Ride now' }).click()
      await frame.locator('.hud').waitFor({ timeout: 20000 })
      await frame.locator('canvas:visible').first().waitFor()
    }
    if (await page.isVisible('#full')) {
      await page.click('#full')
      await page.waitForFunction(() => !!document.fullscreenElement)
      await page.evaluate(() => document.exitFullscreen())
    }
    await page.click('#exit')
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  assert(await github.isVisible())
  assert(await github.evaluate((link) => link.getBoundingClientRect().right <= innerWidth))
  if (process.env.SHOTS) await page.screenshot({ path: 'phone.jpg' })
  assert.deepEqual(errors, [])
} finally {
  server.close()
  await browser.close()
}
