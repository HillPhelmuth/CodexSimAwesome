import { V, clamp, relative, pose, punches, blendPose } from './pose.js'
import { countRoute, retreat, rise, prepareRestart, approach } from './count.js'
import { Fall } from './fall.js'
import { decide } from './tactics.js'
import { levels } from './difficulty.js'
import { advanceAttack, reactionState, recover, react } from './exchange.js'

export const dt = 1 / 120
const stats = () => ({ thrown: 0, landed: 0, body: 0, damage: 0, downs: 0, blocked: 0 })
const eye = () => ({ bruise: 0, swelling: 0, cut: 0, flow: 0 })
function fighter(id) {
  return {
    id,
    pos: V((id ? 1 : -1) * 0.63, 0, 0),
    yaw: id ? -Math.PI / 2 : Math.PI / 2,
    velocity: V(),
    speed: 0,
    feet: [],
    range: 1.18,
    lean: 0,
    drive: 0,
    feint: 0,
    feintTime: 0,
    guard: 0,
    low: 0,
    slip: 0,
    stun: 0,
    stamina: 100,
    capacity: 100,
    health: 100,
    shock: 0,
    fatigue: 0,
    ...reactionState(),
    eyes: [eye(), eye()],
    stats: stats(),
    round: stats(),
    hitAge: 5,
    lastHit: 0,
    slipTime: 0,
    attack: null,
    queue: [],
    forward: 0,
    strafe: 0,
  }
}
function count(f, key, value = 1) {
  f.stats[key] += value
  f.round[key] += value
}
export function sweep(a, b, c, r) {
  const d = b.clone().sub(a)
  const k = clamp(c.clone().sub(a).dot(d) / (d.lengthSq() || 1))
  const point = a.clone().addScaledVector(d, k)
  return point.distanceToSquared(c) <= r * r ? point : null
}
export function chooseCare(f) {
  const bleed = Math.max(...f.eyes.map((e) => e.flow)),
    swelling = Math.max(...f.eyes.map((e) => e.swelling))
  return bleed > 0.23 && bleed >= swelling * 0.7 ? 'Bleeding' : swelling > 0.2 ? 'Swelling' : 'Recovery'
}
export function treat(f, choice) {
  for (const e of f.eyes) {
    e.flow *= choice === 'Bleeding' ? 0.09 : 0.72
    e.swelling *= choice === 'Swelling' ? 0.48 : 0.92
  }
  f.capacity = Math.min(100, f.capacity + (choice === 'Recovery' ? 10 : 3))
  f.stamina = Math.min(f.capacity, f.stamina + (choice === 'Recovery' ? 52 : 27))
  f.health = Math.min(100, f.health + (choice === 'Recovery' ? 10 : 5))
  f.shock *= 0.15
}
export function score(a, b) {
  const value = (s) => s.damage + 0.88 * s.landed + 0.15 * s.blocked + 28 * s.downs
  const delta = value(a) - value(b)
  const d = a.downs - b.downs
  return Math.abs(delta) < 0.5
    ? [10, 10]
    : delta > 0
      ? [10, Math.max(7, 9 - Math.max(0, d))]
      : [Math.max(7, 9 + Math.min(0, d)), 10]
}
export class Bout {
  constructor({ player = 0, difficulty = 0, seed = 1003 } = {}) {
    this.player = player
    this.cpu = 1 - player
    this.difficulty = levels[difficulty] ? difficulty : 0
    this.seed = seed
    this.time = 0
    this.round = 1
    this.remaining = 90
    this.cards = []
    this.events = []
    this.energy = 0.16
    this.f = [fighter(0), fighter(1)]
    this.ai = {}
    this.history = []
    this.tick = 0
    this.transition('walk')
    this.resetRing()
  }
  get tuning() {
    return levels[this.difficulty]
  }
  setDifficulty(index) {
    if (!levels[index] || this.difficulty === index) return
    this.difficulty = index
    this.resetAI()
    this.f[this.cpu].queue.length = 0
  }
  resetAI() {
    Object.assign(this.ai, {
      think: 0.36,
      intent: {},
      retreat: 0,
      readyAt: this.time + this.tuning.opening,
      pattern: [],
      plan: null,
      changeAt: 0,
      defense: null,
      pending: null,
      seen: null,
      enter: false,
      counterUntil: 0,
      commitUntil: 0,
      fakeAt: this.time + 1,
    })
  }
  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  emit(type, data = {}) {
    this.events.push({ type, ...data })
  }
  transition(phase) {
    this.phase = phase
    this.elapsed = 0
    this.emit('phase', { phase })
  }
  resetRing() {
    for (const f of this.f) {
      f.pos.set(f.id ? 0.59 : -0.59, 0, 0)
      f.yaw = f.id ? -Math.PI / 2 : Math.PI / 2
      f.feet = []
      f.scuff = null
      Object.assign(f, reactionState())
      f.velocity.set(0, 0, 0)
      Object.assign(f, {
        guard: 0,
        low: 0,
        speed: 0,
        range: 1.18,
        lean: 0,
        drive: 0,
        feint: 0,
        feintTime: 0,
        attack: null,
        slip: 0,
        slipTime: 0,
        stun: 0,
        queue: [],
        guarding: false,
        forward: 0,
        strafe: 0,
      })
      f.pose = pose(f, this.time)
    }
    this.resetAI()
  }
  bell() {
    this.resetRing()
    this.history = []
    this.transition('fight')
    this.emit('bell')
  }
  skip() {
    if (this.phase === 'walk') this.bell()
    else if (this.phase === 'corner') this.nextRound()
    else if (this.phase === 'replay') this.transition('result')
  }
  care(choice) {
    if (this.phase !== 'corner' || this.choice) return
    this.choice = choice
    this.careTime = this.elapsed
    this.emit('choice')
  }
  applyCare() {
    if (this.treated) return
    if (!this.choice) this.care(chooseCare(this.f[this.player]))
    this.treated = true
    for (const f of this.f) treat(f, f.id === this.player ? this.choice : chooseCare(f))
  }
  nextRound() {
    this.applyCare()
    this.round++
    this.remaining = 90
    for (const f of this.f) f.round = stats()
    this.bell()
  }
  endRound() {
    const [a, b] = this.f
    this.cards.push(score(a.round, b.round))
    this.emit('bell')
    if (this.round === 3) {
      const d = this.cards.reduce((n, c) => n + c[0] - c[1], 0)
      this.winner = d === 0 ? -1 : d > 0 ? 0 : 1
      this.method = d === 0 ? 'Draw' : 'Decision'
      this.transition('result')
    } else {
      this.resetRing()
      this.choice = null
      this.treated = false
      this.transition('corner')
      for (const f of this.f) {
        f.pos.set(f.id ? 2.46 : -2.46, 0, f.id ? 2.46 : -2.46)
        f.yaw = f.id ? -2.356 : 0.785
        f.pose = pose(f, this.time, 'sit')
      }
    }
  }
  think() {
    return decide(this, dt)
  }
  control(f, i) {
    const free = f.stun <= 0
    const human = f.id === this.player
    const started = advanceAttack(f, i, this.time, dt, human ? 1 : this.tuning.pace, free)
    if (started) {
      count(f, 'thrown')
      if (human) {
        this.ai.pattern.push(started.kind)
        if (this.ai.pattern.length > 5) this.ai.pattern.shift()
      }
      this.emit('swing', { id: f.id, kind: started.kind })
    }
    if (i.slip && f.slipTime <= 0 && free && !f.attack && f.stamina > 5) {
      f.rolling = !!i.guard
      f.slipTime = f.rolling ? 0.46 : 0.386
      f.slipSide = i.slip
      f.stamina -= 3
    }
    if (i.feint && free && !f.attack && f.guard < 0.1 && !f.slipTime && !f.feintTime) f.feintTime = 0.31
    f.load += ((free && !f.attack ? i.load || 0 : 0) - f.load) * 0.18
    f.feintTime = Math.max(0, f.feintTime - dt)
    if (f.attack || i.guard || i.slip) f.feintTime = 0
    const fake = Math.sin(Math.PI * clamp(f.feintTime / 0.31)) ** 2
    f.feint += (fake - f.feint) * 0.37
    f.slipTime = Math.max(0, f.slipTime - dt)
    const arc = f.rolling && f.slipTime ? 1 - f.slipTime / 0.46 : 0
    f.roll = Math.sin(Math.PI * arc) ** 2
    f.weave = arc ? -f.slipSide * Math.sin(Math.PI * 2 * arc) : 0
    f.pull += ((i.guard && i.forward < -0.45 && !f.attack && !i.body && free ? 1 : 0) - f.pull) * 0.124
    const shift = clamp(Math.min((0.386 - f.slipTime) / 0.103, f.slipTime / 0.207))
    f.slip = f.slipTime && !f.rolling ? f.slipSide * Math.sin((shift * Math.PI) / 2) : 0
    f.guard += ((free && i.guard && !f.attack ? 1 : 0) - f.guard) * 0.21
    f.low += ((i.guard && i.body && !f.attack ? 1 : 0) - f.low) * 0.18
    f.stun = Math.max(0, f.stun - dt)
    f.hitAge += dt
    f.shock = Math.max(0, f.shock - dt * (human ? this.tuning.shockDecay : 6.2))
    f.winded = Math.max(0, f.winded - dt)
    if (!f.attack && free && this.time >= f.breatheAt)
      f.stamina = Math.min(
        f.capacity,
        f.stamina +
          dt *
            (14.7 - f.guard * 6.4) *
            (1 - 0.62 * clamp(f.winded)) *
            (human ? this.tuning.recovery : 1),
      )
    f.fatigue = 1 - f.stamina * 0.01
    for (const e of f.eyes) e.flow = Math.max(0, e.flow - dt * 0.006)
    recover(f, dt)
    f.forward = i.forward || 0
    f.strafe = i.strafe || 0
    // Sit back over the rear leg when retreating or covering. Circling
    // shifts the chest outside the line before the next step lands.
    const drive = free ? clamp(f.forward * 0.87 - f.guard * 0.72, -1, 1) : 0
    f.drive += (drive - f.drive) * 0.092
    const lean = free ? clamp((i.lean || 0) + f.strafe * 0.74, -1, 1) : 0
    f.lean += (lean - f.lean) * 0.086
    const v = relative(V(), f.yaw, f.strafe, 0, f.forward)
      .clampLength(0, 1)
      .multiplyScalar(
        (free ? 1 : 0) *
          (f.attack ? (f.attack.kind % 4 === 0 ? 0.82 : 0.48) : 1) *
          (1.28 - 0.39 * f.fatigue - 0.35 * f.guard - 0.15 * clamp(f.winded)),
      )
    f.velocity.lerp(v, v.lengthSq() > 0.01 ? 0.102 : 0.159)
    f.pos.addScaledVector(f.velocity, dt).addScaledVector(f.stagger, dt)
    f.stagger.multiplyScalar(0.934)
    f.speed = f.velocity.length()
  }
  strike(f, o, old, previous) {
    const a = f.attack
    if (!a || a.hit || a.interrupted || a.age / a.duration < 0.17 || a.age / a.duration > 0.54) return
    const k = a.kind % 2 ? 'r' : 'l',
      hand = f.pose['hand' + k],
      last = old['hand' + k]
    const speed = hand.clone().sub(last).multiplyScalar(120)
    const body = a.kind >= 4,
      def = o.pose
    const aim = body ? def.chest.clone().lerp(def.hip, 0.39) : def.head
    // Sweep relative to the moving target. A hand already travelling
    // away from the face cannot score on the way back to guard.
    const priorAim = body ? previous.chest.clone().lerp(previous.hip, 0.39) : previous.head
    const start = last.clone().add(aim).sub(priorAim)
    if (speed.dot(aim.clone().sub(last)) <= 0.018) return
    const block = o.guard > 0.47 && o.low > 0.47 === body
    const barrier = block
      ? [def.handl, def.handr, aim.clone().addScaledVector(relative(V(), o.yaw, 0, 0, 1), 0.133)]
      : []
    if (!block && !body && o.attack && !o.attack.interrupted) {
      const tucked = o.attack.kind % 2 ? def.handl : def.handr
      if (tucked.y > aim.y - 0.09) barrier.push(tucked)
    }
    let contact = barrier.map((c) => sweep(last, hand, c, block ? 0.185 : 0.157)).find(Boolean)
    const blocked = !!contact
    if (!contact) contact = sweep(start, hand, aim, body ? 0.232 : 0.174)
    if (!contact) return
    a.hit = true
    // Limit follow-through at the contact plane while the captured arm returns to guard.
    a.plane = {
      contact: contact.clone(),
      normal: speed.clone().normalize().lerp(aim.clone().sub(last).normalize(), 0.42).normalize(),
    }
    const dir = contact.clone().sub(f.pos)
    dir.y = 0
    dir.normalize()
    const angle = clamp(speed.clone().normalize().dot(aim.clone().sub(last).normalize()), 0.16, 1)
    const rotation = old.across.angleTo(f.pose.across) / dt
    const hipSpeed = old.belt.angleTo(f.pose.belt) / dt
    const powerChain = Math.min(0.24, 0.012 * rotation + 0.013 * hipSpeed)
    // Speed, angle and coordinated hip/shoulder rotation determine physical
    // impact. Difficulty scales injury separately from the visible impact.
    const force =
      a.force * clamp(0.51 + speed.length() * 0.063 + powerChain, 0.56, 1.34) * (0.74 + 0.26 * angle)
    const weight = punches[a.kind][6] * force
    const damage = weight * (o.id === this.player ? this.tuning.damage : 1)
    const side = contact.clone().sub(aim).dot(def.across) > 0 ? 0 : 1
    const eye = o.eyes[side]
    if (blocked) {
      count(o, 'blocked')
      o.stamina = Math.max(0, o.stamina - 2.35 * force * (o.id === this.player ? this.tuning.damage : 1))
    } else {
      count(f, 'landed')
      count(f, 'damage', damage)
      if (body) {
        count(f, 'body')
        o.stamina = Math.max(0, o.stamina - damage * 1.76)
        o.capacity = Math.max(48, o.capacity - damage * 0.34)
        o.winded = Math.min(2.4, o.winded + 0.145 * damage)
      } else {
        eye.bruise = clamp(eye.bruise + damage * 0.008)
        eye.swelling = clamp(eye.swelling + damage * 0.0042)
        eye.cut = clamp(eye.cut + Math.max(0, eye.bruise - 0.24) * damage * 0.014)
        eye.flow = clamp(eye.flow + eye.cut * 0.49)
      }
      o.health = Math.max(0, o.health - damage * (body ? 0.2 : 0.246))
      o.shock += damage * (body ? 0.62 : 1) * (1 + o.fatigue * 0.4)
      o.hitAge = 0
      o.lastHit = side
      o.hitBody = body
      o.stun = Math.max(o.stun, clamp((damage - 6) * 0.019, 0, 0.24))
      if (damage > 12 && o.attack && o.attack.age < o.attack.duration * 0.3) {
        // Fold the intercepted hand back in from the current pose.
        o.attack = {
          ...o.attack,
          age: 0,
          duration: 0.145,
          interrupted: true,
          carry: { pose: o.pose, pos: o.pos.clone(), yaw: o.yaw },
        }
        o.queue.length = 0
      }
    }
    const reaction = clamp(weight / 11, 0.32, 1.48)
    const impulse = dir.clone().multiplyScalar(1.45).addScaledVector(speed.clone().normalize(), 0.89)
    if (a.kind % 4 === 3) impulse.y += 1.09
    if (a.kind % 4 === 2) impulse.addScaledVector(relative(V(), f.yaw, -1, 0, 0), 1.17)
    react(o, impulse.clone().normalize(), a.kind, side, reaction, blocked)
    // Resist extension on impact and pass the recoil back into the puncher's stance.
    a.contactAge = a.age
    a.compression = clamp(reaction * 0.88, 0.28, 1)
    f.torsoRate.z -= reaction * (blocked ? 0.73 : 0.46)
    this.energy = clamp(this.energy + 0.18 * reaction * (blocked ? 0.26 : 1))
    this.emit('impact', {
      id: f.id,
      contact: contact.clone().addScaledVector(a.plane.normal, 0.077),
      dir: impulse,
      kind: a.kind,
      weight,
      damage,
      body,
      blocked,
      blood: body || blocked ? 0 : eye.flow,
    })
    if (
      !blocked &&
      (o.health <= 0 || o.shock > 37 || o.eyes.some((e) => e.swelling >= 0.995 && e.cut > 0.82))
    ) {
      count(f, 'downs')
      this.down = o.id
      this.stop = o.eyes.some((e) => e.swelling >= 0.995 && e.cut > 0.82) || f.round.downs >= 3
      this.out = o.health <= 0 || f.stats.downs >= 3 || o.shock > 59
      this.route = countRoute(f, o)
      const path = f.pos.distanceTo(this.route.turn) + this.route.turn.distanceTo(this.route.target)
      this.getUp = clamp(Math.max(4.9 + f.stats.downs + o.fatigue * 2.6, 3.45 + path / 1.8), 5.9, 9.2)
      this.matHit = false
      for (const boxer of this.f) boxer.queue.length = 0
      o.attack = null
      this.fall = new Fall(
        o.pose,
        impulse.clone().multiplyScalar(0.45 * force + 0.55 * reaction),
        contact,
        { velocity: o.velocity, kind: a.kind, fatigue: o.fatigue },
      )
      this.energy = 1
      this.transition('count')
    }
  }
  record() {
    if (this.tick % 4) return
    this.history.push(this.f.map((f) => ({ pose: f.pose, hitAge: f.hitAge, fatigue: f.fatigue })))
    if (this.history.length > 115) this.history.shift()
  }
  step(input = {}) {
    this.tick++
    this.time += dt
    this.elapsed += dt
    const t = this.elapsed
    this.energy = Math.max(0.1, this.energy - dt * 0.096)
    if (this.phase === 'walk') {
      // The entrance and face-off use different spaces. Replant both feet at the camera cut.
      if (t >= 6.3 && t - dt < 6.3) for (const f of this.f) f.feet = []
      for (const f of this.f) {
        const s = f.id ? -1 : 1
        f.pos.set(
          t < 6.3
            ? s * (-7.46 + clamp((t - 3.15 * f.id) / 3.15) * 3.62)
            : s * (-0.91 + 0.32 * clamp((t - 6.3) / 2.1)),
          0,
          0,
        )
        f.pose = pose(f, this.time, t < 6.3 ? 'walk' : 'fight')
      }
      if (t >= 8.4) this.bell()
    } else if (this.phase === 'corner') {
      if (t >= 6 && !this.choice) this.care(chooseCare(this.f[this.player]))
      if (this.choice && t - this.careTime >= 4) this.applyCare()
      for (const f of this.f) f.pose = pose(f, this.time, 'sit')
      if (t >= 20) this.nextRound()
    } else if (this.phase === 'count') {
      const o = this.f[this.down],
        f = this.f[1 - this.down]
      retreat(this, f, o, dt)
      if (t < 2.5) {
        o.pose = this.fall.step()
        if (
          !this.matHit &&
          (o.pose.hip.y < 0.32 ||
            o.pose.chest.y < 0.34 ||
            Math.min(o.pose.kneel.y, o.pose.kneer.y) < 0.123)
        ) {
          this.matHit = true
          this.emit('canvas', { id: o.id })
        }
        this.record()
      }
      o.hitAge += dt
      if (this.out || this.stop) {
        if (t >= (this.stop ? 2.6 : 10)) {
          this.method = this.stop ? 'TKO' : 'KO'
          this.winner = f.id
          this.fall.free()
          this.fall = null
          this.emit('bell')
          this.transition('replay')
        }
      } else {
        if (t > this.getUp - 2) rise(this, o, f)
        if (t >= this.getUp) {
          this.fall.free()
          this.fall = null
          o.health = Math.max(o.health, 31)
          o.shock = 0
          o.stamina = Math.max(29, o.stamina)
          o.fatigue = 1 - o.stamina * 0.01
          prepareRestart(this)
        }
      }
    } else if (this.phase === 'ready') {
      approach(this, dt)
    } else if (this.phase === 'replay') {
      // At half speed, interpolate the 30 Hz history. Never interpolate
      // an IK bend hint into a physical knee when the ragdoll takes over.
      const sample = Math.min(this.history.length - 1, t * 15)
      const index = Math.floor(sample)
      const blend = sample - index
      this.history[index]?.forEach((data, i) => {
        const next = this.history[index + 1]?.[i]
        const f = this.f[i]
        Object.assign(f, data)
        if (next && !!data.pose.bootl === !!next.pose.bootl) {
          f.pose = blendPose(data.pose, next.pose, blend)
          if (next.hitAge >= data.hitAge) f.hitAge += (next.hitAge - data.hitAge) * blend
          f.fatigue += (next.fatigue - data.fatigue) * blend
        }
      })
      if (t >= this.history.length / 15) this.transition('result')
    } else if (this.phase === 'fight') {
      this.remaining = Math.max(0, this.remaining - dt)
      const [a, b] = this.f,
        ai = this.think()
      for (const f of this.f) this.control(f, f.id === this.player ? input : ai)
      ai.punch = null
      ai.taps = undefined
      ai.slip = 0
      ai.feint = false
      const gap = b.pos.clone().sub(a.pos)
      const clearance = 1.035
      const distance = gap.length()
      if (distance < clearance) {
        const normal = distance ? gap.clone().normalize() : relative(V(), a.yaw, 0, 0, 1)
        const correction = (clearance - distance) / 2
        a.pos.addScaledVector(normal, -correction).clampScalar(-2.96, 2.96)
        b.pos.addScaledVector(normal, correction).clampScalar(-2.96, 2.96)
        // If a rope absorbs one boxer's half, give the other the rest.
        const remainder = clearance - b.pos.clone().sub(a.pos).dot(normal)
        if (remainder > 0) {
          a.pos.addScaledVector(normal, -remainder).clampScalar(-2.96, 2.96)
          const left = clearance - b.pos.clone().sub(a.pos).dot(normal)
          b.pos.addScaledVector(normal, left).clampScalar(-2.96, 2.96)
        }
        const closing = Math.max(0, a.velocity.clone().sub(b.velocity).dot(normal)) * 0.5
        a.velocity.addScaledVector(normal, -closing)
        b.velocity.addScaledVector(normal, closing)
      }
      const old = this.f.map((f) => f.pose)
      for (const f of this.f) {
        // Stop driving the step planner against a rope.
        if (Math.abs(f.pos.x) > 2.96) f.velocity.x = 0
        if (Math.abs(f.pos.z) > 2.96) f.velocity.z = 0
        f.pos.clampScalar(-2.96, 2.96)
        f.speed = f.velocity.length()
        f.range = b.pos.distanceTo(a.pos)
        f.yaw = Math.atan2(gap.x, gap.z) + f.id * Math.PI
        f.pose = pose(f, this.time)
        if (f.scuff) {
          this.emit('step', { id: f.id, at: f.scuff })
          f.scuff = null
        }
      }
      this.strike(a, b, old[0], old[1])
      if (this.phase === 'fight') this.strike(b, a, old[1], old[0])
      this.record()
      if (!this.remaining && this.phase === 'fight') this.endRound()
    }
  }
  dispose() {
    this.fall?.free()
    this.fall = null
  }
}
