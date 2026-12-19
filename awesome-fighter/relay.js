import { WebSocketServer } from 'ws'
import { randomInt } from 'node:crypto'
import { VERSION } from './src/game/data.js'

export function attachRelay(http) {
  const rooms = new Map(),
    waiting = new Set()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 })
  http.on('upgrade', (req, socket, head) => {
    if (req.url === '/play') wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  })
  const send = (ws, data) => {
    if (ws.readyState === 1) ws.send(JSON.stringify(data))
  }
  const error = (ws, message) => send(ws, { type: 'error', message })
  function start(pair) {
    const config = {
      ids: pair.map((c) => c.id),
      palettes: pair.map((c) => c.palette),
      stage: randomInt(4),
      seed: randomInt(1 << 24),
    }
    pair.forEach((c, seat) => {
      Object.assign(c, {
        seat,
        lastInput: Date.now(),
        peer: pair[1 - seat],
        n: 2,
        checks: new Map(),
        finish: null,
        vote: false,
        code: null,
      })
      send(c, { type: 'start', seat, config })
    })
  }
  function stop(ws, message) {
    waiting.delete(ws)
    if (ws.code) rooms.delete(ws.code)
    const peer = ws.peer
    if (peer) {
      peer.peer = null
      ws.peer = null
      error(peer, message)
    }
  }
  wss.on('connection', (ws) => {
    ws.alive = true
    ws.on('pong', () => (ws.alive = true))
    ws.on('error', () => ws.terminate())
    ws.on('close', () => stop(ws, 'Opponent disconnected'))
    ws.on('message', (raw) => {
      let m
      try {
        m = JSON.parse(raw)
      } catch {
        return ws.close()
      }
      if (!m || typeof m !== 'object') return ws.close()
      if (m.type === 'ping') return send(ws, { type: 'pong', stamp: m.stamp })
      if (!ws.peer) {
        if (ws.code || waiting.has(ws)) return
        if (m.version !== VERSION) return error(ws, 'Game version mismatch. Reload both clients.')
        if (![0, 1, 2, 3].includes(m.id)) return ws.close()
        ws.id = m.id
        ws.palette = Number(m.palette === 1)
        if (m.type === 'quick') {
          const first = waiting.values().next().value
          if (first) {
            waiting.delete(first)
            start([first, ws])
          } else {
            waiting.add(ws)
            send(ws, { type: 'waiting' })
          }
        } else if (m.type === 'create') {
          do {
            ws.code = String(randomInt(100000, 1000000))
          } while (rooms.has(ws.code))
          rooms.set(ws.code, ws)
          send(ws, { type: 'room', code: ws.code })
        } else if (m.type === 'join') {
          const first = rooms.get(m.code)
          if (!first) return error(ws, 'Room not found. Check the six digits.')
          rooms.delete(m.code)
          start([first, ws])
        }
        return
      }
      const other = ws.peer
      if (m.type === 'input' && !ws.finish) {
        if (
          m.n !== ws.n ||
          m.n > other.n + 32 ||
          !Number.isInteger(m.mask) ||
          m.mask < 0 ||
          m.mask > 255
        )
          return ws.close()
        ws.n++
        ws.lastInput = Date.now()
        send(other, { type: 'input', n: m.n, mask: m.mask })
      } else if (m.type === 'check' && m.n <= ws.n && m.n >= ws.n - 32) {
        if (other.checks.has(m.n)) {
          if (other.checks.get(m.n) !== m.hash) {
            error(ws, 'Match desynchronized')
            stop(ws, 'Match desynchronized')
          }
          other.checks.delete(m.n)
        } else ws.checks.set(m.n, m.hash)
      } else if (m.type === 'finish' && Number.isInteger(m.hash) && !ws.finish) {
        ws.finish = m
        if (other.finish) {
          if (other.finish.hash !== m.hash || other.finish.n !== m.n) {
            error(ws, 'Result mismatch')
            stop(ws, 'Result mismatch')
          } else for (const c of [ws, other]) send(c, { type: 'confirmed' })
        }
      } else if (m.type === 'rematch' && ws.finish && other.finish) {
        ws.vote = true
        if (other.vote) start(ws.seat ? [other, ws] : [ws, other])
        else send(other, { type: 'requested' })
      }
    })
  })
  const timer = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive || (ws.peer && !ws.finish && Date.now() - ws.lastInput > 15000)) ws.terminate()
      else {
        ws.alive = false
        ws.ping()
      }
    }
  }, 10000)
  timer.unref()
  http.on('close', () => {
    clearInterval(timer)
    wss.close()
  })
  return wss
}
