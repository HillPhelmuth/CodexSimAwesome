// Bundle the static production output into one file for playing from disk.
import { readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'

const read = (path) => readFileSync('dist' + path, 'utf8')
const types = {
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
}
function url(path) {
  const type = types[extname(path)]
  if (!type || !path.startsWith('/') || path.includes('..'))
    throw new Error('Unexpected asset ' + path)
  return 'data:' + type + ';base64,' + readFileSync('dist' + path).toString('base64')
}
const html = read('/index.html')
  .replace(
    /content="(\/(?:stone|towers-valley|brush|horizons)\.png)"/g,
    (_, file) => 'content="' + url(file) + '"',
  )
  .replace('href="/towers-icon.svg"', () => 'href="' + url('/towers-icon.svg') + '"')
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_tag, src) => {
    const code = read(src).replaceAll(/<\/script/gi, '<\\/script')
    return '<script type="module">' + code + '</script>'
  })
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_tag, href) => {
    const css = read(href).replace(
      /url\(["']?(\/[^"')]+)["']?\)/g,
      (_match, file) => 'url(' + url(file) + ')',
    )
    return '<style>' + css + '</style>'
  })
if (/(?:src|href)="\/assets\//.test(html) || !html.includes('data:image/png'))
  throw new Error('Missing embedded assets')
writeFileSync('dist/Awesome-Towers.html', html)
console.log('Offline game saved in dist/Awesome-Towers.html')
