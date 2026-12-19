import * as T from 'three'
import { catalog as C, center, plot, pos, palette } from './catalog.js'
import { layout } from './layout.js'
export const tau = Math.PI * 2,
  pi = Math.PI,
  cos = Math.cos,
  sin = Math.sin
const white = '#fff8de',
  pink = '#ff305c',
  red = '#e83443',
  gold = '#ffb42c',
  lit = '#fff18a',
  mint = '#03d4c3',
  blue = '#1096bd',
  ink = '#213058',
  purple = '#7341d6'
const rainbow = [pink, gold, mint, purple, '#ff743e', blue, '#ff56a2', '#47c891']
const noise = (n) => Math.abs(Math.sin(n * 379.123 + 546.7) * 4192) % 1
const geos = {
  box: new T.BoxGeometry(),
  ball: new T.SphereGeometry(0.5, 10, 7),
  leaf: new T.DodecahedronGeometry(0.5, 0),
  tube: new T.CylinderGeometry(0.5, 0.5, 1, 12),
  disk: new T.CylinderGeometry(0.5, 0.5, 1, 36),
  cone: new T.CylinderGeometry(0.03, 0.5, 1, 10),
  cap: new T.CylinderGeometry(0.22, 0.5, 1, 16),
  trim: new T.TorusGeometry(0.5, 0.014, 6, 48),
  rim: new T.TorusGeometry(0.5, 0.031, 6, 48),
  wedge: new T.CylinderGeometry(0.028, 0.5, 1, 3, 1, false, 0, tau / 16),
  shadow: new T.CircleGeometry(0.5, 12),
}
const solids = new T.MeshStandardMaterial({ roughness: 0.8, metalness: 0.03 })
const light = new T.MeshBasicMaterial()
const shade = new T.MeshBasicMaterial({
  color: '#221544',
  transparent: true,
  opacity: 0.145,
  depthWrite: false,
})
const up = new T.Vector3(0, 1, 0),
  color = new T.Color()
export function batch(parent) {
  const groups = {},
    arr = []
  function add(geo, matrix, col, glow = false) {
    const k = geo + (glow ? '!' : '')
    const entry = (groups[k] ??= { geo, glow, entries: [] })
    entry.entries.push([matrix, col])
  }
  function bake() {
    for (const { geo, glow, entries } of Object.values(groups)) {
      const obj = new T.InstancedMesh(
        geos[geo],
        geo === 'shadow' ? shade : glow ? light : solids,
        entries.length,
      )
      obj.castShadow = !glow && geo !== 'shadow'
      obj.receiveShadow = !glow
      entries.forEach(([m, c], i) => {
        obj.setMatrixAt(i, m)
        if (c) obj.setColorAt(i, color.set(c))
      })
      obj.frustumCulled = false
      parent.add(obj)
      arr.push({ obj, entries })
    }
  }
  function sync() {
    for (const { obj, entries } of arr) {
      for (let i = 0; i < entries.length; i++) obj.setMatrixAt(i, entries[i][0])
      obj.instanceMatrix.needsUpdate = true
    }
  }
  return { add, bake, sync }
}
function group(p, x = 0, y = 0, z = 0) {
  const n = new T.Group()
  n.position.set(x, y, z)
  p.add(n)
  return n
}
function part(p, kind, c, x, y, z, w, h, d, glow = false) {
  const o = group(p, x, y, z)
  o.scale.set(w, h, d)
  o.userData = { kind, c, glow }
  return o
}
function ball(p, c, x, y, z, w, h = w, d = w, l) {
  return part(p, 'ball', c, x, y, z, w, h, d, l)
}
function box(p, c, x, y, z, w, h, d, l) {
  return part(p, 'box', c, x, y, z, w, h, d, l)
}
function cyl(p, c, x, y, z, w, h, l) {
  return part(p, w > 1 ? 'disk' : 'tube', c, x, y, z, w, h, w, l)
}
function rod(p, c, a, b, w, l) {
  const v = new T.Vector3(...a),
    end = new T.Vector3(...b),
    m = v.clone().lerp(end, 0.5)
  const o = cyl(p, c, m.x, m.y, m.z, w, v.distanceTo(end), l)
  o.quaternion.setFromUnitVectors(up, end.sub(v).normalize())
  return o
}
function rim(p, c, x, y, z, w, flat = false, l = false, thin = false) {
  const o = part(p, thin ? 'trim' : 'rim', c, x, y, z, w, w, w, l)
  if (flat) o.rotation.x = pi / 2
  return o
}
function shadow(p, x, z, w, d = w) {
  const o = part(p, 'shadow', null, x, 0.071, z, w, d, 1)
  o.rotation.x = -pi / 2
}
function radial(p, n, r, y, f) {
  for (let i = 0; i < n; i++) {
    const a = (i * tau) / n,
      o = group(p, sin(a) * r, y, cos(a) * r)
    o.rotation.y = a
    f(o, i)
  }
}
function star(p, x, y, z, r, c = lit) {
  for (let i = 0; i < 5; i++) {
    const a = (i * tau) / 5
    const o = part(
      p,
      'cone',
      c,
      x + sin(a) * r * 0.44,
      y + cos(a) * r * 0.44,
      z,
      r * 0.74,
      r * 1.13,
      r * 0.38,
      true,
    )
    o.rotation.z = -a
  }
}
const labels = new Map()
function sign(p, text, x, y, z, w, h, bg, fg = white) {
  const id = [text, bg, fg].join('-')
  if (!labels.has(id)) {
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 192
    const ctx = c.getContext('2d')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, 768, 192)
    ctx.fillStyle = fg
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'italic 1000 142px "Arial Black",Arial'
    ctx.fillText(text, 384, 103, 714)
    const map = new T.CanvasTexture(c)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    labels.set(id, new T.MeshBasicMaterial({ map }))
  }
  const o = group(p, x, y, z)
  o.userData.label = labels.get(id)
  o.scale.set(w, h, 1)
  return o
}
const plane = new T.PlaneGeometry()
function tree(p, i, palm = false) {
  const h = 0.82 + noise(i) * 0.55
  p.scale.set(h, h, h)
  shadow(p, 0.08, 0.07, 1.45, 1.25)
  cyl(p, '#945346', 0, 0.57, 0, 0.19, 1.12)
  if (palm) {
    radial(p, 9, 0.45, 1.37, (v, j) => {
      ball(v, j % 2 ? '#12b967' : '#048c70', 0, 0, 0, 0.42, 0.18, 1.35).rotation.x = 0.32
    })
    ball(p, '#b8df48', 0, 1.5, 0, 0.48)
  } else {
    const colors = ['#39af58', '#77c943', '#40ba6c', '#21a671', '#a3d741', '#37b86a']
    for (let j = 0; j < 4; j++) {
      const s = j === 0 ? 1.28 : 0.86
      part(
        p,
        'leaf',
        colors[Math.floor(noise(i) * 6)],
        j === 0 ? 0 : sin(j * 2) * 0.44,
        j === 0 ? 1.58 : 1.2,
        j === 0 ? 0 : cos(j * 2) * 0.44,
        s,
        s * 1.16,
        s,
      )
    }
  }
}
function fence(p, c) {
  for (const x of [-0.45, 0, 0.45]) {
    box(p, c, x, 0.35, 0, 0.095, 0.7, 0.11)
    ball(p, white, x, 0.71, 0, 0.13)
  }
  for (const y of [0.23, 0.56]) box(p, c, 0, y, 0, 1, 0.08, 0.08)
}
function prop(p, t, i, env) {
  if (t === 'tree' || t === 'palm') return tree(p, i, t === 'palm')
  shadow(p, 0, 0, 0.9, 0.55)
  if (t === 'flowers' || t === 'hedge') {
    box(p, t === 'hedge' ? '#208e55' : '#b9634c', 0, 0.16, 0, 1, 0.31, 0.72)
    for (let j = 0; j < 6; j++) {
      const x = (j % 3) * 0.32 - 0.32,
        z = j < 3 ? -0.16 : 0.16
      ball(p, t === 'hedge' ? '#319c49' : '#48b238', x, 0.31, z, 0.48, t === 'hedge' ? 0.65 : 0.26, 0.45)
      if (t === 'flowers') ball(p, [pink, lit, white][(i + j) % 3], x, 0.47, z, 0.21)
    }
  } else if (t === 'lamp' || t === 'sign') {
    cyl(p, ink, 0, 0.16, 0, 0.31, 0.3)
    cyl(p, ink, 0, 0.92, 0, 0.097, 1.73)
    if (t === 'lamp') {
      cyl(p, gold, 0, 1.7, 0, 0.25, 0.13)
      ball(p, lit, 0, 1.94, 0, 0.41, 0.49, 0.41, true)
      cyl(p, ink, 0, 2.17, 0, 0.18, 0.09)
      env.lights.push(p)
    } else {
      box(p, pink, 0, 1.52, 0, 1.05, 0.42, 0.18)
      sign(p, 'RIDES ›', 0, 1.52, 0.1, 1, 0.38, pink)
    }
  } else if (t === 'bench') {
    for (const x of [-0.34, 0.34]) box(p, ink, x, 0.21, 0, 0.09, 0.39, 0.41)
    box(p, '#e89040', 0, 0.39, 0, 1.03, 0.1, 0.44)
    box(p, '#e89040', 0, 0.6, -0.21, 1, 0.26, 0.08)
  } else if (t === 'bin') {
    cyl(p, blue, 0, 0.35, 0, 0.42, 0.65)
    cyl(p, ink, 0, 0.68, 0, 0.48, 0.11)
    cyl(p, mint, 0, 0.56, 0, 0.43, 0.08)
  } else if (t === 'fence') fence(p, white)
  else if (t === 'planet') {
    cyl(p, ink, 0, 0.56, 0, 0.15, 1.12)
    ball(p, purple, 0, 1.29, 0, 0.91)
    rim(p, pink, 0, 1.29, 0, 1.49, true, true).rotation.z = 0.4
  } else if (t === 'arch') {
    for (const x of [-0.48, 0.48]) cyl(p, pink, x, 1, 0, 0.15, 2)
    rim(p, gold, 0, 2, 0, 1.05, false, true)
    star(p, 0, 2, 0, 0.46)
  } else if (t === 'fountain') {
    cyl(p, '#b99888', 0, 0.14, 0, 2.95, 0.28)
    cyl(p, '#20cde2', 0, 0.31, 0, 2.72, 0.3)
    rim(p, white, 0, 0.44, 0, 2.8, true)
    cyl(p, white, 0, 0.8, 0, 0.44, 1.45)
    for (const [y, s] of [
      [1, 1.54],
      [1.6, 0.84],
    ]) {
      cyl(p, '#1bccee', 0, y, 0, s, 0.09)
      rim(p, white, 0, y, 0, s, true)
      radial(p, 12, s / 2, y, (v) => cyl(v, '#75ebff', 0, -0.28, 0, 0.055, 0.56, true))
    }
    ball(p, gold, 0, 1.87, 0, 0.41)
    radial(p, 12, 1.08, 0.45, (v) => {
      const drop = ball(v, '#9ff7ff', 0, 0, 0, 0.084, 0.15, 0.084, true)
      env.animate.push((time) => {
        drop.position.y = 0.57 * Math.abs(sin(time * 3 + v.rotation.y))
      })
    })
  }
}
function canopy(p, y, w, c) {
  for (let i = 0; i < 16; i++) {
    const col = i % 2 ? white : c
    part(p, 'wedge', col, 0, y, 0, w, w * 0.28, w).rotation.y = (i * tau) / 16
    const a = ((i + 0.5) * tau) / 16
    ball(
      p,
      col,
      sin(a) * w * 0.477,
      y - w * 0.14,
      cos(a) * w * 0.477,
      w * 0.21,
      w * 0.12,
      w * 0.092,
    ).rotation.y = a
  }
  for (let i = 0; i < 32; i++)
    ball(
      p,
      i % 2 ? '#ff7dea' : lit,
      sin((i * pi) / 16) * w * 0.516,
      y - w * 0.145,
      cos((i * pi) / 16) * w * 0.516,
      0.138,
      0.138,
      0.138,
      true,
    )
  cyl(p, gold, 0, y + w * 0.14, 0, 0.22, 0.37)
  ball(p, gold, 0, y + w * 0.19, 0, 0.32)
}
function shop(p, t) {
  const c = C[t].color
  shadow(p, 0, 0, 3.65, 3.35)
  box(p, c, 0, 0.84, 0, 2.47, 1.58, 2.21)
  box(p, white, 0, 0.15, 0, 2.6, 0.22, 2.3)
  for (const d of [0, 1, 2, 3]) {
    const f = group(p)
    f.rotation.y = (d * pi) / 2
    const z = d % 2 ? 1.25 : 1.12
    box(f, ink, 0, 1, z, 1.82, 0.86, 0.05)
    box(f, '#5fabc5', 0, 1.08, z + 0.03, 1.66, 0.55, 0.04)
    box(f, white, 0, 0.72, z + 0.04, 1.99, 0.12, 0.32)
    for (const x of [-0.42, 0.42]) box(f, c, x, 1.02, z + 0.07, 0.062, 0.6, 0.09)
    if (!d && t !== 'wc' && t !== 'lounge')
      for (let j = 0; j < 6; j++) cyl(f, rainbow[j], j * 0.22 - 0.55, 0.93, z + 0.11, 0.14, 0.29)
  }
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.31
    box(p, i % 2 ? white : c, x, 1.76, 0, 0.313, 0.36, 2.77)
    for (const s of [-1, 1]) ball(p, i % 2 ? white : c, x, 1.55, s * 1.31, 0.318, 0.38, 0.18)
  }
  box(p, white, 0, 1.99, 0, 2.45, 0.15, 2.25)
  for (const s of [-1, 1]) {
    box(p, c, 0, 1.98, s * 1.144, 2.52, 0.063, 0.056, true)
    box(p, c, s * 1.25, 1.98, 0, 0.057, 0.063, 2.29, true)
  }
  if (t === 'burger') {
    for (const [y, col, h] of [
      [2.27, '#f5a541', 0.35],
      [2.44, '#6f3421', 0.23],
      [2.59, '#ffc428', 0.15],
      [2.67, '#5fb628', 0.12],
    ])
      cyl(p, col, 0, y, 0, 1.65, h)
    ball(p, '#ffad39', 0, 2.78, 0, 1.7, 0.77, 1.7)
    for (let i = 0; i < 12; i++)
      ball(p, white, sin(i * 9) * 0.57, 3.1, cos(i * 3) * 0.41, 0.1, 0.047, 0.076)
  } else if (t === 'soda') {
    const a = group(p, 0, 2.55, 0)
    a.rotation.z = -0.23
    cyl(a, pink, 0, 0, 0, 0.99, 1.12)
    cyl(a, white, 0, 0.52, 0, 1.12, 0.17)
    cyl(a, white, 0, -0.4, 0, 1, 0.12)
    cyl(a, mint, 0.09, 0.92, 0, 0.13, 0.66)
    star(a, 0, 0, 0.52, 0.32)
  } else if (t === 'gifts') {
    for (let i = 0; i < 5; i++)
      ball(p, rainbow[i], sin(i * 5) * 0.54, 2.69 + 0.22 * sin(i), cos(i * 5) * 0.54, 0.86, 1, 0.86)
  }
  const text = { burger: 'BURGERS', soda: 'SODA!', wc: 'RESTROOMS', lounge: 'STAFF', gifts: 'GIFTS' }[t]
  for (const a of [0, pi]) {
    const side = group(p)
    side.rotation.y = a
    box(side, ink, 0, 1.93, 1.41, 2.24, 0.56, 0.12)
    sign(side, text, 0, 1.93, 1.48, 2.17, 0.46, ink)
  }
}
function base(p, size, c) {
  shadow(p, 0, 0, size * 1.17)
  cyl(p, ink, 0, 0.15, 0, size - 0.05, 0.25)
  cyl(p, c, 0, 0.32, 0, size - 0.12, 0.15)
  cyl(p, '#f9d098', 0, 0.42, 0, size - 0.39, 0.074)
  rim(p, lit, 0, 0.29, 0, size - 0.12, true, true, true)
  rim(p, c, 0, 0.18, 0, size - 0.05, true, true, true)
}
function rider(p, b, i, env, y = 0) {
  const a = group(p, 0, y, 0)
  ball(a, rainbow[i % 8], 0, 0.18, 0, 0.28, 0.35, 0.24)
  ball(a, '#f6b481', 0, 0.42, 0, 0.31)
  ball(a, i % 2 ? '#592a27' : '#372941', 0, 0.52, 0, 0.32, 0.2, 0.32)
  env.animate.push(() => {
    const s = b.riders.length > i ? 1 : 0.00001
    a.scale.setScalar(s)
  })
}
function wheel(p, b, env) {
  const c = C[b.type].color,
    large = b.type === 'sky',
    n = large ? 18 : 12,
    r = 2.94,
    h = 4.04
  if (large) p.scale.setScalar(1.33)
  base(p, 4.95, c)
  p.rotation.y += 0.26
  for (const s of [-1, 1])
    for (const d of [-1, 1]) {
      rod(p, white, [s * 1.72, 0.35, d * 1.06], [0, h, d * 0.53], 0.24)
      rod(p, blue, [s * 1.6, 0.35, d * 1.06], [0, h, d * 0.53], 0.12)
      box(p, c, s * 1.68, 0.54, d * 1.06, 0.48, 0.45, 0.55)
    }
  const w = group(p, 0, h, 0)
  for (const z of [-0.35, 0.35]) {
    rim(w, c, 0, 0, z, r * 2, false, true, true)
    rim(w, '#44e8ff', 0, 0, z, r * 1.75, false, true, true)
    rim(w, gold, 0, 0, z, r * 0.95, false, true, true)
    for (let j = 0; j < n; j++) {
      const a = (tau * j) / n
      for (const da of [-0.24, 0.24])
        rod(w, white, [0, 0, z], [sin(a + da) * r, cos(a + da) * r, z], 0.056)
      for (let i = 0; i < 4; i++) {
        const v = a + (i * tau) / n / 4
        ball(w, lit, sin(v) * r, cos(v) * r, z * 1.12, 0.106, 0.106, 0.106, true)
      }
    }
  }
  const seats = []
  for (let i = 0; i < n; i++) {
    const a = (tau * i) / n,
      x = sin(a) * r,
      y = cos(a) * r,
      v = group(w, x, y, 0),
      paint = rainbow[i % 8]
    seats.push(v)
    rod(v, ink, [0, 0, -0.44], [0, 0, 0.44], 0.1)
    for (const s of [-1, 1]) for (const d of [-1, 1]) cyl(v, ink, d * 0.26, -0.29, s * 0.28, 0.047, 0.55)
    box(v, paint, 0, -0.58, 0, 0.76, 0.36, 0.76)
    box(v, white, 0, -0.39, 0, 0.8, 0.075, 0.8)
    part(v, 'cap', paint, 0, 0.02, 0, 0.99, 0.23, 0.99)
    rider(v, b, i, env, -0.5)
  }
  for (const d of [-1, 1]) {
    rod(w, blue, [0, 0, 0], [0, 0, d * 0.71], 1.31)
    rim(w, lit, 0, 0, d * 0.73, 1.26, false, true)
    star(w, 0, 0, d * 0.78, 0.56)
  }
  env.animate.push(() => {
    const a = (env.elapsed(b) / C[b.type].cycle) * tau
    w.rotation.z = a
    for (const v of seats) v.rotation.z = -a
  })
}
function merry(p, b, env) {
  const t = b.type,
    swing = t === 'swing',
    cups = t === 'cups',
    c = C[t].color
  base(p, C[t].size, c)
  const w = group(p, 0, 0.45, 0)
  if (!cups) {
    cyl(w, gold, 0, 1.42, 0, 0.9, 2.84)
    rim(w, '#ff4882', 0, (swing ? 3.5 : 3.06) - 0.71, 0, 4.77, true, true, true)
    radial(w, 10, 0.48, 1.36, (v, i) => box(v, i % 2 ? mint : pink, 0, 0, 0, 0.22, 2.4, 0.07))
    canopy(w, swing ? 3.5 : 3.06, 4.7, swing ? purple : '#ff364e')
    cyl(w, gold, 0, 4.18, 0, 0.062, 0.91)
    box(w, pink, 0.31, 4.44, 0, 0.61, 0.31, 0.06)
    star(w, 0, 4.73, 0, 0.19)
  }
  radial(w, cups ? 6 : swing ? 10 : 8, cups ? 0.93 : 1.68, 0, (v, i) => {
    const paint = rainbow[i % 8]
    if (cups) {
      const cup = group(v)
      cyl(cup, paint, 0, 0.26, 0, 0.68, 0.48)
      rim(cup, white, 0, 0.51, 0, 0.69, true)
      rim(cup, gold, 0.37, 0.31, 0, 0.31)
      rider(cup, b, i, env, 0.29)
      env.animate.push(() => (cup.rotation.y = env.elapsed(b) * 2))
    } else if (swing) {
      const s = group(v, 0, 2.8, 0)
      for (const x of [-0.21, 0.21]) cyl(s, ink, x, -0.96, 0, 0.035, 1.93)
      box(s, paint, 0, -2, 0, 0.56, 0.18, 0.53)
      rider(s, b, i, env, -1.95)
      env.animate.push(() => (s.rotation.x = -0.58 * sin((pi * env.elapsed(b)) / 11)))
    } else {
      cyl(v, gold, 0, 1.21, 0, 0.067, 2.42)
      const a = group(v, 0, 0.85, 0)
      ball(a, i % 2 ? white : '#ffbf72', 0, 0, 0, 0.72, 0.42, 0.36)
      ball(a, white, 0.31, 0.27, 0, 0.32, 0.47, 0.29).rotation.z = 0.31
      ball(a, paint, 0.21, 0.32, 0, 0.21, 0.51, 0.31)
      ball(a, ink, 0.37, 0.33, 0.137, 0.06)
      for (const x of [-0.19, 0.21])
        for (const z of [-0.12, 0.12]) cyl(a, white, x, -0.24, z, 0.093, 0.39)
      box(a, paint, -0.05, 0.16, 0, 0.31, 0.16, 0.45)
      rider(a, b, i, env, 0.2)
      env.animate.push(() => (a.position.y = 0.82 + 0.24 * sin(i + env.elapsed(b) * 2.51)))
    }
  })
  env.animate.push(() => {
    w.rotation.y = ((-tau * env.elapsed(b)) / C[t].cycle) * (swing ? 3 : 2)
  })
}
function thrill(p, b, env) {
  const t = b.type,
    c = C[t].color
  base(p, C[t].size, c)
  if (t === 'tower') {
    for (const x of [-0.32, 0.32]) for (const z of [-0.32, 0.32]) cyl(p, white, x, 3.7, z, 0.14, 7)
    for (let i = 0; i < 9; i++) box(p, i % 2 ? pink : gold, 0, i * 0.75 + 0.75, 0, 0.64, 0.73, 0.64)
    cyl(p, ink, 0, 7.2, 0, 1.45, 0.37)
    rim(p, lit, 0, 7.2, 0, 1.5, true, true)
    part(p, 'cone', c, 0, 7.82, 0, 1.46, 0.92, 1.46)
    const ring = group(p)
    cyl(ring, blue, 0, 0, 0, 2.3, 0.26)
    radial(ring, 10, 0.9, 0.23, (v, i) => {
      box(v, c, 0, 0, 0, 0.42, 0.35, 0.4)
      rider(v, b, i, env, 0.1)
    })
    env.animate.push(() => {
      const a = env.elapsed(b) / 10
      ring.position.y =
        0.68 + 5.8 * (a < 0.66 ? a / 0.66 : a < 0.76 ? 1 : Math.max(0, 1 - ((a - 0.76) / 0.16) ** 2))
    })
    return
  }
  const ship = t === 'ship'
  for (const s of [-1, 1])
    for (const d of [-1, 1]) rod(p, c, [s * 2, 0.36, d * 1.82], [0, 4.63, d * 1.22], 0.24)
  rod(p, ink, [0, 4.6, -1.56], [0, 4.6, 1.56], 0.43)
  const hinge = group(p, 0, 4.6, 0)
  const basket = group(hinge, 0, -3.31, 0)
  if (ship) {
    for (const x of [-1.65, 1.65])
      for (const z of [-0.7, 0.7]) rod(hinge, gold, [0, 0, z], [x, -3.3, z], 0.12)
    box(basket, '#894436', 0, 0, 0, 3.8, 0.69, 1.53)
    box(basket, gold, 0, 0.23, 0, 3.9, 0.14, 1.62)
    for (const s of [-1, 1]) box(basket, red, 1.92 * s, 0.16, 0, 0.68, 0.68, 1.47).rotation.z = s * 0.44
    for (let i = 0; i < 10; i++)
      rider(group(basket, (i % 5) * 0.64 - 1.28, 0, i < 5 ? 0.43 : -0.43), b, i, env, 0.32)
  } else {
    cyl(hinge, white, 0, -1.7, 0, 0.36, 3.46)
    cyl(basket, purple, 0, 0, 0, 3, 0.44)
    radial(basket, 12, 1.48, 0.1, (v, i) => {
      box(v, c, 0, 0, 0, 0.56, 0.32, 0.58)
      rider(v, b, i, env, 0.12)
    })
  }
  env.animate.push(() => {
    const a = env.elapsed(b) / C[t].cycle
    hinge.rotation.z = sin(a * tau * 2) * sin(a * pi) * (ship ? 1.14 : 2.41)
    if (!ship) basket.rotation.y = a * tau * 3
  })
}
function track(p, b, env) {
  const t = b.type,
    train = t === 'train',
    water = t === 'flume',
    r = train ? 1.96 : 2.95,
    c = C[t].color
  const route = new T.CatmullRomCurve3(
    Array.from({ length: 24 }, (_, i) => {
      const a = (tau * i) / 24
      return new T.Vector3(
        sin(a) * r,
        0.46 +
          (train ? 0 : water ? (1 - cos(a)) ** 2 * 0.92 : (1 - cos(a * 2)) * (1.23 + 0.84 * sin(a))),
        cos(a) * r,
      )
    }),
    true,
  )
  let last = route.getPointAt(0)
  for (let i = 1; i <= 96; i++) {
    const v = route.getPointAt(i / 96)
    if (i % 4 === 0) cyl(p, ink, v.x, v.y / 2, v.z, 0.139, v.y)
    rod(p, water ? '#117db7' : c, v.toArray(), last.toArray(), water ? 0.75 : 0.27)
    rod(
      p,
      water ? '#27ebff' : white,
      [v.x, v.y + 0.09, v.z],
      [last.x, last.y + 0.09, last.z],
      water ? 0.58 : 0.11,
    )
    last = v
  }
  for (let j = 0; j < (train ? 5 : 8); j++) {
    const car = group(p)
    box(car, j % 2 ? c : gold, 0, 0.16, 0, 0.78, 0.46, 0.88)
    if (train && j === 0) {
      box(car, red, 0, 0.56, 0, 0.78, 0.48, 0.69)
      box(car, ink, 0, 0.86, 0, 0.91, 0.14, 0.79)
    }
    for (let i = 0; i < 2; i++) rider(group(car, i ? 0.16 : -0.16, 0, 0), b, 2 * j + i, env, 0.29)
    env.animate.push(() => {
      const a =
        ((env.elapsed(b) / C[t].cycle) * (t === 'launch' ? 2 : 1) + 1 - j * (train ? 0.08 : 0.041)) % 1
      car.position.copy(route.getPointAt(a))
      car.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), route.getTangentAt(a))
    })
  }
}
function gateway(root) {
  const p = group(root, 0, 0, 11.03)
  for (const x of [-1.8, 1.8]) {
    box(p, red, x, 1.35, 0, 0.55, 2.69, 0.71)
    for (const i of [0, 1, 2, 3, 4]) box(p, white, x, 0.26 + i * 0.54, 0, 0.56, 0.22, 0.72)
    box(p, ink, x, 0.24, 0, 0.73, 0.45, 0.85)
    part(p, 'cone', mint, x, 2.96, 0, 0.95, 1.02, 0.95)
    ball(p, gold, x, 3.53, 0, 0.21)
    for (const s of [-1, 1]) cyl(p, gold, x + s * 0.29, 1.3, 0.35, 0.055, 2.6)
  }
  box(p, gold, 0, 2.42, 0, 4.12, 1.1, 0.3)
  box(p, pink, 0, 2.42, 0, 4, 1, 0.33)
  box(p, ink, 0, 2.42, 0, 3.78, 0.79, 0.35)
  sign(p, 'NEON MIDWAY', 0, 2.42, 0.19, 3.76, 0.76, ink, '#fff5a7')
  for (const s of [-1, 1])
    for (let i = 0; i < 21; i++)
      ball(p, lit, i * 0.19 - 1.9, 2.42 + s * 0.464, 0.205, 0.095, 0.095, 0.095, true)
  star(p, 0, 3.21, 0.08, 0.52)
  for (const x of [-0.75, 0.75]) star(p, x, 3.12, 0, 0.24)
}
function flags(p, a, b) {
  const v = new T.Vector3(...a),
    u = new T.Vector3(...b)
  let prev = a
  for (let j = 1; j <= 14; j++) {
    const point = v.clone().lerp(u, j / 14)
    point.y -= sin((pi * j) / 14) * 0.52
    rod(p, ink, prev, point.toArray(), 0.023)
    prev = point.toArray()
    if (j < 14)
      part(p, 'cone', rainbow[j % 8], point.x, point.y - 0.165, point.z, 0.23, 0.37, 0.15).rotation.x =
        pi
  }
}
function grounds(root, g, env) {
  box(root, '#65b45e', 0, -0.3, 0, 250, 0.5, 250)
  // Keep an inhabited skyline beyond the last purchasable plots.
  for (let i = 0; i < 4; i++) {
    const edge = group(root)
    edge.rotation.y = (i * pi) / 2
    box(edge, '#5e6283', 0, 0, 40, 84, 0.04, 3.2)
    for (let j = -40; j <= 40; j += 4) box(edge, white, j, 0.03, 40, 1, 0.03, 0.08)
    for (let j = -6; j <= 6; j++) {
      const h = 2 + noise(i * 18 + j) * 7,
        x = j * 6.4
      box(edge, ['#93a7c5', '#ecaa8a', '#a8b7cc', '#82bdcf'][(j + i + 8) % 4], x, h / 2, 46, 5, h, 4)
      box(edge, '#d1cdce', x, h, 46, 5.3, 0.31, 4.3)
      for (let floor = 1; floor < h; floor += 1.6)
        for (let col = -1; col <= 1; col++) {
          box(
            edge,
            col === 0 ? lit : '#5b789b',
            x + col * 1.38,
            floor,
            43.98,
            0.85,
            0.79,
            0.07,
            col === 0,
          )
        }
    }
  }
  for (let i = 0; i < 9; i++) {
    const { x, z } = center(i),
      owned = i in g.land
    const turf = owned ? ['#89ce61', '#74c893', '#86d357'][g.land[i]] : '#73bf63'
    box(root, turf, x - 0.5, -0.06, z - 0.5, 24, 0.12, 24)
    if (!owned) {
      for (let j = 0; j < 29; j++) {
        const v = group(root, x + noise(j * 91 + i) * 21 - 11, 0, z + noise(j * 153 + i) * 21 - 11)
        if (i === 7 && v.position.z < 18.8) continue
        tree(v, i * 100 + j)
        v.scale.multiplyScalar(1.38)
      }
      for (let j = 0; j < 110; j++) {
        const a = noise(i * 88 + j) * 23 - 12,
          d = noise(i * 211 + j) * 23 - 12
        box(root, j % 3 ? '#8bc963' : '#5dae59', x + a, 0.006, z + d, 0.55, 0.01, 0.32)
      }
      continue
    }
    for (let j = -12; j < 12; j++) {
      for (const [dx, dz, ang] of [
        [j, -12.46, 0],
        [j, 11.46, 0],
        [-12.46, j, 1],
        [11.46, j, 1],
      ]) {
        if (
          plot(x + (ang ? Math.sign(dx) * 13 : 0), z + (ang ? 0 : Math.sign(dz) * 13)) in g.land ||
          (i === 4 && dz > 11 && Math.abs(j) <= 2)
        )
          continue
        const section = group(root, x + dx, 0, z + dz)
        section.rotation.y = (ang * pi) / 2
        fence(section, j % 4 ? white : palette[g.land[i]])
      }
    }
  }
  if (!(7 in g.land)) {
    box(root, '#dbcdb8', 0, 0.006, 14, 4, 0.06, 5)
    box(root, '#636783', 0, 0.027, 16, 24, 0.07, 3.34)
    for (let j = -11; j <= 11; j += 2) box(root, white, j, 0.068, 16, 1, 0.02, 0.057)
    for (let j = -3; j <= 3; j++) box(root, white, j * 0.45, 0.07, 16, 0.24, 0.02, 2.9)
    for (const j of [-9, -5, 5, 10]) {
      const a = group(root, j, 0.14, 16 + Math.sign(j) * 0.81)
      box(a, j % 2 ? pink : mint, 0, 0.25, 0, 1.79, 0.46, 0.87)
      box(a, '#426286', 0, 0.55, 0, 1.05, 0.41, 0.79)
      box(a, white, 0, 0.77, 0, 1.11, 0.08, 0.85)
      for (const x of [-0.51, 0.51])
        for (const z of [-0.44, 0.44]) ball(a, ink, x, 0.14, z, 0.36, 0.36, 0.16)
    }
  }
  gateway(root)
  for (const s of [-1, 1]) flags(root, [s * 1.8, 3.25, 11], [s * 9, 2.13, 9])
  const map = layout(g)
  for (const k in g.paths) {
    const { x, z } = pos(+k),
      q = g.paths[k] === 'queue',
      rose = g.paths[k] === 'plaza'
    box(
      root,
      q ? '#7dcfcd' : rose ? '#ed9d86' : noise(k) > 0.6 ? '#f5d2a5' : '#f6dab2',
      x,
      0.028,
      z,
      0.995,
      0.054,
      0.995,
    )
    for (const d of [1, -1, 100, -100])
      if (!g.paths[+k + d]) {
        const side = Math.abs(d) === 1
        box(
          root,
          '#fcf0cf',
          x + (side ? d * 0.47 : 0),
          0.07,
          z + (side ? 0 : d * 0.0047),
          side ? 0.098 : 1,
          0.09,
          side ? 1 : 0.098,
        )
        if (q) {
          const rail = group(root, x + (side ? d * 0.42 : 0), 0, z + (side ? 0 : d * 0.0042))
          rail.rotation.y = side ? pi / 2 : 0
          fence(rail, blue)
        }
      }
    if (!(k in map.network)) box(root, red, x, 0.08, z, 0.35, 0.07, 0.35)
  }
  for (const b of g.items) {
    const p = group(C[b.type].cap || b.type === 'fountain' ? env.moving : root, b.x, 0, b.z)
    p.rotation.y = (-b.rot * pi) / 2
    const t = b.type
    if (['wheel', 'sky'].includes(t)) wheel(p, b, env)
    else if (['cups', 'carousel', 'swing'].includes(t)) merry(p, b, env)
    else if (['tower', 'ship', 'pendulum'].includes(t)) thrill(p, b, env)
    else if (C[t].cap) track(p, b, env)
    else if (C[t].group === 'Shops') shop(p, t)
    else prop(p, t, b.id, env)
  }
}
export function world(parent, g) {
  const env = {
      elapsed: (b) => (b.phase ? Math.min(C[b.type].cycle, b.phase + (g.remainder || 0)) : 0),
      animate: [],
      lights: [],
      moving: new T.Group(),
    },
    fixed = new T.Group()
  grounds(fixed, g, env)
  const bake = (root) => {
    const b = batch(parent)
    root.updateMatrixWorld()
    root.traverse((p) => {
      const { label, kind, c, glow } = p.userData
      if (label) {
        const obj = new T.Mesh(plane, label)
        obj.applyMatrix4(p.matrixWorld)
        parent.add(obj)
      } else if (kind) b.add(kind, p.matrixWorld, c, glow)
    })
    b.bake()
    return b
  }
  bake(fixed)
  const moving = bake(env.moving)
  return {
    lights: env.lights.map((n) => new T.Vector3().setFromMatrixPosition(n.matrixWorld)),
    update(time) {
      env.animate.forEach((f) => f(time))
      env.moving.updateMatrixWorld()
      moving.sync()
    },
  }
}
export { geos, solids, light }
