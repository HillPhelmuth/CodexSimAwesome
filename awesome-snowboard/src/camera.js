import * as T from 'three'
import { clamp, mix, height } from './mountain.js'

// Solve the minimum height of the boom tip from the entire sightline.
// The safety margin widens toward the near plane.
export function clearance(x, s, y, dx, ds) {
  const samples = Math.ceil(Math.hypot(dx, ds) * 3)
  let minimum = -Infinity
  for (let i = 1; i <= samples; i++) {
    const f = i / samples
    const floor = height(x + dx * f, s + ds * f)
    minimum = Math.max(minimum, y + (floor + 0.09 + 0.59 * f - y) / f)
  }
  return minimum
}

export function cameraRig(camera, focus) {
  let yaw = 0,
    lift = 0,
    previousMode = -1,
    age = -1,
    boom = 0,
    ahead = 0
  return (p, pose, view, snap) => {
    const mode = view.mode
    const pov = mode === 1 || mode === 2
    const step = p.age - age
    const cut = snap || step < 0 || step > 0.24 || previousMode !== mode
    const ease = (a, b, rate) => (cut ? b : mix(a, b, 1 - Math.exp(-step * rate)))
    previousMode = mode
    age = p.age
    const ground = height(p.x, p.s)
    const hip = pose.hips.clone().applyQuaternion(pose.board)
    const head = pose.head.clone().applyQuaternion(pose.board)
    const load = p.load ?? p.edge,
      shoulders = p.shoulders ?? p.lean
    const down = pose.down
    const centre = new T.Vector3(
      p.x + hip.x * 0.57,
      Math.max(ground + 0.39, p.y + 0.8 + 0.77 * p.sink - 0.36 * down),
      -p.s + hip.z * 0.57,
    )
    // On the lift the seat, hanger and cable belong in the shot. Keep only
    // the near-lens guard when a tower passes directly through the camera.
    focus.set(centre.x, centre.y, centre.z, pov || p.ride ? 0 : 1)
    if (pov && p.ride) {
      // Look uphill, away from the backrest.
      camera.position.set(p.x, p.y + (mode === 1 ? 1.35 : 1.1), -p.s + 0.24)
      camera.lookAt(p.x, camera.position.y + 0.7, -p.s + 14)
      previousMode = -1
      return
    }
    if (pov) {
      const chest = mode === 2
      const look = p.dir + (0.12 * load + 0.06 * p.edge) * (1 - down)
      yaw = ease(yaw, look, chest ? 14 : 19)
      const x = Math.sin(yaw),
        s = Math.cos(yaw)
      const side = clamp(hip.x * 0.55 + head.x * 0.26, -0.39, 0.39) * (1 - down)
      const px = p.x + x * (chest ? 0.21 : 0.095) + side
      const ps =
        p.s + s * (chest ? 0.21 : 0.095) - clamp(hip.z * 0.55 + head.z * 0.26, -0.34, 0.34) * (1 - down)
      const mount = chest ? mix(hip.y, head.y, 0.57) : head.y
      const offset = clamp(mount, chest ? 0.7 : 1, chest ? 1.23 : 1.5)
      lift = ease(lift, mix(offset, 0.54, down), chest ? 16 : 11)
      const y = Math.max(height(px, ps) + 0.48, p.y + lift + 0.48 * p.sink)
      camera.position.set(px, y, -ps)
      ahead = ease(ahead, p.pitch * 3 - p.impact * 1.15 - 0.34 * p.weight, chest ? 13 : 8)
      camera.lookAt(px + x * 14, y - (chest ? 8.9 : 5.7) + ahead, -ps - s * 14)
      camera.rotateZ((chest ? -0.195 : -0.109) * load - 0.09 * shoulders + down * (p.side || 1) * 0.36)
      return
    }

    const orbit = mode === 4,
      drone = mode === 3
    const dir = orbit ? view.yaw : drone ? 0.63 * Math.sin(0.35 * p.age) - 0.48 : p.dir * 0.83 - 0.34
    yaw = orbit || drone ? dir : ease(yaw, dir, 8.7)
    const desired = orbit
      ? view.distance
      : drone
        ? 11 + p.speed * 0.15
        : 3.51 + p.speed * 0.049 + 0.34 * down
    boom = orbit ? desired : ease(boom, desired, 5.5)
    const dx = -boom * Math.sin(yaw),
      ds = -boom * Math.cos(yaw)
    const rise = orbit ? view.rise : drone ? 6.85 : 1.86 - 0.42 * down
    const base = Math.max(ground, p.y)
    const min = clearance(p.x, p.s, Math.max(base + 0.24, centre.y - 0.41), dx, ds) - base
    const target = Math.max(min, rise + boom * 0.28)
    lift = orbit ? target : Math.max(min, ease(lift, target, 6))
    camera.position.set(p.x + dx, base + lift, -p.s - ds)
    if (orbit) camera.lookAt(centre)
    else {
      const lead = drone ? 2.95 : 0.62
      camera.lookAt(
        centre.x + lead * Math.sin(p.dir),
        centre.y + (drone ? 0.82 : 0.49) - 0.17 * down,
        centre.z - lead * Math.cos(p.dir),
      )
      camera.rotateZ(-0.027 * load)
    }
  }
}
