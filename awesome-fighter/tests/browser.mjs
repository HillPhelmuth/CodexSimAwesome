import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import process from 'node:process'
import { once } from 'node:events'
import { chromium } from '@playwright/test'
assert.ok(existsSync('dist/index.html'), 'Run npm run build first')
process.env.PORT = '0'
process.env.HOST = '127.0.0.1'
const { server } = await import('../server.js')
if (!server.listening) await once(server, 'listening')
const url = 'http://127.0.0.1:' + server.address().port
const errors = [],
  browsers = []
const browserPaths = process.env.BROWSER_PATH
  ? [process.env.BROWSER_PATH]
  : [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].filter(existsSync)
async function open(i) {
  const b = await chromium.launch({
    executablePath: browserPaths[i] || browserPaths[0],
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
  browsers.push(b)
  const p = await b.newPage({
    viewport: i ? { width: 1440, height: 900 } : { width: 1280, height: 720 },
  })
  p.setDefaultTimeout(8000)
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(url)
  await p.evaluate(() => document.fonts.ready)
  return p
}
const button = (p, name) => p.getByRole('button', { name, exact: true })
const click = (p, name) => button(p, name).click()
const choose = (p, i) => p.locator('.card').nth(i).click()
const press = (p, key) => p.keyboard.press(key)
async function lobby(p, id) {
  await click(p, 'Online')
  await choose(p, id)
  await button(p, 'Quick match').waitFor()
}
try {
  const p = await open(0)
  await click(p, 'Settings')
  await click(p, 'F')
  await press(p, 'KeyQ')
  await p.reload()
  await click(p, 'Settings')
  await button(p, 'Q').waitFor()
  await click(p, 'Restore defaults')
  await press(p, 'Escape')
  await click(p, 'Arcade')
  await choose(p, 0)
  await click(p, 'Fight')
  await p.locator('canvas').waitFor()
  await press(p, 'Escape')
  await click(p, 'Main menu')
  await click(p, 'Versus')
  await p.locator('.twomodes button').first().click()
  await choose(p, 1)
  await choose(p, 1)
  await click(p, 'Last Train')
  await p.locator('canvas').waitFor()
  await press(p, 'Escape')
  await click(p, 'Restart')
  await press(p, 'Escape')
  await click(p, 'Main menu')
  await click(p, 'Training')
  await choose(p, 2)
  await choose(p, 3)
  await click(p, 'Neon Row')
  await click(p, 'Hitboxes')
  await click(p, 'Freeze')
  await press(p, 'KeyH')
  await click(p, 'Step')
  await click(p, 'Run')
  await p.getByLabel('Dummy').selectOption('Record')
  await press(p, 'KeyF')
  await p.waitForTimeout(160)
  await p.getByLabel('Dummy').selectOption('Playback')
  await click(p, 'Reset')
  await press(p, 'Escape')
  await click(p, 'Main menu')
  await click(p, 'Fight school')
  await p.locator('.lessons button').first().click()
  await p.locator('canvas').waitFor()
  await p.keyboard.down('KeyD')
  await press(p, 'KeyW')
  await p.keyboard.up('KeyD')
  await click(p, 'Next lesson')
  await p.keyboard.down('KeyA')
  await button(p, 'Try again').waitFor()
  await p.keyboard.up('KeyA')
  await click(p, 'Lessons')
  await click(p, 'Back')
  console.log('Menus, offline modes, controls and lessons passed')
  const q = await open(1)
  await lobby(p, 0)
  await lobby(q, 2)
  await click(p, 'Create private room')
  await p.getByText(/Room code +\d+/).waitFor()
  const code = (await p.locator('.online h2').innerText()).match(/\d{6}/)[0]
  await q.getByLabel('Room code').fill(code)
  await click(q, 'Join')
  await Promise.all([p, q].map((page) => page.locator('canvas').waitFor()))
  let frames = 0
  const stats = p.evaluate(async () => {
    const start = performance.now()
    let n = 0
    while (performance.now() - start < 5000) {
      await new Promise(requestAnimationFrame)
      n++
    }
    return (n * 1000) / (performance.now() - start)
  })
  await p.keyboard.down('KeyD')
  for (; frames < 610; frames++) {
    if (await p.locator('.modal').isVisible()) break
    await press(p, 'KeyH')
    await p.waitForTimeout(84)
  }
  await p.keyboard.up('KeyD')
  console.log('rAF/s during first five seconds', await stats)
  if (frames >= 610)
    throw Error(
      'Match did not finish: ' +
        (await p.locator('body').innerText()) +
        ' / ' +
        (await q.locator('body').innerText()) +
        ' / ' +
        errors.join(),
    )
  await p.getByText('Victory', { exact: true }).waitFor()
  await q.getByText('Defeat', { exact: true }).waitFor()
  const saved = (page) =>
    page.evaluate(() => JSON.parse(localStorage.getItem('last-train:replays'))[0].data)
  assert.equal(await saved(p), await saved(q))
  await click(p, 'Rematch')
  await click(q, 'Rematch')
  await p.locator('.modal').waitFor({ state: 'hidden' })
  await q.locator('.modal').waitFor({ state: 'hidden' })
  await click(q, 'Leave match')
  await click(q, 'Disconnect')
  await p.getByText('Opponent disconnected').waitFor()
  await click(p, 'Back')
  await click(p, 'Back')
  await click(p, 'Replays')
  await p.locator('.archive button').first().click()
  await click(p, 'Take P2')
  await press(p, 'KeyG')
  await click(p, 'Retry')
  await click(p, 'Watch')
  await p.getByLabel('Replay frame').fill('243')
  await click(p, 'Take P1')
  await press(p, 'Escape')
  await click(p, 'Main menu')
  await lobby(p, 3)
  await lobby(q, 1)
  await click(q, 'Quick match')
  await click(p, 'Quick match')
  await Promise.all([p, q].map((page) => page.locator('canvas').waitFor()))
  await p.waitForTimeout(1500)
  console.log(
    'Room code, synchronized result, rematch, disconnect, replay takeover and quick match passed',
  )
  assert.deepEqual(errors, [])
} finally {
  if (errors.length) console.error(errors)
  for (const b of browsers) await b.close()
  server.close()
}
