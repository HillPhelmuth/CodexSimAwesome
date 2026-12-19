import { W, H, HZ } from './catalog.js'
import { step, command, level, localEffects } from './sim.js'
import { clamp } from './world.js'

export function storeRun(value) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('rimefront', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('campaigns')
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction('campaigns', value === undefined ? 'readonly' : 'readwrite')
      const table = tx.objectStore('campaigns')
      const op =
        value === undefined ? table.get('solo') : value ? table.put(value, 'solo') : table.delete('solo')
      tx.oncomplete = () => {
        resolve(op.result)
        db.close()
      }
      tx.onabort = () => reject(tx.error)
    }
  })
}
export class Session {
  constructor(s, i, config, send, sound) {
    this.s = s
    this.i = i
    this.send = send
    this.sound = sound
    this.low = config.low
    this.ids = []
    this.groups = {}
    this.keys = new Set()
    this.edge = { x: 0, z: 0 }
    this.rate = 1
    this.menu = ''
    this.tool = null
    this.lesson = 0
    this.supply = false
    this.labels = false
    const base = s.entities.find((e) => e.p === i && e.type === 'hq') ||
      s.entities.find((e) => e.p === i && e.type === 8) ||
      s.entities.find((e) => e.type === 'hq') || { x: 32, z: 24 }
    this.camera = { x: base.x + (i ? -1 : 1) * 1.2, z: base.z + 1.1, zoom: 18, angle: 0.44, tilt: 0.83 }
  }
  toggleLabels() {
    this.labels = !this.labels
    this.update()
  }
  toggleSupply() {
    this.supply = !this.supply
    this.update()
  }
  toggleRate() {
    this.rate = this.rate === 1 ? 2 : 1
    this.update()
  }
  setTool(kind, type, id) {
    this.tool = { kind, type, id }
    this.update()
  }
  buildMenu() {
    this.tool = null
    this.panel = this.panel ? '' : 'build'
    if (this.s.mode === 'editor') this.ids = []
    this.update()
  }
  axis(pos, neg) {
    return Number(this.keys.has(pos)) - Number(this.keys.has(neg))
  }
  focus(e) {
    if (e && Number.isFinite(e.x)) {
      this.camera.x = e.x
      this.camera.z = e.z
    }
  }
  note(text) {
    this.message = text
    this.until = performance.now() + 3400
    this.update?.()
  }
  selected() {
    return this.ids.map((id) => this.s.entities.find((e) => e.id === id)).filter(Boolean)
  }
  select(arr, add = false) {
    this.ids = add ? [...new Set(this.ids.concat(arr))] : arr
    this.tool = null
    this.panel = ''
    if (this.ids.length) this.sound('select')
    this.update?.()
  }
  issue(c) {
    const request = { ids: this.ids, ...c }
    const msg = this.s.online
      ? this.send({ kind: 'command', c: request })
      : command(this.s, this.i, request)
    if (msg) {
      this.note(msg)
      return false
    }
    if (c.kind === 'build' || c.kind === 'train') this.sound('build')
    if (c.kind === 'power') this.sound('power')
    this.last = c.kind
    this.update?.()
    return true
  }
  pause(page = 'pause') {
    this.menu = page
    this.keys.clear()
    this.edge = { x: 0, z: 0 }
    this.update?.()
  }
  async save() {
    try {
      await storeRun(this.s.result ? null : this.s)
      return true
    } catch {
      this.note('Local save unavailable')
      return false
    }
  }
  mount(canvas, overlay, mini, update, { battlefield, line }) {
    this.update = update
    const view = battlefield(canvas, overlay, mini, this),
      controller = new AbortController()
    const listen = (el, n, f) => el.addEventListener(n, f, { signal: controller.signal })
    const coords = (e) => ({ x: e.clientX, y: e.clientY })
    const point = (e) => view.world(e.clientX, e.clientY)
    const sendTo = (e, kind) => {
      const target = view.pick(e.clientX, e.clientY),
        pos = point(e),
        a = this.selected()[0]
      if (!a || a.p !== this.i) {
        this.note('Select your troops first')
        return
      }
      const special = ['burn', 'break'].includes(kind)
      if (!kind && a.kind === 'building') {
        this.issue({ kind: 'rally', ...pos })
        this.note('Rally point set')
      } else if (
        special ||
        (!kind &&
          target &&
          ((target.p >= 0 && target.p !== this.i && target.kind !== 'relay') ||
            (this.selected().some((e) => e.type === 0) &&
              ['scrap', 'ore', 'tree', 'bridge', 'building'].includes(target.kind))))
      ) {
        this.issue({ kind: kind || 'target', target: target?.id, append: e.shiftKey })
      } else this.issue({ kind: kind || 'move', ...pos, append: e.shiftKey })
      this.mark = { ...pos, time: performance.now() }
      this.sound('order')
    }
    listen(overlay, 'contextmenu', (e) => e.preventDefault())
    listen(overlay, 'pointerdown', (e) => {
      if (this.menu || this.s.result) return
      overlay.setPointerCapture(e.pointerId)
      if (e.button === 2) {
        if (this.tool) this.tool = null
        else sendTo(e)
        update()
        return
      }
      this.mouse = coords(e)
      this.drag = { ...this.mouse, tile: view.world(e.clientX, e.clientY, true), pan: e.button === 1 }
    })
    listen(overlay, 'pointermove', (e) => {
      if (this.menu) return
      if (this.drag?.pan) {
        const a = view.world(this.mouse.x, this.mouse.y),
          b = point(e)
        this.camera.x += a.x - b.x
        this.camera.z += a.z - b.z
      }
      this.mouse = coords(e)
      this.edge = {
        x: e.clientX < 5 ? -1 : e.clientX > innerWidth - 5 ? 1 : 0,
        z: e.clientY < 5 ? -1 : e.clientY > innerHeight - 5 ? 1 : 0,
      }
      overlay.style.cursor = this.tool
        ? 'crosshair'
        : view.pick(e.clientX, e.clientY)
          ? 'pointer'
          : 'default'
    })
    listen(overlay, 'pointerleave', () => {
      this.edge = { x: 0, z: 0 }
      this.mouse = null
    })
    listen(overlay, 'pointerup', (e) => {
      const d = this.drag
      this.drag = null
      if (!d || d.pan || e.button !== 0 || this.menu) return
      const t = this.tool
      if (t?.type) {
        const dest = view.world(e.clientX, e.clientY, true)
        let ok = false
        for (const pt of t.type === 'wall' ? line(d.tile, dest) : [dest])
          ok = this.issue({ ...t, ...pt }) || ok
        if (ok && !e.shiftKey && this.s.mode !== 'editor') this.tool = null
      } else if (t) {
        sendTo(e, t.kind)
        if (!e.shiftKey) this.tool = null
      } else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
        this.select(
          view.pins
            .filter(
              (a) =>
                a.e.p === this.i &&
                a.e.kind === 'troop' &&
                (a.x - d.x) * (a.x - e.clientX) <= 0 &&
                (a.y - d.y) * (a.y - e.clientY) <= 0,
            )
            .map((a) => a.e.id),
          e.shiftKey,
        )
      } else {
        const a = view.pick(e.clientX, e.clientY)
        this.select(a ? [a.id] : [], e.shiftKey && a?.p === this.i)
      }
      update()
    })
    listen(overlay, 'dblclick', (e) => {
      const a = view.pick(e.clientX, e.clientY)
      if (a?.p === this.i)
        this.select(view.pins.filter((b) => b.e.p === this.i && a.type === b.e.type).map((b) => b.e.id))
    })
    listen(overlay, 'wheel', (e) => {
      e.preventDefault()
      this.camera.zoom = clamp(this.camera.zoom * Math.exp(e.deltaY * 0.001), 9, 48)
    })
    const navigate = (e) => {
      const b = mini.getBoundingClientRect(),
        a = {
          x: ((e.clientX - b.left) / b.width) * (W - 1),
          z: ((e.clientY - b.top) / b.height) * (H - 1),
        }
      if (e.button === 2) this.issue({ kind: 'march', ...a, append: e.shiftKey })
      else this.focus(a)
    }
    listen(mini, 'contextmenu', (e) => e.preventDefault())
    listen(mini, 'pointerdown', navigate)
    listen(mini, 'pointermove', (e) => {
      if (e.buttons === 1) navigate(e)
    })
    listen(window, 'keydown', (e) => {
      const k = e.key.toLowerCase()
      if (e.target.tagName === 'INPUT' || this.s.result) return
      if (k === 'escape') {
        if (this.tool) this.tool = null
        else if (this.panel) this.panel = ''
        else this.pause(this.menu ? '' : 'pause')
        update()
        return
      }
      if (this.menu || e.repeat) return
      if (k === ' ') {
        e.preventDefault()
        this.focus(this.s.events.at(-1))
      }
      if (/^\d$/.test(k)) {
        e.preventDefault()
        if (e.ctrlKey) this.groups[k] = this.ids
        else if (this.groups[k]) this.select(this.groups[k])
      }
      if (k === 'l') this.toggleSupply()
      if (k === 'v') this.toggleLabels()
      if (k === 'h') this.issue({ kind: 'hold' })
      if (k === 'x') this.issue({ kind: 'stop' })
      if (k === 'b' && this.s.mode !== 'raid') this.buildMenu()
      if (k === 'f') this.issue({ kind: 'power' })
      if (k === 'm') this.tool = { kind: 'march' }
      if (k === 'a' || k === 's') this.tap = { k, t: performance.now() }
      this.keys.add(k)
      update()
    })
    listen(window, 'keyup', (e) => {
      const k = e.key.toLowerCase()
      this.keys.delete(k)
      if (
        !this.menu &&
        this.tap?.k === k &&
        performance.now() - this.tap.t < 155 &&
        this.selected().some((e) => e.kind === 'troop')
      ) {
        if (k === 'a') this.tool = { kind: 'march' }
        else this.issue({ kind: 'stop' })
        update()
      }
    })
    listen(window, 'blur', () => {
      this.keys.clear()
      this.edge = { x: 0, z: 0 }
    })
    let handle,
      prev = performance.now(),
      acc = 0,
      lastUpdate = 0,
      wave = this.s.wave,
      lastSave = this.s.t,
      ended = false,
      lastSound = -Infinity,
      soundTick = this.s.tick,
      effects = this.s.online ? this.s.effects : localEffects(this.s, this.i)
    const render = (now) => {
      const { s, i } = this
      if (this.message && this.until < now) this.message = ''
      if (!s.online && !this.menu && !s.result && s.mode !== 'editor') {
        acc += Math.min(0.25, (now - prev) / 1000) * this.rate
        while (acc >= 1 / HZ) {
          step(s)
          acc -= 1 / HZ
        }
      }
      prev = now
      if (
        !s.online &&
        s.mode === 'survival' &&
        (wave !== s.wave || s.t - lastSave >= 15 || (s.result && !ended))
      ) {
        wave = s.wave
        lastSave = s.t
        this.save()
      }
      if (s.result && !ended) {
        ended = true
        this.sound('power')
        if (s.mode === 'raid') {
          const best = Math.max(s.score, Number(localStorage.raidBest || 0))
          localStorage.raidBest = String(best)
        }
      }
      if (s.tick !== soundTick) {
        effects = s.online ? s.effects : localEffects(s, i)
        if (now - lastSound > 160) {
          let sound = ''
          for (const hit of effects) {
            if (
              hit.ring ||
              hit.t <= soundTick / HZ ||
              Math.hypot((hit.x2 ?? hit.x) - this.camera.x, (hit.z2 ?? hit.z) - this.camera.z) > 13
            )
              continue
            if (hit.kind === 'siege' || hit.fatal) {
              sound = 'heavy'
              break
            }
            if (hit.kind === 'heal') sound ||= 'heal'
            else sound = 'clash'
          }
          if (sound) {
            lastSound = now
            this.sound(sound)
          }
        }
        soundTick = s.tick
      }
      if (s.mode === 'tutorial') {
        const a = this.selected(),
          p = s.players[i]
        if (
          [
            a.some((e) => e.kind === 'troop'),
            ['march', 'move'].includes(this.last),
            s.entities.filter((e) => e.p === i && e.type === 'heater' && !e.work).length > 1,
            this.last === 'train' || s.entities.some((e) => e.p === i && e.queue?.length),
            s.entities.some((e) => e.p === i && e.kind === 'relay'),
            level(p) > 1 && p.branch,
          ][this.lesson]
        )
          this.lesson++
      }
      view.draw(now, effects)
      if (now - lastUpdate > 140) {
        update()
        lastUpdate = now
      }
      handle = requestAnimationFrame(render)
    }
    handle = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(handle)
      controller.abort()
      view.dispose()
    }
  }
}
