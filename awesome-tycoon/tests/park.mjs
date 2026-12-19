import { chromium } from '@playwright/test'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
export async function openPark(width = 1440, height = 900, edge = false) {
  const executablePath =
    process.env.BROWSER_PATH ||
    (edge
      ? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
      : 'C:/Program Files/Google/Chrome/Application/chrome.exe')
  const browser = await chromium.launch({
    executablePath: existsSync(executablePath) ? executablePath : undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  const page = await browser.newPage({ viewport: { width, height } })
  const errors = []
  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.log(error)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text())
      console.log(msg.text())
    }
  })
  const dist = path.resolve('dist')
  await page.route('**/*', (route) => {
    const u = new URL(route.request().url())
    const file = path.resolve(dist, '.' + (u.pathname === '/' ? '/index.html' : u.pathname))
    return u.origin === 'https://midway.test' && file.startsWith(dist + path.sep)
      ? route.fulfill({ path: file })
      : route.abort()
  })
  await page.goto('https://midway.test/')
  await page.evaluate(() => document.fonts.ready)
  return { page, browser, errors }
}
