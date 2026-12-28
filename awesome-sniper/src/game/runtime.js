import { brace, drone } from './field.js'
import { WebGLRenderer } from 'three'
import { mission, step, STEP, clamp, aim, fire, selectTool, adjust, optic, angleStep } from './sim'
import { world } from './world'
import { gear } from './gear'
import { overlay } from './optics'

function disposeGraphics(renderer, objects) {
  const resources = new Set()
  for (const scene of objects)
    scene.traverse((o) => {
      if (o.isInstancedMesh) resources.add(o)
      if (o.environment?.isTexture) resources.add(o.environment)
      if (o.shadow?.dispose) resources.add(o.shadow)
      if (o.geometry) resources.add(o.geometry)
      if (o.material) {
        resources.add(o.material)
        for (const v of Object.values(o.material)) if (v?.isTexture) resources.add(v)
        for (const { value } of Object.values(o.material.uniforms || {}))
          if (value?.isTexture) resources.add(value)
      }
    })
  for (const r of resources) r.dispose()
  renderer.dispose()
}
export async function start(canvas, layer, seed, prefs, audio, onPause, onEnd) {
  const renderer = new WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  })
  const s = mission(seed, prefs.unit, prefs.kit),
    drawOverlay = overlay(layer, s)
  const [view, equipment] = await Promise.all([world(renderer, s), gear(s)])
  let options = prefs,
    running = false,
    frame = 0,
    last = 0,
    buffer = 0,
    quality = 1,
    disposed = false,
    locked = false
  let slow = 0,
    fast = 0,
    startTime = 0,
    waiting = false
  const held = new Set(),
    events = new AbortController()
  const listen = (obj, name, f, opts = {}) =>
    obj.addEventListener(name, f, { signal: events.signal, ...opts })
  function render() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      size = Math.min(w * 0.77, h * 0.786)
    if (w <= 0 || h <= 0) return
    view.render(w, h, size, quality)
    equipment.draw(renderer, w, h)
    drawOverlay(w, h, size, quality)
  }
  function stop() {
    running = false
    held.clear()
    s.hold = false
    s.input = { east: 0, north: 0, lift: 0, run: false }
    s.events.length = 0
    audio?.stop()
    if (document.pointerLockElement === canvas) document.exitPointerLock()
    locked = false
    cancelAnimationFrame(frame)
  }
  function pause() {
    if (!running || s.finished) return
    stop()
    onPause(
      (s.cleared ? 'Extract now · ' : 'Observe · ') +
        s.brief.role +
        '  /  ' +
        (s.player.support || s.player.stance) +
        '  /  ' +
        s.kit.ammo +
        '  /  ' +
        s.unit,
    )
  }
  function request() {
    if (document.pointerLockElement === canvas || waiting || !canvas.requestPointerLock) return
    waiting = true
    try {
      Promise.resolve(canvas.requestPointerLock())
        .catch(() => {})
        .finally(() => {
          waiting = false
        })
    } catch {
      waiting = false
    }
  }
  function units(unit) {
    if (unit === s.unit) return
    const ratio = angleStep(s.unit) / angleStep(unit)
    for (const k of ['up', 'right']) s[k] = clamp(Math.round(s[k] * ratio), -80, 80)
    s.unit = unit
  }
  function loop(now) {
    if (!running) return
    const dt = last ? Math.min(0.125, (now - last) * 0.001) : 0
    last = now
    if (now - startTime > 850) {
      slow = dt > 0.019 ? slow + 1 : Math.max(0, slow - 1)
      fast = dt < 0.0177 ? fast + 1 : 0
      if (slow > 9) {
        quality = Math.max(0.64, quality - 0.09)
        slow = 0
      }
      if (fast > 115) {
        quality = Math.min(1, quality + 0.045)
        fast = 0
      }
    }
    buffer += dt
    while (buffer >= STEP) {
      const lift = Number(held.has('KeyE')) - Number(held.has('KeyQ'))
      if (s.tool !== 'drone') s.cant = clamp(s.cant - lift * STEP * 0.094, -0.115, 0.115)
      s.input.east = held.has('KeyD') - held.has('KeyA')
      s.input.north = held.has('KeyW') - held.has('KeyS')
      s.input.lift = lift
      s.input.run = held.has('ShiftLeft') || held.has('ShiftRight')
      s.hold = s.input.run && optic(s.tool)
      const flying = s.tool === 'drone'
      step(s, STEP)
      if (flying && s.tool !== 'drone') held.clear()
      buffer -= STEP
    }
    audio?.update(s)
    s.events.length = 0
    render()
    if (s.finished) {
      stop()
      onEnd(s)
      return
    }
    frame = requestAnimationFrame(loop)
  }
  function resume() {
    if (disposed) return
    audio?.begin()
    running = true
    request()
    startTime = performance.now()
    last = 0
    buffer = 0
    frame = requestAnimationFrame(loop)
  }
  listen(document, 'pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      locked = true
      if (!running) document.exitPointerLock()
    } else if (locked) {
      locked = false
      pause()
    }
  })
  listen(window, 'blur', pause)
  listen(document, 'visibilitychange', () => {
    if (document.hidden) pause()
  })
  listen(canvas, 'contextmenu', (e) => e.preventDefault())
  listen(canvas, 'mousedown', (e) => {
    if (!running) return
    e.preventDefault()
    request()
    if (e.button === 0) fire(s)
    if (e.button === 2) selectTool(s, s.tool === 'scope' ? 'low' : 'scope')
  })
  listen(canvas, 'mousemove', (e) => {
    if (!running || s.outcome || s.tool === 'card' || s.tool === 'map') return
    aim(
      s,
      clamp(e.movementX, -240, 240),
      clamp(e.movementY, -240, 240) * (options.invert ? -1 : 1),
      options.sensitivity,
    )
  })
  listen(
    canvas,
    'wheel',
    (e) => {
      if (!running) return
      e.preventDefault()
      if (s.tool === 'drone') {
        s.drone.zoom = clamp(s.drone.zoom - Math.sign(e.deltaY) * 0.5, 1, 8)
        return
      }
      if (!optic(s.tool)) return
      const spot = s.tool === 'spot',
        key = spot ? 'spotZoom' : 'zoom'
      s[key] = clamp(s[key] - Math.sign(e.deltaY), spot ? 5 : 4, spot ? 18 : 12)
      s.events.push({ type: 'dial' })
    },
    { passive: false },
  )
  listen(window, 'keydown', (e) => {
    if (!running) return
    const key = e.code
    if (key === 'Escape' || key === 'KeyP') {
      pause()
      return
    }
    if (s.outcome) return
    if (key === 'Tab' || key === 'Space') e.preventDefault()
    held.add(key)
    if (e.repeat && !key.startsWith('Arrow')) return
    if (key.startsWith('Arrow')) e.preventDefault()
    if (key === 'KeyG') {
      if (drone(s)) held.clear()
      else s.events.push({ type: 'dial' })
      return
    }
    if (s.tool === 'drone') {
      if (key === 'Space') s.drone.bearing = s.drone.bearing == null ? s.drone.yaw : null
      return
    }
    if (s.tool === 'map' && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(key)) selectTool(s, 'low')
    switch (key) {
      case 'Tab':
        held.clear()
        selectTool(s, 'map')
        break
      case 'Space':
        s.x = Math.atan2(-s.player.x, 198 - s.player.d)
        s.y = Math.atan2(1 - s.player.y, Math.hypot(s.player.x, 198 - s.player.d))
        break
      case 'KeyX':
      case 'KeyZ': {
        const mode = key === 'KeyX' ? 'crouch' : 'prone'
        s.player.support = ''
        s.player.stance = s.player.stance === mode ? 'stand' : mode
        s.events.push({ type: 'equip' })
        break
      }
      case 'KeyV':
        brace(s)
        break
      case 'KeyB':
        selectTool(s, s.tool === 'spot' ? 'low' : 'spot')
        break
      case 'KeyK':
        selectTool(s, 'meter')
        break
      case 'KeyC':
        selectTool(s, 'card')
        break
      case 'KeyF':
        s.shade = !s.shade
        s.events.push({ type: 'equip' })
        break
      case 'KeyM':
        units(s.unit === 'MIL' ? 'MOA' : 'MIL')
        s.events.push({ type: 'dial' })
        break
      case 'ArrowUp':
        adjust(s, 'up', 1)
        break
      case 'ArrowDown':
        adjust(s, 'up', -1)
        break
      case 'ArrowLeft':
        adjust(s, 'right', -1)
        break
      case 'ArrowRight':
        adjust(s, 'right', 1)
        break
    }
  })
  listen(window, 'keyup', (e) => held.delete(e.code))
  return {
    resume,
    configure(p) {
      if (options.unit !== p.unit) units(p.unit)
      options = p
    },
    dispose() {
      if (disposed) return
      disposed = true
      events.abort()
      stop()
      view.outer.dispose()
      view.target.dispose()
      disposeGraphics(renderer, [view.scene, view.post, view.baseLayer, equipment.scene])
    },
  }
}
