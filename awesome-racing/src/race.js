export const cars = [
  {
    name: 'Apex V12',
    engine: '6.5 L  /  V12',
    power: 812,
    top: 346,
    sprint: 2.7,
    paint: 0,
    wheel: 0,
    drive: 'RWD',
    launch: 11,
    redline: 8700,
    grip: 1,
    steering: 1,
    voice: 'v12',
    pitch: 2.97,
  },
  {
    name: 'Vortex R',
    engine: '4.0 L  /  TWIN TURBO',
    power: 756,
    top: 328,
    sprint: 2.5,
    paint: 1,
    wheel: 1,
    drive: 'RWD',
    launch: 11.9,
    redline: 7600,
    grip: 1,
    steering: 1,
    voice: 'turbo',
    pitch: 1.87,
  },
  {
    name: 'Strata GT',
    engine: '5.8 L  /  V8',
    power: 874,
    top: 362,
    sprint: 3.0,
    paint: 3,
    wheel: 2,
    drive: 'RWD',
    launch: 9.95,
    redline: 7000,
    grip: 0.98,
    steering: 0.93,
    voice: 'v8',
    pitch: 1.46,
  },
  {
    name: 'Ion X',
    engine: '3.0 L  /  V6 HYBRID',
    power: 708,
    top: 314,
    sprint: 2.3,
    paint: 4,
    wheel: 1,
    drive: 'AWD',
    launch: 12.95,
    redline: 8200,
    grip: 1.085,
    steering: 1.1,
    voice: 'v6',
    pitch: 2.46,
  },
]
export const paints = ['#0963ed', '#dc1630', '#dde4ed', '#ff820e', '#13c6ac', '#242838']
export const wheels = ['Split', 'Turbine', 'Track']
export const step = 1 / 120,
  edge = 6.2
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(x, b))
export const mix = (x, y, f) => x + (y - x) * f
export const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))

// Arc length, elevation, tunnel cover and weather are shared by the simulation,
// rendering, cockpit and audio for a given duel, including every replay frame.
function course(config) {
  const { turns, altitude, tubes } = config
  const tunnel = (s) => tubes.some(([a, b]) => s > a && s < b)
  const slope = (s) => altitude(s + 0.5) - altitude(s - 0.5)
  function bearing(s) {
    let h = 0
    for (const [a, b, end] of turns) {
      if (s < a) break
      if (s < b) return mix(h, end, smooth((s - a) / (b - a)))
      h = end
    }
    return h
  }
  const bend = (s) => (bearing(s + 4) - bearing(s - 4)) / 8
  function puddle(s, x) {
    if (tunnel(s)) return 0
    const wave =
      Math.sin(s * 0.051 + x * 0.34) +
      0.48 * Math.sin(s * 0.146 - x * 0.86) +
      0.21 * Math.cos(s * 0.75 + x * 2)
    return smooth((wave - 0.56) * 1.55)
  }
  function water(s, x, wet) {
    if (!wet || tunnel(s)) return 0
    return wet * (0.27 + 0.73 * puddle(s, x))
  }

  return { ...config, tunnel, slope, bearing, bend, puddle, water }
}
export const tracks = [
  course({
    name: 'Raven Pass',
    layout: 'Alpine storm',
    image: '/valley.png',
    theme: 'raven',
    length: 4800,
    tubes: [
      [780, 1010],
      [3150, 3450],
    ],
    turns: [
      [150, 410, 0.64],
      [440, 740, -0.84],
      [1030, 1220, 0.21],
      [1240, 1420, 0.95],
      [1510, 1730, -0.7],
      [1830, 2020, 0.68],
      [2070, 2240, -0.95],
      [2340, 2510, 0.44],
      [2630, 2770, -0.74],
      [2800, 3080, 0.61],
      [3490, 3730, -0.84],
      [3810, 3950, 0.64],
      [4060, 4300, -0.5],
      [4420, 4620, 0.22],
    ],
    altitude: (s) => -s * 0.051 + 3 * Math.sin(s / 130) + 1.5 * Math.sin(s / 76),
    weather(time) {
      const rain = smooth((time - 20) / 10) * (1 - 0.66 * smooth((time - 66) / 15))
      return { rain, wet: smooth((time - 20) / 22), night: smooth((time - 15) / 57) }
    },
  }),
  course({
    name: 'Ember Canyon',
    layout: 'Dry sprint',
    image: '/canyon.png',
    theme: 'canyon',
    length: 5400,
    tubes: [],
    turns: [
      [280, 680, -0.66],
      [720, 1030, 0.55],
      [1100, 1330, 0.92],
      [1520, 1860, -0.68],
      [1910, 2250, 0.76],
      [2440, 2710, -0.32],
      [3010, 3310, -1],
      [3340, 3650, 0.52],
      [3880, 4160, -0.7],
      [4260, 4510, 0.32],
      [4640, 4900, -0.82],
      [4930, 5190, -0.08],
    ],
    altitude: (s) => s * 0.008 + 8 * Math.sin(s / 206) + 3 * Math.sin(s / 84),
    weather: (t) => ({ wet: 0, rain: 0, night: 0.19 * smooth(t / 77) }),
  }),
  course({
    name: 'Glacier Run',
    layout: 'Wet descent',
    image: '/glacier.png',
    theme: 'glacier',
    length: 3800,
    tubes: [
      [490, 640],
      [1530, 1720],
      [2830, 2980],
    ],
    turns: [
      [100, 330, -0.8],
      [340, 485, 0.26],
      [650, 830, -0.92],
      [880, 1050, 0.63],
      [1090, 1280, -0.86],
      [1320, 1500, 0.46],
      [1730, 1950, 1.04],
      [1970, 2170, -0.85],
      [2240, 2410, 0.63],
      [2460, 2630, -0.71],
      [2640, 2810, 0.45],
      [3010, 3180, -0.75],
      [3230, 3420, 0.73],
      [3470, 3660, -0.32],
    ],
    altitude: (s) => -s * 0.074 + 4 * Math.sin(s / 90) - 1.8 * Math.sin(s / 62),
    weather: (t) => ({
      wet: 0.87 - 0.53 * smooth((t - 36) / 32),
      rain: 0.76 * (1 - smooth((t - 26) / 32)),
      night: 0.24 * (1 - smooth(t / 48)),
    }),
  }),
]
export const { length, bend, weather, water } = tracks[0]
function car(id, x) {
  return {
    id,
    x,
    s: 0,
    v: 0,
    vx: 0,
    steer: 0,
    brake: 0,
    gas: 0,
    gear: 1,
    rpm: 1000,
    slip: 0,
    roll: 0,
    pitch: 0,
    bounce: 0,
    wear: 0,
    heat: 0,
    damage: 0,
    dirt: 0,
    hits: [],
    wall: 0,
    spark: -2,
    impact: 0,
    dead: false,
  }
}
export function impact(c, side, strength, t) {
  if (strength < 0.8) return
  c.spark = t
  c.impact = side
  c.hits = [...c.hits.slice(-11), { side, strength, z: 1.55 * Math.sin(t * 87), time: t }]
  c.damage = clamp(c.damage + strength ** 1.35 * 0.006)
  if (strength > 17.5 || (c.damage >= 1 && strength > 10)) c.dead = true
  c.v *= clamp(1 - strength * 0.019, 0.38, 1)
}
function grip(c, wet, track) {
  let total = 0
  for (const d of [-1.36, 1.36])
    for (const dx of [-0.83, 0.83]) total += track.water(c.s + d, c.x + dx, wet)
  return (1 - total * 0.124) * (1 - 0.25 * c.wear) * (1 - 0.22 * c.damage)
}
function drive(c, input, w, t, track) {
  const spec = cars[c.id]
  let { gas = 0, brake = 0, steer = 0 } = input
  let k = track.bend(c.s),
    mu = grip(c, w.wet, track) * spec.grip,
    prev = c.v
  c.gas = gas
  c.brake = brake
  c.steer = mix(c.steer, steer, step * 8)
  const gravel = Math.abs(c.x) > 5.52
  c.dirt = clamp(c.dirt + step * c.v * (gravel ? 0.002 : 0.00006 * w.wet))
  let max = cars[c.id].top / 3.6
  let force =
    gas * spec.launch * (1 - 0.52 * c.damage) * (1 - (c.v / max) ** 1.65) * Math.min(1, mu * 1.18)
  c.v = clamp(
    c.v + step * (force - brake * 17 * mu - (gas ? 0 : 1.9) - (gravel ? 5 : 0) - c.v * 0.005),
    0,
    max,
  )
  const accel = (c.v - prev) / step
  // Road-relative bicycle approximation. Steering assistance follows broad
  // curves. Excess centripetal demand pushes either driver wide on tight bends.
  let demand = k * c.v * c.v,
    budget = mu * (21 - 6 * brake)
  let outside = clamp(demand * 0.095 + (demand - clamp(demand, -budget, budget)) * 0.66, -36, 36)
  let turn = c.steer * spec.steering * Math.min(c.v * 1.8, 24) * mu * (1 - 0.18 * brake)
  c.vx +=
    (turn - outside - c.vx * (1.92 * mu + 0.48) + c.damage * c.impact * 0.6 * clamp(c.v / 6)) * step
  c.x += c.vx * step
  c.slip = clamp((Math.abs(demand + turn * 0.55) - budget) / 18)
  c.s += (c.v * step * (1 - 0.071 * c.slip)) / clamp(1 - k * c.x, 0.84, 1.16)
  c.wear = clamp(c.wear + step * c.v * (0.000043 + 0.00027 * c.slip + 0.00009 * brake))
  c.heat = clamp(c.heat + (brake * c.v * 0.013 - c.heat * 0.23) * step)
  c.roll = mix(c.roll, clamp((demand + turn) * 0.0027, -0.085, 0.085), step * 6)
  c.pitch = mix(c.pitch, accel * 0.003, step * 7)
  c.bounce = mix(c.bounce, (Math.sin(c.s * 1.9) * (gravel ? 0.035 : 0.004) * c.v) / 65, step * 18)
  const gears = [0, 23, 37, 51, 65, 79, 92, 108]
  if (c.v > gears[c.gear] && c.gear < 7) c.gear++
  if (c.v < gears[c.gear - 1] - 3 && c.gear > 1) c.gear--
  c.rpm = mix(c.rpm, Math.max(950 + gas * 900, (spec.redline * c.v) / gears[c.gear]), step * 12)
  if (Math.abs(c.x) > edge) {
    let sign = Math.sign(c.x)
    if (c.wall !== sign) impact(c, sign, Math.max(1.1, Math.abs(c.vx) + 0.047 * c.v), t)
    c.x = edge * sign
    c.vx = -sign * 0.55
    c.v *= 1 - 0.6 * step
    c.wall = sign
  } else if (Math.abs(c.x) < edge - 0.36) c.wall = 0
}
export function rival(c, other, w, t, track = tracks[0]) {
  const { bend, water, puddle } = track
  const gap = other.s - c.s,
    curve = bend(c.s + 48)
  let limit = 68 + clamp(gap * 0.12, -12, 11) - w.rain * 6
  const mistake = Math.sin(t * 1.41) > 0.88
  for (let d = 0; d < 210; d += 12) {
    let k = Math.abs(bend(c.s + d))
    if (k < 0.001) continue
    let mu = 1 - water(c.s + d, c.x, w.wet) * 0.48
    let safe = Math.sqrt((22 * mu) / k) + (mistake ? 7 : 0) + clamp(gap * 0.085, -6, 5)
    limit = Math.min(limit, Math.sqrt(safe * safe + 2 * 11 * mu * d))
  }
  let lane = clamp(curve * 290, -3.7, 3.7)
  if (w.wet > 0.3 && puddle(c.s + 32, lane) > 0.65) lane *= -0.65
  if (gap > -24 && gap < -5) lane = clamp(other.x, -3, 3)
  if (gap >= -5 && gap < 34) lane = other.x < 0 ? 2.9 : -2.9
  if (Math.abs(gap) < 6) lane = c.x < other.x ? -3.25 : 3.25
  const steer = clamp((lane - c.x) * 0.34 - c.vx * 0.15 + bend(c.s) * c.v * c.v * 0.008, -1, 1)
  return { gas: clamp((limit - c.v) * 0.35 + 0.32), brake: clamp((c.v - limit) * 0.23), steer }
}
export class Duel {
  constructor(id = 0, track = tracks[0]) {
    this.track = track
    this.time = -3
    this.a = car(id, -2.1)
    this.b = car(id ^ 1, 2.1)
    this.contact = false
    this.frames = []
    this.winner = null
    this.tick = 0
  }
  snapshot() {
    // Hit lists are immutable, so adjacent frames can safely share them.
    return {
      t: this.time,
      a: { ...this.a },
      b: { ...this.b },
      track: this.track,
      w: this.track.weather(this.time),
    }
  }
  advance(input) {
    if (this.winner !== null) return
    this.time = ++this.tick * step - 3
    const { a, b, time: t } = this
    if (t < 0) {
      a.rpm = 1000 + (input.gas || 0) * 4700
      b.rpm = 2400 + 900 * Math.sin(t * 12)
      return
    }
    const { track } = this
    const { length } = track
    const w = track.weather(t)
    const pa = a.s,
      pb = b.s
    drive(b, rival(b, a, w, t, track), w, t, track)
    drive(a, input, w, t, track)
    let dx = b.x - a.x,
      dz = b.s - a.s
    if (Math.abs(dx) < 2.03 && Math.abs(dz) < 4.55) {
      const side = Math.sign(dx) || 1,
        front = Math.sign(dz) || 1
      const parallel = 2.03 - Math.abs(dx) < 4.55 - Math.abs(dz)
      const speed = parallel ? Math.abs(b.vx - a.vx) : Math.abs(b.v - a.v)
      if (!this.contact) {
        const force = Math.max(1, speed * (parallel ? 0.65 : 0.32))
        impact(a, side, force, t)
        impact(b, -side, force, t)
      }
      this.contact = true
      if (parallel) {
        const mid = clamp((a.x + b.x) / 2, -edge + 1.02, edge - 1.02)
        a.x = mid - side * 1.02
        b.x = mid + side * 1.02
        const v = (a.vx + b.vx) / 2
        a.vx = v - side * 1.25
        b.vx = v + side * 1.25
      } else {
        const v = (a.v + b.v) / 2
        a.v = Math.max(0, v - front * 1.1)
        b.v = Math.max(0, v + front * 1.1)
        a.s = b.s - front * 4.56
      }
    } else if (Math.abs(dx) > 2.36 || Math.abs(dz) > 5.1) this.contact = false
    if (a.dead || b.dead) this.winner = a.dead ? (b.dead ? 'draw' : 'rival') : 'player'
    else if (Math.max(a.s, b.s) >= length) {
      const crossing = (pre, post) => (post < length ? Infinity : (length - pre) / (post - pre))
      this.winner = crossing(pa, a.s) <= crossing(pb, b.s) ? 'player' : 'rival'
    }
    if (this.tick % 4 === 0 || this.winner !== null) this.frames.push(this.snapshot())
  }
  replay(t) {
    if (!this.frames.length) return this.snapshot()
    if (t >= this.frames.at(-1).t) return this.frames.at(-1)
    const i = clamp(Math.floor(t * 30 + 1e-8), 0, this.frames.length - 1)
    const f = this.frames[i],
      g = this.frames[i + 1]
    if (!g) return f
    const lerpCar = (a, b) => {
      let c = { ...a }
      for (const key of ['x', 's', 'v', 'vx', 'steer', 'pitch', 'roll', 'rpm', 'bounce'])
        c[key] = mix(a[key], b[key], clamp((t - f.t) / (g.t - f.t)))
      return c
    }
    return { t, a: lerpCar(f.a, g.a), b: lerpCar(f.b, g.b), track: this.track, w: this.track.weather(t) }
  }
}
