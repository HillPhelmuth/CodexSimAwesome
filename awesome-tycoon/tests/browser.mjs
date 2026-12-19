import { festival } from './festival.mjs'
import { serialize } from '../src/game/sim.js'
import { openPark } from './park.mjs'
import assert from 'node:assert/strict'
for (const [width, height, edge] of [
  [1366, 768, false],
  [1440, 900, true],
]) {
  const { page, browser, errors } = await openPark(width, height, edge)
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => btn(name).click()
  page.setDefaultTimeout(15000)
  try {
    await page.locator('.stage canvas').first().waitFor()
    await click('Pause')
    const value = async () => page.locator('.stat strong').first().textContent()
    const cash = await value()
    const initialTime = await page.locator('.clock strong').textContent()
    await click('Rides')
    await page.locator('.entry').filter({ hasText: 'Teacups' }).click()
    const unit = Math.min(width / 36, height / 24.7),
      a = 0.49
    const tile = async (x, z) =>
      page.mouse.click(
        width / 2 + unit * (x * Math.cos(a) - z * Math.sin(a)),
        height / 2 +
          unit * ((x * Math.sin(a) + z * Math.cos(a)) * Math.sin(0.61) + 0.8 * Math.cos(0.61)),
      )
    await tile(5, -10)
    assert.notEqual(await value(), cash)
    await page.keyboard.press('Control+z')
    assert.equal(await value(), cash)
    await page.keyboard.press('Control+y')
    assert.notEqual(await value(), cash)
    await click('Close panel')
    await tile(5, -10)
    await page.getByText('Ticket price', { exact: true }).waitFor()
    await click('Increase Ticket price')
    await click('Close panel')
    await click('Staff')
    await click('Hire staff')
    await page.locator('.card button').first().click()
    await click('Team')
    assert.equal(await page.locator('.body .card').count(), 7)
    await click('Finances')
    await click('Sales')
    assert.ok(await page.locator('.chart').isVisible())
    await click('Heatmaps')
    await click('Traffic')
    assert.ok(await page.locator('.legend').isVisible())
    await click('Clear overlay')
    await click('Research')
    await page.locator('.study').first().click()
    assert.equal(await page.locator('.study').first().isDisabled(), true)
    assert.equal(await page.locator('.clock strong').textContent(), initialTime)
    await click('Game menu')
    await click('Saves')
    await page.getByLabel('Save name').fill('Midway test')
    await click('Save to slot 1')
    await btn('Sandbox').first().click()
    await page.getByLabel('Unlimited funds').check()
    await page.getByLabel('Lighting').selectOption('Night')
    await click('Start sandbox')
    assert.equal(await value(), '∞')
    await click('Game menu')
    await click('Saves')
    await click('Career')
    await click('Load slot 1')
    const restored = await value()
    assert.notEqual(restored, '∞')
    await page.reload()
    await page.locator('.stage canvas').first().waitFor()
    assert.equal(await value(), restored)
    await click('4× speed')
    await page.waitForFunction(
      (t) => document.querySelector('.clock strong').textContent !== t,
      initialTime,
    )
    if (!edge) {
      const busy = festival()
      busy.speed = 0
      assert.ok(busy.guests.length >= 400 && busy.staff.length === 50)
      await page.evaluate(
        (data) => localStorage.setItem('neon-midway:v1:autoSandbox', data),
        serialize(busy),
      )
      await click('Game menu')
      await click('Saves')
      await btn('Sandbox').last().click()
      await click('Load sandbox autosave')
      await click('Zoom out')
      assert.equal(await page.locator('.stat strong').nth(2).textContent(), String(busy.guests.length))
      await click('2× speed')
      await page.waitForFunction(
        () => document.querySelector('.clock strong').textContent !== '11:30 AM',
      )
      await click('Staff')
      assert.equal(await page.locator('.body .card').count(), 50)
    }
    assert.deepEqual(errors, [])
    console.log(edge ? 'Edge' : 'Chrome', width, height, 'passed')
  } finally {
    await browser.close()
  }
}
