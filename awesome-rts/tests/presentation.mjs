import assert from 'node:assert/strict'
import { launch } from './play.mjs'
import { createGame, recruit, step } from '../src/game/sim.js'
import { factions } from '../src/game/catalog.js'

const app = await launch()
const button = (page, name) => page.getByRole('button', { name, exact: true })
const shot = (p, file) => p.screenshot({ path: 'test-output/' + file + '.png' })
async function loadBattle(page) {
  const s = createGame({ mode: 'survival', f: 0 })
  s.players[1].bot = false
  s.players[2].f = 1
  s.entities = s.entities.filter((e) => e.p !== 0 || e.kind !== 'troop' || e.type === 0 || e.type === 8)
  for (const [side, type, x, z] of [
    [0, 1, 14, 12],
    [0, 1, 14, 13],
    [0, 2, 12, 14],
    [0, 2, 13, 11],
    [0, 6, 12, 12],
    [0, 5, 10, 15],
    [0, 4, 14, 14],
    [2, 7, 18, 13],
    [2, 1, 16, 15],
    [2, 1, 16, 11],
    [2, 1, 15, 12],
    [2, 2, 17, 13],
    [2, 2, 18, 12],
    [2, 6, 19, 14],
    [2, 5, 19, 11],
  ]) {
    const u = recruit(s, side, type, x, z)
    u.cool = (u.id % 9) * 0.08
    if (!side && type === 4) u.hp *= 0.7
  }
  for (let j = 0; j < 6; j++) step(s)
  await page.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const db = indexedDB.open('rimefront', 1)
        db.onsuccess = () => {
          const tx = db.result.transaction('campaigns', 'readwrite')
          tx.objectStore('campaigns').put(data, 'solo')
          tx.oncomplete = () => {
            db.result.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
      }),
    s,
  )
  await page.reload()
  await page.locator('.mode.survival').click()
  await page.locator('button').filter({ hasText: 'Resume fortress' }).click()
  await page.locator('canvas.overlay').waitFor()
}
try {
  const p = await app.open(1440, 900)
  await button(p, 'Field manual').click()
  await button(p, 'Factions').click()
  for (const [i, f] of factions.entries()) {
    await button(p, f.name).click()
    await button(p, 'Units').click()
    assert.equal(await p.locator('.roster article').count(), 9)
    assert.ok((await p.locator('.roster').innerText()).includes(f.hero))
    if (i === 1) await shot(p, 'roster')
    await button(p, 'Buildings').click()
    assert.equal(await p.locator('.roster article').count(), 10)
    assert.ok((await p.locator('.roster').innerText()).includes(f.buildings.split('|')[5]))
  }
  await button(p, 'Close').click()
  await p.setViewportSize({ width: 1280, height: 720 })
  await p.locator('.mode.raid').click()
  for (const [j, faction] of factions.entries()) {
    await p.locator('.factions button').nth(j).click()
    await button(p, 'Add ' + faction.units[1]).click()
    await button(p, 'Remove ' + faction.units[1]).click()
    assert.equal(await p.locator('.army .miniature').count(), 7)
    assert.ok(
      await p.getByRole('dialog').evaluate((e) => e.scrollHeight <= e.clientHeight + 1),
      'Raid controls must fit at 720p',
    )
  }
  await shot(p, 'expedition')
  await button(p, 'Close').click()
  await p.setViewportSize({ width: 1440, height: 900 })
  for (const f of [0, 1, 2]) {
    await p.locator('.mode.skirmish').click()
    await p.locator('.factions button').nth(f).click()
    await button(p, 'Start skirmish').click()
    await p.locator('canvas.overlay').waitFor()
    await p.mouse.move(8, 300)
    await p.locator('.time').filter({ hasText: '0:01' }).waitFor()
    await shot(p, 'camp-' + f)
    await button(p, 'Select ' + factions[f].buildings.split('|')[1]).click()
    const train = button(p, factions[f].units[1])
    await train.hover()
    await p.locator('.preview .facts').waitFor()
    await shot(p, 'recruit-' + f)
    await train.click()
    await button(p, factions[f].units[2]).click()
    await p.mouse.move(310, 295)
    await p.locator('.trainingQueue').filter({ hasText: '2 queued' }).waitFor()
    await shot(p, 'queue-' + f)
    await button(p, 'Cancel last').click()
    await p.locator('.trainingQueue').filter({ hasText: '1 queued' }).waitFor()
    await button(p, 'Cancel last').click()
    await p.mouse.move(1170, 310)
    await p.mouse.down()
    await p.mouse.move(1190, 330)
    await p.mouse.up()
    await button(p, 'Select Army').click()
    await p.locator('.squad').waitFor()
    await shot(p, 'squad-' + f)
    await p.locator('.squad button').first().click()
    await p.locator('.facts').waitFor()
    await p.keyboard.press('v')
    await shot(p, 'troops-' + f)
    await p.keyboard.press('v')
    await p.keyboard.press('b')
    const names = factions[f].buildings.split('|')
    await button(p, names[2]).hover()
    await p.getByText('Requires tier II', { exact: true }).first().waitFor()
    const sizes = [
      [1440, 900],
      [1280, 720],
      [1024, 768],
    ]
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await button(p, names[2]).hover()
      await p.locator('.preview .facts').waitFor()
      await shot(p, 'construction-' + f + '-' + width)
      assert.equal(await p.locator('.plans button').count(), 9)
      assert.ok(await p.locator('.plans').evaluate((e) => e.scrollHeight <= e.clientHeight + 2))
    }
    await p.setViewportSize({ width: 1440, height: 900 })
    await button(p, names[5]).click()
    await p.mouse.move(945, 398)
    await shot(p, 'placement-' + f)
    await p.keyboard.press('Escape')
    await p.keyboard.press('Escape')
    await button(p, 'Game menu').click()
    await button(p, 'Withdraw to menu').click()
  }
  await loadBattle(p)
  await button(p, 'Select Army').click()
  await p.mouse.move(450, 350)
  await p.locator('.time').filter({ hasText: '0:01' }).waitFor()
  await shot(p, 'combat')
  await p.keyboard.press('f')
  await p.keyboard.press('v')
  await p.waitForTimeout(400)
  await shot(p, 'charges')
  assert.deepEqual(app.errors, [])
  console.log(
    'Inspected all three factions, construction, production, squads, placement and mixed combat',
  )
} finally {
  await app.close()
}
