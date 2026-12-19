import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import process from 'node:process'
import { attach } from '../service.js'

export async function launch() {
  const root = resolve('dist'),
    errors = []
  const s = createServer(async (req, res) => {
    const path = resolve(root, '.' + (req.url === '/' ? '/index.html' : req.url))
    try {
      if (!path.startsWith(root + sep)) throw Error()
      const file = await readFile(path)
      res.setHeader(
        'Content-Type',
        {
          '.js': 'text/javascript',
          '.css': 'text/css',
          '.html': 'text/html',
          '.png': 'image/png',
          '.webp': 'image/webp',
          '.svg': 'image/svg+xml',
          '.woff2': 'font/woff2',
        }[extname(path)] || 'application/octet-stream',
      )
      res.end(file)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  const hub = attach(s, ':memory:')
  await new Promise((r) => s.listen(0, '127.0.0.1', r))
  const path = [
    process.env.BROWSER_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  ].find((p) => p && existsSync(p))
  const browser = await chromium.launch({ executablePath: path, args: ['--enable-unsafe-swiftshader'] })
  async function open(width = 1366, height = 768) {
    const page = await browser.newPage({ viewport: { width, height } })
    page.on('pageerror', (e) => {
      console.log(e)
      errors.push(e.message)
    })
    page.on('console', (e) => {
      if (e.type() === 'error') {
        errors.push(e.text())
        console.log(e.text())
      }
    })
    page.setDefaultTimeout(17000)
    await page.goto('http://127.0.0.1:' + s.address().port)
    await page.locator('.connection .lit').waitFor()
    await page.evaluate(() => document.fonts.ready)
    return page
  }
  return {
    errors,
    open,
    close: async () => {
      await browser.close()
      for (const c of hub.clients) c.terminate()
      s.close()
    },
  }
}
