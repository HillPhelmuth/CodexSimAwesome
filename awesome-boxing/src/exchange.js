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
      expires: time + 0.34 + f.queue.length * 0.16,
    })
  }
  if (prev) {
    prev.age += dt
    if (prev.age >= prev.duration) f.attack = null
  }
  if (!free || !f.queue.length || f.stamina < 4) return
  const { kind } = f.queue[0]
  const same = prev && prev.kind % 2 === kind % 2
  if (f.attack && prev.age / prev.duration < (same ? repeat : alternate)[prev.kind % 4]) return
  f.queue.shift()
  const [, , , , duration, cost] = punches[kind]
  const support = f.feet[kind % 4 === 2 ? 0 : 1]
  const planting = support?.start != null ? 0.85 : 1
  const moving = clamp(f.speed)
  const stepIn = clamp(f.forward) * moving
  f.attack = {
    kind,
    age: 0,
    duration: duration * (1 + 0.31 * f.fatigue) * pace,
    // Blend the finish of the preceding punch in the fighter's moving frame.
    carry: f.attack ? { pose: f.pose, pos: f.pos.clone(), yaw: f.yaw } : null,
    hit: false,
    force:
      (1 - 0.42 * f.fatigue) *
      planting *
      (1 - moving * 0.18 + stepIn * 0.23) *
      (same && f.attack ? 0.93 : 1),
  }
  f.stamina = Math.max(0, f.stamina - cost)
  f.capacity = Math.max(48, f.capacity - cost * 0.018)
  return f.attack
}

export function reactionState() {
  return {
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
  spring(f.recoil, f.recoilRate, 22, 0.63, dt)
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
  const yaw = (side ? 1 : -1) * (hook ? 1 : 0.39) + across * 0.83
  const power = clamp(strength, 0.18, 1.48)
  if (blocked) {
    f.braceRate += 3.1 * power
    f.torsoRate.z -= 0.76 * power
  } else {
    f.recoilRate.addScaledVector(
      V(yaw * (body ? 1.5 : 5.7), body ? -2.35 : upper ? 5.6 : 1.94, body ? 1.65 : -4.83),
      power,
    )
    f.torsoRate.addScaledVector(
      V(yaw * 1.85, body ? -2.76 : upper ? 1.08 : 0.39, body ? 1.48 : -2.2),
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
