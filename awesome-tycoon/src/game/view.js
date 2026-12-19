import * as T from 'three'
import { world, geos, solids, light, cos, sin, pi, tau } from './models.js'
import {
  catalog as C,
  key,
  pos,
  plot,
  center,
  clamp,
  money,
  clampTile,
  DAY,
  dist,
  queueTime,
} from './catalog.js'
import { layout, preview } from './layout.js'
import { find } from './sim.js'
const shirt = [
  '#ff4059',
  '#f9b71b',
  '#13cdbc',
  '#5887ff',
  '#ff6a28',
  '#ad60f5',
  '#fd76a4',
  '#fff4cc',
  '#ef3834',
  '#09a3bb',
]
const skin = ['#ffcc91', '#a65b38', '#ffa876', '#ffdfac', '#764534']
const hair = ['#2b1c30', '#7c3824', '#fcaa29', '#4c2735', '#b7491e']
const uniforms = {
  Mechanic: '#3476f2',
  Vendor: '#ff5c55',
  Operator: '#00a9c9',
  Manager: '#633dc2',
  Janitor: '#35ba5a',
  Entertainer: '#fe4e95',
}
const shadowMat = new T.MeshBasicMaterial({
  color: '#30223d',
  opacity: 0.26,
  transparent: true,
  depthWrite: false,
})
function crowd(parent) {
  const parts = {},
    dummy = new T.Object3D(),
    color = new T.Color(),
    cache = new Map()
  for (const [id, geo, count] of [
    ['body', 'tube', 1300],
    ['box', 'box', 4700],
    ['heads', 'ball', 2900],
    ['dots', 'ball', 1600],
    ['shadow', 'shadow', 720],
  ]) {
    const o = new T.InstancedMesh(
      geos[geo],
      id === 'shadow' ? shadowMat : id === 'dots' ? light : solids,
      count,
    )
    o.castShadow = id === 'body' || id === 'heads'
    o.frustumCulled = false
    parent.add(o)
    parts[id] = o
  }
  return function (g, time, night, dt, lights, zoom) {
    for (const o of Object.values(parts)) o.count = 0
    const put = (kind, c, x, y, z, w, h, d, angle = 0, tilt = 0) => {
      const m = parts[kind],
        i = m.count
      if (i >= m.instanceMatrix.count) return
      dummy.position.set(x, y, z)
      dummy.scale.set(w, h, d)
      dummy.rotation.set(tilt, angle, 0, 'YXZ')
      dummy.updateMatrix()
      m.setMatrixAt(i, dummy.matrix)
      if (c) m.setColorAt(i, color.set(c))
      m.count++
    }
    for (const a of [...g.guests, ...g.staff]) {
      if (a.state === 'Riding' || a.state === 'Off shift') continue
      const id = a.id,
        s = sin(a.face),
        c = cos(a.face),
        n = a.look,
        sk = skin[n % 5],
        work = !!a.role
      const queued = a.state === 'Queuing' && a.lineSide
      const ox = queued ? c * queued : ((id % 5) - 2) * 0.102,
        oz = queued ? -s * queued : ((Math.floor(id / 5) % 5) - 2) * 0.112
      const v = cache.get(id) || { x: a.x, z: a.z }
      const f = Math.min(1, dt * 13 * Math.max(g.speed, 1))
      v.x += (a.x - v.x) * f
      v.z += (a.z - v.z) * f
      cache.set(id, v)
      const x = v.x + ox,
        z = v.z + oz,
        walking = !!a.next
      const k = walking ? sin(time * 14 + id) : 0,
        bob =
          0.052 + Math.abs(k) * 0.047 + (a.task === 'Performing' ? Math.abs(sin(time * 7)) * 0.17 : 0)
      const top = work ? uniforms[a.role] : shirt[Math.floor(n / 3) % 10],
        cap = work || n % 4 === 0
      put('shadow', null, x, 0.092, z, 0.53, 0.41, 1, 0, -pi / 2)
      for (const j of [-1, 1]) {
        const u = j * 0.077
        const cheering = a.cheerUntil > time || (g.show > 0 && !work) || a.task === 'Performing'
        const lift = cheering ? 0.28 + 0.07 * sin(time * 10 + id) : a.happy < 45 ? 0.1 : 0
        put(
          'box',
          '#333057',
          x + c * u + s * k * u,
          bob + 0.148,
          z - s * u + c * k * u,
          0.112,
          0.24,
          0.129,
          a.face,
          k * j * 0.55,
        )
        put(
          'box',
          sk,
          x + c * j * (0.175 + lift * 0.3) - s * k * u,
          bob + 0.361 + lift,
          z - s * j * (0.175 + lift * 0.3) - c * k * u,
          0.09,
          0.276,
          0.1,
          a.face,
          cheering ? sin(time * 9 + id) * 0.48 : -k * j * 0.61,
        )
        if (zoom > 27)
          put(
            'box',
            '#291c35',
            x + c * u + s * 0.168,
            bob + 0.681,
            z - s * u + c * 0.168,
            0.036,
            0.058,
            0.034,
            a.face,
          )
      }
      put('body', top, x, bob + 0.389, z, 0.322, 0.34, 0.31, a.face)
      put('heads', sk, x, bob + 0.682, z, 0.415, 0.419, 0.405, a.face)
      put(
        'heads',
        cap ? top : hair[Math.floor(n / 6) % 5],
        x - 0.032 * s,
        bob + 0.813,
        z - 0.032 * c,
        0.441,
        0.246,
        0.444,
        a.face,
      )
      if (cap) put('box', top, x + 0.147 * s, bob + 0.816, z + 0.147 * c, 0.38, 0.056, 0.292, a.face)
      if (a.role === 'Janitor') {
        put('body', '#874d32', x + c * 0.25, bob + 0.49, z - s * 0.25, 0.04, 0.93, 0.04)
        put('box', '#ffb43e', x + c * 0.25, bob + 0.055, z - s * 0.25, 0.21, 0.13, 0.18, a.face)
      }
      if (a.carry)
        put(
          'body',
          a.carry === 'soda' ? '#ff4167' : '#f7aa44',
          x + 0.23 * c,
          bob + 0.39,
          z - 0.23 * s,
          0.17,
          0.23,
          0.17,
        )
      if ((a.balloon || n % 13 === 5) && !work) {
        put('body', '#fffadc', x + 0.21, bob + 0.88, z, 0.018, 1.08, 0.018)
        put(
          'heads',
          shirt[id % 10],
          x + 0.21 + sin(time * 2 + id) * 0.038,
          bob + 1.55,
          z,
          0.38,
          0.49,
          0.38,
        )
      }
    }
    if (cache.size > 1200) cache.clear()
    for (const k in g.litter) {
      const p = pos(+k)
      put('box', '#b03940', p.x, 0.12, p.z, 0.14, 0.11, 0.22, +k)
      put('box', '#faf3ee', p.x + 0.18, 0.1, p.z, 0.16, 0.07, 0.14)
    }
    if (night > 0.35) for (const v of lights) put('dots', '#fff5a3', v.x, 1.96, v.z, 0.55, 0.55, 0.55)
    if (g.show > 0)
      for (let i = 0; i < 5; i++) {
        const f = (time * 0.58 + i * 0.41) % 1
        for (let j = 0; j < 39; j++) {
          const a = (j * tau) / 39,
            r = (1 - (1 - f) ** 3) * (1 + (j % 3) * 0.46)
          put(
            'dots',
            shirt[i],
            (i - 2) * 3 + cos(a) * r,
            5 + (i % 2) * 2 + sin(a) * r - f * f,
            -7 + cos(a * 5) * r,
            0.13 * (1 - f),
            0.18 * (1 - f),
            0.13,
          )
        }
      }
    for (const m of Object.values(parts)) {
      m.instanceMatrix.needsUpdate = true
      if (m.instanceColor) m.instanceColor.needsUpdate = true
    }
  }
}
function clear(group) {
  group.traverse((o) => {
    if (o.isInstancedMesh) o.dispose()
  })
  group.clear()
}
const smooth = (v) => {
  v = clamp(v, 1)
  return v * v * (3 - 2 * v)
}
function darkness(g) {
  if (g.show > 0) return 1
  if (g.options.light !== 'Cycle') return g.options.light === 'Night' ? 1 : 0
  const t = g.time % DAY
  return smooth((t - 62) / 24) * (1 - smooth((t - 109) / 11))
}
export function createView(container, ui) {
  const scene = new T.Scene(),
    park = new T.Group(),
    people = new T.Group()
  scene.add(park, people)
  const cam = new T.OrthographicCamera(-20, 20, 10, -10, 0.1, 340)
  const renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  renderer.setClearColor('#83c5bc')
  const canvas = renderer.domElement,
    overlay = document.createElement('canvas'),
    ctx = overlay.getContext('2d')
  canvas.setAttribute('aria-label', 'Neon Midway park')
  overlay.className = 'overlay'
  container.append(canvas, overlay)
  const sky = new T.HemisphereLight(0xfff6ee, 0xf3cee6, 1.72)
  const sun = new T.DirectionalLight(0xfff0d4, 2.06)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { near: 0.5, far: 108, left: -21, right: 21, top: 21, bottom: -21 })
  sun.shadow.normalBias = 0.027
  sun.shadow.bias = -0.00018
  scene.add(sky, sun, sun.target)
  const renderPeople = crowd(people)
  const blooms = new Map()
  function glow(x, z, y, size, c, alpha) {
    let sheet = blooms.get(c)
    if (!sheet) {
      sheet = document.createElement('canvas')
      sheet.width = 128
      sheet.height = 128
      const painter = sheet.getContext('2d'),
        fade = painter.createRadialGradient(64, 64, 0, 64, 64, 64)
      fade.addColorStop(0, c + 'cc')
      fade.addColorStop(0.29, c + '54')
      fade.addColorStop(1, c + '00')
      painter.fillStyle = fade
      painter.fillRect(0, 0, 128, 128)
      blooms.set(c, sheet)
    }
    const p = project(x, z, y),
      r = size * unit
    ctx.globalAlpha = alpha
    ctx.drawImage(sheet, p.x - r, p.y - r, r * 2, r * 2)
  }
  const focus = new T.Vector3(0, 0.8, 0),
    initial = 0.49
  let angle = initial,
    tilt = 0.61,
    zoom = 1,
    w = 0,
    h = 0,
    unit = 0,
    model,
    rev = -1,
    last,
    quality,
    tm = 0
  const vec = new T.Vector3(),
    ray = new T.Raycaster(),
    ground = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const keys = new Set()
  function resize() {
    const dpr = ui.prefs.low ? 1 : Math.min(1.75, window.devicePixelRatio || 1)
    w = container.clientWidth
    h = container.clientHeight
    renderer.setPixelRatio(dpr)
    renderer.setSize(w, h)
    overlay.width = w * dpr
    overlay.height = h * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    quality = ui.prefs.low
    renderer.shadowMap.enabled = !quality
  }
  function camera() {
    unit = Math.min(w / 36, h / 24.7) * zoom
    cam.left = -w / 2 / unit
    cam.right = -cam.left
    cam.top = h / 2 / unit
    cam.bottom = -cam.top
    cam.position
      .set(sin(angle) * cos(tilt), sin(tilt), cos(angle) * cos(tilt))
      .multiplyScalar(135)
      .add(focus)
    cam.lookAt(focus)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  function project(x, z, y = 0) {
    vec.set(x, y, z).project(cam)
    return { x: ((vec.x + 1) * w) / 2, y: ((1 - vec.y) * h) / 2 }
  }
  function screen(x, y) {
    ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, cam)
    ray.ray.intersectPlane(ground, vec)
    return { x: clampTile(vec.x), z: clampTile(vec.z) }
  }
  function pick(x, y) {
    const g = ui.g,
      m = layout(g)
    let best = 0.49 * unit,
      hit
    for (const a of [...g.guests, ...g.staff]) {
      if (a.state === 'Riding' || a.state === 'Off shift') continue
      const p = project(a.x, a.z, 0.55),
        d = Math.hypot(p.x - x, p.y - y)
      if (d < best) {
        best = d
        hit = a
      }
    }
    if (hit) return hit.id
    const k = screen(x, y)
    const floor = m.occ[key(k.x, k.z)]
    if (floor) return floor.id
    let closest = Infinity
    for (const b of [...m.rides, ...m.shops]) {
      const s = C[b.type],
        p = project(b.x, b.z, 0),
        height = unit * (s.cap ? (['wheel', 'sky', 'tower'].includes(b.type) ? 7 : 4) : 2.35)
      const d = Math.abs(x - p.x)
      if (d < s.size * unit * 0.46 && y < p.y && p.y - y < height && p.y - y < closest) {
        closest = p.y - y
        hit = b
      }
    }
    return hit?.id
  }
  let drag = null,
    cursor = null
  function pan(dx, dz) {
    ui.follow = false
    focus.x = clamp(focus.x + (cos(angle) * dx + sin(angle) * dz) / unit, 36, -36)
    focus.z = clamp(focus.z + (-sin(angle) * dx + cos(angle) * dz) / unit, 36, -36)
  }
  function control(action, v) {
    if (action === 'zoom') zoom = clamp(zoom * v, 4, 0.28)
    if (action === 'rotate') angle += (v * pi) / 4
    if (action === 'locate') {
      focus.set(v.x, 0.8, v.z)
      zoom = Math.max(zoom, 1.49)
    }
    if (action === 'home') {
      ui.follow = false
      zoom = 1
      focus.set(0, 0.8, 0)
      angle = initial
      tilt = 0.61
    }
    if (action === 'expand') {
      zoom = 0.38
      focus.set(0, 0.8, 0)
    }
    if (action === 'clear') keys.clear()
  }
  const events = new AbortController(),
    on = (el, event, fn) => el.addEventListener(event, fn, { signal: events.signal, passive: false })
  on(canvas, 'contextmenu', (e) => e.preventDefault())
  on(canvas, 'pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId)
    cursor = { x: e.clientX, y: e.clientY }
    drag = { ...cursor, btn: e.button, start: screen(cursor.x, cursor.y), moved: false }
  })
  on(canvas, 'pointermove', (e) => {
    cursor = { x: e.clientX, y: e.clientY }
    if (!drag) return
    const dx = cursor.x - drag.x,
      dy = cursor.y - drag.y
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return
    drag.moved = true
    drag.x = cursor.x
    drag.y = cursor.y
    if (drag.btn === 2) {
      angle -= dx * 0.006
      tilt = clamp(tilt + dy * 0.005, 1.3, 0.34)
    } else if (!ui.tool || drag.btn === 1) pan(-dx, -dy / sin(tilt))
  })
  on(canvas, 'pointerup', (e) => {
    if (!drag) return
    const { start, moved, btn } = drag
    drag = null
    if (btn === 2 && !moved) ui.cancel()
    if (btn !== 0) return
    const a = screen(e.clientX, e.clientY)
    if (ui.tool) ui.place({ ...a, from: start })
    else if (!moved) ui.select(pick(e.clientX, e.clientY), a)
  })
  on(canvas, 'pointerleave', () => {
    cursor = null
  })
  on(canvas, 'pointercancel', () => {
    drag = null
  })
  on(canvas, 'wheel', (e) => {
    e.preventDefault()
    control('zoom', Math.exp(-clamp(e.deltaY, 160, -160) * 0.00145))
  })
  on(window, 'keydown', (e) => {
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
    if (!e.ctrlKey && !e.metaKey) keys.add(e.key.toLowerCase())
    if (!e.repeat) ui.keydown(e)
  })
  on(window, 'keyup', (e) => keys.delete(e.key.toLowerCase()))
  on(window, 'blur', () => {
    keys.clear()
    drag = null
  })
  function poly(x, z, r, fill, line) {
    const pts = [
      project(x - r, z - r, 0.1),
      project(x + r, z - r, 0.1),
      project(x + r, z + r, 0.1),
      project(x - r, z + r, 0.1),
    ]
    ctx.beginPath()
    pts.forEach((a) => ctx.lineTo(a.x, a.y))
    ctx.closePath()
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (line) {
      ctx.strokeStyle = line
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
  }
  function label(p, txt, bg, fg = '#fff', size = 12) {
    ctx.font = '900 ' + size + 'px "Nunito Sans Variable", sans-serif'
    const width = ctx.measureText(txt).width + 17
    ctx.fillStyle = bg
    ctx.beginPath()
    ctx.roundRect(p.x - width / 2, p.y - 14, width, 25, 8)
    ctx.fill()
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.fillText(txt, p.x, p.y + 3)
  }
  function heat(g) {
    const m = layout(g),
      counts = {},
      layer = ui.layer
    if (layer === 'Happiness') for (const a of g.guests) counts[a.cell] = a.happy / 100
    if (layer === 'Waiting' || layer === 'Profit') {
      for (const b of [...m.rides, ...m.shops]) {
        const value = layer === 'Waiting' ? queueTime(g, b) / 32 : 0.5 + b.daily / 500
        poly(
          b.x,
          b.z,
          C[b.type].size / 2,
          'hsla(' +
            Math.round(clamp(layer === 'Waiting' ? 1 - value : value, 1) * 120) +
            ',96%,51%,.57)',
        )
        label(
          project(b.x, b.z, 1),
          layer === 'Waiting' ? queueTime(g, b) + 's' : money(b.daily),
          '#101839',
        )
      }
      return
    }
    for (const k in g.paths) {
      const { x, z } = pos(+k)
      const v =
        layer === 'Traffic'
          ? 1 - (g.traffic[k] || 0) / 28
          : layer === 'Staff'
            ? 1 -
              Math.min(
                12,
                ...g.staff.filter((a) => a.state !== 'Off shift').map((s) => dist(s, { x, z })),
              ) /
                12
            : layer === 'Happiness'
              ? counts[k]
              : layer === 'Cleanliness'
                ? 1 - (g.litter[k] || 0)
                : (m.appeal[k] || 0) / 8
      if (v != null) poly(x, z, 0.505, 'hsla(' + Math.round(clamp(v, 1) * 120) + ',98%,50%,.62)')
    }
  }
  function paint(g, n) {
    ctx.clearRect(0, 0, w, h)
    if (n > 0.15)
      for (const v of model.lights) {
        const p = project(v.x, v.z, 1.95),
          r = unit * 1.48,
          gr = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r)
        gr.addColorStop(0, 'rgba(255,219,99,' + n * 0.59 + ')')
        gr.addColorStop(1, '#ffcc3300')
        ctx.fillStyle = gr
        ctx.fillRect(p.x - r, p.y - r, 2 * r, 2 * r)
      }
    if (n > 0.05 && !quality) {
      ctx.globalCompositeOperation = 'screen'
      const map = layout(g)
      for (const b of map.rides) {
        const r = C[b.type].size / 2
        if (!b.open || b.outage) continue
        const wheel = b.type === 'wheel' || b.type === 'sky'
        const pulse = 0.7 + 0.3 * sin(tm * 3 + b.id)
        glow(b.x, b.z, 0.18, r * 1.9, C[b.type].color, 0.55 * n)
        if (wheel) {
          const theta = (-b.rot * pi) / 2 + 0.26,
            scale = b.type === 'wheel' ? 1 : 1.33
          for (let j = 0; j < 32; j++) {
            const t = (j * pi) / 16
            const x = cos(t) * 2.94 * scale
            glow(
              b.x + cos(theta) * x,
              b.z - sin(theta) * x,
              (4.04 + sin(t) * 2.94) * scale,
              0.62 * scale,
              '#ff3079',
              n * (0.46 + 0.31 * sin(j + tm * 4)),
            )
          }
          glow(b.x, b.z, 4 * scale, 1.63 * scale, '#ffd66e', n * 0.62)
        } else if (b.type === 'carousel' || b.type === 'swing') {
          for (let j = 0; j < 24; j++) {
            const t = (j * pi) / 12
            glow(
              b.x + cos(t) * 2.39,
              b.z + sin(t) * 2.39,
              b.type === 'carousel' ? 2.86 : 3.3,
              0.62,
              j % 2 ? '#ff417a' : '#ffce54',
              n * pulse * 0.76,
            )
          }
        }
      }
      for (const b of map.shops)
        if (b.open && C[b.type].color) glow(b.x, b.z, 1.44, 2.72, C[b.type].color, n * 0.63)
      for (const b of g.items) if (b.type === 'fountain') glow(b.x, b.z, 1, 2.8, '#44dfff', n * 0.66)
      glow(0, 11, 2.5, 3, '#ff3475', n * 0.52)
      if (g.show)
        for (let i = 0; i < 5; i++)
          glow((i - 2) * 3, -7, 5 + (i % 2) * 2, 3, shirt[i], 1 - ((tm * 0.58 + i * 0.41) % 1))
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }
    if (g.event?.type === 2)
      for (let i = 0; i < 120; i++) {
        const x = (i * 71) % w,
          y = (i * 311 + tm * 410) % h
        ctx.fillStyle = '#d6ecff85'
        ctx.fillRect(x, y, 1, 10)
      }
    if (ui.layer) heat(g)
    if (ui.tool === 'land') {
      for (let i = 0; i < 9; i++) {
        const p = center(i)
        poly(p.x - 0.5, p.z - 0.5, 12, i in g.land ? '#49eac62e' : '#0a174966', '#fff')
        label(project(p.x, p.z), 'Plot ' + (i + 1) + (i in g.land ? ' · Owned' : ''), '#101839')
      }
    }
    const b = find(g, ui.selected)
    if (b && !ui.tool) {
      const pt = b.state === 'Riding' ? find(g, b.target) || b : b
      poly(pt.x, pt.z, pt.type ? C[pt.type].size / 2 : 0.52, '#44ffec31', '#6ffff0')
      if (b.type && C[b.type].cap) {
        const d = layout(g).doors[b.id]
        for (const [k, txt, color] of [
          [d.enter, 'IN', '#127b69'],
          [d.exit, 'OUT', '#b74563'],
        ]) {
          if (k && k in g.paths) {
            const a = pos(k)
            poly(a.x, a.z, 0.48, color + '9a', '#fff')
            label(project(a.x, a.z, 0.66), txt, color, '#fff', 10)
          }
        }
      }
      if (b.thought) label(project(pt.x, pt.z, 2.05), b.thought, '#fff9e9', '#162248', 13)
    }
    if (ui.tool && cursor) {
      const p = screen(cursor.x, cursor.y)
      if (ui.tool !== 'land' && zoom >= 0.55) {
        const map = layout(g)
        for (let x = p.x - 5; x <= p.x + 5; x++)
          for (let z = p.z - 5; z <= p.z + 5; z++) {
            const k = key(x, z)
            if (plot(x, z) in g.land && !g.paths[k] && !map.occ[k]) poly(x, z, 0.49, null, '#ffffff43')
          }
      }
      if (ui.tool === 'copy') {
        const a = drag?.start || p
        for (let x = Math.min(p.x, a.x); x <= Math.max(p.x, a.x); x++)
          for (let z = Math.min(p.z, a.z); z <= Math.max(p.z, a.z); z++) poly(x, z, 0.5, '#48fff276')
      } else {
        const r = preview(g, ui.command({ ...p, from: drag?.start }))
        if (ui.tool !== 'land') {
          const map = layout(g)
          if (['inlet', 'outlet'].includes(ui.tool))
            for (const k of map.doors[ui.target]?.edge || []) {
              const a = pos(k)
              if (k in map.network) poly(a.x, a.z, 0.48, '#1affda88', '#70ffcd')
            }
          for (const k of r.cells) {
            const a = pos(k),
              bad = r.error || ui.tool === 'erase'
            poly(a.x, a.z, 0.494, bad ? '#ff395e9c' : '#1af7c8a6', bad ? '#ff90a0' : '#c9fffd')
          }
          if (r.add.length === 1) {
            const b = r.add[0],
              s = C[b.type].size / 2
            poly(b.x - s * sin((b.rot * pi) / 2), b.z + s * cos((b.rot * pi) / 2), 0.22, '#fff9b1')
            if (C[b.type].need || C[b.type].cap) {
              const linked = r.cells.some((k) => [1, -1, 100, -100].some((d) => k + d in map.network))
              if (!linked) label({ x: cursor.x, y: cursor.y + 32 }, 'Needs a path', '#654016', '#ffe297')
            }
          }
        }
        label(
          { x: clamp(cursor.x, w - 103, 103), y: cursor.y - 28 },
          r.error || (r.cost < 0 ? 'Refund ' : '') + money(Math.abs(r.cost)),
          r.error ? '#992745' : '#121c3d',
        )
      }
    } else if (!ui.layer) {
      for (const f of g.fx) {
        const t = g.time - f.t
        ctx.globalAlpha = clamp(2 - t * 1.25, 1)
        label(project(f.x, f.z, 2.2 + t), f.text, '#093638dc', '#87ffbb', 13)
        ctx.globalAlpha = 1
      }
      if (!b && (zoom > 1.45 || tm % 24 > 19)) {
        const a = g.guests.find(
          (a) =>
            a.id % 11 === Math.floor(tm / 5) % 11 &&
            a.state !== 'Riding' &&
            dist(a, focus) < (Math.min(w, h) * 0.42) / unit,
        )
        if (a) label(project(a.x, a.z, 1.72), a.thought, '#fff9e9', '#152142')
      }
    }
  }
  function render(dt) {
    if (w !== container.clientWidth || h !== container.clientHeight || quality !== ui.prefs.low) resize()
    const g = ui.g
    if (rev !== g.rev || last !== g) {
      clear(park)
      model = world(park, g)
      rev = g.rev
      last = g
    }
    const v = dt * 480
    const down = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0)
    const dx = down('d', 'arrowright') - down('a', 'arrowleft'),
      dz = down('s', 'arrowdown') - down('w', 'arrowup')
    if (dx || dz) pan(dx * v, dz * v)
    angle += dt * 1.81 * (down('e') - down('q'))
    if (ui.follow) {
      const a = find(g, ui.selected),
        p = a?.state === 'Riding' ? find(g, a.target) : a
      if (p) focus.lerp(vec.set(p.x, 0.75, p.z), Math.min(1, dt * 6))
    }
    camera()
    tm = g.time + (g.remainder || 0)
    const n = darkness(g)
    sky.intensity = 1.64 - n * 0.59
    sky.color.setRGB(1 - 0.65 * n, 0.96 - 0.63 * n, 1)
    sun.intensity = (g.event?.type === 2 ? 1.45 : 2.03) - n * 1.24
    sun.color.setRGB(
      1 - 0.41 * n,
      0.88 - 0.53 * n - 0.19 * sin(pi * n),
      0.72 + 0.28 * n - 0.35 * sin(pi * n),
    )
    sun.position.set(focus.x - 14, 26, focus.z + 11)
    sun.target.position.copy(focus)
    model.update(tm)
    renderPeople(g, tm, n, dt, model.lights, unit)
    renderer.render(scene, cam)
    paint(g, n)
  }
  return {
    control,
    render,
    destroy() {
      events.abort()
      clear(park)
      clear(people)
      sun.shadow.dispose()
      renderer.dispose()
      container.replaceChildren()
    },
  }
}
