import { V, clamp, relative, pose, blendPose, punches } from './pose.js'
import { Fall } from './fall.js'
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
    this.ai = { think: 0.6, pattern: [], intent: {}, retreat: 0 }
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
    const f = this.f[this.cpu],
      op = this.f[this.player],
      ai = this.ai,
      tune = this.tuning
    ai.think -= dt
    if (ai.think > 0) return ai.intent
    const d = f.pos.distanceTo(op.pos),
      level = this.difficulty
    const rnd = () => this.random()
    const last = ai.pattern.at(-1)
    const repeat = level > 0 && ai.pattern.filter((a) => a === last).length >= 3
    const risk = op.attack && !op.attack.hit && op.attack.age < op.attack.duration * 0.48
    const hurt = f.shock > 20 || f.stamina < 23
    const behind = level >= 2 && f.stats.damage < op.stats.damage - 16
    const defense = clamp(
      tune.defense + (repeat ? 0.16 : 0) - f.eyes.reduce((n, e) => n + e.swelling * 0.12, 0),
    )
    const input = { forward: d > 1.12 ? 0.79 : d < 0.87 ? -0.48 : 0, strafe: (rnd() - 0.5) * 0.58 }
    if ((risk || (repeat && rnd() < 0.24)) && rnd() < defense) {
      if (level && rnd() < 0.28) input.slip = rnd() > 0.5 ? 1 : -1
      else {
        input.guard = true
        input.body = level > 0 && last >= 4
      }
    } else if ((hurt && rnd() < 0.61) || ai.retreat > this.time) {
      input.forward = -0.53
      input.guard = rnd() < 0.39 + 0.12 * level
      input.strafe = rnd() < 0.5 ? -0.38 : 0.38
    } else if (
      !f.attack &&
      f.stun <= 0 &&
      f.stamina > 6 &&
      d < 1.235 &&
      this.time >= ai.readyAt &&
      rnd() < tune.pressure + (behind ? 0.09 : 0) + (level >= 2 && risk ? 0.08 : 0)
    ) {
      const basic = hurt || d > 1.08 || (!level && rnd() < 0.68)
      input.punch = Math.floor(rnd() * (basic ? 2 : 4))
      input.body =
        (level > 0 && op.guard > 0.55 && op.low < 0.4 && rnd() < 0.67) || rnd() < 0.13 + 0.035 * level
      input.forward = d > 1 ? 0.44 : 0.05
      // Experienced opponents can commit both hands to a short combination.
      if (level >= 2 && f.stamina > 34 && rnd() < (level === 3 ? 0.47 : 0.14)) {
        const follow = input.punch % 2 ? (d < 1.04 && rnd() < 0.6 ? 2 : 0) : 1
        input.taps = [
          { punch: input.punch, body: input.body },
          { punch: follow, body: !input.body && rnd() < 0.2 },
        ]
      }
      ai.readyAt = this.time + tune.cooldown * (1 + 0.28 * rnd())
      if (rnd() < 0.28) ai.retreat = this.time + 0.91
    }
    input.forward *= tune.movement
    input.strafe *= tune.movement
    ai.think = tune.think * (0.84 + 0.36 * rnd())
    ai.intent = input
    return input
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
      f.slipTime = 0.386
      f.slipSide = i.slip
      f.stamina -= 3
    }
    f.slipTime = Math.max(0, f.slipTime - dt)
    const shift = clamp(Math.min((0.386 - f.slipTime) / 0.103, f.slipTime / 0.207))
    f.slip = f.slipTime ? f.slipSide * Math.sin((shift * Math.PI) / 2) : 0
    f.guard += ((free && i.guard && !f.attack ? 1 : 0) - f.guard) * 0.21
    f.low += ((i.guard && i.body && !f.attack ? 1 : 0) - f.low) * 0.18
    f.stun = Math.max(0, f.stun - dt)
    f.hitAge += dt
    f.shock = Math.max(0, f.shock - dt * (human ? this.tuning.shockDecay : 6.2))
    if (!f.attack && free)
      f.stamina = Math.min(
        f.capacity,
        f.stamina + dt * (13.5 - f.guard * 8.25) * (human ? this.tuning.recovery : 1),
      )
    f.fatigue = 1 - f.stamina * 0.01
    for (const e of f.eyes) e.flow = Math.max(0, e.flow - dt * 0.006)
    recover(f, dt)
    f.forward = i.forward || 0
    f.strafe = i.strafe || 0
    const v = relative(V(), f.yaw, f.strafe, 0, f.forward)
      .clampLength(0, 1)
      .multiplyScalar(
        (free ? 1 : 0) *
          (f.attack ? (f.attack.kind % 4 === 0 ? 0.82 : 0.48) : 1) *
          (1.28 - 0.39 * f.fatigue - 0.35 * f.guard),
      )
    f.velocity.lerp(v, v.lengthSq() > 0.01 ? 0.102 : 0.159)
    f.pos.addScaledVector(f.velocity, dt).addScaledVector(f.stagger, dt)
    f.stagger.multiplyScalar(0.934)
    f.speed = f.velocity.length()
  }
  strike(f, o, old) {
    const a = f.attack
    if (!a || a.hit || a.interrupted || a.age / a.duration < 0.17 || a.age / a.duration > 0.54) return
    const k = a.kind % 2 ? 'r' : 'l',
      hand = f.pose['hand' + k],
      last = old['hand' + k]
    const speed = hand.clone().sub(last).multiplyScalar(120)
    const body = a.kind >= 4,
      def = o.pose
    const aim = body ? def.chest.clone().lerp(def.hip, 0.39) : def.head
    const block = o.guard > 0.47 && o.low > 0.47 === body
    const barrier = block
      ? [def.handl, def.handr, aim.clone().addScaledVector(relative(V(), o.yaw, 0, 0, 1), 0.133)]
      : []
    let contact = barrier.map((c) => sweep(last, hand, c, 0.198)).find(Boolean)
    const blocked = !!contact
    if (!contact) contact = sweep(last, hand, aim, body ? 0.268 : 0.222)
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
        o.capacity = Math.max(48, o.capacity - damage * 0.28)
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
      this.getUp = clamp(4 + f.stats.downs + o.fatigue * 2.6, 5, 9.1)
      o.attack = null
      this.fall = new Fall(
        o.pose,
        impulse.clone().multiplyScalar(0.45 * force + 0.55 * reaction),
        contact,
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
      if (t < 2.5) {
        o.pose = this.fall.step()
        this.record()
      }
      o.hitAge += dt
      if (f.attack) {
        f.attack.age += dt
        if (f.attack.age >= f.attack.duration) f.attack = null
      }
      f.velocity.set(0, 0, 0)
      f.stagger.set(0, 0, 0)
      recover(f, dt)
      f.guard = 0
      if (t > 0.2 && t < 1.92) {
        const retreat = relative(V(), f.yaw, 0, 0, -1.92).sub(f.pos).clampLength(0, 1.33)
        f.velocity.copy(retreat)
        f.pos.addScaledVector(retreat, dt)
      }
      f.pose = pose(f, this.time)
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
        if (t > this.getUp - 1.5) {
          if (!this.downPose) this.downPose = o.pose
          o.pose = blendPose(this.downPose, pose(o, this.time), clamp((t - this.getUp + 1.5) / 1.45))
        }
        if (t > this.getUp) {
          this.downPose = null
          this.fall.free()
          this.fall = null
          o.health = Math.max(o.health, 31)
          o.shock = 0
          o.stamina = Math.max(29, o.stamina)
          this.resetRing()
          this.transition('fight')
        }
      }
    } else if (this.phase === 'replay') {
      const frame = this.history[Math.min(this.history.length - 1, Math.floor(t * 15))]
      if (frame) frame.forEach((data, i) => Object.assign(this.f[i], data))
      if (t >= this.history.length / 15) this.transition('result')
    } else if (this.phase === 'fight') {
      this.remaining = Math.max(0, this.remaining - dt)
      const [a, b] = this.f,
        ai = this.think()
      for (const f of this.f) this.control(f, f.id === this.player ? input : ai)
      ai.punch = null
      ai.taps = undefined
      ai.slip = 0
      const gap = b.pos.clone().sub(a.pos)
      if (gap.length() < 0.795) {
        const push = gap
          .clone()
          .normalize()
          .multiplyScalar((0.795 - gap.length()) / 2)
        a.pos.sub(push)
        b.pos.add(push)
      }
      const old = this.f.map((f) => f.pose)
      for (const f of this.f) {
        // Stop driving the step planner against a rope.
        if (Math.abs(f.pos.x) > 2.96) f.velocity.x = 0
        if (Math.abs(f.pos.z) > 2.96) f.velocity.z = 0
        f.pos.clampScalar(-2.96, 2.96)
        f.yaw = Math.atan2(gap.x, gap.z) + f.id * Math.PI
        f.pose = pose(f, this.time)
        if (f.scuff) {
          this.emit('step', { id: f.id, at: f.scuff })
          f.scuff = null
        }
      }
      this.strike(a, b, old[0])
      if (this.phase === 'fight') this.strike(b, a, old[1])
      this.record()
      if (!this.remaining && this.phase === 'fight') this.endRound()
    }
  }
  dispose() {
    this.fall?.free()
    this.fall = null
  }
}
