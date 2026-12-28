import { WebSocketServer } from 'ws'
import { mkdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { SIM_VERSION, Snow, DT, player, step, sanitize } from './src/sim.js'
import { drops, boards, clamp } from './src/mountain.js'

export const seconds = () => Date.now() / 1000 - 1700000000
export function serveMountain(server, dir = '.data') {
  mkdirSync(dir, { recursive: true })
  const db = new DatabaseSync(dir + '/mountain.sqlite')
  db.exec('CREATE TABLE IF NOT EXISTS slopes(id TEXT PRIMARY KEY, state TEXT NOT NULL)')
  const save = db.prepare('INSERT OR REPLACE INTO slopes VALUES (?,?)')
  const load = db.prepare('SELECT state FROM slopes WHERE id=?')
  const rooms = new Map()
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 })
  function upgrade(req, socket, head) {
    if (req.url !== '/ride') return
    try {
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
        return socket.destroy()
    } catch {
      return socket.destroy()
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws))
  }
  server.on('upgrade', upgrade)
  function persist(room) {
    save.run(room.id, JSON.stringify(room.snow.save()))
  }
  function enter(id) {
    if (rooms.has(id)) return rooms.get(id)
    const old = load.get(id)
    const snow = new Snow(old ? JSON.parse(old.state) : { time: seconds() })
    snow.advance(seconds())
    const room = { id, snow, people: new Set(), events: [], lastSave: 0 }
    rooms.set(id, room)
    return room
  }
  function send(ws, data) {
    if (ws.readyState === 1) ws.send(JSON.stringify(data))
  }
  wss.on('connection', (ws) => {
    let room,
      credit = 18,
      last = seconds()
    ws.id = randomUUID().slice(0, 6)
    ws.seq = 0
    ws.on('close', () => {
      room?.people.delete(ws)
    })
    ws.on('error', () => ws.terminate())
    ws.on('message', (raw) => {
      let m
      try {
        m = JSON.parse(raw)
      } catch {
        return ws.close(1008)
      }
      if (!m || typeof m !== 'object') return
      const now = seconds()
      if (m.type === 'join' && !room) {
        const key = m.room === 'new' ? randomUUID() : m.room
        if (typeof key !== 'string' || (key !== 'public' && !/^[a-f0-9-]{36}$/.test(key)))
          return ws.close(1008)
        room = enter(key)
        room.people.add(ws)
        send(ws, {
          type: 'hello',
          sim: SIM_VERSION,
          id: ws.id,
          room: key,
          state: room.snow.save(),
          events: room.events,
        })
        return
      }
      if (!room) return
      if (
        m.type === 'start' &&
        Number.isInteger(m.drop) &&
        drops[m.drop] &&
        Number.isInteger(m.board) &&
        boards[m.board]
      ) {
        ws.p = player(m.drop, m.board, clamp(Number(m.wear) || 0))
        ws.run = Number.isSafeInteger(m.run) ? m.run : 0
        ws.seq = 0
        credit = 18
        last = now
        return
      }
      if (m.type === 'park') {
        ws.p = null
        return
      }
      if (m.type === 'weather' && [-1, 0, 1, 2].includes(m.mode)) {
        // Finish snowfall under the previous setting before changing modes.
        room.snow.advance(now)
        room.snow.mode = m.mode
        send(ws, { type: 'weather', mode: room.snow.mode })
        return
      }
      if (m.type === 'groom' && room.id !== 'public') {
        room.snow.groomAt(now)
        room.snow.changes = []
        return
      }
      if (
        m.type !== 'input' ||
        !ws.p ||
        !Array.isArray(m.batch) ||
        m.batch.length > 32 ||
        m.run !== ws.run
      )
        return
      credit = Math.min(45, credit + (now - last) / DT)
      last = now
      for (const [index, frame] of m.batch.entries()) {
        if (!Array.isArray(frame) || !Number.isInteger(frame[0]) || frame[0] <= ws.seq || !frame[1])
          continue
        ws.seq = frame[0]
        if (credit < 1) continue
        credit--
        step(ws.p, sanitize(frame[1]), room.snow, now - (m.batch.length - 1 - index) * DT, room.events)
      }
    })
  })
  const tick = setInterval(() => {
    const now = seconds()
    for (const room of rooms.values()) {
      const { people, snow } = room
      snow.advance(now)
      if (!people.size || now - room.lastSave > 6) {
        persist(room)
        room.lastSave = now
      }
      if (!people.size) {
        rooms.delete(room.id)
        continue
      }
      room.events = room.events.filter((e) => now - e.t < 35)
      const peopleData = [...people]
        .filter((c) => c.p)
        .map((c) => ({ id: c.id, p: c.p, seq: c.seq, run: c.run }))
      const data = {
        type: 'tick',
        people: peopleData,
        events: room.events,
        snow: snow.meta(),
        changes: snow.changes,
      }
      const message = JSON.stringify(data)
      for (const ws of people)
        if (ws.readyState === 1) {
          if (ws.bufferedAmount > 2e6) ws.terminate()
          else ws.send(message)
        }
      snow.changes = []
    }
  }, 60)
  let closed = false
  function close() {
    if (closed) return
    closed = true
    clearInterval(tick)
    for (const room of rooms.values()) persist(room)
    for (const c of wss.clients) c.terminate()
    server.off('upgrade', upgrade)
    wss.close()
    db.close()
  }
  server.once('close', close)
  return close
}
