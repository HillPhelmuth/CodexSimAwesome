import { execFileSync } from 'node:child_process'
import { existsSync, cpSync, mkdirSync, readFileSync, rmSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const games = ['fighter', 'rts', 'boxing', 'shooter', 'tycoon', 'racing', 'towers', 'sniper', 'snowboard']
const output = 'dist'
rmSync(output, { recursive: true, force: true })
cpSync('site', output, { recursive: true })

// Game code requests some files from / at runtime. Keep those URLs intact
// and share identical files, failing the build on conflicting asset names.
for (const id of games) {
  const cwd = '../awesome-' + id
  const npm = (...args) =>
    execFileSync(process.execPath, [process.env.npm_execpath, ...args], { cwd, stdio: 'inherit' })
  if (process.env.NETLIFY || !existsSync(join(cwd, 'node_modules/vite'))) npm('ci', '--include=dev')
  if (id === 'snowboard') {
    npm('run', 'build', '--', '--base=/snowboard/', '--mode=portal', '--outDir', join('..', 'awesome-63astra-games', output, id))
    continue
  }
  npm('run', 'build')
  const dir = join(cwd, 'dist')
  // Sniper uses a relative base, so its whole build has to stay under /sniper/.
  if (id === 'sniper') {
    cpSync(dir, join(output, id), { recursive: true })
    continue
  }
  mkdirSync(join(output, id))
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const source = join(entry.parentPath, entry.name)
    const path = source.slice(dir.length + 1)
    if (path === 'favicon.svg' && id !== 'rts') continue // unused Vite defaults
    if (id === 'towers' && path === 'Awesome-Towers.html') continue // standalone offline edition
    const target = path === 'index.html' ? join(output, id, path) : join(output, path)
    if (existsSync(target) && !readFileSync(target).equals(readFileSync(source))) {
      throw new Error('Asset collision at ' + target + ' while adding ' + id)
    }
    cpSync(source, target)
  }
}
cpSync('../awesome-tycoon/preview.png', 'dist/midway.png')
for (const [game, font, weights] of [
  ['boxing', 'anton', [400]],
  ['tycoon', 'space-grotesk', [400, 700]],
]) {
  const base = '../awesome-' + game + '/node_modules/@fontsource/' + font
  cpSync(base + '/LICENSE', 'dist/' + font + '-LICENSE.txt')
  for (const weight of weights) {
    cpSync(
      base + '/files/' + font + '-latin-' + weight + '-normal.woff2',
      'dist/' + font + weight + '.woff2',
    )
  }
}
