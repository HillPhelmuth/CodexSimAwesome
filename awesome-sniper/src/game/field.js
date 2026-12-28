// World axes: east = x, north = d (Three.js -Z), altitude = y.
const clip = (x, a, b) => Math.max(a, Math.min(b, x))
export const soundSpeed = (w) => 331 + 0.6 * w.temp
export const exitX = 29,
  limitX = 32
export const kitDefault = { ammo: 'match', support: 'bipod', drone: true, ghillie: true, suppressor: false }
export const loads = {
  match: { label: 'Match', weight: 0.7, velocity: 760, lift: 0.00189, energy: 1, note: 'Balanced flight' },
  ap: {
    label: 'AP',
    weight: 1.3,
    velocity: 712,
    lift: 0.00215,
    energy: 1.55,
    note: 'Heavy core · improved penetration',
  },
  sub: {
    label: 'Subsonic',
    weight: 0.9,
    velocity: 296,
    lift: 0.0122,
    energy: 0.58,
    note: 'No crack · long flight',
  },
}
export const supports = { none: 0, bipod: 0.8, tripod: 2.2 }
export const maxMass = 10.8
export function mass(k) {
  return (
    Math.round(
      10 *
        (5.6 +
          loads[k.ammo].weight +
          supports[k.support] +
          (k.drone ? 2.1 : 0) +
          (k.ghillie ? 1 : 0) +
          (k.suppressor ? 0.55 : 0)),
    ) / 10
  )
}
export function ground(x, d) {
  const ridge =
    12.2 +
    0.41 * Math.sin(x * 0.39 + d * 0.25) +
    0.23 * Math.sin(x * 0.9 - d * 0.36) +
    0.15 * Math.cos(d * 0.69)
  if (d < 7) return ridge - 0.113 * Math.max(0, d) + Math.max(0, -d - 10) * 0.29
  if (d < 42)
    return (
      ((12.2 -
        0.113 * 7 +
        0.41 * Math.sin(x * 0.39 + 1.75) +
        0.23 * Math.sin(x * 0.9 - 2.52) +
        0.15 * Math.cos(4.83)) *
        (42 - d)) /
      35
    )
  if (d > 164 && d < 181) return -0.66
  if (d >= 181) return Math.max(0, d - 257) * 0.135
  return Math.sin((d - 42) * 0.08) * Math.sin(x * 0.07) * 0.44
}
// The renderer, flight bounds, laser and patrols read the same cover.
export const cover = [
  [-26, 3, 2.1, 1.24, 'rock'],
  [-20, 5, 1.85, 2.1, 'pine'],
  [-15, 3, 1.66, 1.21, 'wall'],
  [-9, -3, 1.38, 1.64, 'rock'],
  [-6, 4, 1.28, 1.65, 'pine'],
  [-2.1, 5, 1.1, 1.14, 'rock'],
  [3.65, 3, 1.54, 1.13, 'wall'],
  [8.1, 5.8, 1.85, 2.65, 'pine'],
  [13, 2.9, 1.58, 1.38, 'rock'],
  [17, -3, 1.4, 1.85, 'pine'],
  [21, 4, 1.7, 1.21, 'wall'],
  [26, 5, 1.25, 1.95, 'pine'],
  [-23, -6, 1.3, 2.1, 'pine'],
  [-3, -6, 1.2, 2, 'pine'],
  [9, -7, 1.6, 1.66, 'rock'],
  [27, -6, 1.8, 2.1, 'pine'],
].map(([x, d, r, h, type]) => ({
  x,
  d,
  r,
  h,
  type,
  y: ground(x, d),
  depth: type === 'wall' ? 0.42 : r * 0.75,
}))
export const houses = [
  [0, 217, 35, 11, 8.5, 'station'],
  [-25, 218, 10, 12, 8],
  [24, 219, 10, 14, 7.5],
  [-33, 198, 12, 11, 7.1],
  [36, 202, 13, 13, 9],
  [-46, 221, 11, 11, 10],
  [51, 218, 14, 12, 8],
  [-44, 155, 12, 11, 8],
  [45, 146, 10, 9, 7],
  [62, 163, 11, 13, 9],
  [-63, 146, 14, 11, 10],
  ...Array.from({ length: 16 }, (_, i) => [
    -64 + (i % 8) * 18 + (i > 7 ? 5 : 0),
    236 + Math.floor(i / 8) * 16,
    11 + (i % 4),
    9 + (i % 3),
    7 + (i % 5),
  ]),
].map(([x, d, w, l, h, type]) => ({ x, d, w, l, h, type }))
export function player() {
  return {
    x: 0,
    d: 0,
    y: 14,
    stance: 'stand',
    speed: 0,
    fatigue: 0,
    gait: 0,
    support: '',
    brush: 0,
    shade: 0,
    health: 1,
    flash: 0,
  }
}
export function aircraft() {
  return { x: 0, d: 0, y: 21, bearing: null, yaw: 0, pitch: -0.12, zoom: 1, battery: 90, launched: false }
}
export function nearSupport(p) {
  return cover.find(
    (b) => b.type !== 'pine' && Math.abs(p.x - b.x) < b.r + 0.52 && Math.abs(p.d - b.d) < b.depth + 1.33,
  )
}
export function brace(s) {
  const p = s.player
  if (p.support) p.support = ''
  else if (nearSupport(p)) p.support = 'barricade'
  else if (s.kit.support === 'tripod') p.support = 'tripod'
  else if (s.kit.support === 'bipod') {
    p.stance = 'prone'
    p.support = 'bipod'
  } else {
    p.stance = 'prone'
    p.support = 'ground'
  }
  s.events.push({ type: 'bolt' })
}
export function drone(s) {
  if (s.tool === 'drone') {
    s.tool = 'low'
    s.drone.bearing = null
    s.transition = 0.72
  } else {
    if (!s.kit.drone || s.drone.battery <= 0) return false
    if (!s.drone.launched)
      Object.assign(s.drone, {
        x: s.player.x,
        d: s.player.d,
        y: s.player.y + 6.5,
        yaw: 0,
        pitch: -0.1,
        launched: true,
      })
    s.tool = 'drone'
  }
  s.hold = false
  s.events.push({ type: 'equip' })
  return true
}
function pilot(s, dt, x, z, height) {
  const u = s.drone,
    w = s.weather
  const heading = u.bearing ?? u.yaw
  const speed = (dt * 21) / Math.max(1, Math.hypot(x, z))
  const nx = clip(
    u.x + (x * Math.cos(heading) + z * Math.sin(heading)) * speed + w.winds[1] * dt * 0.086,
    -65,
    65,
  )
  const nd = clip(u.d + (z * Math.cos(heading) - x * Math.sin(heading)) * speed, -8, 254)
  let min = ground(nx, nd) + 3.8
  for (const b of houses)
    if (Math.abs(nx - b.x) < b.w * 0.5 + 1 && Math.abs(nd - b.d) < b.l * 0.5 + 1)
      min = Math.max(min, b.h + 5.1)
  u.x = nx
  u.d = nd
  u.y = clip(u.y + height * dt * 9, min, 58)
  u.battery = Math.max(0, u.battery - dt * (1 + 0.15 * w.wet))
  if (u.battery === 0) drone(s)
}
export function move(s, dt) {
  const p = s.player,
    c = s.input,
    fly = s.tool === 'drone'
  let { east: x, north: z } = c
  if (fly) pilot(s, dt, x, z, c.lift)
  if (fly || s.tool === 'map' || s.tool === 'card' || s.outcome) x = z = 0
  const walking = !!(x || z)
  if (walking) {
    p.support = ''
    if (c.run && s.tool === 'low') p.stance = 'stand'
  }
  const run = c.run && s.tool === 'low' && p.stance === 'stand' && p.fatigue < 0.96
  const speed =
    (p.stance === 'prone' ? 0.65 : p.stance === 'crouch' ? 1.66 : run ? 5.1 : 2.82) *
    (1.17 - 0.024 * s.weight) *
    (s.tool === 'low' ? 1 : 0.43)
  const stride = (dt * speed) / Math.max(1, Math.hypot(x, z))
  let nx = clip(p.x + (Math.cos(s.x) * x + Math.sin(s.x) * z) * stride, -limitX, limitX)
  let nd = clip(p.d + (Math.cos(s.x) * z - Math.sin(s.x) * x) * stride, -10, 6.8)
  p.brush = 0
  for (const b of cover) {
    if (b.type === 'pine' && Math.hypot(nx - b.x, nd - b.d) < b.r + 1) p.brush = 1
    const w = b.type === 'pine' ? 0.23 : b.r,
      l = b.type === 'pine' ? 0.23 : b.depth
    if (Math.abs(nx - b.x) < w + 0.21 && Math.abs(nd - b.d) < l + 0.21) {
      if (Math.abs(p.x - b.x) >= w + 0.21) nx = p.x
      else nd = p.d
    }
  }
  p.speed = dt ? Math.hypot(nx - p.x, nd - p.d) / dt : 0
  const old = p.gait
  p.gait += p.speed * dt * 4.56
  if (Math.floor(old / Math.PI) !== Math.floor(p.gait / Math.PI))
    s.events.push({ type: 'step', gain: p.speed * 0.051, brush: p.brush })
  p.x = nx
  p.d = nd
  p.fatigue = clip(
    p.fatigue + dt * ((p.speed * 0.013 * s.weight) / 9 + (run && walking ? 0.051 : 0) - 0.033),
    0,
    1,
  )
  const h = p.stance === 'prone' ? 0.49 : p.stance === 'crouch' ? 1.08 : 1.65
  const edge = nearSupport(p)
  const braceHeight = p.support === 'barricade' && edge ? edge.y + edge.h - ground(nx, nd) + 0.25 : h
  p.y +=
    (ground(nx, nd) + braceHeight + Math.sin(p.gait * 2) * p.speed * 0.006 - p.y) * Math.min(1, dt * 14)
  p.flash = Math.max(0, p.flash - dt * 1.5)
}
// Sun and shadow volumes are shared between sentry sight checks and the shader.
// Return east, up and south in renderer space.
export const sunDirection = (t) => [-0.83 + 0.16 * Math.sin(Math.floor(t / 2) * 0.07), 1.04, 0.57]
export const shadeBounds = cover.map((b) => {
  const pine = b.type === 'pine',
    r = pine ? 1.26 : b.r
  return [
    [b.x - r, b.y + (pine ? 1 : -0.25), -b.d - b.depth],
    [b.x + r, b.y + (pine ? 8 : b.h), -b.d + b.depth],
  ]
})
export function inShadow(x, d, y, dir) {
  const pos = [x, y, -d]
  for (const [low, high] of shadeBounds) {
    let near = 0.02,
      far = 12
    for (let i = 0; i < 3; i++) {
      if (Math.abs(dir[i]) < 1e-8) {
        if (pos[i] < low[i] || pos[i] > high[i]) far = -1
        continue
      }
      const a = (low[i] - pos[i]) / dir[i],
        b = (high[i] - pos[i]) / dir[i]
      near = Math.max(near, Math.min(a, b))
      far = Math.min(far, Math.max(a, b))
    }
    if (far > near + 0.16) return true
  }
  return false
}
export function blocked(x, d, y, tx, td, ty) {
  for (let depth = d + 0.6; depth < Math.min(12, td); depth += 0.6) {
    const t = (depth - d) / (td - d)
    if (ground(x + (tx - x) * t, depth) > y + (ty - y) * t) return true
  }
  for (const b of cover) {
    if (b.d <= d || b.d >= td) continue
    const t = (b.d - d) / (td - d)
    if (
      Math.abs(x + t * (tx - x) - b.x) < (b.type === 'pine' ? 0.24 : b.r) &&
      y + t * (ty - y) < b.y + (b.type === 'pine' ? 8 : b.h)
    )
      return true
  }
  return false
}
