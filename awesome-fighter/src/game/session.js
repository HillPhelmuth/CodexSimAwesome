import { createMatch, step, cpu, back, direction } from './engine.js'
import { LIGHT, HEAVY, UP, routes } from './data.js'
import { hash, replayAt, Rollback, saveReplay, unpack } from './timeline.js'
import { render } from './render.js'

export function padMask(p) {
  if (!p) return 0
  const pressed = (n) => p.buttons[n]?.pressed
  return [
    pressed(14) || p.axes[0] < -0.4,
    pressed(15) || p.axes[0] > 0.4,
    pressed(12) || p.axes[1] < -0.4,
    pressed(13) || p.axes[1] > 0.4,
    pressed(2),
    pressed(3),
    pressed(0),
    pressed(1),
  ].reduce((n, on, i) => (on ? n | (1 << i) : n), 0)
}
export class Session {
  constructor({ mode, config, settings, sound, level, lesson, online, replay, notify }) {
    this.mode = mode
    this.config = config
    this.cfg = settings
    this.sound = sound
    this.notify = notify
    this.level = level
    this.lesson = lesson
    this.replay = replay
    this.brain = { wait: 0, seed: config.seed || 1 }
    this.effects = []
    this.history = []
    this.keys = new Set()
    this.taps = new Set()
    this.g = createMatch(config)
    this.frames = []
    this.cache = new Map()
    this.dummy = 'Stand'
    this.meter = 'Refill'
    this.record = []
    this.index = 0
    this.ping = 0
    if (online) {
      this.presented = 0
      this.send = online.send
      this.net = new Rollback(config, online.seat, this.send)
      this.g = this.net.game
    }
    if (replay) this.frames = unpack(replay.data)
    if (mode === 'school' || mode === 'training') this.reset()
    this.paused = false
    this.frozen = false
  }
  configure(next) {
    this.cfg = next
  }
  togglePause() {
    this.paused = !this.paused
  }
  option(key, value) {
    this[key] = value
    this.refresh()
  }
  frameStep() {
    this.frozen = true
    this.tick()
    this.refresh()
  }
  reset() {
    this.g = createMatch(this.config)
    this.effects = []
    this.history = []
    this.index = 0
    this.passed = false
    const gap = this.mode === 'training' ? 88 : ([155, 91, 112, 145, 94, 69, 80, 70][this.lesson] ?? 69)
    this.g.players[0].x = 320 - gap / 2
    this.g.players[1].x = 320 + gap / 2
    if (this.mode === 'school' && this.lesson === 1) {
      this.g.players[0].x = 36
      this.g.players[1].x = 36 + gap
    }
    this.refresh()
  }
  setDummy(action) {
    this.dummy = action
    this.index = 0
    if (action === 'Record') this.record = []
    this.refresh()
  }
  refresh() {
    this.notify('refresh')
  }
  input(i, pads) {
    return this.cfg.keys[i].reduce(
      (n, key, j) => (this.keys.has(key) || this.taps.has(key) ? n | (1 << j) : n),
      padMask(pads[i]),
    )
  }
  training(mask, second) {
    const p = this.g.players[1]
    if (this.dummy === 'Record') {
      this.record.push(mask)
      if (this.record.length >= 600) this.setDummy('Playback')
      return [0, mask]
    }
    const n = this.index++
    const guard =
      (this.g.players[0].last && this.g.players[0].action === this.g.players[0].last) ||
      this.g.shots.length
        ? back(p)
        : 0
    const dummy = {
      Guard: guard,
      'Low guard': guard | 8,
      Jump: UP,
      Jab: n % 40 === 1 ? LIGHT : 0,
      Playback: this.record[n % this.record.length] || 0,
      'Player 2': second,
      CPU: cpu(this.g, this.level, this.brain),
    }
    return [mask, dummy[this.dummy] || 0]
  }
  drill() {
    const p = this.g.players[1],
      t = this.g.frame % 96
    if (this.lesson === 1 || this.lesson === 2) return t === 32 ? LIGHT : 0
    if (this.lesson === 3) return t === 26 ? UP | direction(p) : 0
    if (this.lesson === 4) return t === 38 ? HEAVY : 0
    return 0
  }
  assess() {
    const [a, b] = this.g.players
    const test = this.g.events.some((e) =>
      this.lesson >= 8
        ? !e.side && e.combo >= 3 && e.move === routes[this.lesson - 8]
        : [
            e.type === 'jump' && !e.side && a.vx > 0,
            e.type === 'block' && e.side === 1,
            e.type === 'punish' && !e.side,
            e.air && e.move === 'down' && e.dmg,
            e.type === 'parry' && !e.side,
            e.combo >= 3 && !e.side,
            e.type === 'cancel',
            e.super && e.dmg,
          ][this.lesson],
    )
    if (test) {
      this.passed = true
      this.sound.cue('ok')
      this.refresh()
    } else if (this.g.frame >= 96 && [1, 2, 3, 4].includes(this.lesson) && !this.g.freeze) this.reset()
    else if (this.lesson >= 5 && this.g.frame >= 180 && !a.stun && !b.stun && !this.g.freeze)
      this.reset()
  }
  seek(n) {
    this.g = replayAt(this.config, this.frames, n, this.cache)
    this.effects = []
    this.frozen = true
    this.take = null
    this.refresh()
  }
  takeover(i) {
    this.anchor = this.g.frame
    this.take = i
    this.frozen = false
    this.refresh()
  }
  receive(m) {
    if (m.type === 'input') {
      this.net.receive(m.n, m.mask)
      this.g = this.net.game
    }
    if (m.type === 'confirmed') this.done()
  }
  done() {
    if (this.complete) return
    this.complete = true
    const won = this.g.winner === (this.net?.seat || 0)
    this.sound.say(won ? 'win' : 'lost')
    this.saved = saveReplay(this.config, this.net?.frames || this.frames, this.g.winner)
    this.notify('end')
  }
  tick(pads = []) {
    let pair = [this.input(0, pads), this.input(1, pads)]
    const g = this.g
    if (this.net) {
      if (g.phase === 'done') {
        if (!this.sent && this.net.confirmed === g.frame) {
          this.sent = true
          this.send({ type: 'finish', n: g.frame, hash: hash(g) })
        }
        return
      }
      if (!this.net.tick(pair[0])) return
      this.g = this.net.game
    } else {
      if (this.replay) {
        if (g.frame >= this.frames.length || g.phase === 'done') {
          this.frozen = true
          this.refresh()
          return
        }
        const held = pair[0]
        pair = [...this.frames[g.frame]]
        if (this.take != null) pair[this.take] = held
      } else if (this.mode === 'training') pair = this.training(...pair)
      else if (this.mode === 'school') pair[1] = this.drill()
      else if (this.mode !== 'local') pair[1] = cpu(g, this.level, this.brain)
      if (!this.replay && !g.lab) this.frames.push(pair)
      if (g.lab && pair[0] !== g.players[0].mask && pair[0])
        this.history = [...this.history.slice(-9), pair[0]]
      step(g, pair)
      if (g.lab) {
        for (const p of g.players) {
          if (this.meter === 'Refill' && !p.stun && p.action === 'idle') p.meter = 300
          if (this.meter === 'Empty') p.meter = 0
          if (!p.stun && p.action === 'idle' && p.age > 40) p.life = 1000
        }
      }
    }
    this.taps.clear()
    this.effects = this.effects.filter((e) => ++e.age < 45)
    // Only present irreversible effects once their source frame is confirmed.
    const events = this.net
      ? this.g.events.filter((e) => e.type === 'swing' || e.type === 'jump')
      : [...this.g.events]
    if (this.net)
      while (this.presented < this.net.confirmed) {
        const frame = ++this.presented
        const state = frame === this.g.frame ? this.g : this.net.snapshots.get(frame)
        events.push(...state.events.filter((e) => e.type !== 'swing' && e.type !== 'jump'))
      }
    for (const e of events) {
      this.effects.push({ ...e, age: 0 })
      this.sound.cue(e.type === 'round' ? 'round' + Math.min(this.g.round, 3) : e.type, e.x)
    }
    if (this.mode === 'school') this.assess()
    if (this.replay) {
      if (g.frame % 6 === 0) this.refresh()
    } else if (!this.net && g.phase === 'done') this.done()
    if (this.dummy === 'Record' && g.frame % 10 === 0) this.refresh()
  }
  attach(canvas) {
    let last = performance.now(),
      debt = 0,
      request
    const loop = (now) => {
      debt += Math.min(150, now - last)
      last = now
      const pads = Array.from(navigator.getGamepads?.() || []).filter(Boolean)
      while (debt >= 1000 / 60) {
        debt -= 1000 / 60
        if (!this.paused && !this.frozen && !this.passed && !this.complete) this.tick(pads)
      }
      render(canvas, this)
      request = requestAnimationFrame(loop)
    }
    request = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(request)
  }
}
