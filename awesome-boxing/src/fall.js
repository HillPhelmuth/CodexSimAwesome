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
  constructor(p, impact, point) {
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
      if (parent) {
        // Local X is the same world bend axis on both sides of the knee or elbow.
        const desc = hinged
          ? R.JointData.revolute(parent.local(a), local(a), V(1, 0, 0))
          : R.JointData.spherical(parent.local(a), local(a))
        const link = w.createImpulseJoint(desc, parent.body, body, true)
        link.setContactsEnabled(false)
        if (hinged) link.setLimits(0.01, 2.44)
      }
      binds.push({ body, keys: keys.map((key) => [key, local(p[key])]) })
      return { body, local }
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
    limit(head, 0.47, 0.81, 0.014)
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
      limit(leg, 0.72, 2.68, 0.029)
      segment(elbow, hand, 0.098, 3, arm, ['hand' + k], armAxis, true)
      segment(knee, foot, 0.089, 6, leg, ['foot' + k], legAxis, true)
      binds.push(
        { body: arm.body, keys: [['elbow' + k, arm.local(elbow)]] },
        { body: leg.body, keys: [['knee' + k, leg.local(knee)]] },
      )
    }
    torso.body.applyImpulseAtPoint(impact.clone().multiplyScalar(55), point, true)
    head.body.applyImpulseAtPoint(impact.clone().multiplyScalar(8), point, true)
  }
  step() {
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
