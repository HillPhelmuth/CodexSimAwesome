import { Quaternion } from 'three'
import { V, clamp, relative, pose, blendPose } from './pose.js'
import { recover, reactionState } from './exchange.js'

const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const heading = (from, to) => Math.atan2(to.x - from.x, to.z - from.z)

// The two white pads occupy opposite ends of the x = -z diagonal.
// Prefer a short exit that does not pass over the falling opponent.
export function countRoute(winner, down) {
  const start = winner.pos,
    fallen = down.pos
  const away = start.clone().sub(fallen).normalize()
  const tangent = V(-away.z, 0, away.x)
  const clearance = (a, b) => {
    const path = b.clone().sub(a)
    const fraction = clamp(fallen.clone().sub(a).dot(path) / (path.lengthSq() || 1))
    return a.clone().addScaledVector(path, fraction).distanceTo(fallen)
  }
  let best = Infinity,
    route
  for (const target of [V(2.43, 0, -2.43), V(-2.43, 0, 2.43)]) {
    // Try either side if the ropes block a straight step back.
    for (const arc of [0, -0.72, 0.72, -1.38, 1.38, -2.1, 2.1]) {
      const turn = start
        .clone()
        .addScaledVector(away, 0.54)
        .addScaledVector(tangent, arc)
        .clampScalar(-2.86, 2.86)
      const space = Math.min(clearance(start, turn), clearance(turn, target))
      const length = start.distanceTo(turn) + turn.distanceTo(target)
      const score =
        length +
        0.12 * Math.abs(arc) -
        1.27 * target.distanceTo(fallen) +
        20 * Math.max(0, 0.973 - space) +
        2 * Math.max(0, 1.42 - clearance(turn, target))
      if (score < best) {
        best = score
        route = { target, turn }
      }
    }
  }
  return route
}

function walkTo(g, f, goal, face, speed, dt) {
  const delta = goal.clone().sub(f.pos)
  const distance = delta.length()
  const step = Math.min(distance, dt * speed, dt * (distance * 6 + 0.13))
  f.velocity.copy(delta.normalize()).multiplyScalar(step / dt)
  f.pos.addScaledVector(f.velocity, dt)
  f.speed = f.velocity.length()
  const turn = heading(f.pos, face) - f.yaw
  f.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -dt * 3.4, dt * 3.4)
  f.pose = pose(f, g.time)
  if (f.scuff) {
    g.emit('step', { id: f.id, at: f.scuff })
    f.scuff = null
  }
}
export function retreat(g, f, o, dt) {
  const t = g.elapsed
  if (f.attack) {
    f.attack.age += dt
    if (f.attack.age >= f.attack.duration) f.attack = null
  }
  f.stagger.set(0, 0, 0)
  recover(f, dt)
  f.guard *= 0.88
  f.drive *= 0.91
  f.lean *= 0.91
  f.feint = f.feintTime = 0
  f.range = 1.8
  f.low *= 0.88
  f.slip *= 0.86
  f.pull *= 0.86
  f.roll *= 0.86
  f.weave *= 0.86
  f.hitAge += dt
  const route = g.route
  if (route.turn && f.pos.distanceTo(route.turn) < 0.17) route.turn = null
  walkTo(g, f, route.turn ?? route.target, o.pos, 1.82 * ease((t - 0.12) / 0.29), dt)
}

// Roll onto one hip, post a glove, set a knee, then push through the
// planted front boot. Work relative to where the physics body came to rest.
function supportPose(f, standing, kneel) {
  const at = (x, y, z) => relative(f.pos, f.yaw, x, y, z)
  const p = { ...standing }
  p.hip = kneel ? at(0, 0.502, -0.093) : at(-0.104, 0.235, -0.116)
  p.chest = kneel ? at(-0.045, 0.855, 0.207) : at(-0.163, 0.558, 0.213)
  p.head = kneel ? at(0, 0.986, 0.393) : at(-0.18, 0.678, 0.38)
  p.look = p.head.clone().add(relative(V(), f.yaw, 0, kneel ? -0.13 : -0.23, 0.28))
  p.handl = kneel ? at(0.25, 0.63, 0.36) : at(0.172, 0.36, 0.477)
  p.handr = kneel ? at(-0.29, 0.27, 0.32) : at(-0.42, 0.102, 0.193)
  p.elbowl = at(0.37, 0.42, 0.14)
  p.elbowr = at(-0.417, 0.33, 0.133)
  p.kneel = at(0.22, 0.54, 0.416)
  p.kneer = at(-0.27, 0.102, 0.014)
  p.footr = at(-0.215, 0.105, kneel ? -0.432 : -0.195)
  if (!kneel) p.footl = at(0.2, 0.096, 0.483)
  return p
}
function riseBetween(a, b, t) {
  const k = ease(t)
  const p = blendPose(a, b, k)
  // Preserve spine/neck lengths even when the fighter starts face down.
  for (const [root, end] of [
    ['hip', 'chest'],
    ['chest', 'head'],
    ['head', 'look'],
  ]) {
    const v = a[end].clone().sub(a[root]),
      w = b[end].clone().sub(b[root])
    const length = v.length() * (1 - k) + w.length() * k
    const turn = new Quaternion().setFromUnitVectors(v.normalize(), w.normalize())
    p[end] = v.applyQuaternion(new Quaternion().slerp(turn, k)).multiplyScalar(length).add(p[root])
  }
  return p
}
export function rise(g, o, f) {
  if (!g.rise) {
    const down = o.pose
    o.pos.copy(down.hip).setY(0).clampScalar(-2.54, 2.54)
    o.yaw = heading(o.pos, f.pos)
    Object.assign(o, reactionState(), {
      speed: 0,
      drive: 0,
      lean: 0,
      range: 1.8,
      feintTime: 0,
      feint: 0,
      feet: [],
      slip: 0,
      slipTime: 0,
      guard: 0,
      low: 0,
      stun: 0,
    })
    o.velocity.set(0, 0, 0)
    const standing = pose(o, g.time)
    g.rise = { down, post: supportPose(o, standing, false), knee: supportPose(o, standing, true) }
  }
  const { down, post, knee } = g.rise
  const u = 1 - (g.getUp - g.elapsed) / 2
  if (u < 0.4) o.pose = riseBetween(down, post, u / 0.4)
  else if (u < 0.66) o.pose = riseBetween(post, knee, (u - 0.4) / 0.26)
  else o.pose = riseBetween(knee, pose(o, g.time), (u - 0.66) / 0.34)
}

export function prepareRestart(g) {
  const [a, b] = g.f
  const axis = b.pos.clone().sub(a.pos).normalize()
  const mid = a.pos.clone().lerp(b.pos, 0.5).clampLength(0, 0.84)
  g.marks = [-1, 1].map((s) => mid.clone().addScaledVector(axis, s * 0.625))
  for (const f of g.f) {
    f.queue.length = 0
    f.guarding = false
    f.stun = f.slipTime = f.slip = f.roll = f.weave = f.pull = f.winded = 0
    f.forward = f.strafe = 0
  }
  g.rise = null
  g.transition('ready')
}
export function approach(g, dt) {
  for (const f of g.f) {
    f.guard += (0.74 * ease(g.elapsed / 0.56) - f.guard) * 0.08
    f.hitAge += dt
    walkTo(g, f, g.marks[f.id], g.f[1 - f.id].pos, 1.55 * ease(g.elapsed / 0.31), dt)
  }
  if (
    g.f.every(
      (f) => f.pos.distanceTo(g.marks[f.id]) < 0.005 && f.feet.every((step) => step.start == null),
    )
  ) {
    g.resetAI()
    g.history = []
    g.transition('fight')
    g.emit('box')
  }
}
