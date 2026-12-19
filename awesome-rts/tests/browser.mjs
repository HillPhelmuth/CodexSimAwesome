import assert from 'node:assert/strict'
import { launch } from './play.mjs'
const app = await launch()
const btn = (page, name) => page.getByRole('button', { name, exact: true })
const click = (page, name) => btn(page, name).click()
const begin = (page, mode) => page.locator('.mode.' + mode).click()
const shot = (page, name) => page.screenshot({ path: 'test-output/' + name + '.png' })
const playing = (page) => page.locator('canvas.overlay').waitFor()
const exit = async (page) => {
  await click(page, 'Game menu')
  await click(page, 'Save and leave')
  await page.locator('.mainMenu').waitFor()
}
const room = async (a, b, mode) => {
  for (const p of [a, b]) {
    await begin(p, mode)
    await click(p, 'Private room')
  }
  await b.locator('.factions button').nth(1).click()
  await click(a, 'Create room')
  const code = (await a.locator('.code').textContent()).trim()
  assert.match(code, /^\d{6}$/)
  await b.getByLabel('Room code').fill(code)
  await click(b, 'Join room')
  await Promise.all([playing(a), playing(b)])
  return code
}
let a, b
try {
  a = await app.open()
  await shot(a, 'home')
  await begin(a, 'skirmish')
  await shot(a, 'setup')
  await click(a, 'Start skirmish')
  await playing(a)
  await a.locator('.time').filter({ hasText: '0:01' }).waitFor()
  // Cover a zero-sized frame during a transition and ensure rendering resumes.
  await a.locator('canvas.landscape').evaluate(async (canvas) => {
    canvas.style.display = 'none'
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    canvas.style.removeProperty('display')
  })
  await a
    .locator('.time')
    .filter({ hasText: /0:0[2-9]/ })
    .waitFor()
  await shot(a, 'battle')
  await a.mouse.click(842, 288)
  await click(a, 'Sentinel')
  await a.getByText(/1 queued/).waitFor()
  await click(a, 'Supply routes')
  await shot(a, 'logistics')
  await click(a, 'Supply routes')
  await a.mouse.move(754, 320)
  await a.mouse.down()
  await a.mouse.move(926, 532)
  await a.mouse.up()
  await btn(a, 'Attack move').waitFor()
  await a.keyboard.press('Control+1')
  await a.mouse.click(948, 420, { button: 'right' })
  await a.keyboard.press('1')
  await click(a, 'Hold')
  await a.keyboard.press('b')
  await click(a, 'Boiler')
  await a.mouse.click(619, 493)
  await shot(a, 'build')
  await a.keyboard.press('Escape')
  await a.mouse.click(607, 478)
  await a.locator('.details').filter({ hasText: 'Boiler' }).waitFor()
  await click(a, 'Game menu')
  await click(a, 'Withdraw to menu')
  await begin(a, 'survival')
  await click(a, 'Start survival')
  await playing(a)
  await exit(a)
  await a.reload()
  await begin(a, 'survival')
  await a.locator('button').filter({ hasText: 'Resume fortress' }).click()
  await playing(a)
  await exit(a)
  await begin(a, 'raid')
  await shot(a, 'raids')
  await click(a, 'Build defense')
  await playing(a)
  await click(a, 'Watchtower')
  await a.mouse.click(785, 446)
  await a.locator('.mission .gold').click()
  await click(a, 'Publish defense')
  await a.getByText('Fortress published').waitFor()
  await click(a, 'Launch raid')
  await playing(a)
  await a.getByText('Breach the keep').waitFor()
  await click(a, 'Game menu')
  await click(a, 'Withdraw to menu')
  b = await app.open(1280, 720)
  await room(a, b, 'skirmish')
  await a
    .locator('.time')
    .filter({ hasText: /0:0[1-9]/ })
    .waitFor()
  await click(b, 'Game menu')
  await click(b, 'Withdraw to menu')
  await a.getByText('Victory', { exact: true }).waitFor()
  await click(a, 'Main menu')
  const code = await room(a, b, 'survival')
  await a
    .locator('.time')
    .filter({ hasText: /0:0[1-9]/ })
    .waitFor()
  await exit(a)
  await b.getByText('Game suspended').waitFor()
  await b.locator('.shade').getByText('Return to main menu').click()
  for (const p of [a, b]) {
    await begin(p, 'survival')
    await click(p, 'Private room')
    await click(p, 'Resume room ' + code)
  }
  await Promise.all([playing(a), playing(b)])
  await a.getByText('Wave 0', { exact: true }).waitFor()
  await shot(a, 'coop')
  assert.equal(
    await a
      .locator('.time')
      .textContent()
      .then((t) => t.startsWith('0:00')),
    false,
  )
  assert.deepEqual(app.errors, [])
  console.log(
    'Browser checks passed: commands, saves, published raids, multiplayer and co-op restoration',
  )
} catch (e) {
  if (a) await shot(a, 'failure')
  if (b) await shot(b, 'failure-2')
  throw e
} finally {
  await app.close()
}
