import { makeSearch, objective, evidence, updateSearch } from './search.js'
import {
  soundSpeed,
  player,
  aircraft,
  kitDefault,
  mass,
  loads,
  move,
  ground,
  houses,
  cover,
} from './field.js'
// Aim in radians, east-positive yaw and upward pitch. Distances are world metres.
export const EYE = 14,
  STEP = 1 / 120,
  tau = 2 * Math.PI
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t
export const optic = (t) => t === 'scope' || t === 'spot'
export const zoomOf = (s) => (s.tool === 'spot' ? s.spotZoom : s.zoom)
export const aperture = (s) => 0.206 / zoomOf(s)
export const unitStep = (u) => (u === 'MIL' ? 0.1 : 0.25)
export const angleStep = (u) => (u === 'MIL' ? 0.0001 : Math.PI / 43200)
// The etched grid shares its angular scale with the turrets and the lens camera.
export function graduation(s, diameter) {
  const units = s.unit === 'MOA' ? 2 : 1
  const angle = (units * angleStep(s.unit)) / unitStep(s.unit)
  return { units, pixels: (diameter * angle) / aperture(s) }
}
export const identifiers = [
  { key: 'beret', name: 'Red beret', css: '#e35145' },
  { key: 'arm', name: 'Amber armband', css: '#ffb224' },
  { key: 'scarf', name: 'Crimson scarf', css: '#ef4842' },
  { key: 'bag', name: 'Amber satchel', css: '#ffb01d' },
  { key: 'shell', name: 'Blue raincoat', css: '#4faaff' },
  { key: 'cap', name: 'Ivory beanie', css: '#fff1cf' },
  { key: 'vest', name: 'Safety vest', css: '#d5ff4a' },
  { key: 'bands', name: 'Sleeve stripes', css: '#e5e0d5' },
  { key: 'phones', name: 'Red headphones', css: '#ff574a' },
]
export const actions = [
  {
    key: 'give',
    name: 'Passes dossier',
    detail: 'Watch for the person who gives a sealed dossier to a uniformed aide.',
  },
  {
    key: 'take',
    name: 'Takes dossier',
    detail: 'An aide hands over a sealed dossier. Identify the person who receives it.',
  },
  {
    key: 'map',
    name: 'Unfolds a map',
    detail: 'The subject opens a rail map with both hands and looks down to read it.',
  },
  {
    key: 'radio',
    name: 'Radio to ear',
    detail: 'The subject tilts their head to listen. A thin antenna sticks up past the ear.',
  },
  {
    key: 'glass',
    name: 'Uses binoculars',
    detail: 'The subject lifts binoculars with both hands and scans the valley.',
  },
  {
    key: 'sip',
    name: 'Sips from cup',
    detail: 'The subject takes two sips from a white cup with a brown sleeve.',
  },
  {
    key: 'wave',
    name: 'Waves overhead',
    detail: 'The subject lifts one open hand above their head and waves to someone.',
  },
  {
    key: 'watch',
    name: 'Checks watch',
    detail: 'The subject looks down and taps a wristwatch with the opposite hand.',
  },
]
export function randomStream(seed) {
  let n = seed >>> 0
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0
    return n / 4294967296
  }
}
export const freshSeed = () => Math.floor(Math.random() * 99999) + 1
export function orders(seed) {
  // A shuffled deck keeps every combination reachable, without tying a clue to one sector.
  const count = identifiers.length * actions.length
  const deck = Array.from({ length: count }, (_, i) => i)
  const random = randomStream(7923 + Math.floor(seed / count))
  for (let i = count - 1; i > 0; --i) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  const pair = deck[seed % count]
  const action = actions[Math.floor(pair / identifiers.length)]
  const role = {
    give: 'Military courier',
    take: 'Garrison commander',
    map: 'Intelligence officer',
    glass: 'Garrison commander',
    wave: 'Signals officer',
    radio: 'Signals officer',
    watch: 'Military courier',
    sip: 'Intelligence officer',
  }[action.key]
  return {
    role,
    identifier: identifiers[pair % identifiers.length],
    action,
    bonus: ['Extract unseen', 'Use a single round', 'Keep the report masked'][Math.floor(seed / 3) % 3],
    sector: ['West arcade', 'Station clock', 'East café'][Math.floor(seed / 9) % 3],
  }
}
function manifest(seed) {
  const r = randomStream(seed),
    sector = Math.floor(seed / 9) % 3,
    brief = orders(seed)
  // Generate the wardrobe separately so extra variety never changes the travel paths.
  const wardrobe = randomStream(seed * 743),
    otherIDs = identifiers.filter((id) => id !== brief.identifier),
    otherActions = actions.filter((action) => action !== brief.action)
  const pick = (list) => list[Math.floor(wardrobe() * list.length)]
  const passengers = [-11, -1.8, 10.6, -16, 4, 14, -6, 7, -4, 17, -18, 2, -8, 12, -14].map((center, i) => {
    const target = i === sector,
      guard = i === 6 || i === 10,
      anchor = center + r() * 1.6 - 0.8
    const match = target || i === (sector + 1) % 3 || i === 8
    const sameAction = target || i === (sector + 2) % 3
    const identifier = match ? brief.identifier : guard || i >= 12 ? null : pick(otherIDs)
    const action = sameAction
      ? brief.action
      : guard || i >= 12
        ? null
        : pick(i < 3 ? otherActions : otherActions.filter((a) => a.key !== 'give' && a.key !== 'take'))
    return {
      id: i,
      identifier,
      action,
      face: Math.floor(wardrobe() * 3),
      cut: guard ? 0 : identifier?.key === 'shell' ? 1 : Math.floor(wardrobe() * 6),
      target,
      guard,
      uniform: guard || i <= 5 || i === 8,
      anchor,
      x: anchor,
      d: i < 3 ? 196 + r() * 3 : i % 2 ? 188 + r() * 4 : 203 + r() * 4,
      coat: guard
        ? 0x1c2c35
        : [0x354957, 0x747d63, 0x875843, 0x283443, 0x465765, 0xb9a283, 0x57505b, 0x9b4736, 0x1b555a][
            Math.floor(r() * 9)
          ],
      height: 1.69 + r() * 0.18,
      hat: guard || (identifier?.key !== 'phones' && wardrobe() < 0.31),
      phase: target ? (seed % 6) * 2 : r() * 17,
      stride: 0,
      speed: 0,
      signal: 0,
      dead: false,
      fall: 0,
      evade: 0,
      pose: 0,
      dir: 0,
      amplitude: i < 3 ? 2.25 : 2.1 + r() * 3.6,
      sign: anchor < 0 ? -1 : 1,
    }
  })
  // Reserve both sightlines during the stops. People can walk across
  // these lines, but cannot idle there and obscure the identifying clues.
  const courier = passengers[sector]
  for (const p of passengers) {
    if (p.d >= courier.d) continue
    const exchange = ['give', 'take'].includes(courier.action.key)
    const clearance = (p.amplitude + (courier.amplitude * p.d) / courier.d) * 0.5 + (exchange ? 1.18 : 0.65)
    const center = ((courier.anchor + (exchange ? 0.455 : 0)) * p.d) / courier.d
    if (Math.abs(p.anchor - center) < clearance) {
      p.anchor = center + (p.anchor > center ? 1 : -1) * clearance
    }
  }
  for (const a of passengers) {
    if (a.uniform) {
      a.coat = [0x575641, 0x4d563e, 0x606252, 0x404942][(seed + a.id) % 4]
      if (a.identifier?.key !== 'shell') a.cut = 0
      if (!['phones', 'beret'].includes(a.identifier?.key)) a.hat = true
    }
    if (a.id === 7 || a.id === 9) {
      Object.assign(a, {
        flanker: true,
        active: false,
        uniform: true,
        guard: true,
        identifier: null,
        action: null,
        sign: a.id === 7 ? -1 : 1,
        x: a.id === 7 ? -34 : 34,
        coat: 0x464d36,
        hat: true,
      })
    }
  }
  // Both sides of an exchange are visible. Aides never wear the assigned ID.
  for (const a of passengers.slice(0, 3)) {
    if (!['give', 'take'].includes(a.action?.key)) continue
    passengers.push({
      ...a,
      id: passengers.length,
      face: (a.face + 1) % 3,
      height: a.height,
      action: null,
      partner: a.id,
      identifier: null,
      coat: 0x454738,
      hat: true,
      cut: 0,
      target: false,
      guard: true,
    })
  }
  return passengers
}
export const barriers = [
  ['glass', -7.55, 185.5, 2.3, 2.22],
  ['glass', 6.35, 185.5, 2.3, 2.22],
  ['wood', -15.7, 186, 2.5, 1.1],
  ['wood', 14.1, 186, 2.65, 1.1],
  ['stone', 0, 185.7, 2.3, 0.62],
  ['stone', -12.8, 185.7, 1.9, 0.58],
].map(([kind, x, d, w, h]) => ({ kind, x, d, w, h }))
export function climate(time, seed) {
  const phase = time * 0.075 + (seed % 9) * 0.55,
    wet = clamp(0.42 - 0.61 * Math.cos(phase), 0, 1)
  const sun = clamp(0.62 + 0.4 * Math.cos(phase) + 0.11 * Math.sin(time * 0.32), 0, 1)
  const temp = 12 + 6 * Math.cos(phase) + (seed % 7) - 4,
    air = ((1.05 + (seed % 13) * 0.006) * 285) / (273 + temp)
  const winds = [0, 1, 2].map(
    (i) =>
      4.6 * Math.sin(time * 0.134 + (seed % 23) + i * 0.88) +
      1.7 * Math.sin(time * 0.44 - i * 1.3 + (seed % 5)),
  )
  const p = time % 40,
    noise =
      p > 10 && p < 14 ? 'thunder' : p > 25 && p < 31 ? 'aircraft' : p > 36 && p < 38 ? 'artillery' : ''
  return { wet, sun, temp, air, winds, noise, flash: p > 9.4 && p < 9.65 ? (9.65 - p) * 3 : 0 }
}
export const trainAt = (t) => ((t + 19) % 42) * 11 - 65
export function behindTrain(x, t) {
  const head = trainAt(t)
  return x < head && x > head - 53
}
export function rangeAt(s) {
  const p = s.player,
    dx = Math.sin(s.ax) * Math.cos(s.ay),
    dd = Math.cos(s.ax) * Math.cos(s.ay),
    dy = Math.sin(s.ay)
  let distance = 520
  function panel(x, d, y, w, h) {
    const r = (d - p.d) / dd
    if (
      r > 0 &&
      r < distance &&
      Math.abs(p.x + dx * r - x) < w / 2 &&
      p.y + dy * r >= y &&
      p.y + dy * r <= y + h
    )
      distance = r
  }
  for (const a of s.people) if (!a.dead && a.active !== false) panel(a.x, a.d, a.base || 0, 0.55, a.height)
  for (const b of s.barriers) if (!b.broken) panel(b.x, b.d, 0, b.w, b.h)
  for (const b of houses) panel(b.x, b.d - b.l / 2, 0, b.w, b.h + 1.6)
  for (const b of cover)
    panel(b.x, b.d, b.y, b.type === 'pine' ? 0.36 : b.r * 2, b.type === 'pine' ? 8 : b.h)
  panel(trainAt(s.t) - 26.5, 174, -0.5, 53, 3.77)
  for (let i = 0.3; i < distance; i += 0.35)
    if (p.y + i * dy < ground(p.x + dx * i, p.d + dd * i)) return Math.round(i)
  return Math.round(distance)
}
export function mission(seed = freshSeed(), unit = 'MIL', kit = kitDefault) {
  const s = {
    seed,
    search: makeSearch(),
    exfilAt: 0,
    cleared: false,
    kit: { ...kit },
    weight: mass(kit),
    player: player(),
    drone: aircraft(),
    wide: 0,
    input: { east: 0, north: 0, lift: 0, run: false },
    brief: orders(seed),
    people: manifest(seed),
    barriers: barriers.map((b) => ({ ...b })),
    t: 0,
    weather: climate(0, seed),
    x: 0,
    y: -0.066,
    ax: 0,
    ay: -0.066,
    tool: 'low',
    last: 'low',
    zoom: 6,
    spotZoom: 8,
    unit,
    up: 0,
    right: 0,
    cant: ((seed % 7) - 3) * 0.007,
    shade: false,
    transition: 0,
    hold: false,
    lung: 1,
    exhausted: false,
    lean: 0,
    recoil: 0,
    shock: 0,
    moving: 0,
    breath: 0,
    pulse: 0,
    shots: 0,
    quiet: true,
    bolt: 0,
    rounds: 5,
    suspicion: 0,
    alarm: false,
    glint: 0,
    alarmTime: 0,
    bullets: [],
    effects: [],
    events: [],
    outcome: '',
    ending: 0,
    finished: false,
  }
  step(s, 0)
  return s
}
function emit(s, type, data = {}) {
  s.events.push({ type, ...data })
}
export function adjust(s, axis, delta) {
  s[axis] = clamp(s[axis] + delta, -80, 80)
  emit(s, 'dial')
}
export function selectTool(s, tool) {
  if (s.outcome || s.tool === 'drone') return
  if (tool === 'card' || tool === 'meter' || tool === 'map') {
    if (s.tool === tool) tool = s.last
    else if (!['map', 'meter', 'card'].includes(s.tool)) s.last = s.tool
  }
  s.tool = tool
  s.moving = 0.7
  s.transition = 1
  emit(s, 'equip')
}
export function aim(s, dx, dy, sensitivity = 1) {
  if (s.tool === 'drone') {
    s.drone.yaw += (dx * 0.0028 * sensitivity) / s.drone.zoom
    s.drone.pitch = clamp(s.drone.pitch - (dy * 0.0028 * sensitivity) / s.drone.zoom, -1.53, 0.48)
    return
  }
  const k =
    (optic(s.tool) ? aperture(s) * 0.00132 : s.tool === 'meter' ? 0.00025 : 0.00072 + s.wide * 0.00125) *
    sensitivity
  s.x += dx * k
  s.y = clamp(s.y - dy * k, -1.41, 1.25)
  s.moving = Math.min(1, s.moving + (Math.abs(dx) + Math.abs(dy)) * 0.005)
}
function end(s, result) {
  if (s.outcome) return
  s.outcome = result
  s.ending = 2.35
}
export function bonusWon(s) {
  return s.outcome === 'success' && [!s.search.spotted, s.shots === 1, s.quiet][Math.floor(s.seed / 3) % 3]
}
export function alertVillage(s, amount) {
  const before = s.suspicion
  s.suspicion = clamp(s.suspicion + amount, 0, 1)
  if (before <= 0.38 && s.suspicion > 0.38 && !s.outcome) emit(s, 'investigate')
  if (s.suspicion >= 0.96 && !s.alarm) {
    s.alarm = true
    s.alarmTime = s.t
    emit(s, 'alarm')
  }
}
function peopleStep(s, dt) {
  for (const a of s.people) {
    if (a.flanker) continue
    if (a.dead) {
      a.fall = Math.min(1, a.fall + dt * 1.55)
      continue
    }
    if (a.partner != null) {
      const primary = s.people.find((p) => p.id === a.partner)
      if (primary && !primary.dead && !s.alarm) {
        Object.assign(a, {
          x: primary.x + 0.91,
          speed: primary.speed,
          stride: primary.stride,
          signal: primary.signal,
          dir: primary.dir,
          exchange: primary.action.key,
        })
        continue
      }
    }
    let next = a.x
    const alarm = (s.alarm && s.t - s.alarmTime > 0.5 + (a.id % 3) * 0.23) || (a.startled && !a.guard),
      nervous = s.suspicion > 0.38 && a.guard
    const t = (s.t + a.phase) % 18,
      f = t < 6 ? 0 : t < 9 ? (t - 6) / 3 : t < 15 ? 1 : 1 - (t - 15) / 3
    const stop = t % 9
    const phase = clamp(Math.min((stop - 0.27) / 0.85, (5.8 - stop) / 0.83), 0, 1)
    const gesture = a.action ? phase * phase * (3 - 2 * phase) : 0
    a.signal = mix(a.signal, alarm ? 0 : gesture, Math.min(1, dt * 9))
    a.pose = mix(a.pose, nervous ? 1 : 0, Math.min(1, dt * 4))
    if (alarm && !a.guard) {
      next += dt * a.sign * (a.target ? 2.45 : 3.1 + (a.id % 5) * 0.22)
      a.evade = Math.min(1, a.evade + dt * 2)
      if (a.target && Math.abs(next) > 21) end(s, 'escape')
    } else if (nervous) {
      const dest = a.anchor + clamp((a.searchX ?? 0) * 0.19, -3.2, 3.2)
      next += clamp(dest - a.x, -0.85 * dt, 0.85 * dt)
    } else {
      const desired = a.anchor + (f - 0.5) * a.amplitude * a.sign
      next = dt === 0 ? desired : a.x + clamp(desired - a.x, -1.4 * dt, 1.4 * dt)
    }
    a.speed = dt > 0 ? (next - a.x) / dt : 0
    a.stride += Math.abs(next - a.x) * 4.45
    a.dir = mix(a.dir, clamp(a.speed * 1.65, -1.42, 1.42), Math.min(1, dt * 6))
    a.x = next
  }
}
// Fictional ammunition. The card and live shot use the same integrator.
export function projectile(ax, ay, wx = 0, wy = 0, ammo = 'match') {
  const type = loads[ammo]
  const v = type.velocity / Math.hypot(1, ax + wx, ay + wy + type.lift)
  return {
    x: 0,
    d: 0,
    y: EYE,
    vx: v * (ax + wx),
    vy: v * (ay + wy + type.lift),
    vd: v,
    age: 0,
    trail: [],
    energy: type.energy,
    ammo,
  }
}
export function flight(b, dt, w) {
  const wind = w.winds[b.d < 62 ? 0 : b.d < 133 ? 1 : 2],
    k = 0.00076 * w.air * Math.hypot(b.vx - wind, b.vy, b.vd)
  b.vx += ((wind - b.vx) * k + 0.47) * dt
  b.vy -= (9.81 + b.vy * k) * dt
  b.vd -= b.vd * k * dt
  b.age += dt
  b.x += b.vx * dt
  b.y += b.vy * dt
  b.d += b.vd * dt
}
export function card(distance, weather, ammo = 'match') {
  const b = projectile(0, 0, 0, 0, ammo)
  while (b.d < distance) flight(b, Math.min(STEP / 3, (distance - b.d) / b.vd + 0.000001), weather)
  return { up: (EYE - b.y) / b.d, right: -b.x / b.d, time: b.age }
}
export function fire(s) {
  if (s.outcome || s.bolt > 0 || s.cleared) return
  if (s.tool === 'low') {
    selectTool(s, 'scope')
    return
  }
  if (s.tool !== 'scope') return
  const k = angleStep(s.unit),
    cx = Math.cos(s.cant),
    sy = Math.sin(s.cant)
  const p = s.player,
    yaw = s.ax + (s.right * cx - s.up * sy) * k,
    pitch = s.ay + (s.up * cx + s.right * sy) * k
  const b = projectile(0, 0, 0, 0, s.kit.ammo)
  const speed = loads[s.kit.ammo].velocity
  Object.assign(b, {
    x: p.x,
    d: p.d,
    y: p.y,
    origin: p.x,
    vx: speed * Math.cos(pitch) * Math.sin(yaw),
    vd: speed * Math.cos(pitch) * Math.cos(yaw),
    vy: speed * Math.sin(pitch) + b.vy,
  })
  s.bullets.push(b)
  s.shots++
  s.rounds--
  s.bolt = s.rounds === 0 ? 2.45 : 1.14
  s.recoil = 1
  s.shock = 1
  emit(s, 'shot', {
    echoes: [Math.hypot(68 + p.x, p.d), Math.hypot(105 - p.x, p.d), Math.hypot(170 - p.d, p.x)].map(
      (r) => (2 * r) / soundSpeed(s.weather),
    ),
  })
  const quiet = s.kit.suppressor && s.kit.ammo === 'sub'
  if (!s.weather.noise && !quiet) s.quiet = false
  const volume = s.weather.noise ? 0.055 : quiet ? 0.105 : s.kit.suppressor ? 0.31 : 0.59
  alertVillage(s, volume * 0.25)
  evidence(s, 'echo', p.x, p.d, volume * 0.75, p.x)
}
function impact(s, b, kind) {
  s.effects.push({ x: b.x, y: b.y, d: b.d, kind, life: 0, trail: b.trail.slice(-120) })
  emit(s, 'impact', {
    x: b.x,
    d: b.d,
    kind,
    fast: Math.hypot(b.vd, b.vx, b.vy) > soundSpeed(s.weather),
    delay: Math.hypot(b.d - s.player.d, b.x - s.player.x, b.y - s.player.y) / soundSpeed(s.weather),
  })
  if (b.d > 153)
    evidence(s, 'impact', b.x, b.d, kind === 'person' ? 0.43 : 0.26, b.x - (b.vx / Math.max(b.vd, 1)) * b.d)
}
function pass(s, b, m) {
  impact(s, b, m.kind)
  if (m.kind === 'glass') {
    m.broken = true
    b.vx += 1.8
    b.vy -= 1.4
    b.vd *= 0.84
    b.energy *= 0.78
  } else if (m.kind === 'wood' && b.energy > 0.6) {
    b.vd *= b.ammo === 'ap' ? 0.72 : 0.44
    b.vx -= 1.1
    b.vy -= 2
    b.energy *= b.ammo === 'ap' ? 0.69 : 0.36
  } else if (m.kind === 'stone' && b.energy > 1.4) {
    b.energy *= 0.32
    b.vd *= 0.38
  } else return true
  return false
}
export function bulletStep(s, b, dt) {
  const prev = b.d,
    oldX = b.x,
    oldY = b.y
  b.trail.push([b.x, b.y, -b.d])
  flight(b, dt, s.weather)
  function contact(d) {
    const f = clamp((d - prev) / (b.d - prev), 0, 1)
    return { d, x: mix(oldX, b.x, f), y: mix(oldY, b.y, f) }
  }
  if (
    b.d < 164 &&
    (b.y <= ground(b.x, b.d) ||
      cover.some(
        (o) =>
          Math.abs(b.x - o.x) < (o.type === 'pine' ? 0.16 : o.r) &&
          Math.abs(b.d - o.d) < o.depth &&
          b.y < o.y + (o.type === 'pine' ? 9 : o.h),
      ))
  ) {
    impact(s, b, 'earth')
    return true
  }
  if (b.y < -0.67 && prev < 174) {
    Object.assign(b, contact(prev + ((b.d - prev) * (oldY + 0.67)) / (oldY - b.y)))
    impact(s, b, 'earth')
    return true
  }
  if (prev < 174 && b.d >= 174) {
    const p = contact(174)
    if (behindTrain(p.x, s.t) && p.y < 3.25) {
      Object.assign(b, p)
      impact(s, b, 'steel')
      return true
    }
  }
  const hits = []
  for (const m of s.barriers) if (!m.broken && prev < m.d && b.d >= m.d) hits.push(m)
  for (const a of s.people) if (!a.dead && a.active !== false && prev < a.d && b.d >= a.d) hits.push(a)
  for (const a of hits.sort((a, b) => a.d - b.d)) {
    const { x, y } = contact(a.d)
    if (a.kind) {
      if (Math.abs(a.x - x) < a.w / 2 && y >= 0 && y <= a.h) {
        const rest = (b.d - a.d) / b.vd
        b.d = a.d
        b.x = x
        b.y = y
        if (pass(s, b, a)) return true
        flight(b, rest, s.weather)
      }
    } else {
      const f = (y - (a.base || 0)) / a.height
      if (f < 0 || f > 1 || Math.abs(x - a.x) > (f > 0.87 ? 0.13 : f > 0.43 ? 0.25 : 0.18)) continue
      b.x = x
      b.y = y
      b.d = a.d
      impact(s, b, 'person')
      a.dead = true
      a.hitSide = x > a.x ? 1 : -1
      if (a.target) objective(s, a)
      else end(s, a.uniform ? 'guard' : 'civilian')
      // Bystanders react to a witnessed fall even if the report was masked.
      for (const observer of s.people) if (!observer.dead) observer.startled = true
      return true
    }
  }
  if (b.y <= 0 && b.d >= 181) {
    if (oldY > 0) Object.assign(b, contact(prev + ((b.d - prev) * oldY) / (oldY - b.y)))
    b.y = 0
    impact(s, b, 'stone')
    if (!b.bounce && b.vy < 0 && -b.vy / b.vd < 0.11 && b.energy > 0.38) {
      b.bounce = true
      b.vy *= -0.55
      b.vx += 10
      b.vd *= 0.46
      b.energy *= 0.28
      return false
    }
    return true
  }
  if (b.d > 130) {
    for (const h of houses)
      if (Math.abs(b.x - h.x) < h.w / 2 && Math.abs(b.d - h.d) < h.l / 2 && b.y < h.h + 1.8) {
        impact(s, b, 'wall')
        return true
      }
  }
  if (b.d > 270 || b.age > 2) {
    impact(s, b, 'wall')
    return true
  }
  return false
}
export function step(s, dt) {
  if (s.finished) return
  s.t += dt
  if (s.cleared && !s.outcome && !s.readOrder && s.t - s.exfilAt > 2.1) {
    s.readOrder = true
    if (s.player.speed < 0.01 && !s.input.east && !s.input.north && s.tool !== 'drone' && s.tool !== 'map')
      selectTool(s, 'map')
  }
  const w = climate(s.t, s.seed),
    old = s.weather
  if (w.noise !== old.noise && w.noise) emit(s, w.noise)
  if (behindTrain(0, s.t) && !behindTrain(0, s.t - dt)) emit(s, 'train')
  s.weather = w
  move(s, dt)
  s.wide +=
    ((s.player.speed > 0.1 || Math.abs(Math.sin(s.x / 2)) > 0.185 ? 1 : 0) - s.wide) * Math.min(1, dt * 7)
  if (s.outcome) {
    s.ending -= dt
    if (s.ending <= 0) s.finished = true
  }
  const still = s.hold && !s.exhausted && optic(s.tool)
  s.lung = clamp(s.lung + dt * (still ? -0.17 : 0.12), 0, 1)
  if (s.lung <= 0) s.exhausted = true
  if (s.lung > 0.5 && !s.hold) s.exhausted = false
  const p = s.player
  const breath = s.breath,
    pulse = s.pulse
  s.breath += dt * ((s.exhausted ? 2.8 : 1.66) + p.fatigue * 1.7)
  s.pulse += dt * (s.exhausted ? 1.6 : 1.04 + s.suspicion * 0.32 + p.fatigue * 1.4)
  if (Math.floor(s.pulse) !== Math.floor(pulse)) emit(s, 'heart')
  if (Math.floor(s.breath / tau) !== Math.floor(breath / tau) && !still) emit(s, 'breathe')
  s.transition = Math.max(0, s.transition - dt * 3.4)
  s.recoil *= Math.exp(-9 * dt)
  s.shock *= Math.exp(-5 * dt)
  s.moving *= Math.exp(-5 * dt)
  const sway =
    (still ? 0.00014 : s.exhausted ? 0.00175 : 0.00085) *
    (1 + p.fatigue * 2.3 + p.speed * 0.74) *
    ({ tripod: 0.16, bipod: 0.23, barricade: 0.39, ground: 0.53 }[p.support] ??
      (p.stance === 'crouch' ? 0.77 : p.stance === 'prone' ? 0.6 : 1))
  s.ax = s.x + sway * Math.sin(s.breath * 0.71) + 0.002 * s.recoil
  s.ay = s.y + sway * (Math.cos(s.breath) + 0.21 * Math.sin(2 * tau * s.pulse)) + 0.013 * s.recoil
  if (s.bolt > 0) {
    const last = s.bolt
    s.bolt = Math.max(0, last - dt)
    if (last > 0.76 && s.bolt <= 0.76) emit(s, 'bolt')
    if (s.bolt === 0) {
      emit(s, 'dial')
      if (!s.rounds) s.rounds = 5
    }
  }
  s.glint =
    optic(s.tool) && !s.shade && Math.cos(s.ax) > 0.65
      ? w.sun * Math.max(0, Math.sin(0.33 * s.t + (s.seed % 4) + s.ax * 8))
      : 0
  if (!s.alarm && !s.outcome) alertVillage(s, -0.028 * dt)
  if (!s.outcome) updateSearch(s, dt, alertVillage, end)
  peopleStep(s, dt)
  for (let i = s.effects.length - 1; i >= 0; i--) {
    const e = s.effects[i]
    e.life += dt
    if (e.life > 1.55) s.effects.splice(i, 1)
  }
  for (let i = s.bullets.length - 1; i >= 0; i--) {
    for (let j = 0; j < 3; j++)
      if (bulletStep(s, s.bullets[i], dt / 3)) {
        s.bullets.splice(i, 1)
        break
      }
  }
}
