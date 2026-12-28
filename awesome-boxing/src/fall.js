import R from '@dimforge/rapier3d-compat'
import { Matrix4, Quaternion } from 'three'
import { V, up, clamp } from './pose.js'

export const physicsReady = R.init()
const rotation = (q) => new Quaternion(q.x, q.y, q.z, q.w)
export function joint(start, end, pole, a, b) {
  const dir = end.clone().sub(start)
  const distance = clamp(dir.length(), Math.abs(a - b) + 0.001, a + b - 0.0001)
  dir.normalize()
  const k = (a * a - b * b + distance * distance) / (2 * distance)
  const normal = pole.clone().sub(start)
  normal.addScaledVector(dir, -normal.dot(dir)).normalize()
  return start
    .clone()
    .addScaledVector(dir, k)
    .addScaledVector(normal, Math.sqrt(Math.max(0, a * a - k * k)))
}
// Spawn bodies from the exact striking pose. All segment endpoints are stored in local space.
export class Fall {
  constructor(p, impact, point, { velocity = V(), kind = 1, fatigue = 0 } = {}) {
    // Use the actual base of support, including a step already in progress.
    // A narrow or single-foot stance gives way faster than two planted feet.
    const lateral = p.across.clone().setY(0).normalize()
    const span = p.footl.clone().sub(p.footr).setY(0)
    const center = p.hip.clone().lerp(p.chest, 0.37).addScaledVector(velocity, 0.095)
    const load = clamp(center.sub(p.footr).dot(span) / Math.max(0.04, span.lengthSq()))
    const offBalance = clamp(
      Math.abs(load - 0.5) * 1.34 +
        Math.max(0, Math.max(p.footl.y, p.footr.y) - 0.125) * 5 +
        fatigue * 0.31,
    )
    const side = load > 0.5 ? 1 : -1
    const direction = impact.clone().setY(0).normalize()
    const power = clamp(impact.length() * 0.32, 0.26, 1.15)
    const bodyShot = kind >= 4
    const drift = velocity.clone().setY(0).clampLength(0, 1.45).multiplyScalar(0.72)
    drift.addScaledVector(direction, power * (0.23 + 0.28 * offBalance))
    drift.addScaledVector(lateral, side * (0.09 + 0.17 * offBalance))
    this.support = []
    this.age = 0

    const w = (this.world = new R.World(V(0, -9.81, 0)))
    w.timestep = 1 / 120
    w.numSolverIterations = 10
    w.createCollider(R.ColliderDesc.cuboid(4, 0.1, 4).setTranslation(0, -0.1, 0).setFriction(0.94))
    for (const s of [1, -1])
      for (const y of [0.35, 0.65, 0.95, 1.23]) {
        w.createCollider(
          R.ColliderDesc.cuboid(3.15, 0.045, 0.04)
            .setTranslation(0, y, s * 3.08)
            .setRestitution(0.44),
        )
        w.createCollider(
          R.ColliderDesc.cuboid(0.04, 0.045, 3.15)
            .setTranslation(s * 3.08, y, 0)
            .setRestitution(0.44),
        )
      }
    const binds = (this.binds = [])
    function segment(a, b, r, mass, parent, keys, axis, hinged = false) {
      const center = a.clone().lerp(b, 0.5),
        dir = b.clone().sub(a)
      const vertical = dir.clone().normalize()
      const q = axis
        ? new Quaternion().setFromRotationMatrix(
            new Matrix4().makeBasis(axis, vertical, V().crossVectors(axis, vertical)),
          )
        : new Quaternion().setFromUnitVectors(up, vertical)
      const body = w.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(...center.toArray())
          .setRotation(q)
          .setLinvel(drift.x, 0, drift.z)
          .setAngularDamping(3.2)
          .setLinearDamping(0.48),
      )
      w.createCollider(
        R.ColliderDesc.capsule(Math.max(0.01, dir.length() * 0.5 - r * 0.66), r)
          .setMass(mass)
          .setFriction(0.8),
        body,
      )
      const local = (v) => v.clone().sub(center).applyQuaternion(q.clone().invert())
      let link
      if (parent) {
        // Local X is the same world bend axis on both sides of the knee or elbow.
        const desc = hinged
          ? R.JointData.revolute(parent.local(a), local(a), V(1, 0, 0))
          : R.JointData.spherical(parent.local(a), local(a))
        link = w.createImpulseJoint(desc, parent.body, body, true)
        link.setContactsEnabled(false)
        if (hinged) link.setLimits(0.01, 2.44)
      }
      binds.push({ body, keys: keys.map((key) => [key, local(p[key])]) })
      return { body, local, link }
    }
    const torso = segment(p.hip, p.chest, 0.167, 42, null, ['hip', 'chest', 'shoulderl', 'shoulderr'])
    const head = segment(p.chest, p.head, 0.124, 7, torso, ['head', 'look'])
    // Store local reference orientations for compliant hip, shoulder and neck limits.
    const relativeToChest = rotation(torso.body.rotation()).invert()
    this.torso = torso.body
    this.limits = []
    const limit = ({ body }, range, stiffness, damping) => {
      const rest = relativeToChest.clone().multiply(rotation(body.rotation()))
      this.limits.push({ body, range, stiffness, damping, rest })
    }
    limit(head, 0.39, 0.55, 0.022)
    this.side = p.across.clone().applyQuaternion(rotation(torso.body.rotation()).invert())
    this.belt = p.belt.clone().applyQuaternion(rotation(torso.body.rotation()).invert())
    for (const k of ['l', 'r']) {
      const sh = p['shoulder' + k],
        hand = p['hand' + k],
        foot = p['foot' + k]
      const h = p.hip.clone().addScaledVector(p.belt, k === 'l' ? 0.11 : -0.11)
      const elbow = joint(sh, hand, p['elbow' + k], 0.27, 0.39)
      const knee = joint(h, foot, p['knee' + k], 0.45, 0.49)
      const armAxis = elbow.clone().sub(sh).cross(hand.clone().sub(elbow)).normalize()
      const legAxis = knee.clone().sub(h).cross(foot.clone().sub(knee)).normalize()
      const arm = segment(sh, elbow, 0.076, 4, torso, [], armAxis)
      const leg = segment(h, knee, 0.101, 10, torso, [], legAxis)
      limit(arm, 1.33, 0.51, 0.007)
      limit(leg, 0.91, 1.83, 0.065)
      segment(elbow, hand, 0.098, 3, arm, ['hand' + k], armAxis, true)
      const shin = segment(knee, foot, 0.089, 6, leg, ['foot' + k], legAxis, true)
      const weak = (k === 'l' ? 1 : -1) === side
      // Soft extension and unequal range keep both heels from folding
      // under the pelvis when the fighter lands on their back.
      shin.link.setLimits(0.025, weak ? 1.99 : 1.48)
      shin.link.configureMotorPosition(weak ? 0.82 : 0.38, weak ? 23 : 42, 5.1)
      shin.link.setMotorMaxForce(weak ? 19 : 35)
      shin.body.collider(0).setFriction(0.57)
      const planted = foot.y < 0.13
      // The loaded knee folds first. The other boot can catch a short
      // stumbling step along the direction of travel before losing purchase.
      const anchor = foot.clone().setY(0.087)
      if (!weak || !planted) anchor.addScaledVector(drift, planted ? 0.105 : 0.21)
      const duration = (weak ? 0.115 : 0.245) * (1 - 0.47 * offBalance)
      this.support.push({
        shin: shin.body,
        link: shin.link,
        local: shin.local(foot),
        anchor,
        duration,
        weak,
        released: false,
      })
      const bend = legAxis.clone().multiplyScalar((weak ? 0.72 : 0.22) + offBalance * 0.29)
      shin.body.applyTorqueImpulse(bend, true)
      leg.body.applyTorqueImpulse(bend.negate(), true)
      binds.push(
        { body: arm.body, keys: [['elbow' + k, arm.local(elbow)]] },
        { body: leg.body, keys: [['knee' + k, leg.local(knee)]] },
      )
    }
    // Transfer the vertical component only to the head. Bound the lever
    // arm of each impulse so a chin strike cannot vault the pelvis.
    const neck = direction.clone().multiplyScalar(bodyShot ? 1.4 : 9.8)
    neck.y = bodyShot ? -1.4 : clamp(impact.y * 3.9, -2, 5.1)
    const jaw = point.clone().sub(p.head).clampLength(0, 0.074).add(p.head)
    head.body.applyImpulseAtPoint(neck.multiplyScalar(power), jaw, true)
    const push = direction.clone().multiplyScalar((bodyShot ? 17 : 10) * power)
    push.y = -3.7 - 6 * offBalance
    const at = p.hip
      .clone()
      .lerp(p.chest, bodyShot ? 0.12 : 0.84)
      .addScaledVector(lateral, 0.084 * side)
    torso.body.applyImpulseAtPoint(push, at, true)
  }
  step() {
    this.age += 1 / 120
    for (const leg of this.support) {
      const { shin, local, anchor, duration, weak } = leg
      // When the sole loses purchase the boot can slide on its heel.
      // Release the unloaded leg first so the two knees don't lock
      // together beneath the pelvis as the weight comes down.
      if (this.age >= duration) {
        if (!leg.released) {
          leg.released = true
          shin.collider(0).setFriction(weak ? 0.32 : 0.16)
          shin.collider(0).setFrictionCombineRule(R.CoefficientCombineRule.Min)
          leg.link.configureMotorPosition(weak ? 0.54 : 0.16, weak ? 34 : 67, 6.4)
          leg.link.setMotorMaxForce(weak ? 23 : 43)
        }
        continue
      }
      const foot = local.clone().applyQuaternion(rotation(shin.rotation())).add(shin.translation())
      const grip = clamp((duration - this.age) * 18)
      const correction = anchor.clone().sub(foot).multiplyScalar(12).sub(shin.velocityAtPoint(foot))
      correction.y = Math.min(0, correction.y)
      shin.applyImpulseAtPoint(correction.clampLength(0, 2.8).multiplyScalar(grip * 0.84), foot, true)
    }
    // Apply paired angular impulses only beyond the free cone of the ball joint.
    const torso = this.torso
    const base = rotation(torso.rotation())
    for (const { body, rest, range, stiffness, damping } of this.limits) {
      const delta = base.clone().multiply(rest).multiply(rotation(body.rotation()).invert())
      const excess = 2 * Math.acos(Math.min(1, Math.abs(delta.w))) - range
      if (excess <= 0) continue
      const axis = V(delta.x, delta.y, delta.z)
        .normalize()
        .multiplyScalar(delta.w < 0 ? -1 : 1)
      const speed = V().copy(body.angvel()).sub(torso.angvel()).dot(axis)
      const torque = axis.multiplyScalar(Math.max(0, stiffness * excess - speed * damping))
      body.applyTorqueImpulse(torque, true)
      torso.applyTorqueImpulse(torque.negate(), true)
    }
    this.world.step()
    const pose = {}
    for (const { body, keys } of this.binds) {
      const q = rotation(body.rotation()),
        c = body.translation()
      for (const [key, v] of keys) pose[key] = v.clone().applyQuaternion(q).add(c)
    }
    const q = rotation(this.binds[0].body.rotation())
    pose.across = this.side.clone().applyQuaternion(q)
    pose.belt = this.belt.clone().applyQuaternion(q)
    return pose
  }
  free() {
    this.world.free()
  }
}
