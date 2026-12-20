import { Game } from './game.js'
import { View } from './view.js'
import { v, up, clamp } from './arena.js'
import { difficultyKey, towers, heroes, maps, loot, recipes, blankProfile } from './content.js'
import { attack, travel, melee } from './combat.js'

const storageKey = 'awesome-towers:campaign:v1'
export function equipAtMenu(profile, item) {
  const gear = profile.gear[item.owner]
  gear[item.slot] = gear[item.slot] === item.id ? -1 : item.id
  try {
    localStorage.setItem(storageKey, JSON.stringify(profile))
  } catch {
    /* session only */
  }
}
export function readProfile() {
  try {
    const p = JSON.parse(localStorage.getItem(storageKey))
    if (p?.gear?.length === 3 && p.items && p.cleared) {
      p.difficulty = difficultyKey(p.difficulty)
      // Older campaigns ended at Skyglass. Honor those clears on load.
      p.unlocked = Math.min(
        maps.length - 1,
        Math.max(p.unlocked ?? 0, ...p.cleared.map((i) => i + 1)),
      )
      return p
    }
  } catch {
    /* Play in memory if browser storage is unavailable. */
  }
  return blankProfile()
}
export class Sound {
  enabled = true
  play(key) {
    if (!this.enabled || !window.AudioContext) return
    const ctx = (this.ctx ??= new AudioContext())
    if (ctx.state === 'suspended') ctx.resume().catch(() => {})
    const notes = {
      ui: [590],
      shoot: [390],
      slam: [95, 70],
      travel: [352, 697],
      coin: [870, 1260],
      place: [435, 654],
      hit: [120],
      win: [392, 494, 587, 784],
      wave: [245, 196, 245],
      lost: [220, 155, 110],
    }[key]
    notes.forEach((hz, i) => {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain(),
        start = ctx.currentTime + i * 0.089
      const len = key === 'shoot' ? 0.115 : 0.31
      osc.type = ['hit', 'slam', 'wave'].includes(key) ? 'triangle' : 'sine'
      osc.frequency.setValueAtTime(hz, start)
      osc.frequency.exponentialRampToValueAtTime(
        key === 'shoot' || key === 'hit' ? hz * 0.27 : hz * 1.02,
        start + len,
      )
      gain.gain.setValueAtTime(0.0001, start)
      gain.gain.exponentialRampToValueAtTime(key === 'shoot' ? 0.028 : 0.079, start + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, start + len)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + len)
    })
  }
}
export class Runtime {
  constructor(canvas, overlay, options, update) {
    this.canvas = canvas
    this.update = update
    const { map, profile, resume, audio } = options
    this.audio = audio
    const g = (this.g = new Game(map, profile, resume))
    this.view = new View(canvas, overlay, g)
    g.sound = (k) => audio.play(k)
    g.save = () => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(profile))
      } catch {
        g.message('Storage unavailable · This session only')
      }
    }
    this.tactical = false
    this.layer = 'all'
    this.cancel()
    this.keys = new Set()
    this.control = new AbortController()
    const on = (el, name, f) => el.addEventListener(name, f, { signal: this.control.signal })
    on(window, 'resize', () => this.view.resize())
    on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (['Tab', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code))
        e.preventDefault()
      if (e.repeat) return
      this.keys.add(e.code)
      this.key(e.code)
    })
    on(window, 'keyup', (e) => this.keys.delete(e.code))
    on(window, 'blur', () => {
      if (!this.panel) this.open('pause')
    })
    on(document, 'pointerlockchange', () => {
      if (!document.pointerLockElement) {
        this.held = false
        this.keys.clear()
      }
    })
    on(canvas, 'contextmenu', (e) => e.preventDefault())
    on(canvas, 'pointerdown', (e) => {
      this.motion(e)
      if (this.panel) return
      if (this.tactical && e.button === 2) {
        this.drag = true
        return
      }
      if (!this.tactical && !this.locked) {
        this.lock()
        if (!this.locked) return
      }
      this.view.layout(this)
      if (e.button === 2) {
        if (this.build >= 0) this.cancel()
        else attack(g, this.aim, true)
      } else if (e.button === 0) {
        if (this.build >= 0) this.commit()
        else if (this.tactical) {
          if (this.hover) this.last = this.hover
          this.lastTime = g.time + 4
        } else {
          this.held = true
          attack(g, this.aim)
        }
      }
    })
    on(window, 'pointerup', () => {
      this.held = false
      this.drag = false
    })
    on(window, 'pointermove', (e) => this.motion(e))
    on(canvas, 'wheel', (e) => {
      if (this.tactical) {
        this.view.zoom = clamp(this.view.zoom + e.deltaY * 0.018, 6, 35)
        e.preventDefault()
      }
    })
    if (!resume) g.checkpoint()
    this.frame = (now) => {
      const delta = Math.min(0.09, Math.max(0, (now - (this.time ?? now)) * 0.001))
      this.time = now
      if (!this.panel) this.tick(delta)
      if (!this.panel || this.dirty) {
        this.view.layout(this)
        this.view.render(this)
        this.dirty = false
      }
      if (!(this.lastUI > now - 80)) {
        this.lastUI = now
        update()
      }
      this.raf = requestAnimationFrame(this.frame)
    }
    this.frame(performance.now())
  }
  get locked() {
    return document.pointerLockElement === this.canvas || this.fallback
  }
  lock() {
    if (this.tactical || this.panel || this.locked) return
    try {
      this.canvas.requestPointerLock().catch(() => {
        this.fallback = true
        this.g.message('Mouse capture unavailable · Use arrow keys to aim')
      })
    } catch {
      this.fallback = true
    }
  }
  unlock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    this.keys.clear()
    this.held = false
    this.drag = false
  }
  motion(e) {
    if (this.panel) return
    const { g, view } = this
    if (this.tactical) {
      const rect = this.canvas.getBoundingClientRect()
      view.mouse.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      )
      if (this.drag) view.orbit -= e.movementX * 0.008
    } else if (this.locked && e.type === 'pointermove') {
      g.yaw -= e.movementX * 0.0026
      g.pitch = clamp(g.pitch - e.movementY * 0.0023, -1.32, 1.23)
    }
  }
  open(panel) {
    if (['lost', 'victory'].includes(this.g.phase)) return
    this.panel = panel
    this.dirty = true
    this.unlock()
    this.update()
  }
  close() {
    this.panel = null
    if (!this.tactical) this.lock()
    this.update()
  }
  cancel() {
    this.build = -1
    this.plan = null
    this.moving = null
    this.last = null
    this.pair = null
    this.held = false
  }
  select(i) {
    const id = this.g.hero * 4 + i
    const same = this.build === id
    this.cancel()
    if (!same) this.build = id
    this.g.sound('ui')
    if (!this.tactical) this.lock()
  }
  commit() {
    const g = this.g
    if (!this.plan || this.plan.reason) {
      g.message(this.plan?.reason || 'Aim at a buildable surface')
      return
    }
    const t = g.place(this.plan, this.moving)
    this.cancel()
    this.last = t
    this.lastTime = g.time + 3
  }
  switchView() {
    if (this.g.phase !== 'build') return
    this.tactical = !this.tactical
    this.layer = 'all'
    if (this.tactical) {
      this.unlock()
      this.view.mouse.set(0, 0)
    } else this.lock()
    this.update()
  }
  changeHero(i) {
    if (this.g.phase !== 'build') return
    this.g.swap(i)
    this.cancel()
    this.update()
  }
  next() {
    if (this.g.phase !== 'build') return
    this.tactical = false
    this.layer = 'all'
    this.panel = null
    this.cancel()
    this.g.start()
    this.lock()
    this.update()
  }
  key(code) {
    const g = this.g
    if (this.panel) {
      if (
        !['lost', 'victory'].includes(g.phase) &&
        ['Escape', 'KeyP', 'KeyT', 'KeyI', 'KeyB'].includes(code)
      )
        this.close()
      return
    }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.build >= 0) return this.cancel()
      return this.open('pause')
    }
    if (code === 'KeyI') return this.open('guide')
    if (g.player.dead) return
    if (g.phase === 'build') {
      if (code === 'Tab') return this.switchView()
      if (code === 'KeyG') return this.next()
      if (code === 'KeyB') return this.open('scout')
      if (code === 'KeyC') return this.changeHero((g.hero + 1) % 3)
      if (code === 'KeyT') return this.open('gear')
      if (code === 'KeyZ') {
        this.cancel()
        g.undo()
      }
      if (code === 'KeyX' && this.hover) {
        g.sell(this.hover)
        this.cancel()
      }
      if (code === 'KeyM' && this.hover) {
        this.cancel()
        this.moving = this.hover
        this.build = this.hover.type
      }
      if (code === 'KeyL' && this.tactical)
        this.layer = { all: 'lower', lower: 'ceiling', ceiling: 'all' }[this.layer]
    }
    if (code.startsWith('Digit') && '1234'.includes(code[5])) this.select(+code[5] - 1)
    if (code === 'KeyQ') this.cancel()
    if (code === 'KeyH') g.trigger()
    if (code === 'KeyE' && !this.tactical && this.ray) travel(g, this.ray)
    if (code === 'KeyV' && !this.tactical) melee(g)
    if (code === 'KeyU' && this.build < 0) {
      this.view.layout(this)
      if (this.hover) g.upgrade(this.hover)
      else g.message('Aim at a tower to level it up')
    }
    if (code === 'KeyR' && this.hover) g.repair(this.hover)
    if (code === 'KeyF' && this.build < 0) {
      const t = this.hover || (g.time < this.lastTime ? this.last : null)
      if (t) {
        g.merge(t)
        this.cancel()
      }
    }
    this.update()
  }
  tick(delta) {
    const { g, keys, view } = this
    const held = (k) => (keys.has(k) ? 1 : 0)
    const x = held('KeyD') - held('KeyA'),
      z = held('KeyS') - held('KeyW')
    if (this.tactical) {
      view.pan.addScaledVector(v(x, 0, z).applyAxisAngle(up, view.orbit), delta * 16)
      view.pan.x = clamp(view.pan.x, -20, 20)
      view.pan.z = clamp(view.pan.z, -24, 23)
    } else {
      g.yaw += delta * 2 * (held('ArrowLeft') - held('ArrowRight'))
      g.pitch = clamp(g.pitch + delta * (held('ArrowUp') - held('ArrowDown')), -1.32, 1.23)
    }
    this.bank = (this.bank || 0) + delta
    const input = this.tactical ? {} : { x, z, run: keys.has('ShiftLeft'), jump: keys.has('Space') }
    while (this.bank >= 1 / 60) {
      if (this.held && this.aim && this.build < 0 && !this.tactical) attack(g, this.aim)
      const phase = g.phase
      g.step(1 / 60, input)
      this.bank -= 1 / 60
      if (phase !== g.phase) {
        this.cancel()
        this.unlock()
        this.dirty = true
        if (g.phase === 'build') this.panel = 'reward'
        else this.panel = g.phase
        break
      }
    }
  }
  summary() {
    const { g } = this
    return {
      hero: heroes[g.hero],
      map: maps[g.map],
      tower: towers[this.build],
      hybrid: towers[(this.plan?.pair || this.pair)?.result.type],
      gear: loot.filter((l) => g.has(l.id) && l.owner === g.hero),
      pairs: recipes.map(([a, b], i) => [towers[a], towers[b], towers[i + 12]]),
    }
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.control.abort()
    this.unlock()
    this.view.dispose()
  }
}
