import { Duel, step, clamp, cars, tracks, paints, wheels } from './race'
import { createView } from './view'
import { audio } from './sound'
export function start(host, report) {
  let view
  const sound = audio(),
    keys = new Set(),
    pads = new Set()
  let last = performance.now(),
    publish = 0,
    acc = 0,
    dirty = true,
    raf,
    drag = null,
    samples = []
  const settings = cars.map(({ paint, wheel }, id) => ({ id, paint, wheel }))
  let selected = 0
  try {
    const saved = JSON.parse(localStorage.getItem('raven-tuning'))
    for (const [id, entry] of settings.entries()) {
      const v = saved?.[id]
      if (
        v?.id === id &&
        Number.isInteger(v.paint) &&
        paints[v.paint] &&
        Number.isInteger(v.wheel) &&
        wheels[v.wheel]
      ) {
        entry.paint = v.paint
        entry.wheel = v.wheel
      }
    }
    const name = localStorage.getItem('raven-course')
    selected = Math.max(
      0,
      tracks.findIndex((t) => t.name === name),
    )
  } catch {
    /* Storage is optional. */
  }
  let race = new Duel(0, tracks[selected]),
    frame = race.snapshot()
  const ui = {
    prefs: settings[0],
    angle: 0.985,
    mode: 'garage',
    muted: false,
    help: false,
    cam: 'chase',
    quality: 1,
    zoom: 6,
    orbit: 2.3,
    tilt: 0.22,
    freeze: false,
  }
  const emit = () =>
    report({ ...frame, ...ui, prefs: { ...ui.prefs }, duration: race.time, winner: race.winner })
  try {
    view = createView(host)
  } catch (e) {
    console.error(e)
    report({
      ...frame,
      ...ui,
      error: 'Unable to start 3D graphics. Please enable WebGL 2 and browser hardware acceleration.',
    })
    return { stop() {}, send() {} }
  }
  function send(k, n) {
    if (ui.help && k !== 'help' && k !== 'back') return
    if (!ui.muted && k !== 'sound') sound.play()
    dirty = true
    const mode = ui.mode
    switch (k) {
      case 'track':
        selected = (n + tracks.length) % tracks.length
        try {
          localStorage.setItem('raven-course', tracks[selected].name)
        } catch {
          /* optional */
        }
        race = new Duel(ui.prefs.id, tracks[selected])
        frame = race.snapshot()
        break
      case 'car':
        ui.prefs = settings[(ui.prefs.id + n + cars.length) % cars.length]
        race = new Duel(ui.prefs.id, tracks[selected])
        frame = race.snapshot()
        ui.angle = 0.985
        break
      case 'paint':
      case 'wheel':
        ui.prefs[k] = n
        try {
          localStorage.setItem('raven-tuning', JSON.stringify(settings))
        } catch {
          /* optional */
        }
        break
      case 'sound':
        ui.muted = !ui.muted
        if (!ui.muted) sound.play()
        break
      case 'help':
        ui.help = !ui.help
        break
      case 'start':
      case 'home':
        race = new Duel(ui.prefs.id, tracks[selected])
        frame = race.snapshot()
        ui.mode = k === 'home' ? 'garage' : 'race'
        ui.cam = 'chase'
        ui.freeze = false
        acc = 0
        last = performance.now()
        samples = []
        break
      case 'pause':
        if (mode === 'paused' || mode === 'race') {
          ui.mode = mode === 'race' ? 'paused' : 'race'
          last = performance.now()
          keys.clear()
        }
        break
      case 'camera':
        if (mode === 'race') ui.cam = ui.cam === 'chase' ? 'cockpit' : 'chase'
        if (mode === 'replay')
          ui.cam = { broadcast: 'chase', chase: 'cockpit', cockpit: 'broadcast' }[ui.cam]
        break
      case 'replay':
        ui.mode = 'replay'
        ui.cam = 'broadcast'
        frame = race.replay(0)
        ui.freeze = false
        break
      case 'seek':
        frame = race.replay(n)
        ui.freeze = true
        break
      case 'toggle':
        if (frame.t >= race.time - 0.001) {
          frame = race.replay(0)
          ui.freeze = false
        } else ui.freeze = !ui.freeze
        break
      case 'photo':
        ui.mode = 'photo'
        ui.freeze = true
        break
      case 'zoom':
        ui.zoom = clamp(n, 3, 14)
        break
      case 'save': {
        view.draw(frame, ui)
        const a = document.createElement('a')
        a.href = view.capture()
        a.download =
          tracks[selected].name.replaceAll(' ', '-') + '-' + Math.round(frame.t * 1000) + '.png'
        a.click()
        break
      }
      case 'back':
        if (ui.help) ui.help = false
        else if (mode === 'replay') {
          ui.mode = 'results'
          frame = race.snapshot()
          ui.cam = 'chase'
        } else if (mode === 'photo') ui.mode = 'replay'
        else if (mode === 'race' || mode === 'paused') send('pause')
        else if (mode === 'results') send('home')
        break
    }
    sound.update(frame, ui)
    emit()
  }
  function down(e) {
    if (e.target?.tagName === 'INPUT' && e.code !== 'Escape') return
    if (e.code === 'Enter' && e.target?.tagName === 'BUTTON' && e.target.matches(':focus-visible'))
      return
    keys.add(e.code)
    if (e.repeat) return
    if (e.code === 'Escape') send('back')
    else if (e.code === 'Enter') {
      if (ui.mode === 'garage' || ui.mode === 'results') send('start')
      else if (ui.mode === 'paused') send('pause')
      else if (ui.mode === 'replay') send('toggle')
    } else if (ui.mode === 'garage' && ['ArrowRight', 'ArrowLeft'].includes(e.code))
      send('car', e.code === 'ArrowLeft' ? -1 : 1)
    else if (ui.mode === 'garage' && ['ArrowUp', 'ArrowDown'].includes(e.code))
      send('track', selected + (e.code === 'ArrowUp' ? -1 : 1))
    else if (e.code === 'KeyC') send('camera')
    else if (e.code === 'KeyP') send('pause')
    else if (e.code === 'KeyM') send('sound')
    else if (e.code === 'Space' && ui.mode === 'replay') {
      e.preventDefault()
      send('toggle')
    }
  }
  const listeners = []
  function on(target, event, fn) {
    target.addEventListener(event, fn)
    listeners.push(() => target.removeEventListener(event, fn))
  }
  on(window, 'keydown', down)
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(window, 'blur', () => {
    keys.clear()
    if (ui.mode === 'race') send('pause')
  })
  on(window, 'resize', () => (dirty = true))
  on(host, 'pointerdown', (e) => {
    drag = e
    host.setPointerCapture(e.pointerId)
  })
  on(host, 'pointermove', (e) => {
    if (!drag) return
    let dx = e.clientX - drag.clientX,
      dy = e.clientY - drag.clientY
    if (ui.mode === 'garage') ui.angle += dx * 0.009
    else if (ui.mode === 'photo') {
      ui.orbit -= dx * 0.009
      ui.tilt = clamp(ui.tilt + dy * 0.007, 0.045, 1.4)
    }
    drag = e
    dirty = true
  })
  on(host, 'lostpointercapture', () => (drag = null))
  on(host, 'wheel', (e) => {
    if (ui.mode === 'photo') send('zoom', ui.zoom + e.deltaY * 0.008)
  })
  function controls() {
    let pad = navigator.getGamepads?.()?.[0]
    function press(i, fn) {
      if (!pad?.buttons[i]?.pressed) pads.delete(i)
      else if (!pads.has(i)) {
        pads.add(i)
        fn()
      }
    }
    press(0, () => down({ code: 'Enter' }))
    press(1, () => send('back'))
    press(3, () => send('camera'))
    press(9, () => send('pause'))
    for (const i of [12, 13, 14, 15])
      press(i, () => {
        if (ui.mode === 'garage') {
          const dir = i % 2 ? 1 : -1
          if (i < 14) send('track', selected + dir)
          else send('car', dir)
        }
      })
    let axis = pad?.axes[0] || 0
    return {
      gas: keys.has('ArrowUp') || keys.has('KeyW') ? 1 : pad?.buttons[7]?.value || 0,
      brake: keys.has('ArrowDown') || keys.has('KeyS') ? 1 : pad?.buttons[6]?.value || 0,
      steer:
        Number(keys.has('KeyD') || keys.has('ArrowRight')) -
          Number(keys.has('KeyA') || keys.has('ArrowLeft')) || (Math.abs(axis) > 0.1 ? axis : 0),
    }
  }
  function tick(now) {
    const delta = Math.max(0, now - last),
      dt = Math.min(0.15, delta / 1000)
    last = now
    const input = controls()
    const moving = ui.mode === 'race' || (ui.mode === 'replay' && !ui.freeze)
    if (moving) {
      samples.push(delta)
      if (samples.length === 60) {
        const avg = samples.reduce((a, b) => a + b) / 60
        if (avg > 18.3) ui.quality = Math.max(0.4, ui.quality - 0.2)
        else if (avg < 17.1) ui.quality = Math.min(1, ui.quality + 0.05)
        samples = []
      }
      if (ui.mode === 'race') {
        acc += dt
        while (acc >= step) {
          race.advance(input)
          acc -= step
        }
        frame = race.snapshot()
        if (race.winner) ui.mode = 'results'
      } else {
        frame = race.replay(Math.min(frame.t + dt, race.time))
        if (frame.t >= race.time) ui.freeze = true
      }
      sound.update(frame, ui)
    }
    if (moving || dirty) {
      view.draw(frame, ui)
      if (now - publish > 40 || dirty || ui.mode === 'results' || ui.freeze) {
        emit()
        publish = now
      }
      dirty = false
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
  return {
    send,
    stop() {
      cancelAnimationFrame(raf)
      for (let off of listeners) off()
      sound.stop()
      view.dispose()
    },
  }
}
