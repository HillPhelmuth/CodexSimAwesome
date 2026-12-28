import { MathUtils } from 'three'
import { V, clamp, relative } from './pose.js'

import { eyeTime } from './presentation.js'
export const isEyeView = (game, camera) =>
  camera === 'First person' &&
  (game.phase === 'fight' || (game.phase === 'count' && game.elapsed < eyeTime))

const smooth = MathUtils.smoothstep

// Follow the boxer's head without putting the lens in front of the fists.
// Aim part way towards a lateral dodge so the slip remains visible.
export function eyeView(game, aspect) {
  const me = game.f[game.player],
    other = game.f[1 - game.player]
  const counting = game.phase === 'count'
  const falling = counting && game.down === me.id
  const t = counting ? game.elapsed : 0
  const from = me.pose.head.clone()
  const forward = relative(V(), me.yaw, 0, 0, 1)
  const line = other.pos.clone().sub(me.pos).setY(0).normalize()
  const dist = me.pos.distanceTo(other.pos)
  const close = 1 - smooth(dist, 1, 1.53)
  // An inward step or an uppercut must never push the lens into the rival.
  from.addScaledVector(forward, -0.045 - 0.042 * close)
  from.y += 0.05
  const separation = other.pose.head.clone().sub(from).dot(line)
  if (separation < 0.69 && !falling) from.addScaledVector(line, separation - 0.69)
  const angle = 66 + close * 10 + clamp(1.45 - aspect) * 13
  let to,
    roll = 0
  if (falling) {
    const drop = smooth(t, 0.04, 0.78)
    from.y = Math.max(0.185, from.y)
    const gaze = me.pose.look.clone().sub(me.pose.head).normalize()
    // Limit bank and pitch as the ragdoll turns over.
    const sight = forward.clone().lerp(gaze, 0.42 * drop)
    sight.y = clamp(sight.y + 0.16 * drop, -0.42, 0.58)
    to = from.clone().add(sight)
    roll = clamp(me.pose.across.y, -0.85, 0.85) * 0.62 * drop
  } else {
    const head = other.pose.head
    const follow = counting ? smooth(t, 0, 0.46) : 0
    to = other.pos.clone().lerp(head, 0.38 + 0.62 * follow)
    to.y = 1.46 + (head.y - 1.6) * 0.24
    to.y += (head.y - 0.04 - to.y) * follow
    // Reserve the top of the image for the clock, even on a low slip.
    const horizontal = head.clone().sub(from).setY(0).length()
    const crown = Math.atan2(head.y + 0.207 - from.y, horizontal)
    const pitch = crown - Math.atan(0.666 * Math.tan((angle * Math.PI) / 360))
    const range = to.clone().sub(from).setY(0).length()
    to.y = Math.max(to.y, from.y + range * Math.tan(pitch))
  }
  return { from, to, angle, roll }
}

// This target is for the view rig only. Swept contact, replays and the
// opponent's reaction always use the original skeleton in ring space.
export function handTarget(cam, f, k, own, collapse = 0) {
  const local = f.pose['hand' + k].clone().applyMatrix4(cam.matrixWorldInverse)
  const depth = -local.z
  if (!own) {
    // Keep the opposing knuckle shell intact as it reaches the lens.
    local.z = -Math.max(0.292, depth)
    return local.applyMatrix4(cam.matrixWorld)
  }
  const left = k === 'l'
  const side = left ? -1 : 1
  const spread = clamp(cam.aspect / 1.42, 0.67, 1)
  const guard = f.guard
  const arm = f.attack && !f.attack.interrupted && f.attack.kind % 2 === (left ? 0 : 1)
  const u = arm ? f.attack.age / f.attack.duration : 0
  const drive = smooth(u, 0.08, 0.36) * (1 - smooth(u, 0.49, 0.88))
  const extension =
    Math.max(smooth(depth, 0.36, 0.59), drive * smooth(depth, 0.262, 0.435)) * (1 - collapse)
  const resting = V(
    side * spread * ((left ? 0.275 : 0.289) - 0.092 * guard),
    (left ? -0.191 : -0.215) + guard * 0.15 - 0.126 * f.low - 0.038 * f.fatigue,
    -(left ? 0.36 : 0.338) - guard * 0.015,
  )
  resting.x += clamp(local.x - side * 0.18, -0.12, 0.12) * 0.24
  resting.y += clamp(local.y + 0.11, -0.12, 0.12) * 0.42
  resting.z -= clamp(depth - 0.255, -0.09, 0.12) * 0.23
  if (left) {
    resting.y += 0.076 * f.feint
    resting.z -= 0.058 * f.feint
  }
  // A firing hand is free to cross the centerline. A retracting hand
  // rolls back to the appropriate cheek instead of passing through the eye.
  resting.lerp(local, extension)
  resting.y -= collapse * 0.69
  resting.z = Math.min(-0.307, resting.z)
  return resting.applyMatrix4(cam.matrixWorld)
}

// Keep the virtual shoulder sockets just below the frustum, even while
// slipping or falling. The same skinned rig and elbow solver drive both
// passes. Extension advances the corresponding socket to keep the arm in reach.
export function armRig(cam, f, collapse) {
  const point = (x, y, z) => V(x, y, z).applyMatrix4(cam.matrixWorld)
  const handl = handTarget(cam, f, 'l', true, collapse)
  const handr = handTarget(cam, f, 'r', true, collapse)
  const reach = (v) => smooth(-v.clone().applyMatrix4(cam.matrixWorldInverse).z, 0.405, 0.79)
  const l = reach(handl),
    r = reach(handr)
  const turn = (l - r) * 0.86
  const across = V(-Math.cos(turn), 0, -Math.sin(turn)).applyQuaternion(cam.quaternion)
  const height = -0.803 + 0.04 * (l + r) - collapse * 0.48
  const z = 0.034 - 0.145 * (l + r)
  const hip = point(0, height, z)
  const chest = point(0, height + 0.47, z)
  const head = point(0, 0, 0)
  const hook = f.attack?.kind % 4 === 2
  return {
    ...f.pose,
    hip,
    chest,
    head,
    look: point(0, 0, -1),
    belt: across,
    across,
    handl,
    handr,
    elbowl: point(
      -0.365 - (hook ? 0.29 * l : 0),
      -0.64 + (hook ? 0.58 * l : 0) - collapse * 0.43,
      -0.25,
    ),
    elbowr: point(0.365, -0.64 - collapse * 0.43, -0.25),
  }
}

// Draw only the player's skinned arms and leather after the ring. Retain
// the same lighting and reflection maps, without rendering a second shadow map.
export function drawHands(renderer, scene, cam) {
  const auto = renderer.autoClear,
    shadows = renderer.shadowMap.autoUpdate
  const mask = cam.layers.mask
  try {
    renderer.autoClear = false
    renderer.shadowMap.autoUpdate = false
    renderer.clearDepth()
    cam.layers.set(1)
    renderer.render(scene, cam)
  } finally {
    cam.layers.mask = mask
    renderer.autoClear = auto
    renderer.shadowMap.autoUpdate = shadows
  }
}
