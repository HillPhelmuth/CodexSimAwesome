import { DatabaseSync } from 'node:sqlite'
import { randomInt } from 'node:crypto'
import { WebSocketServer } from 'ws'
import { createGame, command, step, snapshot, validateLayout } from './src/game/sim.js'
import { costs, HZ } from './src/game/catalog.js'
export function attach(server, path = 'rimefront.sqlite') {
  const db = new DatabaseSync(path)
  db.exec(
    'CREATE TABLE IF NOT EXISTS campaigns (code TEXT PRIMARY KEY, data TEXT); CREATE TABLE IF NOT EXISTS forts (id INTEGER PRIMARY KEY, owner TEXT, layout TEXT); CREATE TABLE IF NOT EXISTS reports (id INTEGER PRIMARY KEY, fort INTEGER, attacker TEXT, score INTEGER, won INTEGER, stamp INTEGER)',
  )
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16384, perMessageDeflate: true })
  const rooms = new Map()
  let closed = false
  const send = (ws, m) => {
    if (ws?.readyState === 1) ws.send(JSON.stringify(m))
  }
  const error = (ws, text) => send(ws, { kind: 'error', text })
  const index = (ws) =>
    send(ws, {
      kind: 'directory',
      forts: db
        .prepare('SELECT id,layout FROM forts ORDER BY id DESC LIMIT 50')
        .all()
        .map((a) => {
          const { f, name, items } = JSON.parse(a.layout)
          return { id: a.id, f, name, count: items.length }
        }),
      reports: db
        .prepare(
          'SELECT score, won, stamp, f.layout, f.owner=? AS defense FROM reports r JOIN forts f ON f.id=r.fort WHERE f.owner=? OR attacker=? ORDER BY stamp DESC LIMIT 30',
        )
        .all(ws.token, ws.token, ws.token)
        .map((a) => ({ ...a, name: JSON.parse(a.layout).name, layout: undefined })),
    })
  function save(r) {
    if (closed || r.game.mode !== 'survival' || !r.keys[1]) return
    db.prepare('INSERT OR REPLACE INTO campaigns VALUES(?,?)').run(
      r.code,
      JSON.stringify({ keys: r.keys, game: r.game, code: r.code }),
    )
  }
  function pause(r) {
    if (r.game.result) return
    r.paused = true
    r.until = Date.now() + 90000
    save(r)
    for (const peer of r.peers)
      send(peer, { kind: 'wait', code: r.code, mode: r.game.mode, started: !!r.keys[1] })
  }
  function disconnect(ws, leave = false) {
    const r = ws.room
    if (!r || r.peers[ws.i] !== ws) return
    ws.room = null
    r.peers[ws.i] = null
    if (!r.game.result) {
      if (leave && r.game.mode === 'skirmish' && r.keys[1]) {
        r.game.result = { winner: 1 - ws.i, reason: 'Opponent withdrew' }
        broadcast(r)
      } else pause(r)
    }
    if (!r.peers.some(Boolean) && (leave || r.game.mode !== 'skirmish' || r.game.result))
      rooms.delete(r.code)
  }
  function broadcast(r) {
    r.peers.forEach((ws, i) => {
      if (ws && (ws.bufferedAmount < 150000 || r.game.result))
        send(ws, { kind: 'state', i, code: r.code, s: snapshot(r.game, i) })
    })
  }
  function seat(ws, r, i) {
    if (ws.room) return error(ws, 'Leave your current room first')
    if (r.peers[i]) return error(ws, 'Seat already connected')
    ws.room = r
    ws.i = i
    r.peers[i] = ws
    r.keys[i] = ws.token
    rooms.set(r.code, r)
    if (r.game.mode === 'raid' || (r.peers[0] && r.peers[1])) {
      r.paused = false
      save(r)
      broadcast(r)
    } else pause(r)
  }
  function handle(ws, m) {
    const r = ws.room
    if (m.kind === 'hello' && !ws.token && /^[a-f0-9-]{32,48}$/.test(m.token)) {
      ws.token = m.token
      index(ws)
      return
    }
    if (!ws.token) return
    if (m.kind === 'directory') {
      index(ws)
      return
    }
    if (m.kind === 'leave') {
      disconnect(ws, true)
      index(ws)
      return
    }
    if (m.kind === 'command') {
      if (!r || r.paused || r.game.result) return
      const msg = command(r.game, ws.i, m.c)
      if (msg) error(ws, msg)
      return
    }
    if (r) return
    if (m.kind === 'publish') {
      if (!validateLayout(m.layout) || m.layout.name.length > 32)
        return error(ws, 'Invalid defense layout')
      db.prepare('INSERT INTO forts (owner,layout) VALUES (?,?)').run(ws.token, JSON.stringify(m.layout))
      index(ws)
      send(ws, { kind: 'published' })
      return
    }
    const f = [0, 1, 2].includes(m.f) ? m.f : 0
    if (m.kind === 'create' || m.kind === 'raid') {
      let code
      do {
        code = String(randomInt(100000, 1000000))
      } while (rooms.has(code) || db.prepare('SELECT code FROM campaigns WHERE code=?').get(code))
      const mode = m.kind === 'raid' ? 'raid' : m.mode === 'survival' ? 'survival' : 'skirmish'
      let layout
      if (mode === 'raid') {
        const fort = db.prepare('SELECT layout FROM forts WHERE id=?').get(m.id)
        if (
          !fort ||
          !Array.isArray(m.army) ||
          !m.army.length ||
          m.army.some((a) => !Number.isInteger(a) || a < 1 || a > 7) ||
          m.army.reduce((v, k) => v + costs[k], 0) > 1200
        )
          return error(ws, 'Invalid expedition')
        layout = JSON.parse(fort.layout)
      }
      const game = createGame({
        mode,
        map: [0, 1, 2].includes(m.map) ? m.map : 0,
        f,
        other: (f + 1) % 3,
        online: true,
        layout,
        army: m.army,
      })
      seat(ws, { code, keys: [], peers: [], game, fort: m.id }, 0)
    } else if (m.kind === 'join') {
      let room = rooms.get(m.code)
      if (!room) {
        const row = db.prepare('SELECT data FROM campaigns WHERE code=?').get(m.code)
        if (row) room = { ...JSON.parse(row.data), peers: [] }
      }
      if (!room || room.game.mode === 'raid' || room.game.result)
        return error(ws, 'Room not found or match finished')
      let i = room.keys.indexOf(ws.token)
      if (i < 0) {
        if (room.keys[1]) return error(ws, 'This room is reserved for its original commanders')
        i = 1
        room.game = createGame({
          mode: room.game.mode,
          map: room.game.map,
          f: room.game.players[0].f,
          other: f,
          online: true,
        })
      }
      seat(ws, room, i)
    }
  }
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/play') return
    if (
      req.headers.origin &&
      (!URL.canParse(req.headers.origin) || new URL(req.headers.origin).host !== req.headers.host)
    )
      return socket.destroy()
    wss.handleUpgrade(req, socket, head, (ws) => {
      ws.on('message', (raw) => {
        try {
          handle(ws, JSON.parse(raw))
        } catch {
          error(ws, 'Invalid request')
        }
      })
      ws.on('close', () => disconnect(ws))
      ws.on('error', () => disconnect(ws))
    })
  })
  const timer = setInterval(() => {
    for (const [code, r] of rooms) {
      const s = r.game
      if (s.result) continue
      if (r.paused) {
        if (Date.now() > r.until && s.mode === 'skirmish' && r.keys[1]) {
          s.result = { winner: r.peers[0] ? 0 : 1, reason: 'Opponent disconnected' }
          broadcast(r)
        }
        if (Date.now() > r.until && !r.peers.some(Boolean)) rooms.delete(code)
        continue
      }
      const wave = s.wave
      step(s)
      if (s.tick % (15 * HZ) === 0 || wave !== s.wave || s.result) save(r)
      if (s.result && s.mode === 'raid')
        db.prepare('INSERT INTO reports(fort,attacker,score,won,stamp) VALUES (?,?,?,?,?)').run(
          r.fort,
          r.keys[0],
          s.score,
          Number(!s.result.winner),
          Date.now(),
        )
      if (s.tick % 2 === 0 || s.result) broadcast(r)
    }
  }, 1000 / HZ)
  server.once('close', () => {
    clearInterval(timer)
    for (const r of rooms.values()) save(r)
    closed = true
    wss.close()
    db.close()
  })
  return wss
}
