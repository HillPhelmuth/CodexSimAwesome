import { clamp, V, punches } from './pose.js'

// Begin the next hand while the striking hand is still coming back.
// Same-hand punches need longer to reload, especially after a hook.
const alternate = [0.605, 0.62, 0.69, 0.71]
const repeat = [0.82, 0.85, 0.9, 0.91]
export function advanceAttack(f, input, time, dt, pace, free) {
  const prev = f.attack
  const taps = input.taps ?? (input.punch == null ? [] : [input])
  if ((input.guard && !f.guarding) || input.slip) f.queue.length = 0
  f.guarding = !!input.guard
  while (f.queue.length && f.queue[0].expires < time) f.queue.shift()
  for (const tap of taps) {
    if (f.queue.length >= (prev ? 2 : 3)) break
    f.queue.push({
      kind: tap.punch + (tap.body ? 4 : 0),
      heading: tap.heading,
      aim: tap.aim,
      expires: time + 0.34 + f.queue.length * 0.16,
    })
  }
  if (prev) {
    prev.age += dt
    // Failing to find a target leaves the shoulder braking the whole arm.
    if (!prev.hit && !prev.interrupted && !prev.missed && prev.age > prev.duration * 0.54) {
      prev.missed = true
      f.stamina = Math.max(0, f.stamina - [1, 2, 2.7, 3][prev.kind % 4])
    }
    if (prev.age >= prev.duration) f.attack = null
  }
  if (!free || !f.queue.length || f.stamina < 4) return
  const { kind, heading, aim } = f.queue[0]
  const same = prev && prev.kind % 2 === kind % 2
  if (f.attack && prev.age / prev.duration < (same ? repeat : alternate)[prev.kind % 4]) return
  const [, , , , duration, base] = punches[kind]
  const chain = time - f.lastPunch < 0.68 ? f.chain + 1 : 1
  const load = clamp((chain - 2) * 0.16, 0, 0.7)
  const cost = base * (1 + load)
  if (f.stamina < cost) return
  f.queue.shift()
  f.lastPunch = time
  f.chain = chain
  f.breatheAt = time + duration * pace + 0.055 + 0.31 * load
  const support = f.feet[kind % 4 === 2 ? 0 : 1]
  const planting = support?.start != null ? 0.85 : 1
  const moving = clamp(f.speed)
  const stepIn = clamp(f.forward) * moving
  f.attack = {
    kind,
    age: 0,
    heading: heading ?? f.yaw,
    aim,
    duration: duration * (1 + 0.31 * f.fatigue) * pace,
    // Blend the finish of the preceding punch in the fighter's moving frame.
    carry: f.attack ? { pose: f.pose, pos: f.pos.clone(), yaw: f.yaw } : null,
    hit: false,
    force:
      (1 - 0.47 * f.fatigue - 0.15 * load) *
      planting *
      (1 - moving * 0.18 + stepIn * 0.23) *
      (same && f.attack ? 0.93 : 1),
  }
  f.stamina = Math.max(0, f.stamina - cost)
  f.capacity = Math.max(48, f.capacity - cost * 0.046)
  return f.attack
}

export function reactionState() {
  return {
    load: 0,
    chain: 0,
    lastPunch: -Infinity,
    breatheAt: 0,
    winded: 0,
    roll: 0,
    weave: 0,
    pull: 0,
    headFrequency: 22,
    recoil: V(),
    recoilRate: V(),
    torso: V(),
    torsoRate: V(),
    stagger: V(),
    brace: 0,
    braceRate: 0,
  }
}

// Damped springs transfer a sharp head response into a slower torso recoil.
// Position and rotation evolve from velocity, so overlapping blows add up.
function spring(position, rate, frequency, damping, dt) {
  rate.addScaledVector(position, -dt * frequency * frequency)
  rate.multiplyScalar(Math.exp(-2 * damping * frequency * dt))
  position.addScaledVector(rate, dt)
}
export function recover(f, dt) {
  spring(f.recoil, f.recoilRate, f.headFrequency, 0.63, dt)
  spring(f.torso, f.torsoRate, 13, 0.72, dt)
  f.braceRate = (f.braceRate - 625 * f.brace * dt) * Math.exp(-33 * dt)
  f.brace += f.braceRate * dt
}

// Direction and offset in the defender's coordinate system govern the snap.
// Body shots drive the hips away while folding the chest toward the blow.
export function react(f, dir, kind, side, strength, blocked) {
  const body = kind >= 4,
    hook = kind % 4 === 2,
    upper = kind % 4 === 3
  const across = dir.x * Math.cos(f.yaw) - dir.z * Math.sin(f.yaw)
  const yaw = (side ? 1 : -1) * (hook ? 1 : upper ? 0.21 : 0.36) + across * 0.81
  const jab = kind % 4 === 0
  const power = clamp(strength, 0.18, 1.48)
  if (blocked) {
    f.braceRate += 3.1 * power
    f.torsoRate.z -= 0.76 * power
  } else {
    // A jab snaps and settles quickly. Hooks twist across the jaw and
    // the rising rear hand lifts the chin, with less lateral rotation.
    f.headFrequency = body ? 20 : jab ? 28 : hook ? 19 : 22
    f.recoilRate.addScaledVector(
      V(
        yaw * (body ? 1.75 : hook ? 6.7 : 4.5),
        body ? -2.7 : upper ? 6.45 : hook ? 0.56 : jab ? 0.98 : 2.04,
        body ? 1.88 : hook ? -2.7 : jab ? -4.1 : -5.03,
      ),
      power,
    )
    f.torsoRate.addScaledVector(
      V(
        yaw * (hook ? 2.83 : 1.66),
        body ? -2.92 : upper ? 1.18 : 0.39,
        body ? 1.62 : jab ? -1.27 : -2.2,
      ),
      power,
    )
    f.recoilRate.clampLength(0, 10)
    f.torsoRate.clampLength(0, 5)
  }
  const drive = dir.clone().setY(0).normalize()
  f.stagger
    .addScaledVector(drive, power * (blocked ? 0.22 : body ? 0.76 : kind === 0 ? 0.47 : 0.91))
    .clampLength(0, 2.6)
}
