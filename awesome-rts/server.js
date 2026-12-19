import process from 'node:process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { resolve, extname, sep } from 'node:path'
import { attach } from './service.js'
const base = resolve('dist')
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
}
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    const file = resolve(base, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(base + sep)) throw Error()
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': mime[extname(file)] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end('Missing file. Run npm run build first.')
  }
})
attach(server, process.env.RIME_DB)
server.listen(Number(process.env.PORT || 4173), process.env.HOST || '127.0.0.1', () =>
  console.log('Rimefront listening on ' + server.address().port),
)
