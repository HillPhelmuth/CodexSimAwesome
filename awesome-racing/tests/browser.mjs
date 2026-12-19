import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Duel, bend, clamp } from '../src/race.js'

const binary =
  process.env.BROWSER_PATH ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find(existsSync)
const browser = await chromium.launch({ executablePath: binary, args: ['--enable-unsafe-swiftshader'] })
const errors = []
mkdirSync('.cache', { recursive: true })
try {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  p.on('pageerror', (e) => {
    console.error(e)
    errors.push(String(e))
  })
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text())
      errors.push(m.text())
    }
  })
  await p.route('**/*', (route) => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin !== 'https://raven.test') return route.abort()
    return route.fulfill({ path: 'dist' + (pathname === '/' ? '/index.html' : pathname) })
  })
  // Accelerate live play only. Use standard gamepad inputs and the same
  // independent fixed-step model to steer a repeatable duel into the rain.
  const ref = new Duel()
  const inputs = []
  while (!ref.winner && ref.time < 125) {
    const a = ref.a,
      gas = Number(a.v < 54)
    let axis = clamp(bend(a.s + 4) * a.v * a.v * 0.014 - a.x * 0.22 - a.vx * 0.12, -1, 1)
    const steer = Math.abs(axis) > 0.1 ? axis : 0
    inputs.push({ gas, steer })
    for (let i = 0; i < 18; i++) ref.advance({ gas, steer })
  }
  await p.addInitScript((sequence) => {
    const original = window.requestAnimationFrame
    let index = -1,
      clock = 0
    window.requestAnimationFrame = (fn) =>
      original((now) => {
        if (document.querySelector('main.race')) {
          if (index < 0) clock = now
          index++
          clock += 151
          fn(clock)
        } else fn(now)
      })
    navigator.getGamepads = () => {
      const input = sequence[index] || { gas: 0, steer: 0 }
      return [
        {
          axes: [input.steer],
          buttons: Array.from({ length: 16 }, (_, i) => ({
            value: i === 7 ? input.gas : 0,
            pressed: false,
          })),
        },
      ]
    }
  }, inputs)
  await p.goto('https://raven.test/')
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const shot = async (name) => p.screenshot({ path: '.cache/' + name + '.jpg', quality: 93 })
  await p.waitForSelector('.stage canvas')
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(500)
  await shot('garage')
  await btn('Controls').click()
  await p.keyboard.press('Escape')
  await btn('Next car').click()
  await btn('Pearl').click()
  await btn('Track').click()
  await shot('custom')
  await btn('Previous car').click()
  await btn('Start duel').click()
  await p.waitForSelector('.race')
  await p.keyboard.press('Escape')
  await p.waitForSelector('.paused')
  await btn('Restart').click()
  // Reset gamepad index on a fresh document after the pause/restart check.
  await p.reload()
  await p.waitForSelector('.stage canvas')
  await btn('Start duel').click()
  await p.waitForSelector('.results', { timeout: 65000 })
  const outcome = await p.locator('h2').innerText()
  console.log('Finish', outcome, await p.locator('.eyebrow').innerText(), ref.winner, ref.time)
  assert.ok(['VICTORY', 'DEFEAT'].includes(outcome))
  await shot('result')
  await btn('Watch replay').click()
  const seek = async (t) => {
    await p.getByLabel('Replay time').fill(String(t))
    await p.waitForTimeout(250)
  }
  await seek(68)
  await btn('Change replay camera').click()
  await shot('storm')
  const gpu = await p.evaluate(() => {
    const gl = document.querySelectorAll('.stage canvas')[1].getContext('webgl2')
    return [
      gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      gl.drawingBufferWidth,
      gl.drawingBufferHeight,
    ]
  })
  console.log(gpu)
  if (process.env.BENCH) {
    for (let attempt = 0; attempt < 3; attempt++) {
      await seek(65)
      await btn('Play').click()
      const stats = await p.evaluate(async () => {
        const times = []
        let start = performance.now(),
          last
        await new Promise((resolve) => {
          function sample(now) {
            if (last && now - start > 1000) times.push(now - last)
            last = now
            if (now - start > 8500) resolve()
            else requestAnimationFrame(sample)
          }
          requestAnimationFrame(sample)
        })
        times.sort((a, b) => a - b)
        return {
          fps: Math.round((1000 * times.length) / times.reduce((a, b) => a + b)),
          median: times[Math.floor(times.length * 0.5)],
          p95: times[Math.floor(times.length * 0.95)],
          over25ms: times.filter((t) => t > 25).length,
          frames: times.length,
        }
      })
      console.log(attempt, stats)
      await btn('Pause replay').click()
      if (attempt === 0) await btn('Change replay camera').click()
      if (attempt === 1) {
        await btn('Change replay camera').click()
        await btn('Change replay camera').click()
      }
    }
  }
  await seek(4)
  await btn('Change replay camera').click()
  await shot('cockpit')
  await btn('Change replay camera').click()
  await btn('Change replay camera').click()
  await shot('chase')
  await btn('Photo').click()
  await p.getByLabel('Zoom').fill('5')
  const download = p.waitForEvent('download')
  await btn('Save PNG').click()
  const file = await download
  await file.saveAs('.cache/photo.png')
  const photo = readFileSync('.cache/photo.png')
  assert.equal(photo.toString('ascii', 1, 4), 'PNG')
  assert.ok(photo.length > 50000)
  await btn('Exit photo mode').click()
  await btn('Exit replay').click()
  assert.equal(await p.locator('h2').innerText(), outcome)
  await btn('Rematch').click()
  await p.keyboard.press('Escape')
  await btn('Garage').click()
  await p.waitForSelector('.garage')
  await btn('Next car').click()
  for (const [car, track] of [
    ['Strata GT', 'Ember Canyon'],
    ['Ion X', 'Glacier Run'],
  ]) {
    await btn('Next car').click()
    assert.equal(await p.locator('h1').textContent(), car)
    await btn(track).click()
    assert.equal(await btn(track).getAttribute('aria-pressed'), 'true')
    await p.waitForTimeout(400)
    await shot(car.split(' ')[0])
    await btn('Start duel').click()
    await p.waitForSelector('.race')
    assert.equal(await p.locator('.telemetry small').last().textContent(), track)
    await p.keyboard.down('w')
    await p.waitForSelector('.results', { timeout: 65000 })
    await p.keyboard.up('w')
    assert.ok((await p.locator('.eyebrow').textContent()).includes(track))
    await btn('Watch replay').click()
    await seek(5)
    await btn('Change replay camera').click()
    await shot(track.split(' ')[0])
    await btn('Exit replay').click()
    await btn('Rematch').click()
    await p.waitForSelector('.race')
    assert.equal(await p.locator('.telemetry small').last().textContent(), track)
    await p.keyboard.press('Escape')
    await btn('Garage').click()
    await p.waitForSelector('.garage')
    assert.equal(await btn(track).getAttribute('aria-pressed'), 'true')
    console.log(car, track, 'replay and rematch passed')
  }
  await p.reload()
  await p.waitForSelector('.garage')
  assert.equal(await btn('Glacier Run').getAttribute('aria-pressed'), 'true')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForTimeout(500)
  await shot('small')
  assert.deepEqual(errors, [])
  console.log('Garage, inputs, finish, replay, photo, rematch and return passed')
} finally {
  await browser.close()
}
