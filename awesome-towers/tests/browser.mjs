import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'
import { preview } from 'vite'
import { blankProfile } from '../src/game/content.js'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const executablePath = [
  process.env.BROWSER_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find((p) => p && existsSync(p))
let browser
try {
  browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  const press = (key) => page.keyboard.press(key)
  const click = (name) => page.getByText(name, { exact: true }).first().click()
  const wait = (selector) => page.locator(selector).first().waitFor({ timeout: 10000 })
  const cash = async (value) =>
    page.waitForFunction(
      (v) => document.querySelector('.cash')?.textContent.startsWith(v),
      String(value),
      { timeout: 6000 },
    )
  await page.goto(server.resolvedUrls.local[0])
  await click('Field guide')
  await click('Fusions')
  await click('Prism Cannon')
  await click('Enemies')
  assert.equal(await page.locator('.species button').count(), 14)
  await page.locator('.species button').filter({ hasText: 'Duskwing' }).click()
  await wait('canvas[aria-label="Duskwing model"]')
  await page.locator('.species button').filter({ hasText: 'Cinder King' }).click()
  await wait('canvas[aria-label="Cinder King model"]')
  await page.getByLabel('Close', { exact: true }).click()
  await click('Play campaign')
  assert.equal(await page.locator('.level:disabled').count(), 4)
  await click('Hard')
  await page.getByText('1 rune every 3 kills').waitFor()
  await click('Enter fortress')
  await cash(275)
  await press('b')
  await page.getByText('14 enemies · 3 types').waitFor()
  assert.equal(await page.locator('.species button').count(), 3)
  await press('b')
  await press('Tab')
  await wait('.tactical')
  await press('c')
  await press('3')
  await page.mouse.click(600, 438)
  await cash(210)
  await press('c')
  await press('1')
  await page.mouse.move(633, 438)
  await wait('.fusion')
  await page.mouse.click(633, 438)
  await cash(165)
  await press('f')
  await page.getByText('Prism Cannon forged').waitFor({ timeout: 5000 })
  await press('z')
  await cash(165)
  await press('z')
  await cash(210)
  await press('l')
  await press('l')
  await press('1')
  await page.mouse.click(656, 329)
  await cash(165)
  await press('g')
  await page.getByText('Wave 1 / 6').waitFor()
  await press('h')
  await wait('.commands button:disabled')
  await press('Space')
  await page.mouse.down()
  await page.waitForTimeout(700)
  await page.mouse.up()
  await press('p')
  await click('Save & exit')
  await page.reload()
  await click('Continue')
  await cash(165)
  const saved = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('awesome-towers:campaign:v1')),
  )
  assert.equal(saved.checkpoint.difficulty, 'hard')
  assert.equal(saved.checkpoint.towers.length, 2)
  assert.equal(saved.checkpoint.towers[1].n[1], -1)
  console.log(
    'Passed menu, tactical targeting, fusion, undo, ceiling construction, combat, checkpoint and reload',
  )
  // Check that profiles from the three-map release retain their progress.
  await page.evaluate(
    (p) => localStorage.setItem('awesome-towers:campaign:v1', JSON.stringify(p)),
    {
      unlocked: 2,
      cleared: [0, 1, 2],
      items: [],
      gear: [
        [-1, -1],
        [-1, -1],
        [-1, -1],
      ],
      checkpoint: null,
    },
  )
  await page.reload()
  await click('Play campaign')
  assert.equal(await page.locator('.level:disabled').count(), 1)
  assert.equal(await page.locator('.level').nth(3).isEnabled(), true)
  for (const map of [1, 2, 3, 4]) {
    const profile = {
      ...blankProfile(),
      items: [0, 1, 2, 3],
      unlocked: map,
      checkpoint: {
        map,
        wave: 5,
        core: 500,
        hero: map % 3,
        runes: 5,
        cash: 345,
        kills: 0,
        towers: [],
      },
    }
    await page.evaluate(
      (p) => localStorage.setItem('awesome-towers:campaign:v1', JSON.stringify(p)),
      profile,
    )
    await page.reload()
    await click('Continue')
    await cash(345)
    if (map === 3) {
      await press('b')
      await wait('.species button')
      assert.equal(await page.locator('.species button').count(), 10)
      await page.locator('.species button').filter({ hasText: 'Rimefang' }).click()
      await wait('canvas[aria-label="Rimefang model"]')
      await press('b')
      await press('Tab')
      await press('3')
      await page.mouse.click(600, 438)
      await cash(280)
      await page.mouse.move(601, 437)
      await wait('.levelHint')
      await press('u')
      await page.getByText('Cannon · Level 2').waitFor()
      await press('u')
      await page.getByText('Cannon · Level 3').waitFor()
      await press('z')
      await page.locator('.tip b').filter({ hasText: 'Cannon · Lv 2' }).waitFor()
      await press('Tab')
    }
    await press('t')
    await page.locator('.panel nav button').first().click()
    await click('Gravity Core')
    await wait('.loot.equipped')
    await page.getByLabel('Close', { exact: true }).click()
    await press('g')
    await press('h')
    await wait('.commands button:disabled')
    await wait('.boss')
    assert.ok(await page.locator('.boss').isVisible())
    await press('p')
    await click('Restart wave')
    await wait('.goWave')
    if (map === 3) {
      const checkpoint = await page.evaluate(
        () => JSON.parse(localStorage.getItem('awesome-towers:campaign:v1')).checkpoint,
      )
      assert.equal(checkpoint.towers[0].level, 2)
      assert.equal(checkpoint.runes, 3)
    }
    console.log('Passed map ' + (map + 1) + ' gear selection, hazard, boss arrival and retry')
  }
  const offline = await browser.newPage()
  offline.on('pageerror', (e) => errors.push(e.message))
  offline.on('request', (req) => {
    if (/^https?:/.test(req.url())) errors.push(req.url())
  })
  await offline.context().setOffline(true)
  await offline.goto(pathToFileURL('dist/Awesome-Towers.html').href)
  const textures = await offline.evaluate(async () => {
    const files = [...document.querySelectorAll('meta[name="game-texture"]')]
    return Promise.all(
      files.map(async (file) => {
        const image = new Image()
        image.src = file.content
        await image.decode()
        return file.content.startsWith('data:image/png') && image.naturalWidth > 0 ? file.id : null
      }),
    )
  })
  assert.deepEqual(textures.sort(), ['brush', 'horizons', 'stone', 'valley'])
  await offline.getByText('Play campaign', { exact: true }).click()
  await offline.locator('.level').first().click()
  await offline.waitForSelector('.goWave', { timeout: 10000 })
  await offline.keyboard.press('b')
  await offline.getByText('12 enemies · 3 types').waitFor()
  await offline.locator('.species button').nth(1).click()
  await offline.waitForSelector('canvas[aria-label="Gloomfang model"]')
  await offline.keyboard.press('b')
  await offline.keyboard.press('g')
  await offline.getByText('Wave 1 / 6').waitFor()
  await offline.getByText('Rifts opening on the main road!').waitFor()
  console.log(
    'Passed offline textures, wave preview, rift warning, launch and wave start without network requests',
  )
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  await server.close()
}
