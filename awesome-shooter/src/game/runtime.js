import { Game, stepTime, clamp } from './game.js'
import { Renderer } from './render.js'
import { AudioEngine } from './audio.js'
import { hud } from './hud.js'
export const saveKey = 'iron-vespers:checkpoint:1'
export const settingsKey = 'iron-vespers:settings:1'
export const defaults = {
  volume: 0.63,
  music: true,
  mute: false,
  fov: 75,
  shake: 0.66,
  sensitivity: 1,
  low: false,
  invert: false,
}
export function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
function stored(save) {
  return save?.index >= 0 && save.index < 5 && save.p && save.rooms && save.loot ? save : null
}
export class Runtime {
  constructor(canvas, overlay, settings, update) {
    this.canvas = canvas
    this.overlay = overlay
    this.settings = settings
    this.update = update
    this.audio = new AudioEngine()
    this.keys = {}
    this.screen = 'menu'
    this.save = stored(read(saveKey))
    this.controller = new AbortController()
    const listen = (el, name, fn) => el.addEventListener(name, fn, { signal: this.controller.signal })
    listen(window, 'keydown', (e) => this.key(e, true))
    listen(window, 'keyup', (e) => this.key(e, false))
    listen(window, 'blur', () => this.pause())
    listen(window, 'resize', () => this.display?.resize(this.settings))
    listen(document, 'pointerlockchange', () => {
      if (document.pointerLockElement === canvas) {
        if (this.screen === 'play') this.locked = true
        else document.exitPointerLock()
      } else if (this.locked) {
        this.locked = false
        this.pause()
      }
    })
    listen(document, 'mousemove', (e) => {
      if (this.screen !== 'play' || this.keys.Tab) return
      const p = this.game.p,
        scale = this.settings.sensitivity * 0.002
      p.yaw += e.movementX * scale
      p.pitch = clamp(p.pitch - e.movementY * scale * (this.settings.invert ? -1 : 1), -1.53, 1.53)
    })
    listen(canvas, 'mousedown', (e) => {
      if (this.screen === 'play') {
        if (!this.locked) this.lock()
        if (e.button === 0) this.keys.fire = this.keys.tap = true
        if (e.button === 2) this.keys.alt = this.keys.secondary = true
      }
    })
    listen(document, 'mouseup', (e) => {
      if (e.button === 0) this.keys.fire = false
      if (e.button === 2) this.keys.alt = false
    })
    listen(canvas, 'wheel', (e) => {
      if (this.screen === 'play') this.cycle(e.deltaY > 0 ? 1 : -1)
    })
    listen(canvas, 'contextmenu', (e) => e.preventDefault())
    this.frame = requestAnimationFrame((t) => this.tick(t))
    this.show('menu')
  }
  show(screen) {
    this.screen = screen
    if (screen !== 'play') {
      this.keys = {}
      if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    }
    this.update({ screen, save: this.save, game: this.game, error: this.error })
  }
  configure(options) {
    Object.assign(this.settings, options)
    this.audio.volume()
    try {
      localStorage.setItem(settingsKey, JSON.stringify(this.settings))
    } catch {
      /* session only */
    }
    if ('low' in options) this.display?.resize(this.settings)
  }
  lock() {
    try {
      this.canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      /* windowed mouse fallback */
    }
  }
  store(save) {
    this.save = save
    try {
      if (save) localStorage.setItem(saveKey, JSON.stringify(save))
      else localStorage.removeItem(saveKey)
    } catch {
      this.game.toast('Storage unavailable   /   Session only')
    }
  }
  begin(game) {
    this.game = game
    try {
      this.display ??= new Renderer(this.canvas)
      this.display.change(game.map)
      this.display.resize(this.settings)
    } catch (error) {
      this.error = error.message
      this.show('error')
      return
    }
    this.store(game.checkpoint)
    this.audio.start(this.settings)
    this.audio.play('start')
    this.resume()
  }
  start() {
    this.begin(new Game())
  }
  retry() {
    if (this.save) this.begin(new Game(this.save.index, null, structuredClone(this.save)))
  }
  next() {
    this.begin(new Game(this.game.s.index + 1, this.game.carry()))
  }
  pause() {
    if (this.screen === 'play') this.show('pause')
  }
  resume() {
    this.keys = {}
    this.last = 0
    this.acc = 0
    this.show('play')
    this.lock()
    this.audio.start(this.settings)
  }
  cycle(dir) {
    const p = this.game.p
    for (let i = 1; i < 5; i++) {
      const next = (p.weapon + 5 + dir * i) % 5
      if (p.owned[next]) {
        this.game.select(next)
        break
      }
    }
  }
  key(e, pressed) {
    if (this.screen !== 'play') return
    const code = e.code
    if (['Space', 'Tab', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(code)) e.preventDefault()
    this.keys[code] = pressed
    if (e.repeat || !pressed) return
    if (code === 'Escape' || code === 'KeyP') this.pause()
    if (code === 'Space') this.keys.jump = true
    if (code === 'KeyE') this.keys.grapple = true
    if (code === 'KeyF') this.keys.use = true
    if (code.startsWith('Shift')) this.keys.dash = true
    if (code === 'KeyQ') this.game.select(this.game.p.last)
    if (/^Digit[1-5]$/.test(code)) this.game.select(Number(code[5]) - 1)
  }
  tick(t) {
    this.frame = requestAnimationFrame((n) => this.tick(n))
    if (this.screen !== 'play') return
    const dt = this.last ? Math.min(0.1, (t - this.last) / 1000) : stepTime
    this.last = t
    const g = this.game,
      k = this.keys
    if (k.Tab) {
      hud(this.overlay, g, true)
      return
    }
    this.acc += dt
    while (this.acc >= stepTime) {
      g.p.yaw += (+!!k.ArrowRight - +!!k.ArrowLeft) * stepTime * 2.4
      g.p.pitch = clamp(g.p.pitch + (+!!k.ArrowUp - +!!k.ArrowDown) * stepTime * 1.6, -1.53, 1.53)
      g.step(stepTime, { ...k, fire: k.fire || k.tap, alt: k.alt || k.secondary })
      k.dash = k.jump = k.use = k.grapple = k.tap = k.secondary = false
      this.acc -= stepTime
    }
    for (const e of g.events) {
      if (e.type === 'sound') this.audio.play(e.name, e.pos, g.p)
      else if (e.type === 'save') this.store(g.checkpoint)
      else this.display.effect(e, this.settings.low)
    }
    g.events.length = 0
    this.audio.score(g.s.enemies.length > 0, g.s.index)
    this.display.render(g, this.settings, dt)
    hud(this.overlay, g, false)
    if (g.p.hp <= 0) this.show('dead')
    else if (g.s.done) {
      if (g.s.index === 4) {
        this.store(null)
        this.show('victory')
      } else this.show('result')
    }
  }
  dispose() {
    this.controller.abort()
    cancelAnimationFrame(this.frame)
    this.audio.close()
    this.display?.dispose()
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
}
