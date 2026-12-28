import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import process from 'node:process'
import { serveMountain } from './service.js'

const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
}
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://local').pathname
    const file = resolve('dist', '.' + (path === '/' ? '/index.html' : path))
    if (!file.startsWith(resolve('dist') + sep)) throw Error()
    const body = await readFile(file)
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
const close = serveMountain(server, process.env.MOUNTAIN_DIR)
for (const sig of ['SIGINT', 'SIGTERM'])
  process.once(sig, () => {
    close()
    server.close()
  })
server.listen(Number(process.env.PORT) || 5187, process.env.HOST || '127.0.0.1', () =>
  console.log('Mountain online on port ' + server.address().port),
)
