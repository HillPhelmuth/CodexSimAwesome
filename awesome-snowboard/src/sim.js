import {
  boards,
  drops,
  clamp,
  mix,
  height,
  nearby,
  normal,
  rails,
  slabs,
  lifts,
  seatAt,
  chair,
  surface,
  piste,
  END,
  WIDTH,
} from './mountain.js'
export const SIM_VERSION = 2
export const DT = 1 / 90
const tau = Math.PI * 2
export const keyAt = (x, s) => Math.round(s * 2) * 4096 + Math.round(x * 2) + 2048
export const coords = (k) => [((k % 4096) - 2048) / 2, Math.floor(k / 4096) / 2]
export const forecast = (t) => [0, 0, 1, 2, 0, 1][Math.floor(t / 180) % 6]
function accumulation(t) {
  const cycles = Math.floor(t / 1080)
  return cycles * 1.6 + clamp(((t % 1080) - 540) / 180) * 1.6
}
// Each cell records the amount of accumulated snowfall at which its trench fills.
export class Snow {
  constructor(data = {}) {
    this.epoch = data.epoch ?? data.time ?? 0
    this.cells = new Map(data.cells)
    this.mode = data.mode ?? -1
    this.time = data.time ?? 0
    this.cover = data.cover ?? 0
    this.groom = data.groom ?? 0
    this.rev = 0
    this.changes = []
  }
  get sky() {
    return this.mode < 0 ? forecast(this.time - this.epoch) : this.mode
  }
  advance(now) {
    if (now <= this.time) return
    const before = this.cover
    this.cover +=
      this.mode === -1
        ? accumulation(now - this.epoch) - accumulation(this.time - this.epoch)
        : this.mode === 2
          ? (now - this.time) / 110
          : 0
    if (Math.floor((this.time - this.epoch) / 1800) !== Math.floor((now - this.epoch) / 1800))
      this.groomAt(now - ((now - this.epoch) % 1800))
    this.time = now
    if (Math.floor(before * 32) !== Math.floor(this.cover * 32)) this.rev++
  }
  pack(x, s) {
    const k = keyAt(x, s)
    return clamp((this.cells.get(k) || 0) - this.cover)
  }
  stamp(x, s, power) {
    const k = keyAt(x, s),
      amount = this.cover + clamp(power + this.pack(x, s) * 0.36)
    if (this.cells.get(k) >= amount) return
    this.cells.set(k, amount)
    this.changes.push([k, amount])
    this.rev++
  }
  groomAt(t) {
    this.groom = t
    for (const k of this.cells.keys()) {
      const [x, s] = coords(k)
      if (piste(x, s)) this.cells.delete(k)
    }
    this.rev++
  }
  apply(cells) {
    for (const [k, d] of cells) this.cells.set(k, d)
    if (cells.length) this.rev++
  }
  meta() {
    return { time: this.time, epoch: this.epoch, mode: this.mode, cover: this.cover, groom: this.groom }
  }
  save() {
    const cells = []
    for (const entry of this.cells) if (entry[1] > this.cover) cells.push(entry)
    return { ...this.meta(), cells }
  }
}
export function player(drop = 0, board = 0, wear = 0) {
  const { x, s, heli } = drops[drop]
  return {
    drop,
    board,
    x,
    s,
    y: height(x, s) + (heli ? 7 : 0),
    speed: heli ? 7 : 5,
    dir: 0,
    edge: 0,
    lean: 0,
    weight: 0,
    pitch: -0.3,
    rot: 0,
    spin: 0,
    roll: 0,
    charge: 0,
    vy: 0,
    air: !!heli,
    hang: 0,
    fall: 0,
    duration: 0,
    vx: 0,
    vs: 0,
    side: 0,
    hit: 0,
    twist: 0,
    load: 0,
    flex: 0,
    flexRate: 0,
    shoulders: 0,
    reach: 0,
    trick: '',
    ride: 0,
    seat: 0,
    rail: -1,
    grind: 0,
    winch: 0,
    wear,
    frost: 0,
    impact: 0,
    kind: surface(x, s),
    pack: 0,
    sink: 0,
    age: 0,
    result: '',
    notice: 0,
    done: false,
    cloth: 0,
    flutter: 0,
    lastKey: -1,
    balance: 0,
    switched: false,
    grab: false,
    grabbing: false,
    brake: 0,
  }
}
export function note(p, label) {
  p.notice = 1.65
  p.result = label
}
// Horizontal impact response in the mountain frame. Keep tangential
// momentum, dissipate most of the normal component and deflect off the trunk.
function radius(o) {
  switch (o.kind) {
    case 'pine':
      return 0.53
    case 'rock':
      return 0.83 * o.size
    case 'house':
      return 0.65 * o.size
    case 'tower':
      return 0.51
    default:
      return 0
  }
}
function contact(p, o) {
  const r = radius(o)
  if (!r || p.y > o.y + (o.kind === 'rock' ? o.size * 0.72 : o.size + 2)) return
  const dx = p.x - o.x - (o.kind === 'tower' ? 2.4 : 0),
    ds = p.s - o.s
  if (Math.abs(dx) >= r || Math.abs(ds) >= r) return
  const d = Math.hypot(dx, ds)
  if (d < r) return { nx: d ? dx / d : 0, ns: d ? ds / d : -1, depth: r - d }
}
function wipe(p, msg, obstacle) {
  if (p.fall) return
  const x = Math.sin(p.dir),
    s = Math.cos(p.dir)
  const { nx, ns, depth } = obstacle || { nx: 0, ns: 0, depth: 0 }
  const into = Math.max(0, -x * nx - s * ns)
  const side = nx * s - ns * x
  p.side = Math.sign(side || p.spin || p.edge || p.balance || 1)
  p.hit = clamp((p.speed * (0.48 + 0.52 * into) + Math.max(0, -p.vy - 7) * 0.4) / 22)
  const angle = p.rot - p.brake * 1.07
  p.twist = Math.atan2(Math.sin(angle), Math.cos(angle))
  // A square impact glances to the outside shoulder, even on a centre hit.
  const kick = p.side * into * into * 0.23
  p.vx = p.speed * (0.68 * x + 0.82 * into * nx + kick * s)
  p.vs = p.speed * (0.68 * s + 0.82 * into * ns - kick * x)
  p.x += depth * nx
  p.s += depth * ns
  p.speed = Math.hypot(p.vx, p.vs)
  p.fall = p.duration = 1.16 + 0.87 * p.hit + 0.034 * p.speed
  p.wear = clamp(p.wear + 0.025)
  p.dropToSnow = p.air || p.rail >= 0
  p.rail = -1
  p.air = false
  p.rot = 0
  p.roll = 0
  p.spin = 0
  p.impact = 1
  p.grab = false
  p.grabbing = false
  p.grind = 0
  p.charge = p.winch = 0
  p.vy = Math.min(0, p.vy)
  p.sink = 0
  p.notice = p.duration
  p.result = msg
}
function slide(p, world) {
  const n = normal(p.x, p.s)
  const dt = DT,
    stand = clamp(1 - p.fall / 0.68)
  p.fall = Math.max(0, p.fall - dt)
  p.kind = surface(p.x, p.s)
  const gravity = 9.81 / (1 + n.dx * n.dx + n.ds * n.ds)
  const friction = [4.1, 1.8, 5.6, 7.1][p.kind] + p.speed * 0.24
  // Dig the edge back into the slope while getting the feet under the hips.
  const drag = Math.max(0, 1 - dt * (friction / Math.max(p.speed, 0.01) + stand * 6))
  p.vx = (p.vx - gravity * n.dx * dt) * drag
  p.vs = (p.vs - gravity * n.ds * dt) * drag
  p.x = clamp(p.x + dt * p.vx, -WIDTH, WIDTH)
  p.s = clamp(p.s + dt * p.vs, 0, END)
  nearby(p.s, 8, 8, (o) => {
    const c = contact(p, o)
    if (!c) return
    const { nx, ns, depth } = c
    const closing = Math.min(0, p.vx * nx + p.vs * ns)
    p.vx -= nx * closing * 1.1
    p.vs -= ns * closing * 1.1
    p.x += nx * (depth + 0.005)
    p.s += ns * (depth + 0.005)
  })
  p.speed = Math.hypot(p.vx, p.vs)
  p.vy -= 9.81 * dt
  const floor = height(p.x, p.s)
  p.y = p.dropToSnow ? Math.max(floor, p.y + dt * p.vy) : floor
  if (p.y === floor) {
    p.dropToSnow = false
    p.vy = n.dx * p.vx + n.ds * p.vs
    const key = keyAt(p.x, p.s)
    if (key !== p.lastKey && p.speed > 0.4) {
      world.stamp(p.x, p.s, 0.55)
      p.lastKey = key
    }
  }
  p.edge *= 0.955
  p.brake *= 0.94
  p.balance *= 0.93
  p.lean *= 0.96
  p.weight *= 0.96
  p.dir = mix(p.dir, clamp(Math.atan2(p.vx, Math.max(1, p.vs)) * 0.56 + p.side * 0.41, -1, 1), 0.018)
  p.pitch = Math.atan(n.ds * Math.cos(p.dir) + n.dx * Math.sin(p.dir))
  p.pack = world.pack(p.x, p.s)
  if (!p.fall) p.balance = 0
}
export function slideAt(event, t) {
  const a = t - event.t
  return {
    ...event,
    s: event.start + Math.max(0, a) * Math.min(24, 7 + a * 1.4),
    r: 23 + Math.min(65, a * 4),
    active: a >= 0 && a < 18,
  }
}
export function landing(p, assist) {
  const mismatch = Math.abs(Math.sin(p.rot))
  const impact = Math.max(0, -p.vy + p.speed * p.pitch)
  const skew = Math.abs(p.balance - p.lean * 0.45)
  return mismatch > (assist ? 0.82 : 0.54) ||
    skew > (assist ? 1.1 : 0.85) ||
    impact > 17 + 2 * p.charge + (p.kind === 3 ? 3 : 0)
    ? 'fall'
    : mismatch > 0.26 || skew > 0.45 || impact > 13
      ? 'skid'
      : 'clean'
}
export function sanitize(u = {}) {
  const analog = (k) => clamp(Number(u[k]) || 0, -1, 1)
  return {
    turn: analog('turn'),
    body: analog('body'),
    weight: analog('weight'),
    brake: !!u.brake,
    pop: !!u.pop,
    grab: !!u.grab,
    act: !!u.act,
    assist: u.assist !== false,
  }
}
// Sample motion here, at 90 Hz. Replays, remote riders and the live
// camera all see the same load transfer regardless of render frame rate.
export function step(p, u, world, t, events, canTrigger = true) {
  const dir = p.dir
  const airborne = p.air
  advanceRider(p, u, world, t, events, canTrigger)
  const riding = !p.air && !p.fall && !p.ride && p.rail < 0
  const turnG = ((p.dir - dir) * p.speed) / (DT * 9.81)
  const load = riding ? clamp(0.55 * turnG + 0.37 * p.edge, -1, 1) : 0
  p.load = mix(p.load, load, 0.095)
  p.shoulders = mix(p.shoulders, 0.58 * p.load + 0.42 * p.lean, 0.047)
  p.reach = mix(p.reach, p.air && p.grab ? 1 : 0, p.air ? 0.17 : 0.31)
  let target = 0
  if (riding) {
    const span = 1.65,
      x = span * Math.sin(p.dir),
      s = span * Math.cos(p.dir)
    // Curvature along travel times velocity squared gives normal acceleration.
    const curvature =
      (height(p.x + x, p.s + s) + height(p.x - x, p.s - s) - 2 * height(p.x, p.s)) / (span * span)
    target = clamp((curvature * p.speed * p.speed) / 6, -0.5, 0.94) + 0.36 * Math.abs(load)
  }
  if (airborne && !p.air && !p.fall) p.flexRate += Math.min(15, 5 + 9 * p.hang)
  p.flexRate += DT * (225 * (target - p.flex) - 20 * p.flexRate)
  p.flex = clamp(p.flex + p.flexRate * DT, -0.55, 1.25)
}
function advanceRider(p, u, world, t, events, canTrigger) {
  const dt = DT
  const b = boards[p.board]
  p.age += dt
  // A damped hem under crosswind and the rider's relative air speed.
  const pressure = clamp((p.speed + 6 + (world.sky === 2 ? 16 : 0)) / 38)
  const force = pressure * (0.46 * Math.sin(14 * p.age) + 0.31 * Math.sin(p.age * 23) + 0.53 * p.edge)
  p.flutter += dt * (264 * (force - p.cloth) - 12 * p.flutter)
  p.cloth += dt * p.flutter
  p.notice = Math.max(0, p.notice - dt)
  p.impact *= 0.93
  p.frost = clamp(p.frost + dt * (world.sky === 2 ? 0.038 : world.sky === 0 ? -0.009 : 0.001))
  if (p.ride) {
    const lift = lifts[p.ride - 1],
      c = chair(lift, t, p.seat)
    if (u.act || c.s <= lift.top + 1 || c.s > p.s + 4) {
      u = { ...u, act: false }
      p.ride = 0
      p.x = 15
      p.air = true
      p.speed = 5
      p.vy = 0
      p.hang = 0
      p.done = false
      note(p, 'Lift exit')
    } else {
      p.s = c.s
      p.x = c.x
      p.y = c.y - 0.76
      p.pitch = 0
      return
    }
  }
  if (u.act && !p.fall && !p.air) {
    const i = lifts.findIndex((l) => Math.abs(l.bottom - p.s) < 45 && Math.abs(l.x - p.x) < 75)
    if (i >= 0) {
      const lift = lifts[i]
      p.done = false
      p.ride = i + 1
      p.seat = seatAt(lift, t, lift.bottom - 17)
      p.dir = 0
      p.edge = 0
      p.lean = 0
      p.speed = 0
      p.s = lift.bottom
      p.rail = -1
      note(p, 'Chairlift')
      return
    }
    if (p.s >= 3980 && p.s < 4450) {
      p.anchor = Math.min(4588, p.s + 55)
      p.winch = 2
      note(p, 'Winch attached')
    } else note(p, 'Move closer to a lift')
  }
  if (p.done) return
  if (p.fall > 0) return slide(p, world)
  const { x, s } = p,
    m = surface(x, s),
    n = normal(x, s),
    ground = height(x, s)
  p.kind = m
  p.pack = world.pack(x + Math.sin(p.dir) * 0.55, s + Math.cos(p.dir) * 0.55)
  p.edge = mix(p.edge, u.turn, 0.088)
  p.lean = mix(p.lean, u.body, 0.09)
  p.weight = mix(p.weight, u.weight, 0.07)
  p.brake = mix(p.brake, u.brake ? 1 : 0, 0.1)
  const old = p.charge
  p.charge = u.pop ? clamp(old + dt * 2.05) : 0
  const pop = !u.pop && old > 0.07
  const wasAir = p.air
  if (!p.air && p.rail < 0) {
    const grip = [1, 0.36, 0.83, 0.7][m] * b.edge * (1 + 0.25 * p.weight)
    const angle = p.edge * 0.86 + p.lean * 0.42
    const target = clamp(angle, -1, 1) * 1.37
    p.dir = mix(p.dir, target, clamp(dt * (1.9 + grip) * grip))
    p.dir = clamp(p.dir - dt * n.dx * 0.11, -1.46, 1.46)
    const grade = -n.ds * Math.cos(p.dir) - n.dx * Math.sin(p.dir)
    const drag = [0.21, 0.05, 1.12, (1.96 * (1 - p.pack * 0.74)) / b.float][m]
    const wrong = Math.abs(p.lean - p.edge * 0.64)
    const pushing = p.weight > 0.25 ? p.weight * 0.84 : 0
    const friction =
      (m === 3 ? 0.009 : 0.0055) * p.speed ** 2 +
      drag +
      Math.abs(angle) * (0.46 + wrong * 1.8) +
      p.brake * (m === 1 ? 5.7 : 11)
    p.speed = clamp(
      p.speed + dt * (9.81 * grade + pushing - friction + (p.winch > 0 ? 15 : 0)),
      u.brake ? 0 : Math.min(p.speed + dt * 2, Math.max(1.9, 4 * Math.cos(p.dir))),
      37,
    )
    if (!u.assist && wrong > 1.44 && p.speed > 12) {
      wipe(p, 'Caught edge')
      return
    }
    p.sink = mix(
      p.sink,
      m === 3
        ? (1 - p.pack) * clamp((0.92 - p.speed * 0.047 + p.weight * 0.2) / b.float, 0.14, 0.76)
        : 0,
      0.085,
    )
    p.pitch = Math.atan(-grade)
    p.y = ground - p.sink - p.pack * (m === 3 ? 0.21 : 0.047)
    p.vy = -grade * p.speed
  }
  if (!p.air && pop) {
    p.vy = p.speed * Math.tan(p.pitch) + 2.2 + old * 3.1 * b.flex
    p.air = true
    p.rail = -1
    p.hang = 0
    p.spin = u.turn * 2.6 + u.body * 1.6
    p.sink = 0
    p.y = Math.max(p.y, ground)
    note(p, 'Ollie')
  }
  p.winch = p.s >= p.anchor - 1 ? 0 : Math.max(0, p.winch - dt)
  p.s += Math.cos(p.dir) * p.speed * dt
  p.x += Math.sin(p.dir) * p.speed * dt
  if (Math.abs(p.x) > WIDTH) {
    p.x = clamp(p.x, -WIDTH, WIDTH)
    p.dir *= -0.6
    note(p, 'Ridge boundary')
  }
  const floor = height(p.x, p.s)
  if (!p.air && p.rail < 0 && p.y + p.sink + p.vy * dt - floor > 0.014 && p.speed > 6) {
    p.air = true
    p.hang = 0
    p.sink = 0
    p.y = ground
    p.spin = 0
  }
  if (p.rail < 0 && p.fall <= 0) {
    const index = rails.findIndex(
      ([rx, rs]) =>
        Math.abs(rx - p.x) < (u.assist ? 1.15 : 0.63) &&
        p.s >= rs &&
        p.s < rs + 3 &&
        p.y - floor < 1.08 &&
        p.vy <= 1,
    )
    if (index !== -1 && p.speed > 2) {
      p.grab = false
      p.rail = index
      p.impact = 1
      p.grind = 0
      p.air = false
      p.dir = 0
      p.spin = 0
      p.rot = 0
      p.roll = 0
      p.balance = 0
      note(p, 'Rail lock')
    }
  }
  if (p.rail >= 0) {
    const [rx, rs, len] = rails[p.rail]
    p.grind += p.speed * dt
    p.x = rx
    p.y = height(rx, p.s) + 0.76
    p.pitch = Math.atan(n.ds)
    p.wear = clamp(p.wear + dt * 0.026)
    p.speed = clamp(p.speed + dt * 1, 6, 30)
    p.balance += dt * (p.lean * 1.5 + p.edge + Math.sin(p.grind * 0.7) * 0.29 + p.balance * 0.42)
    if (Math.abs(p.balance) > 1) {
      wipe(p, 'Rail slip')
      return
    }
    if (p.s >= rs + len) {
      p.air = true
      p.vy = p.speed * n.ds + 1
      p.rail = -1
      p.hang = 0
    }
  } else if (p.air) {
    p.hang += dt
    p.y += p.vy * dt - 4.905 * dt ** 2
    p.vy -= 9.81 * dt
    if (u.grab && !p.grab)
      p.trick = u.weight > 0.45 ? 'Nose grab' : u.weight < -0.45 ? 'Tail grab' : 'Indy'
    p.grab = u.grab
    p.grabbing ||= p.grab
    p.spin = clamp(p.spin + (p.edge * 6 + p.lean * 3) * dt, -8, 8)
    if (Math.abs(u.turn) < 0.1) p.spin *= 0.972
    p.rot += dt * p.spin * (u.grab ? 1.3 : 1)
    p.roll = p.lean * 0.65
    p.balance = mix(p.balance, p.lean + 0.25 * p.edge, 0.06)
    p.pitch = mix(p.pitch, Math.atan(n.ds) - 0.38 * p.weight, 0.045)
    if (p.y <= floor && p.vy < 0) {
      const state = landing(p, u.assist),
        half = Math.round(p.rot / (tau / 2))
      p.y = floor
      p.air = false
      p.grab = false
      p.roll = 0
      p.impact = 1
      if (state === 'fall') {
        wipe(p, 'Edge catch')
        p.grabbing = false
        return
      }
      if (Math.abs(half) % 2) p.switched = !p.switched
      if (state === 'skid') {
        p.speed *= 0.68
        note(p, 'Skidded landing')
      } else if (p.hang > 0.24) {
        const trick = [
          p.grind > 0 ? Math.round(p.grind) + ' m grind' : '',
          half ? Math.abs(half) * 180 + '°' : '',
          p.grabbing ? p.trick : '',
          'Stomped',
        ]
          .filter(Boolean)
          .join('  /  ')
        note(p, trick)
        p.speed *= 0.98
      }
      p.grind = 0
      p.rot = 0
      p.spin = 0
      p.vy = 0
      p.grabbing = false
      p.balance = 0
    }
  } else {
    p.y = floor - p.sink - p.pack * (m === 3 ? 0.21 : 0.047)
    const key = keyAt(p.x, p.s)
    if (key !== p.lastKey && p.speed > 0.7) {
      world.stamp(p.x, p.s, (m === 3 ? 0.79 : m === 1 ? 0.17 : 0.4) + 0.18 * Math.abs(p.edge))
      p.lastKey = key
      p.wear = clamp(p.wear + (m === 1 ? 0.000074 : 0.000006))
    }
  }
  if (p.rail < 0 && !p.fall && (!p.air || wasAir)) {
    nearby(p.s, 7, 7, (o) => {
      if (p.fall) return
      const c = contact(p, o)
      if (!c) return
      if (p.speed < 3.6 && !p.air) {
        // At walking speed, brace against the obstacle and sideslip out.
        const side = Math.sign(c.nx || p.side || p.edge || 1)
        p.x += c.nx * c.depth - side * c.ns * p.speed * dt * 0.68
        p.s += c.ns * c.depth
        p.dir = mix(p.dir, side * 1.14, 0.22)
        p.y = height(p.x, p.s) - p.sink
      } else wipe(p, o.kind === 'pine' ? 'Tree hit' : 'Impact', c)
    })
  }
  if (canTrigger)
    for (const [sx, ss] of slabs) {
      if (
        Math.abs(p.x - sx) < 36 &&
        p.s >= ss &&
        p.s < ss + 4 &&
        !events.some((e) => e.start === ss - 27 && t - e.t < 35)
      ) {
        events.push({ x: sx, start: ss - 27, t })
        note(p, 'Avalanche! Cut right')
      }
    }
  for (const e of events) {
    const a = slideAt(e, t)
    if (a.active && Math.abs(p.x - a.x) < a.r && Math.abs(p.s - a.s) < 8 && !p.air) wipe(p, 'Buried')
  }
  if (p.s >= END) {
    p.done = true
    p.s = END
    p.y = height(p.x, END)
    p.speed = 0
    p.air = false
    note(p, 'Base station')
  }
}
