import process from 'node:process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { attachRelay } from './relay.js'
const base = resolve('dist')
const types = {
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.wav': 'audio/wav',
  '.svg': 'image/svg+xml',
}
export const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname
    const file = resolve(base, '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(base + sep)) throw Error()
    const content = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
    res.end(content)
  } catch {
    res.writeHead(404)
    res.end('Missing file. Run npm run build before serving.')
  }
})
attachRelay(server)
server.listen(Number(process.env.PORT ?? 4173), process.env.HOST || '127.0.0.1', () =>
  console.log('Last Train Rumble listening on port', server.address().port),
)
