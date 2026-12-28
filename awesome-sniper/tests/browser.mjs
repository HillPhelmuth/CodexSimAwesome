import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { preview, createServer } from 'vite'
import { orders } from '../src/game/sim.js'

const benchmark = process.argv.includes('--benchmark')
const executablePath =
  process.env.BROWSER_PATH ||
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium',
    '/usr/bin/google-chrome',
  ].find(existsSync)
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader'] })
const server = await preview({ preview: { host: '127.0.0.1', port: 5218, strictPort: true } })
const faults = []
mkdirSync('.cache', { recursive: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  p.setDefaultTimeout(18000)
  p.on('pageerror', (e) => faults.push(String(e)))
  p.on('console', (msg) => {
    if (msg.type() === 'error') faults.push(msg.text())
  })
  p.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) faults.push(r.url())
  })
  const open = async (seed) => {
    await p.goto('http://127.0.0.1:5218/?seed=' + seed)
    await p.evaluate(() => document.fonts.ready)
  }
  const snap = (name) => p.screenshot({ path: '.cache/' + name + '.jpg', quality: 93 })
  const click = (name) => p.getByRole('button', { name, exact: true }).click()
  const press = (k) => p.keyboard.press(k)
  const shoot = async (button) => {
    await p.mouse.down({ button })
    await p.mouse.up({ button })
  }
  const deploy = async () => {
    await click('Deploy')
    await p.waitForSelector('.play')
    await p.waitForTimeout(570)
  }
  await open(12)
  await snap('menu')
  await click('Controls')
  await p.waitForSelector('.keys')
  await press('Escape')
  await click('Settings')
  await click('MOA')
  await click('MIL')
  await click('Close')
  await click('Mute')
  await click('Unmute')
  async function checkBrief(seed) {
    const { identifier, action } = orders(seed)
    const section = await p.locator('.intel').innerText()
    assert.ok(section.toLowerCase().includes(identifier.name.toLowerCase()))
    assert.ok(section.toLowerCase().includes(action.name.toLowerCase()))
    assert.ok((await p.locator('.copy').innerText()).includes(action.detail))
  }
  await click('Start mission')
  await checkBrief(12)
  await p.waitForTimeout(320)
  await snap('brief')
  await click('tripod')
  const deployButton = p.getByRole('button', { name: 'Deploy' })
  assert.equal(await deployButton.isDisabled(), true)
  const drone = p.getByRole('button', { name: /Recon drone/i })
  await drone.click()
  assert.equal(await deployButton.isEnabled(), true)
  await click('bipod')
  await drone.click()
  await deploy()
  await snap('overlook')
  await press('b')
  await p.mouse.wheel(0, -100)
  await p.waitForTimeout(350)
  await snap('spotting')
  await press('c')
  await p.waitForTimeout(150)
  await snap('stock')
  await press('k')
  await p.waitForTimeout(150)
  await snap('anemometer')
  await press('Escape')
  await p.waitForSelector('.pause')
  await click('Resume')
  await shoot('right')
  await press('ArrowUp')
  await press('ArrowDown')
  await press('f')
  await p.keyboard.down('Shift')
  // Send a repeatable relative movement in this known mission.
  await p.locator('.game canvas').first().dispatchEvent('mousemove', { movementX: -73, movementY: -6 })
  await p.waitForTimeout(300)
  await snap('sight')
  for (let i = 0; i < 6; i++) await p.mouse.wheel(0, -100)
  await p.waitForTimeout(130)
  await snap('zoomed')
  await shoot('left')
  await p.keyboard.up('Shift')
  await p.waitForTimeout(600)
  await shoot('right')
  await p.keyboard.down('Shift')
  await p.keyboard.down('d')
  await p.waitForSelector('.result', { timeout: 25000 })
  await p.keyboard.up('d')
  await p.keyboard.up('Shift')
  await snap('debrief')
  assert.equal(await p.locator('h2').textContent(), 'Mission complete')
  await click('Retry')
  await checkBrief(12)
  await deploy()
  await press('Tab')
  await snap('field-map')
  await press('Tab')
  await press('g')
  await p.keyboard.down('w')
  await p.keyboard.down('e')
  await p.waitForTimeout(780)
  await p.keyboard.up('e')
  await p.evaluate(() => window.dispatchEvent(new Event('blur')))
  await p.waitForSelector('.pause')
  await p.keyboard.up('w')
  await click('Resume')
  await p.mouse.wheel(0, -100)
  await p.waitForTimeout(320)
  await snap('controller')
  await press('g')
  await press('x')
  await press('v')
  await press('m')
  await press('b')
  await p.waitForTimeout(400)
  await snap('braced')
  await press('p')
  await click('Abandon mission')
  await p.waitForSelector('.title')
  await open(42)
  await click('Start mission')
  await checkBrief(42)
  await snap('dispatch')
  await deploy()
  await press('b')
  await p.locator('.game canvas').first().dispatchEvent('mousemove', { movementX: -145, movementY: -9 })
  await p.waitForTimeout(1220)
  await snap('handoff')
  await shoot('right')
  await press('Space')
  await p.locator('.game canvas').first().dispatchEvent('mousemove', { movementX: -215, movementY: 0 })
  await p.keyboard.down('Shift')
  await p.waitForTimeout(400)
  await snap('dispatch-scope')
  await shoot('left')
  await p.keyboard.up('Shift')
  await p.waitForTimeout(600)
  await shoot('right')
  await p.keyboard.down('Shift')
  await p.keyboard.down('a')
  await p.waitForTimeout(3100)
  await snap('west')
  await p.waitForSelector('.result', { timeout: 25000 })
  await snap('west-result')
  await p.keyboard.up('a')
  await p.keyboard.up('Shift')
  assert.equal(await p.locator('h2').textContent(), 'Mission complete')
  await click('New mission')
  const file = Number((await p.locator('.kicker').innerText()).match(/\d+$/)[0])
  assert.ok(file !== 42)
  await checkBrief(file)
  console.log(
    'Passed loadout, optics, drone, pause and focus loss, both exits, retry and a fresh assignment.',
  )
  if (benchmark) {
    await p.setViewportSize({ width: 2880, height: 1620 })
    await open(20)
    await click('Start mission')
    await deploy()
    async function sample(name, count, pan = false) {
      const stats = await p.evaluate(
        async ({ count, pan }) => {
          const c = document.querySelector('canvas'),
            gl = c.getContext('webgl2'),
            ext = gl.getExtension('WEBGL_debug_renderer_info')
          const adapter = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'Unknown'
          const times = [],
            modes = {}
          let prev = performance.now()
          for (let i = 0; i < count; i++) {
            await new Promise((resolve) => requestAnimationFrame(resolve))
            const now = performance.now()
            times.push(now - prev)
            prev = now
            modes[c.dataset.lighting] = (modes[c.dataset.lighting] || 0) + 1
            if (pan && i % 3 === 0)
              c.dispatchEvent(new MouseEvent('mousemove', { movementX: i % 150 < 75 ? -18 : 18 }))
          }
          times.sort((a, b) => a - b)
          return {
            adapter,
            viewport: [innerWidth, innerHeight],
            buffer: [c.width, c.height],
            fps: (count * 1000) / times.reduce((a, b) => a + b, 0),
            median: times[Math.floor(count * 0.5)],
            p95: times[Math.ceil(count * 0.95) - 1],
            modes,
          }
        },
        { count, pan },
      )
      console.log(browser.version(), name, stats)
    }
    const start = Date.now()
    await p.keyboard.down('s')
    await sample('Ridge and brush', 120)
    await p.keyboard.up('s')
    await snap('brush')
    await press('g')
    await p.keyboard.down('w')
    await p.waitForTimeout(7600)
    await p.locator('.game canvas').first().dispatchEvent('mousemove', { movementY: 192 })
    await sample('Overflight', 210)
    await p.keyboard.up('w')
    await snap('rooftops')
    await press('g')
    await press('Space')
    await shoot('right')
    await press('f')
    // The first train crosses after about 29 seconds in a storm.
    await p.waitForTimeout(Math.max(0, 26300 - (Date.now() - start)))
    await sample('Storm and passing train through scope', 360, true)
    await snap('storm')
    // Two reports above the roofline result in a search.
    const surface = p.locator('.game canvas').first()
    await surface.dispatchEvent('mousemove', { movementY: -240 })
    await shoot('left')
    await p.waitForTimeout(1450)
    await shoot('left')
    await shoot('right')
    await p.keyboard.down('d')
    await sample('Search and return fire', 210)
    await p.keyboard.up('d')
    await snap('pursuit')
    // Compare direct sun tracing and shadow-map fallback over exactly the same path.
    const fixture = await createServer({ server: { port: 5219, host: '127.0.0.1', strictPort: true } })
    try {
      await fixture.listen()
      await p.setViewportSize({ width: 1440, height: 900 })
      await p.route('**/lighting.html', (r) =>
        r.fulfill({
          contentType: 'text/html',
          body: '<style>canvas{position:absolute;inset:0;width:100%;height:100%}</style><canvas></canvas><canvas class="overlay"></canvas>',
        }),
      )
      await p.goto('http://127.0.0.1:5219/lighting.html')
      const scene = await p.evaluateHandle(async () => (await import('/tests/lighting.js')).fixture())
      let reference
      for (const quality of [1, 0.78]) {
        const { record, stats } = await scene.evaluate((scene, q) => scene.travel(q), quality)
        assert.equal(stats.mode, quality === 1 ? 'ray' : 'map')
        console.log('Fixed ridge replay at 1440 × 900', stats)
        if (reference) assert.deepEqual(record, reference)
        reference = record
        for (const tool of ['low', 'scope', 'spot', 'drone']) {
          await scene.evaluate((scene, [tool, q]) => scene.photo(tool, q), [tool, quality])
          await snap(stats.mode + '-' + tool)
        }
      }
      await scene.dispose()
    } finally {
      await fixture.close()
    }
  }
  assert.deepEqual(faults, [])
} finally {
  if (faults.length) console.error(faults)
  await browser.close()
  server.httpServer.close()
}
