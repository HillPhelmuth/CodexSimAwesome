import { chromium } from '@playwright/test'
import { existsSync, mkdirSync, mkdtempSync } from 'node:fs'
import { preview } from 'vite'
import process from 'node:process'

mkdirSync('.cache', { recursive: true })
process.env.MOUNTAIN_DIR = mkdtempSync('.cache/speed-')
const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH ||
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find(existsSync),
  args: ['--enable-unsafe-swiftshader'],
})
async function join() {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  p.setDefaultTimeout(15000)
  await p.goto(base)
  await p.locator('.session .dot:not(.offline)').waitFor()
  return p
}
try {
  const p = await join()
  const click = (label) => p.getByRole('button', { name: label, exact: true }).click()
  const sample = async (name, delay = 2000) => {
    await p.waitForTimeout(delay)
    const result = await p.evaluate(async () => {
      const canvas = document.querySelector('canvas'),
        gl = canvas.getContext('webgl2')
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const times = []
      await new Promise((resolve) => {
        const frame = (t) => {
          times.push(t)
          if (t - times[0] > 4000) resolve()
          else requestAnimationFrame(frame)
        }
        requestAnimationFrame(frame)
      })
      const intervals = times
        .slice(1)
        .map((x, i) => x - times[i])
        .sort((a, b) => a - b)
      return {
        renderer: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown',
        resolution: [canvas.width, canvas.height],
        fps: Math.round((1000 * intervals.length) / (times.at(-1) - times[0])),
        p95ms: Math.round(intervals[Math.floor(intervals.length * 0.95)]),
      }
    })
    console.log(name, result)
  }
  await click('Settings')
  await click('Bluebird')
  await click('Close')
  await click('Ride now')
  await sample('solo', 3600)
  await p.keyboard.press('f')
  await click('Play')
  await sample('replay', 900)
  await click('Exit editor')
  const q = await join()
  await q.getByText('Ride now').click()
  await click('Settings')
  await click('Whiteout')
  await click('Close')
  await click('Drop points')
  await p.locator('.spot').nth(2).click()
  await sample('two clients, unstable slope in storm', 9500)
  await p.screenshot({ path: '.cache/avalanche.jpg' })
} finally {
  await browser.close()
  await server.close()
}
