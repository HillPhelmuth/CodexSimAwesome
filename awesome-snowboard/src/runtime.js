import { createWorld, cameras } from './world.js'
import { SIM_VERSION, player, step, DT, Snow } from './sim.js'
import { clamp, drops, mix, weather } from './mountain.js'
import { createAudio } from './audio.js'
import { startTape, record, projector, library, initialView, viewAt, capture } from './tape.js'

const storage = 'kestrel.v1.'
const read = (name, value) => {
  try {
    return JSON.parse(localStorage.getItem(storage + name)) ?? value
  } catch {
    return value
  }
}
const save = (key, v) => {
  try {
    localStorage.setItem(storage + key, JSON.stringify(v))
  } catch {
    return false
  }
  return true
}
const now = () => Date.now() / 1000 - 1700000000
const roomKey = () => {
  const key = new URLSearchParams(location.search).get('mountain')
  return /^[a-f0-9-]{36}$/.test(key) ? key : 'public'
}
const weatherLabel = (mode) => (mode === -1 ? 'Auto' : weather[mode])
const axis = (n) => (Math.abs(n || 0) < 0.12 ? 0 : clamp(n, -1, 1))
export function createGame(canvas, refresh) {
  const keys = new Set(),
    listeners = []
  const on = (el, type, cb) => {
    el.addEventListener(type, cb)
    listeners.push(() => el.removeEventListener(type, cb))
  }
  const g = {
    screen: 'home',
    panel: '',
    connected: false,
    room: roomKey(),
    drop: read('drop', 0),
    board: read('board', 0),
    wear: read('wear', [0, 0, 0]),
    assist: read('assist', true),
    audio: read('audio', true),
    quality: read('quality', 'Auto'),
    view: initialView(),
    toast: '',
    tape: null,
    live: null,
    film: null,
    files: [],
    playing: false,
    exporting: false,
    at: 0,
    fps: 0,
    frame: null,
    people: [],
    pad: false,
    connecting: false,
    get weather() {
      return snow.mode
    },
    get sky() {
      return snow.sky
    },
    scale: 1,
    ready: false,
  }
  let world,
    sound,
    socket,
    raf,
    stopVideo,
    toastTimer,
    clock = now(),
    off = 0,
    acc = 0,
    prev = 0,
    lastUI = 0,
    lastSample = 0,
    lastWrite = 0,
    stop = false
  let seq = 0,
    run = 0,
    pending = [],
    events = [],
    p = null,
    snow = new Snow({ time: now() }),
    tick = 0,
    remote = [],
    batch = [],
    reconnect
  let padButtons = [],
    action = false,
    benchmark = 0,
    frames = 0,
    frameTime = 0,
    videoStart = 0,
    videoFrom = 0
  const send = (m) => {
    if (socket?.readyState === 1) socket.send(JSON.stringify(m))
  }
  const changed = () => refresh()
  function tell(msg) {
    g.toast = msg
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      g.toast = ''
      changed()
    }, 2800)
    changed()
  }
  function persist() {
    if (p) {
      g.wear[p.board] = p.wear
      save('wear', g.wear)
    }
    if (!g.connected && snow.cells.size < 80000) save('local.' + g.room, snow.save())
  }
  function connect() {
    if (import.meta.env.MODE === 'portal') return
    clearTimeout(reconnect)
    if (socket) {
      socket.onclose = null
      socket.onmessage = null
      socket.close()
    }
    g.connected = false
    g.connecting = true
    socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ride',
    )
    socket.onopen = () => send({ type: 'join', room: g.room })
    socket.onclose = () => {
      g.connecting = false
      g.connected = false
      remote = []
      g.people = []
      if (!stop) reconnect = setTimeout(connect, 4500)
      changed()
    }
    socket.onmessage = (e) => {
      const m = JSON.parse(e.data)
      if (m.type === 'hello') {
        g.connecting = false
        // A server can keep running across a client rebuild. Old snapshots lack
        // the contact and spring state needed for reconciliation.
        if (m.sim !== SIM_VERSION) {
          socket.onclose = null
          socket.onmessage = null
          socket.close()
          g.connected = false
          tell('Local ride · Restart server for updated multiplayer')
          return
        }
        g.id = m.id
        g.connected = true
        g.room = m.room
        if (g.room !== 'public') {
          history.replaceState(null, '', '?mountain=' + g.room)
          save('private', g.room)
        } else history.replaceState(null, '', location.pathname)
        off = m.state.time - now()
        clock = m.state.time
        snow = new Snow(m.state)
        events = m.events
        if (p && g.screen !== 'home') {
          if (g.screen === 'ride' || g.screen === 'pause') {
            tell('Connected · Restarting line')
            start(g.drop)
          }
        }
        changed()
        return
      }
      if (m.type === 'weather') {
        confirmClimate(m.mode)
        return
      }
      if (m.type !== 'tick') return
      off = mix(off, m.snow.time - now(), 0.1)
      if (m.snow.groom > snow.groom) snow.groomAt(m.snow.groom)
      if (Math.floor(m.snow.cover * 32) !== Math.floor(snow.cover * 32)) snow.rev++
      const oldMode = snow.mode
      Object.assign(snow, m.snow)
      if (oldMode !== snow.mode) {
        // Another rider changed the shared setting. Dismiss stale feedback.
        if (g.toast === weatherLabel(oldMode)) g.toast = ''
        changed()
      }
      snow.apply(m.changes)
      if (p && g.live) for (const c of m.changes) snow.changes.push(c)
      events = m.events
      remote = m.people.filter((a) => a.id !== g.id)
      const self = m.people.find((a) => a.id === g.id)
      if (p && self && self.run === run && self.seq > 0) {
        const ack = pending.find((a) => a.seq === self.seq)
        pending = pending.filter((a) => a.seq > self.seq)
        if (
          ack &&
          (Math.hypot(self.p.x - ack.x, self.p.s - ack.s) > 0.95 ||
            self.p.ride !== ack.ride ||
            self.p.rail !== ack.rail ||
            !!self.p.fall !== ack.down)
        ) {
          p = { ...self.p }
          for (const a of pending) step(p, a.input, snow, a.time, events, false)
        }
      }
    }
  }
  function changeRoom(id) {
    if (g.screen !== 'home') home()
    g.room = id
    g.people = []
    remote = []
    events = []
    snow = new Snow(read('local.' + id, { time: now() }))
    connect()
    changed()
  }
  function unlock() {
    if (!sound) {
      sound = createAudio()
      sound.ready.catch(() => tell('Game audio could not load'))
    }
    sound.resume()
  }
  function init() {
    unlock()
    if (!world) {
      try {
        world = createWorld(canvas)
      } catch (e) {
        console.error(e)
        tell('Enable hardware acceleration and WebGL 2 to ride.')
        return false
      }
    }
    return true
  }
  function start(drop = g.drop) {
    if (g.exporting || !init()) return
    persist()
    keys.clear()
    g.drop = drop
    save('drop', drop)
    action = false
    p = player(drop, g.board, g.wear[g.board])
    clock = now() + off
    acc = 0
    lastSample = 0
    seq = 0
    tick = 0
    pending = []
    batch = []
    run++
    g.view = initialView()
    g.screen = 'ride'
    g.panel = ''
    g.playing = false
    g.toast = ''
    g.live = startTape(snow, drops[drop].name)
    snow.changes = []
    g.tape = null
    send({ type: 'start', drop, board: g.board, wear: p.wear, run })
    g.frame = { p, snow, time: clock, people: g.people, events, view: g.view }
    record(g.live, 0, g.frame)
    if (!g.connected) tell('Local ride · Server disconnected')
    changed()
  }
  function home() {
    if (g.exporting) return
    persist()
    send({ type: 'park' })
    keys.clear()
    g.panel = ''
    g.screen = 'home'
    p = null
    g.frame = null
    g.playing = false
    g.tape = null
    changed()
  }
  function panel(value) {
    g.panel = value
    keys.clear()
    if (value === 'films')
      library('list')
        .then((a) => {
          g.files = a
          changed()
        })
        .catch(() => tell('Film storage unavailable'))
    changed()
  }
  function pause() {
    keys.clear()
    if (g.screen === 'ride') {
      g.screen = 'pause'
      persist()
    } else if (g.screen === 'pause') {
      if (g.panel) g.panel = ''
      else g.screen = 'ride'
    } else if (g.screen === 'edit') {
      if (g.exporting) {
        stopVideo?.(true)
        g.exporting = false
        g.playing = false
        tell('Export cancelled')
      } else closeFilm()
    } else g.panel = ''
    changed()
  }
  function cam() {
    if (g.exporting) return
    g.view = { ...g.view, mode: (g.view.mode + 1) % cameras.length }
    if (g.screen === 'edit') editView(g.view)
    else tell(cameras[g.view.mode] + ' camera')
  }
  function settings(key, v) {
    g[key] = v
    save(key, v)
    if (key === 'audio' && v) unlock()
    changed()
  }
  function confirmClimate(mode) {
    snow.mode = mode
    tell(weatherLabel(mode))
  }
  function climate(mode) {
    if (g.connecting) return
    if (g.connected) send({ type: 'weather', mode })
    else confirmClimate(mode)
  }
  function openFilm(tape = g.live) {
    if (!tape || tape.frames.length < 2) {
      tell('Ride a little further to record a clip')
      return
    }
    if (!init()) return
    persist()
    if (g.screen !== 'edit') g.back = g.screen === 'home' ? 'home' : 'pause'
    g.screen = 'edit'
    g.panel = ''
    g.tape = tape
    g.at = tape.start
    g.playing = false
    g.film = projector(tape)
    g.view = { ...viewAt(tape, g.at) }
    changed()
  }
  function closeFilm() {
    if (g.exporting) return
    g.screen = g.back
    g.playing = false
    g.panel = ''
    g.tape = null
    g.view = initialView()
    changed()
  }
  function seek(at) {
    if (g.exporting) return
    g.playing = false
    g.at = clamp(at, 0, g.tape.frames.at(-1).at)
    g.view = { ...viewAt(g.tape, g.at) }
    changed()
  }
  function editView(v) {
    if (g.exporting) return
    g.playing = false
    g.view = { ...g.view, ...v }
    if (!g.tape.keys.length) g.tape.view = { ...g.view }
    changed()
  }
  function keyframe(remove = false) {
    const tape = g.tape
    if (g.exporting || !tape) return
    tape.keys = tape.keys.filter((k) => Math.abs(k.at - g.at) > 0.045)
    if (!remove) tape.keys.push({ at: g.at, view: { ...g.view } })
    tape.keys.sort((a, b) => a.at - b.at)
    seek(g.at)
  }
  function play() {
    if (!g.tape || g.exporting) return
    if (g.at >= g.tape.end || g.at < g.tape.start) seek(g.tape.start)
    g.playing = !g.playing
    changed()
  }
  async function exportClip() {
    if (g.exporting) return
    try {
      unlock()
      await sound.ready
      const tape = g.tape
      if (!tape) return
      seek(tape.start)
      g.playing = true
      g.exporting = true
      g.frame = g.film(g.at)
      world.draw({ ...g.frame, scale: g.scale })
      const finish = (msg) => {
        g.playing = false
        g.exporting = false
        tell(msg)
      }
      stopVideo = capture(
        canvas,
        sound,
        () => finish('Video exported'),
        () => finish('Encoder failed · Edit preserved'),
      )
      videoStart = performance.now()
      videoFrom = g.at
      changed()
    } catch {
      g.exporting = false
      g.playing = false
      tell('Recording unavailable · Edit preserved')
    }
  }
  async function file(action, id) {
    try {
      if (action === 'load') openFilm(await library('get', id))
      if (action === 'save') {
        await library('save', g.tape)
        tell('Replay saved to this browser')
      }
      if (action === 'delete') {
        await library('delete', id)
        panel('films')
      }
    } catch {
      tell('Storage unavailable · Check browser space')
    }
  }
  function button(code) {
    if (code === 'Escape') pause()
    else if (g.screen === 'home') {
      if (code === 'Enter' && !g.panel) start()
    } else if (g.screen === 'ride') {
      if (code === 'KeyR') start()
      if (code === 'KeyC') cam()
      if (code === 'KeyE') action = true
      if (code === 'KeyF') openFilm()
      if (code === 'KeyP') pause()
    } else if (g.screen === 'pause' && code === 'Enter') pause()
    else if (g.screen === 'edit' && !g.exporting) {
      if (code === 'Space') play()
      if (code === 'KeyK') keyframe()
      if (code === 'KeyC') cam()
      if (code === 'ArrowRight' || code === 'ArrowLeft')
        seek(g.at + (code === 'ArrowRight' ? 1 : -1) / 30)
    }
  }
  on(window, 'keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return
    if (
      ['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.code) &&
      g.screen !== 'home'
    )
      e.preventDefault()
    keys.add(e.code)
    if (!e.repeat) button(e.code)
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(window, 'blur', () => {
    keys.clear()
    if (g.screen === 'ride') pause()
  })
  on(window, 'pagehide', persist)
  function inputs() {
    const pad = Array.from(navigator.getGamepads?.() || []).find(Boolean)
    g.pad = !!pad
    const press = (n) => pad?.buttons[n]?.pressed
    if (pad) {
      for (const [i, code] of [
        [9, 'Escape'],
        [3, 'KeyC'],
        [2, 'KeyE'],
        [8, 'KeyF'],
        [1, 'KeyR'],
        [0, g.screen === 'edit' ? 'Space' : 'Enter'],
      ])
        if (press(i) && !padButtons[i]) button(code)
      padButtons = pad.buttons.map((b) => b.pressed)
    }
    const k = (code) => Number(keys.has(code))
    return {
      turn: axis(pad?.axes[0]) || k('KeyD') - k('KeyA'),
      body: axis(pad?.axes[2]) || k('ArrowRight') - k('ArrowLeft'),
      weight: -axis(pad?.axes[3]) || k('ArrowUp') - k('ArrowDown') || k('KeyW') || -axis(pad?.axes[1]),
      pop: !!(k('Space') || press(0)),
      grab: !!(k('ShiftLeft') || k('ShiftRight') || press(5)),
      brake: !!(k('KeyS') || press(6)),
      assist: g.assist,
    }
  }
  function loop(ms) {
    if (stop) return
    raf = requestAnimationFrame(loop)
    const dt = clamp((ms - prev) / 1000, 0, 0.18)
    prev = ms
    const input = inputs()
    if (!g.connected) {
      snow.advance(now())
      events = events.filter((e) => clock - e.t < 35)
    }
    if (g.screen === 'home') {
      sound?.update(null, false, g.audio)
      if (ms - lastUI > 400) {
        lastUI = ms
        changed()
      }
      return
    }
    if (g.screen === 'edit') {
      if (g.playing) {
        g.at = g.exporting
          ? videoFrom + ((ms - videoStart) / 1000) * g.tape.rate
          : g.at + dt * g.tape.rate
        g.at = clamp(g.at, g.tape.start, g.tape.end)
        g.view = { ...viewAt(g.tape, g.at) }
      }
      g.frame = g.film(g.at)
      g.frame.view = g.view
    } else {
      g.people = remote.map((a) => {
        const old = g.people.find((b) => b.id === a.id)
        if (!old || Math.abs(old.p.s - a.p.s) > 8) return { id: a.id, p: { ...a.p } }
        const q = { ...a.p }
        for (const k of ['s', 'x', 'y', 'dir']) q[k] = mix(old.p[k], q[k], clamp(dt * 16))
        return { id: a.id, p: q }
      })
      if (g.screen === 'ride' && (!p.done || action)) {
        acc += dt
        while (acc >= DT) {
          const u = { ...input, act: action }
          action = false
          tick++
          acc -= DT
          clock = now() + off - acc
          step(p, u, snow, clock, events, !g.connected)
          if (g.connected) {
            pending.push({
              seq: ++seq,
              input: u,
              x: p.x,
              s: p.s,
              ride: p.ride,
              rail: p.rail,
              down: !!p.fall,
              time: clock,
            })
            batch.push([seq, u])
            if (batch.length === 3) {
              send({ type: 'input', run, batch })
              batch = []
            }
          }
          if (tick - lastSample >= 5 || p.done) {
            record(g.live, tick * DT, { p, snow, time: clock, people: g.people, events })
            lastSample = tick
          }
          if (p.done) {
            if (batch.length) {
              send({ type: 'input', run, batch })
              batch = []
            }
            persist()
            break
          }
        }
        if (ms - lastWrite > 8000) {
          lastWrite = ms
          persist()
        }
      }
      g.frame = { p, snow, time: now() + off, people: g.people, events, view: g.view }
    }
    sound?.update(
      g.frame,
      g.screen === 'ride' || g.playing,
      g.audio || g.exporting,
      g.screen === 'edit' ? g.tape.rate : 1,
    )
    if (g.screen !== 'pause' || !benchmark) {
      const scale =
        g.quality === 'Auto'
          ? g.scale
          : g.quality === 'High'
            ? 1
            : g.quality === 'Ultra'
              ? Math.min(1.5, window.devicePixelRatio)
              : 0.65
      world.draw({ ...g.frame, scale, locked: g.exporting })
      if (g.exporting && g.at >= g.tape.end && g.playing) {
        g.playing = false
        stopVideo(false)
      }
      frames++
      frameTime += dt
      if (frameTime > 1) {
        g.fps = Math.round(frames / frameTime)
        if (!g.exporting && g.quality === 'Auto')
          g.scale = clamp(g.scale + (g.fps < 49 ? -0.1 : g.fps > 58 ? 0.05 : 0), 0.6, 1)
        benchmark++
        frameTime = 0
        frames = 0
      }
    }
    if (ms - lastUI > 55) {
      lastUI = ms
      changed()
    }
  }
  Object.assign(g, {
    editTape: (k, v) => {
      g.tape[k] = v
      changed()
    },
    start,
    home,
    pause,
    panelOpen: panel,
    cam,
    settings,
    climate,
    changeRoom,
    openFilm,
    closeFilm,
    play,
    seek,
    keyframe,
    editView,
    exportClip,
    file,
    tell,
    groom: () => send({ type: 'groom' }),
    privateId: () => read('private', ''),
    destroy: () => {
      stop = true
      cancelAnimationFrame(raf)
      clearTimeout(reconnect)
      socket?.close()
      listeners.forEach((f) => f())
    },
  })
  snow = new Snow(read('local.' + g.room, { time: now() }))
  connect()
  raf = requestAnimationFrame(loop)
  return g
}
