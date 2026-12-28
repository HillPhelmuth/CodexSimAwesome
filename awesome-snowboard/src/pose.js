import * as T from 'three'
import { clamp, mix, normal, height } from './mountain.js'

const vec = (...args) => new T.Vector3(...args)
const smooth = (v) => {
  const u = clamp(v)
  return u * u * (3 - 2 * u)
}
const upAxis = vec(0, 1, 0),
  sideAxis = vec(0, 0, 1),
  across = vec(1, 0, 0)

// Two equal links. The pole chooses which way the knee or elbow bends.
// Limit reach at extension so neither sleeve nor trouser leg stretches.
export function bend(from, to, pole, length) {
  const axis = to.clone().sub(from)
  const d = Math.min(axis.length(), 1.99 * length)
  axis.normalize()
  to.copy(from).addScaledVector(axis, d)
  pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  return from
    .clone()
    .lerp(to, 0.5)
    .addScaledVector(pole, Math.sqrt(length * length - 0.25 * d * d))
}

export function crashPose(p) {
  if (!p.fall) return { down: 0, tuck: 0, turn: 0, roll: 0, pitch: 0 }
  const duration = p.duration || 1.65,
    t = duration - p.fall
  const hit = p.hit ?? 0.5,
    side = p.side || 1
  const down = smooth(t / 0.28) * smooth(p.fall / 0.64)
  const tuck = smooth(t / 0.19) * smooth(p.fall / 0.37)
  const turn = mix(p.twist || 0, side * (0.41 + 0.74 * hit), smooth(t / 0.68)) * smooth(p.fall / 0.56)
  const bounce = Math.sin(Math.min(1, t / 0.58) * Math.PI)
  // On harder hits, carry the roll past the shoulders and brace on the other side.
  const tumble = hit > 0.69
  const slide = smooth((t - 0.52) / 0.48) * down
  const roll =
    side *
      (tumble
        ? 4.73 * smooth(t / (0.91 - hit * 0.16)) + (2 * Math.PI - 4.73) * (1 - smooth(p.fall / 0.66))
        : (1.55 + 0.2 * bounce) * down) +
    slide * (0.14 * Math.sin(7 * t) * clamp(p.speed / 14) - 0.18)
  return {
    down,
    tuck,
    turn,
    roll,
    pitch: (side * 0.25 - (0.22 + hit * 0.65) * bounce) * down + 0.14 * slide * Math.sin(5 * t),
  }
}

export function solvePose(p) {
  const stance = p.switched ? -1 : 1,
    speed = clamp(p.speed / 24)
  const load = (p.load ?? p.edge) * stance,
    lag = (p.shoulders ?? p.lean) * stance
  const flex = p.flex || 0,
    reach = p.reach ?? Number(p.grab)
  const edge = p.edge * stance,
    lean = p.lean * stance
  const { down, tuck, turn, roll, pitch } = crashPose(p)
  const carving = p.air || p.ride || p.rail >= 0 ? 0 : 1 - down
  const grabEnd = p.trick === 'Nose grab' ? -1 : p.trick === 'Tail grab' ? 1 : 0
  const endGrab = Math.abs(grabEnd) * reach
  const yaw = p.ride
    ? -Math.PI / 2
    : (p.switched ? Math.PI : 0) - p.dir - p.rot + (p.fall ? -turn : p.brake * 1.07)
  const n = normal(p.x, p.s)
  const grade = Math.atan(n.ds * Math.cos(yaw) - n.dx * Math.sin(yaw))
  const bank = Math.atan((n.dx * Math.cos(yaw) + n.ds * Math.sin(yaw)) * Math.cos(grade))
  const boardAngle = (0.25 * edge + 0.19 * load) * carving
  const elevation = p.ride ? 0 : p.air ? stance * p.pitch - 0.47 * reach * grabEnd : grade
  const board = new T.Quaternion().setFromEuler(
    new T.Euler(
      elevation,
      yaw,
      (p.air || p.ride ? 0 : bank) - boardAngle - stance * (0.48 * p.roll + 0.27 * p.balance),
      'YXZ',
    ),
  )
  if (p.fall) {
    board.multiply(new T.Quaternion().setFromAxisAngle(across, pitch))
    board.multiply(new T.Quaternion().setFromAxisAngle(sideAxis, roll))
  }

  // The pelvis follows the loaded edge first. Shoulders lag through the edge
  // change, and the trailing hand opens when a turn tightens.
  const effort = clamp(Math.abs(load) * 0.6 + Math.abs(edge) * 0.54)
  const heel = clamp(-load - 0.33 * edge),
    toe = clamp(load + 0.33 * edge)
  const charge = p.charge
  const jump = p.air ? smooth(p.hang / 0.23) : 0
  const squat = clamp(
    0.16 * speed +
      0.44 * flex +
      0.21 * effort +
      0.15 * heel +
      0.23 * p.brake +
      0.14 * p.weight +
      0.83 * charge +
      0.31 * jump +
      0.13 * p.impact +
      0.68 * reach +
      0.63 * tuck,
    -0.18,
    1.1,
  )
  const y = 0.805 - 0.342 * squat
  const hips = vec(
    -0.087 - 0.094 * squat + 0.129 * load + 0.1 * lean + 0.031 * toe,
    y,
    -stance * (0.117 * p.weight + 0.052 * speed - 0.094 * charge - 0.063 * p.brake) +
      grabEnd * reach * 0.13,
  )
  hips.x = mix(hips.x, -0.038, tuck)
  hips.y -= reach * 0.064 - 0.057 * endGrab
  const counter = lag - load
  const tilt =
    (0.19 * load + 0.115 * edge - 0.26 * lean + 0.37 * heel - 0.24 * toe + 0.5 * bank) * carving
  const chest = new T.Quaternion().setFromEuler(
    new T.Euler(
      mix(
        -stance * (0.08 + 0.22 * p.weight + 0.12 * speed + 0.18 * lag) - 0.34 * elevation,
        grabEnd * 0.67,
        endGrab,
      ),
      stance * (0.38 + 0.27 * lag + 0.49 * counter + 0.16 * p.brake) -
        0.17 * p.spin -
        0.2 * grabEnd * reach,
      -0.27 - 0.26 * squat + tilt - 0.21 * reach + 0.27 * endGrab + 0.24 * tuck,
      'ZXY',
    ),
  )
  // Board hangs over the front edge, with the hips on the seat cushion.
  if (p.ride) {
    hips.set(-0.34, 0.694, 0)
    chest.setFromAxisAngle(sideAxis, -0.13)
  }
  const head = vec(0.067, 0.637, -0.035 * stance)
    .applyQuaternion(chest)
    .add(hips)
  const gaze = new T.Quaternion().setFromEuler(
    new T.Euler(
      -elevation * 0.55 + 0.06 - 0.13 * p.weight,
      (p.switched ? Math.PI : 0) -
        0.19 * stance -
        0.32 * p.edge -
        0.21 * p.lean -
        0.19 * p.spin -
        0.78 * p.brake,
      (boardAngle * 0.62 - 0.34 * bank) * carving,
      'YXZ',
    ),
  )
  if (p.ride) gaze.setFromAxisAngle(upAxis, -Math.PI / 2 + 0.18)
  const legs = [],
    arms = []
  for (const sign of [-1, 1]) {
    const lead = sign === -stance
    const hip = hips.clone().add(vec(0.005, 0, 0.111 * sign))
    const ankle = vec(-0.021, 0.155, sign * 0.294)
    const knee = bend(ankle, hip, vec(1, 0, 0.38 * sign - 0.36 * stance * load), 0.398)
    legs.push({ hip, knee, ankle })

    const shoulder = vec(0.005, 0.437, 0.207 * sign)
      .applyQuaternion(chest)
      .add(hips)
    const spread = clamp(
      0.39 * effort +
        0.53 * Math.abs(counter) +
        0.35 * jump +
        0.6 * Math.abs(p.balance) +
        0.56 * tuck +
        (p.rail >= 0 ? 0.52 : 0),
    )
    const pump = clamp((p.flexRate || 0) * 0.11, -1, 1)
    const forward = lead ? 1 : -1
    const sweep = stance * (0.35 * lag + 0.45 * counter - 0.2 * load)
    const hand = vec(
      0.215 + 0.06 * speed + forward * sweep + 0.1 * lean + 0.08 * pump,
      -0.485 + 0.26 * spread + forward * (0.185 * load - 0.18 * counter) + 0.104 * pump - 0.067 * charge,
      sign * (0.222 + 0.324 * spread + 0.07 * p.brake),
    ).add(shoulder)
    const grabs = sign === (grabEnd || 1)
    if (grabs) hand.lerp(vec(grabEnd ? 0.025 : 0.155, 0.072, grabEnd ? grabEnd * 0.7 : 0.045), reach)
    else hand.addScaledVector(vec(-0.21, 0.63, 0.29 * sign), reach)
    if (tuck) {
      const brace = smooth(1 - p.fall / 0.8)
      const swing = 0.12 * Math.sin(6 * p.fall + sign) * down
      hand.lerp(
        shoulder
          .clone()
          .add(
            vec(
              -Math.sin(roll) * (0.1 + brace * 0.23),
              -0.14 - 0.27 * brace + swing,
              (0.45 + swing) * sign,
            ),
          ),
        tuck,
      )
    }
    if (p.ride) hand.set(0.026, 0.736, 0.245 * sign)
    const elbow = bend(shoulder, hand, vec(-0.72, 0.05, 0.84 * sign), 0.369)
    arms.push({ shoulder, elbow, hand })
  }

  // Find support under the body in world space. During a roll the point of
  // contact moves from board edge to shoulder, helmet, glove and back to board.
  let base = p.y + 0.036
  const support = (point, radius) => {
    const q = point.clone().applyQuaternion(board)
    base = Math.max(base, height(p.x + q.x, p.s - q.z) + radius - q.y)
  }
  if (p.fall || p.sink > 0.02) {
    support(head, 0.185)
    for (const { shoulder } of arms) support(shoulder, 0.135)
    support(hips, p.fall ? 0.19 : -0.045)
    if (p.fall) {
      for (const { elbow, hand } of arms) {
        support(elbow, 0.091)
        support(hand, 0.099)
      }
      for (const { knee, ankle } of legs) {
        support(knee, 0.12)
        support(ankle, 0.155)
      }
      for (const sign of [-1, 1]) {
        support(vec(0, 0.051, 0.79 * sign), 0.086)
        support(vec(sign * 0.13, 0, 0), 0.03)
      }
      support(vec(-0.222, 0.23, 0).applyQuaternion(chest).add(hips), 0.111)
    }
  }
  return { board, base, hips, chest, head, gaze, arms, legs, down }
}
