import { Vector3 } from 'three'
import clips from './motion.json' with { type: 'json' }
export const V = (...a) => new Vector3(...a),
  up = V(0, 1, 0)
export const clamp = (n, min = 0, max = 1) => Math.max(min, Math.min(n, max))
const mix = (a, b, k) => a + (b - a) * k
export const relative = (p, yaw, x, y, z) => V(x, y, z).applyAxisAngle(up, yaw).add(p)
// Capture, windup / extension / recovery frames, duration, stamina cost, base damage.
export const punches = [
  ['JabLeft', 29, 35, 43, 0.25, 4, 6],
  ['CrossRight', 15, 21, 36, 0.32, 7, 11],
  ['HookLeft', 22, 28, 36, 0.43, 9, 13],
  ['UppercutRight', 12, 20, 36, 0.47, 10, 15],
  ['BodyJabLeft', 14, 21, 32, 0.275, 4, 6],
  ['BodyCrossRight', 24, 31, 42, 0.345, 7, 10],
  ['BodyHookLeft', 28, 35, 44, 0.45, 9, 12],
  ['UppercutRight', 12, 20, 36, 0.49, 10, 13],
]
// BVH joint positions were sampled in millimetres, relative to the pelvis.
function clip(key, frame) {
  const seq = clips[key],
    t = clamp(frame, 0, seq.length - 1),
    i = Math.floor(t)
  const a = seq[i],
    b = seq[Math.min(i + 1, seq.length - 1)]
  return (j) => {
    const k = j * 3
    return V(...[k, k + 1, k + 2].map((n) => mix(a[n], b[n], t - i) / 1000))
  }
}
function ease(t) {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}
const arc = (t, start, peak, end) =>
  t < peak ? ease((t - start) / (peak - start)) : ease((end - t) / (end - peak))
const wrap = (theta) => Math.atan2(Math.sin(theta), Math.cos(theta))
const facing = (theta) => V(Math.sin(theta), 0, Math.cos(theta))

// Plan both steps together in world space. The foot nearest the direction
// of travel opens the stance, then the other foot restores its width.
function footwork(f, t) {
  const { pos, yaw, feet, velocity } = f
  const moves = velocity.clone().add(f.stagger).applyAxisAngle(up, -yaw)
  const speed = moves.length()
  const lateral = Math.abs(moves.x) > Math.abs(moves.z)
  const lead = (lateral ? moves.x : moves.z) >= 0 ? 0 : 1
  const targets = [1, -1].map((s, k) => {
    const at = relative(pos, yaw, s * 0.171, 0.086, s * 0.221)
    at.x = clamp(at.x, -2.99, 2.99)
    at.z = clamp(at.z, -2.99, 2.99)
    const angle = yaw + (k ? -0.51 : 0.075)
    if (!feet[k]) feet[k] = { at: at.clone(), angle }
    return { at, angle, error: at.distanceTo(feet[k].at) }
  })
  let active = feet.findIndex((step) => step.start != null)
  if (active < 0) {
    const opening = targets[lead].error + (speed < 0.13 ? 0 : 0.055) >= targets[1 - lead].error
    const k = opening ? lead : 1 - lead
    const step = feet[k],
      goal = targets[k]
    const trigger = speed < 0.13 ? 0.048 : opening ? 0.068 : 0.104
    if (goal.error > trigger || Math.abs(wrap(goal.angle - step.angle)) > 0.31) {
      const duration = clamp(0.192 - speed * 0.049, 0.121, 0.179)
      const dir = velocity
        .clone()
        .multiplyScalar(duration * 1.16)
        .addScaledVector(f.stagger, 0.067)
      Object.assign(step, {
        start: t,
        duration,
        from: step.at.clone(),
        to: goal.at.clone().add(dir.clampLength(0, 0.229)).clampScalar(-2.99, 2.99),
        initial: step.angle,
        turn: wrap(goal.angle - step.angle),
        lateral,
        left: moves.x > 0,
        back: moves.z < 0,
      })
      active = k
    }
  }
  if (active < 0) return 0
  const step = feet[active]
  const u = clamp((t - step.start) / step.duration)
  const m = step.lateral
    ? clip(step.left ? 'SideStepLeft' : 'SideStepRight', 24 + u * 16)
    : clip(step.back ? 'Retreat' : 'Advance', (step.back ? 40 : 19) + u * 16)
  const lift = clamp(0.91 + m(active ? 17 : 10).y, 0.022, 0.059)
  // Pull a landing back under the hips if the player brakes or reverses.
  if (
    u < 0.67 &&
    (speed < 0.25 ||
      moves.dot(step.to.clone().sub(targets[active].at).applyAxisAngle(up, -yaw)) < -0.075)
  )
    step.to.lerp(targets[active].at, 0.18)
  step.at.copy(step.from).lerp(step.to, ease(u))
  step.at.y += Math.sin(u * Math.PI) * lift
  step.angle = step.initial + step.turn * ease(u)
  if (u >= 1) {
    step.start = null
    f.scuff = step.at.clone()
  }
  return (active ? 1 : -1) * Math.sin(u * Math.PI)
}

// Keep the ball of a planted boot on the canvas as its heel lifts and turns.
function pivot(step, pos, yaw, turn, pitch) {
  const base = step.angle - yaw,
    angle = base + turn
  const foot = step.at.clone().sub(pos).applyAxisAngle(up, -yaw)
  foot
    .addScaledVector(facing(base), 0.19)
    .addScaledVector(facing(angle), 0.086 * Math.sin(pitch) - 0.19 * Math.cos(pitch))
  foot.y += 0.19 * Math.sin(pitch) + 0.086 * (Math.cos(pitch) - 1)
  return { foot, boot: facing(angle).setY(pitch) }
}

function localPoint(carry, key) {
  return carry.pose[key].clone().sub(carry.pos).applyAxisAngle(up, -carry.yaw)
}
function localAngle(carry, key) {
  const v = carry.pose[key]
  return wrap(Math.atan2(-v.z, v.x) - carry.yaw)
}

// The legs initiate the turn. Shoulder rotation trails the pelvis and
// the glove arrives last. Different releases keep the hook round and
// the rear uppercut driven upward from a bent knee.
function mechanics(a, phase) {
  const [key, start, peak, end] = punches[a.kind]
  const style = a.kind % 4,
    side = a.kind % 2 ? -1 : 1
  const body = a.kind >= 4
  const load = [0.04, 0.09, 0.16, 0.15][style]
  const wind = arc(phase, 0, load, 0.34)
  const hips = arc(phase, load * 0.5, 0.31, 0.89)
  const shoulders = arc(phase, load + 0.01, 0.373, 0.93)
  const extension = arc(phase, load + 0.045, 0.465, 0.97)
  const frame = phase < 0.465 ? mix(start, peak, phase / 0.465) : mix(peak, end, (phase - 0.465) / 0.535)
  const capture = clip(key, frame)
  const span = capture(5).sub(capture(12))
  const turn = clamp(-Math.atan2(span.z, span.x), -1.32, 1.32)
  return {
    style,
    side,
    body,
    capture,
    wind,
    hips,
    shoulders,
    extension,
    coil: side * wind * [0.024, 0.12, 0.25, 0.19][style],
    rotation: mix([-1.04, 0.64, -1.21, 0.72][style], turn, 0.23),
    drive: [0.047, 0.084, 0.04, 0.056][style] * arc(phase, load * 0.5, 0.397, 0.85) - 0.028 * wind,
    dip:
      (body ? 0.108 * arc(phase, 0, 0.34, 0.96) : 0) +
      (style === 3 ? 0.087 * arc(phase, 0, 0.22, 0.45) : 0.029 * wind) +
      clamp(0.85 - capture(0).y, 0, 0.04) * hips * 0.45,
  }
}

function strikeArm(move, phase, hip, hand, pole, fatigue) {
  const { side, style, body, capture, extension, wind } = move
  const j = side === 1 ? 5 : 12,
    hook = style === 2,
    upper = style === 3
  const wrist = capture(j + 2)
  const aim = V(0.012 * side, body ? 1.22 : 1.635 - 0.049 * fatigue, hip.z + 0.958)
  const load = arc(phase, 0, 0.245, 0.445)
  if (hook) {
    hand.x += 0.25 * load
    hand.z += 0.13 * load
    hand.y += 0.04 * load
    aim.x = 0.035 - 0.19 * ease((phase - 0.418) / 0.195)
    aim.z -= 0.132
  } else if (upper) {
    hand.y -= load * (body ? 0.34 : 0.23)
    hand.z += 0.093 * load
    aim.y += body ? 0 : 0.062
    aim.z -= 0.17
  } else {
    aim.z -= style === 0 ? 0.041 : 0.057
    hand.z -= 0.04 * wind
    hand.y += 0.036 * wind + 0.047 * load
  }
  hand.lerp(aim, extension)
  // Preserve the captured lateral path and elbow track around the target.
  hand.x += extension * clamp(wrist.x, -0.29, 0.29) * (hook ? 0.56 : 0.32)
  hand.z += extension * clamp(wrist.z - (upper ? 0.37 : hook ? 0.7 : 0.84), -0.25, 0.1) * 0.26
  hand.y -= (body ? 0.225 : 0) * load
  pole.lerp(capture(j + 1).add(hip), arc(phase, 0, 0.385, 0.98))
  if (hook) {
    // Lead with a bent elbow near shoulder height, sweeping across the jaw.
    const flare = arc(phase, 0.08, 0.36, 0.85)
    pole.x += 0.26 * flare
    pole.y += 0.218 * flare
    pole.z -= 0.053 * flare
  }
}

export function pose(f, t, mode = 'fight') {
  const { pos, yaw, attack: a, recoil, torso, fatigue } = f
  const walk = mode === 'walk',
    sit = mode === 'sit',
    fight = !walk && !sit
  const phase = a ? clamp(a.age / a.duration) : 0
  const move = a && !a.interrupted ? mechanics(a, phase) : null
  const carry = a?.carry
  const b = clip('Bounce', 25 + ((t * 30 + f.id * 41) % 168))
  const breath = Math.sin(t * (4 + fatigue * 5) + f.id)
  const support = fight ? footwork(f, t) : 0
  const bob = (b(0).y - 0.84) * 0.33 + breath * 0.007 - 0.018 * Math.abs(support)
  const stride = clip('Walk', 15 + ((t * 30) % 31))
  const slip = f.slip
  const swerve = slip ? clip(slip > 0 ? 'DodgeLeft' : 'DodgeRight', 20 + Math.abs(slip) * 17)(4).x : 0
  // Vary the line of the head independently of the guard. Lean off the
  // incoming line during the throw and roll out over the other leg.
  const close = fight ? ease((1.25 - f.range) / 0.32) : 0
  const rhythm = t * (f.id ? 4.65 : 5.2) + f.id * 2.36
  const rhythmShift = 0.041 * Math.sin(rhythm) + 0.019 * Math.sin(rhythm * 0.57)
  const defensive = f.guard * 0.77 + Math.max(0, -f.drive) * 0.43
  const fake = f.feint
  const roll = move ? arc(phase, 0.47, 0.71, 1) : 0
  const line = move ? move.side * (move.shoulders * 0.102 - roll * 0.103) : 0
  const sway = fight
    ? (rhythmShift * (1 + 0.42 * defensive) + 0.104 * f.lean - fake * 0.043) * (1 - Math.abs(slip))
    : 0
  const tilt = slip * 0.261 + swerve * Math.abs(slip) * 0.18 + sway + line + f.weave * 0.16
  const weight = f.drive * (1 - close * 0.73)
  const dip = fight
    ? 0.016 * (1 - Math.cos(rhythm * 1.65)) + 0.038 * defensive + 0.047 * roll + 0.026 * fake
    : 0
  const crouch =
    Math.abs(slip) * 0.094 +
    0.238 * f.roll +
    dip +
    Math.abs(f.load) * 0.055 +
    (move?.dip ?? 0) +
    fatigue * 0.035 +
    f.low * 0.067 +
    Math.max(0, -torso.y) * 0.54
  const h = walk ? 0.994 + (stride(0).y - 0.87) * 0.65 : sit ? 0.57 : 0.944 + bob - crouch
  const shift = fight ? 0.021 * Math.sin(t * 5.2 + f.id) + support * 0.037 : 0
  const hip = V(
    tilt * 0.14 + shift + 0.027 * weight,
    h,
    (move?.drive ?? 0) + 0.007 * breath + 0.052 * weight + 0.027 * fake - 0.063 * f.pull,
  )
  let twist =
    -0.53 +
    0.084 * Math.sin(rhythm) +
    torso.x * 2.68 +
    tilt * 0.58 -
    0.21 * fake +
    0.23 * f.load +
    0.095 * f.guard
  let pelvis = -0.408 + shift * 0.94 + torso.x * 0.83 - 0.124 * fake - 0.07 * weight
  if (move) {
    pelvis = mix(pelvis, [-0.681, 0.253, -0.94, 0.33][move.style], move.hips) + move.coil * 0.76
    twist = mix(twist, move.rotation, move.shoulders) + move.coil
    hip.x += move.hips * [0.026, 0.057, -0.041, 0.034][move.style]
  }
  const settle = a?.interrupted ? 1 : 0.275
  if (carry && phase < settle) {
    const blend = 1 - ease(phase / settle)
    hip.lerp(localPoint(carry, 'hip'), blend)
    pelvis = mix(pelvis, localAngle(carry, 'belt'), blend)
    twist = mix(twist, localAngle(carry, 'across'), blend)
  }
  if (walk || sit) {
    twist = walk ? stride(5).z * 1.6 : 0
    pelvis = walk ? stride(8).z : 0
  }
  const chest = hip
    .clone()
    .add(
      V(
        tilt * 0.78,
        0.465 + breath * 0.009 - fatigue * 0.025,
        0.084 +
          (move?.drive ?? 0) * 0.53 +
          f.low * 0.043 +
          0.01 * support +
          0.04 * weight +
          0.012 * Math.sin(rhythm) +
          0.022 * fake -
          0.109 * f.pull +
          0.062 * f.roll,
      ),
    )
    .addScaledVector(torso, 0.79)
  const head = chest
    .clone()
    .add(
      V(
        tilt * 0.25,
        0.219 - fatigue * 0.024 - 0.025 * f.guard - 0.015 * (move?.shoulders ?? 0),
        0.097 - 0.02 * defensive,
      ),
    )
    .addScaledVector(recoil, 0.72)
  const parts = {
    hip,
    chest,
    head,
    look: head
      .clone()
      .add(
        V(recoil.x * 1.55 - tilt * 0.26, -0.016 + recoil.y * 1.34 - fatigue * 0.055 + dip * 0.28, 0.32),
      ),
    across: V(1, 0, 0).applyAxisAngle(up, twist),
    belt: V(1, 0, 0).applyAxisAngle(up, pelvis),
  }

  for (const s of [1, -1]) {
    const left = s === 1,
      k = left ? 'l' : 'r',
      j = left ? 5 : 12,
      active = s === move?.side
    const shoulder = chest.clone().addScaledVector(parts.across, 0.212 * s)
    const guard = f.guard
    const tuck = move && !active ? move.shoulders : 0
    const loose = (1 - guard) * (1 - tuck)
    const drop =
      loose * ((left ? 0.061 : 0.018) + 0.023 * Math.sin(t * 4.4 + s + f.id) + 0.46 * recoil.length())
    let hand = head
      .clone()
      .add(
        V(
          s * (0.19 - 0.079 * guard - 0.056 * tuck + 0.24 * drop),
          -0.113 + guard * 0.121 - fatigue * 0.123 - f.low * 0.265 + 0.064 * tuck - drop,
          (left ? 0.262 : 0.163) -
            guard * (left ? 0.08 : 0.01) -
            tuck * (left ? 0.118 : 0.039) -
            f.brace,
        ),
      )
      .addScaledVector(recoil, -0.51)
    hand.y += b(j + 2).y * 0.042 - 0.015 + 0.012 * Math.sin(t * 7 + s)
    // Shorten the guard in the pocket, leaving a lane between the gloves.
    hand.z -= loose * close * (left ? 0.126 : 0.071)
    hand.x += s * loose * close * 0.026
    hand.y += loose * close * (left ? 0.036 : 0.021)
    if (s * f.load > 0) {
      hand.z -= 0.047 * Math.abs(f.load)
      hand.y -= 0.038 * Math.abs(f.load)
    }
    if (left) {
      hand.z += fake * (0.153 - close * 0.103)
      hand.y += fake * 0.118
      hand.x -= fake * 0.065
    }
    let pole = shoulder.clone().add(V((0.12 - 0.07 * guard - 0.05 * close) * s, -0.31, 0.072))
    let foot, knee
    if (walk) {
      hand = stride(j + 2).add(hip)
      hand.x += s * 0.024
      pole = stride(j + 1).add(hip)
      knee = stride(j + 4).add(hip)
      foot = stride(j + 5).add(hip)
      foot.y = Math.max(0.085, foot.y - 0.055)
      foot.x += s * 0.04
    } else if (sit) {
      foot = V(s * 0.26, 0.086, 0.436)
      knee = V(s * 0.233, 0.56, 0.42)
      hand = V(s * 0.21, 0.61, 0.49)
    } else {
      if (active) {
        strikeArm(move, phase, hip, hand, pole, fatigue)
        // The base turns to follow a circling rival, but once released
        // a punch keeps its original line through peak extension.
        if (a.aim) {
          hand.x += a.aim.x * move.extension
          hand.y += (a.aim.y - 1.635 + 0.049 * fatigue) * move.extension
        }
        hand.applyAxisAngle(up, wrap(a.heading - yaw) * move.extension)
        // Allow the elbow to flare when there is less space to extend.
        pole.x += s * close * move.shoulders * 0.103
        pole.y += move.shoulders * (move.style === 3 ? -0.052 : 0.069)
      }
      const step = f.feet[left ? 0 : 1]
      const planted = step.start == null ? 1 : 1 - clamp((step.at.y - 0.086) / 0.048)
      let turn = 0,
        pitch = left ? 0 : 0.063
      if (active) {
        turn = [-0.072, 0.55, -0.458, 0.47][move.style] * move.hips * planted
        pitch += [0.03, 0.246, 0.185, 0.19][move.style] * move.hips * planted
      }
      if (carry) {
        // Let the previous hand come home while the other hand leaves guard.
        const blend = 1 - ease(phase / (a.interrupted ? 1 : active ? 0.29 : 0.46))
        if (blend > 0) {
          hand.lerp(localPoint(carry, 'hand' + k), blend)
          pole.lerp(localPoint(carry, 'elbow' + k), blend)
          const boot = carry.pose['boot' + k]
          const previous = wrap(Math.atan2(boot.x, boot.z) - carry.yaw + yaw - step.angle)
          turn = mix(turn, previous, blend)
          pitch = mix(pitch, boot.y, blend)
        }
      }
      if (active && a.plane) {
        const { contact, normal } = a.plane
        const world = hand.clone().applyAxisAngle(up, yaw).add(pos)
        const depth = world.sub(contact).dot(normal)
        // Give the pad a few millimetres of travel, then rebound from contact.
        const since = a.age - a.contactAge
        const stop = 0.018 - 0.056 * a.compression * ease(since / 0.083)
        if (depth > stop) hand.addScaledVector(normal.clone().applyAxisAngle(up, -yaw), stop - depth)
      }
      const plantedBoot = pivot(step, pos, yaw, turn, pitch)
      foot = plantedBoot.foot
      const boot = (parts['boot' + k] = plantedBoot.boot)
      knee = hip
        .clone()
        .add(V(0.16 * s, -0.43, 0.16 * s))
        .addScaledVector(boot, 0.34)
    }
    // Respect the elbow's flexion limit before solving the arm. Otherwise
    // a tight guard starts a fall with an already overstretched hinge.
    const reach = hand.clone().sub(shoulder).clampLength(0.263, 0.657)
    hand.copy(shoulder).add(reach)
    Object.assign(parts, {
      ['shoulder' + k]: shoulder,
      ['hand' + k]: hand,
      ['elbow' + k]: pole,
      ['knee' + k]: knee,
      ['foot' + k]: foot,
    })
  }
  // Sink at the knees when a long step would otherwise pull the rear boot off the canvas.
  if (fight) {
    let sink = 0
    for (const s of [1, -1]) {
      const start = hip.clone().addScaledVector(parts.belt, 0.119 * s)
      const ankle = parts[s === 1 ? 'footl' : 'footr']
      const length = start.distanceTo(ankle)
      sink = Math.max(sink, 1.14 * (length - 0.923))
    }
    if (sink > 0) {
      for (const key of ['hip', 'chest', 'head', 'look', 'shoulderl', 'shoulderr', 'elbowr', 'elbowl'])
        parts[key].y -= sink
      if (move?.side !== 1) parts.handl.y -= sink
      if (move?.side !== -1) parts.handr.y -= sink
    }
  }
  for (const [key, v] of Object.entries(parts)) {
    v.applyAxisAngle(up, yaw)
    if (key !== 'across' && key !== 'belt' && !key.startsWith('boot')) v.add(pos)
  }
  return parts
}
export function blendPose(a, b, amount) {
  const p = {}
  for (const key in b) p[key] = a[key]?.clone().lerp(b[key], amount) ?? b[key].clone()
  return p
}
