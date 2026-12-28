import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

mkdirSync('.cache', { recursive: true })
const browsers = process.env.BROWSER_PATH
  ? [process.env.BROWSER_PATH]
  : [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].filter(existsSync)
for (const executablePath of browsers.length ? browsers : [undefined]) {
  const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e)
    })
    p.on('console', (m) => {
      if (m.type() === 'error') {
        console.log(m.text())
        errors.push(m.text())
      }
    })
    await p.route('**/*', (r) => {
      const u = new URL(r.request().url())
      if (u.origin !== 'https://boxing.test') return r.abort()
      return r.fulfill({
        path: path.resolve('dist', '.' + (u.pathname === '/' ? '/index.html' : u.pathname)),
      })
    })
    await p.goto('https://boxing.test/')
    const button = (name) => p.getByRole('button', { name, exact: true })
    const snap = async (n) => {
      await p.screenshot({ path: '.cache/' + n + '.png' })
      console.log(n)
    }
    await p.evaluate(() => document.fonts.ready)
    await snap('menu')
    // Old saves stored Contender even when only the sound was changed.
    await p.evaluate(() =>
      localStorage.setItem(
        'ringside-settings',
        JSON.stringify({ difficulty: 'Contender', volume: 0.5 }),
      ),
    )
    await p.reload()
    await p.getByRole('button', { name: /Difficulty Easy/i }).click()
    const level = (name) => p.locator('.level').filter({ hasText: name })
    assert.equal(await level('Easy').getAttribute('aria-pressed'), 'true')
    await snap('difficulty')
    await level('Contender').click()
    await p.reload()
    await p.getByRole('button', { name: /Difficulty Contender/i }).waitFor()
    await button('Controls').click()
    await p.getByText('Body guard').waitFor()
    await snap('controls')
    await p.keyboard.press('Escape')
    await button('Settings').click()
    await p.locator('.option').first().click()
    await p.keyboard.press('Escape')
    await p.reload()
    await button('Settings').click()
    await p.getByText('Champion', { exact: true }).waitFor()
    await button('Restore defaults').click()
    await p.keyboard.press('Escape')
    await button('Select fighter').click()
    await p.waitForLoadState('networkidle')
    await snap('select')
    await p.keyboard.press('Escape')
    await p.setViewportSize({ width: 1024, height: 600 })
    await button('Fight now').click()
    await button('Skip').waitFor({ timeout: 35000 })
    await snap('entrance')
    await p.keyboard.press('Enter')
    await button('Pause').waitFor()
    await p.keyboard.press('j')
    await snap('live')
    await p.keyboard.press('c')
    await p.getByText('Broadcast').waitFor()
    await p.keyboard.down('Space')
    await snap('pov')
    await p.keyboard.up('Space')
    await p.keyboard.press('Escape')
    await button('Resume').click()
    // Use the same compiled module as the real UI. Shorten only the clock,
    // so transitions, treatment, input, results and rematches run normally.
    const entry = readdirSync('dist/assets').find((file) => /^game-.*\.js$/.test(file))
    await p.evaluate(async (file) => {
      const { Bout } = await import('/assets/' + file)
      const step = Bout.prototype.step
      Bout.prototype.step = function (input) {
        window.fixture = this
        step.call(this, input)
      }
    }, entry)
    await p.waitForFunction(() => window.fixture)
    assert.equal(await p.evaluate(() => window.fixture.difficulty), 0)
    await p.keyboard.press('Escape')
    await p.getByRole('button', { name: /Difficulty Easy/i }).click()
    await level('Rookie').click()
    assert.equal(await p.evaluate(() => window.fixture.difficulty), 1)
    await button('Resume').click()
    await p.evaluate(() => {
      window.fixture.resetRing()
      window.fixture.ai.think = 10
      window.fixture.ai.intent = {}
    })
    // Force both fighters into the pocket and enter high guard while an
    // incoming cross reaches the player, then roll and switch views twice.
    await p.evaluate(() => {
      const g = window.fixture
      g.f.forEach((f, i) => {
        f.pos.x = (i - 0.5) * 0.95
        f.feet = []
      })
    })
    await p.keyboard.down('Space')
    await p.waitForFunction(() => window.fixture.f[0].guard > 0.92)
    await p.evaluate(() => {
      window.fixture.ai.intent = { punch: 1 }
    })
    await p.waitForFunction(() => window.fixture.f[0].stats.blocked > 0, null, { timeout: 6000 })
    await snap('pov-block')
    await p.keyboard.press('q')
    await p.waitForFunction(() => window.fixture.f[0].roll > 0.45)
    await p.keyboard.up('Space')
    await p.keyboard.press('c')
    await p.getByText('First person').waitFor()
    await p.keyboard.press('c')
    await p.getByText('Broadcast').waitFor()
    await p.evaluate(() => {
      window.fixture.resetRing()
      window.fixture.ai.think = 10
    })
    const before = await p.evaluate(() => window.fixture.f[0].stats.thrown)
    await p.keyboard.press('f')
    await p.waitForFunction(() => window.fixture.f[0].feint > 0.12, null, { timeout: 6000 })
    assert.equal(await p.evaluate(() => window.fixture.f[0].stats.thrown), before)
    await p.keyboard.press('j')
    await p.keyboard.press('Shift+k')
    await p.keyboard.press('j')
    await p.waitForFunction((n) => window.fixture.f[0].stats.thrown === n + 3, before, { timeout: 6000 })
    assert.deepEqual(await p.evaluate(() => window.fixture.ai.pattern.slice(-3)), [0, 5, 0])
    await p.evaluate(() => {
      window.fixture.remaining = 0.04
    })
    await p.getByText('In the corner').waitFor()
    await p.getByText('Enswell').click()
    await p.getByText('Cutman at work').waitFor()
    await snap('corner-live')
    await p.getByText('Next round').click()
    await p.waitForFunction(() => window.fixture.round === 2)
    await p.evaluate(() => {
      window.fixture.remaining = 0.04
    })
    await p.getByText('In the corner').waitFor()
    await p.getByText('Next round').click()
    await p.waitForFunction(() => window.fixture.round === 3)
    await p.evaluate(() => {
      window.fixture.remaining = 0.04
    })
    await button('Rematch').waitFor()
    await snap('result-live')
    await button('Rematch').click()
    await button('Skip').waitFor()
    await p.keyboard.press('Enter')
    await button('Pause').waitFor()
    // A non-terminal uppercut must allow a safe recovery before combat resumes.
    await p.waitForFunction(() => window.fixture.phase === 'fight')
    await p.evaluate(() => {
      const g = window.fixture
      g.resetRing()
      g.ai.think = 30
      g.f.forEach((f, i) => {
        f.pos.x = (i - 0.5) * 1.05
        f.feet = []
      })
      g.f[1].shock = 36
    })
    await p.keyboard.press('i')
    await p.getByText(/Knockdown /).waitFor({ timeout: 6000 })
    await snap('pov-fall')
    await p.waitForFunction(() => window.fixture.rise != null)
    await p.keyboard.press('k')
    assert.ok(
      await p.evaluate(() => window.fixture.f[0].pos.distanceTo(window.fixture.route.target) < 0.1),
    )
    await p.getByText('Back to center').waitFor()
    await p.waitForFunction(() => window.fixture.phase === 'fight')
    assert.equal(await p.evaluate(() => window.fixture.f[0].stats.thrown), 1)
    // Put the opponent within reach of a deciding cross. Run contact, the fall,
    // count and replay through the same rendering path as a normal bout.
    await p.waitForFunction(() => window.fixture.phase === 'fight')
    await p.evaluate(() => {
      const g = window.fixture
      g.resetRing()
      g.ai.think = 30
      g.f[0].pos.x = -0.48
      g.f[1].pos.x = 0.48
      g.f[1].health = 1
    })
    await p.keyboard.press('k')
    await p.getByText(/Knockdown /).waitFor({ timeout: 6000 })
    await p.waitForFunction(() => window.fixture.elapsed > 1.2)
    await snap('knockdown')
    await p.evaluate(() => {
      window.fixture.elapsed = 9.99
    })
    await p.getByText('KO Replay').waitFor()
    await p.keyboard.press('Enter')
    await p.getByText('Cole wins').waitFor()
    await button('Main menu').click()
    await button('Fight now').click()
    await button('Skip').waitFor()
    await p.keyboard.press('Escape')
    await button('End bout').click()
    await button('Fight now').waitFor()
    assert.deepEqual(errors, [])
    console.log('Passed', executablePath)
  } finally {
    await browser.close()
  }
}
