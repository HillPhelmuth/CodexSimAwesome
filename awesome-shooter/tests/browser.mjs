import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { chromium } from '@playwright/test'
import { Game } from '../src/game/game.js'
import { maps } from '../src/game/maps.js'

const browsers = process.env.BROWSER_PATH
  ? [process.env.BROWSER_PATH]
  : [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].filter(existsSync)
const saveKey = 'iron-vespers:checkpoint:1'
const dist = path.resolve('dist')
assert.ok(existsSync(path.join(dist, 'index.html')), 'Run npm run build first')
for (const executablePath of browsers.length ? browsers : [undefined]) {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
    p.setDefaultTimeout(10000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })
    await p.route('**/*', (route) => {
      const url = new URL(route.request().url())
      const file = path.resolve(dist, '.' + (url.pathname === '/' ? '/index.html' : url.pathname))
      if (url.origin !== 'https://vespers.test' || !file.startsWith(dist + path.sep)) return route.abort()
      return route.fulfill({ path: file })
    })
    // Observe the HUD as painted, without a debug API in the game.
    await p.addInitScript(() => {
      const ctx = CanvasRenderingContext2D.prototype
      const draw = ctx.fillText
      const clear = ctx.clearRect
      ctx.clearRect = function (...args) {
        if (this.canvas.className === 'hud') window.labels = []
        return clear.apply(this, args)
      }
      ctx.fillText = function (...args) {
        if (this.canvas.className === 'hud') window.labels.push(args[0])
        return draw.apply(this, args)
      }
    })
    const button = (name) => p.getByRole('button', { name, exact: true })
    const click = (name) => button(name).click()
    const label = (str) =>
      p
        .waitForFunction((value) => window.labels?.includes(value), str)
        .catch(async (error) => {
          console.error('Expected', str, 'observed', await p.evaluate(() => window.labels), errors)
          throw error
        })
    const fixture = async (game) => {
      await p.evaluate(([key, data]) => localStorage.setItem(key, JSON.stringify(data)), [saveKey, game.s])
      await p.reload()
      await click('Continue')
    }
    await p.goto('https://vespers.test/')
    await p.evaluate(() => document.fonts.ready)
    await click('Controls')
    await p.getByText('Hold to grapple').waitFor()
    await click('Back')
    await click('Settings')
    await p.getByText('Invert vertical look').click()
    await click('Back')
    await p.reload()
    await click('Settings')
    assert.equal(await p.getByRole('checkbox', { name: 'Invert vertical look' }).isChecked(), true)
    await click('Restore defaults')
    await click('Back')
    await click('New Campaign')
    await label('BRAND')
    await p.waitForFunction(() => !!document.pointerLockElement)
    await p.keyboard.down('w')
    await label('JUDGMENT')
    await p.keyboard.up('w')
    await p.mouse.down()
    await label('39')
    await p.mouse.up()
    await p.keyboard.press('q')
    await label('BRAND')
    await p.keyboard.down('Tab')
    await label('THE SLAUGHTERWORKS')
    await p.keyboard.up('Tab')
    await label('BRAND')
    await p.evaluate(() => document.exitPointerLock())
    await button('Resume').waitFor()
    await click('Resume')
    await p.waitForFunction(() => document.querySelector('main').classList.contains('playing'))
    const fps = await p.evaluate(async () => {
      const now = performance.now()
      let n = 0
      while (performance.now() - now < 1000) {
        await new Promise(requestAnimationFrame)
        n++
      }
      return Math.round((n * 1000) / (performance.now() - now))
    })
    await p.keyboard.press('p')
    await click('Main menu')
    await click('Continue')
    await label('BRAND')
    // A near-death checkpoint, then a real hit on the next simulation tick.
    const dying = new Game()
    Object.assign(dying.p, { hp: 1, armor: 0 })
    dying.s.shots.push({
      x: dying.p.x,
      y: 1,
      z: dying.p.z,
      damage: 14,
      v: { x: 0, y: 0, z: 1 },
      speed: 5,
      owner: 99,
      life: 1,
    })
    await fixture(dying)
    await button('Retry checkpoint').waitFor()
    await click('Retry checkpoint')
    await p.getByText('You died', { exact: true }).waitFor()
    await click('Main menu')
    let carry
    for (const [i, map] of maps.entries()) {
      const g = new Game(i, carry)
      const room = g.map.rooms.at(-1),
        state = g.s.rooms.at(-1)
      Object.assign(state, { active: true, seen: true, wave: room.waves.length })
      const exit = g.s.loot.find((t) => t.type === 'exit')
      Object.assign(g.p, { x: exit.x, z: exit.z + 2, y: room.h })
      g.s.open = true
      g.s.keys = g.map.keys
      const monster = g.spawn(i === 4 ? 'c' : 'a', room.id, { x: g.p.x, z: g.p.z - 5 })
      monster.hp = 1
      monster.phase = 2
      await fixture(g)
      await label('BRAND')
      await p.waitForFunction(() => !!document.pointerLockElement)
      await p.mouse.down()
      await p.mouse.up()
      await label(i === 4 ? '[ F ]   SILENCE THE ENGINE' : '[ F ]   ENTER THE PORTAL')
      await p.keyboard.press('f')
      if (i < 4) {
        await click('Next level')
        await label('BRAND')
        const saved = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), saveKey)
        assert.equal(saved.index, i + 1)
        assert.equal(saved.results.at(-1).name, map.name)
        carry = g.carry()
      } else {
        await p.getByText('Engine silenced').waitFor()
        assert.equal(await p.evaluate((k) => localStorage.getItem(k), saveKey), null)
        await click('Main menu')
        assert.equal(await button('Continue').count(), 0)
      }
    }
    assert.deepEqual(errors, [])
    console.log('Passed', executablePath ?? 'Chromium', '— 1080p frame sample:', fps, 'FPS')
  } finally {
    await browser.close()
  }
}
