import { Vector3, Box3, Ray } from 'three'

export const v = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
export const up = v(0, 1, 0)
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
export const core = v(0, 0, 19)
export const raised = (p, height = 1) => p.clone().addScaledVector(up, height)
export const near = (a, b, r) => a.distanceToSquared(b) <= r * r
export const cast = (origin, direction) => new Ray(origin, direction.clone().normalize())

// Geometry and hit testing use the same slabs. A given (x,z) can have several floors.
export class Arena {
  constructor(map) {
    this.map = map
    this.h = [5.5, 6, 7, 5.75, 6.5][map]
    this.side = [10, 12, 9, 8.5, 11.5][map]
    this.cross = [1, 5, -2, 3.5, -4][map]
    this.blocks = []
    const add = (x, y, z, w, h, d, kind = 'stone') => {
      const size = v(w, h, d),
        p = v(x, y, z)
      const block = { p, size, box: new Box3().setFromCenterAndSize(p, size), kind }
      this.blocks.push(block)
      return block
    }
    const { h, side: s, cross: z } = this
    add(0, -1, -1, 46, 2, 54, 'floor')
    add(0, h - 0.45, z, 2 * s - 5, 0.9, 4, 'arch')
    this.bridge = add(0, h - 0.48, -10, 2 * s - 5, 0.96, 4, 'bridge')
    if (map === 2) this.turnedBridge = add(0, h - 0.48, -10, 4, 0.96, 2 * s - 5, 'bridge')
    this.gates = []
    this.vents = []
    if (map === 3) this.snowbank = add(0, 1.6, -15.5, 7.8, 3.2, 2, 'snow')
    if (map === 4) {
      add(0, h - 0.45, 6, 2 * s - 5, 0.9, 3, 'gallery')
      for (const sign of [-1, 1]) {
        for (const z of [-12, 3, 13]) this.vents.push(v(sign * (z === 3 ? 4 : 2.5), 0.034, z))
        this.vents.push(v(sign * 20.6, 0.034, 4))
      }
    }
    for (const k of [-1, 1]) {
      add(k * s, h - 0.48, 0, 5, 0.96, 24, 'gallery')
      for (const l of [-10, z, 10]) add(k * s, (h - 1) / 2, l, 3, h - 1, 2.9, 'pillar')
      add(k * 22.75, 2, -1, 1, 4, 54, 'wall')
      add(k * 17, 1.6, -5 + k * 2, 2.8, 3.2, 3.5, 'pillar')
      if (map === 3) {
        add(k * 14.5, h - 0.45, 3.5, 7, 0.9, 5, 'gallery')
        add(k * 16, 2.4, 3.5, 3, 4.8, 4, 'pillar')
        add(k * 4.8, 1, -6, 1.9, 2, 3, 'pillar')
      }
      if (map === 4) {
        add(k * 18, h - 0.45, 6, 8, 0.9, 3, 'gallery')
        add(k * 18, 2.8, 6, 3, 5.6, 3, 'pillar')
        this.gates.push(add(k * 19.2, 2.3, -13.45, 6.5, 4.6, 0.26, 'gate'))
      }
      if (map === 0) {
        add(k * 19, h - 0.45, -6, 6.5, 0.9, 15, 'tunnel')
        this.gates.push(add(k * 19, 2.3, -13.45, 6.5, 4.6, 0.26, 'gate'))
      }
      // Shallow solid steps at both ends of the gallery.
      for (const dir of [-1, 1])
        for (let i = 0; i < 16; i++) {
          let y = (h * (16 - i)) / 16
          add(k * s, y / 2, dir * (12 + (i + 0.5) * 0.625), 5, y, 0.625, 'steps')
        }
      if (map === 1) {
        add(k * 18, 2.3, 8, 4, 4.6, 3, 'pillar')
        add(k * 17, h - 0.48, 8, 5, 0.96, 4, 'gallery')
      }
      if (map === 2) {
        add(k * 16, h - 0.5, 0, 9, 1, 4, 'gallery')
        add(k * 18, 1.8, 8, 2.5, 3.6, 5, 'pillar')
      }
    }
    add(0, 1, 25.8, 46, 2, 0.6, 'wall')
    add(0, 1, -27.8, 46, 2, 0.6, 'wall')
    this.shift(0)
  }
  shift(wave) {
    this.wave = wave
    this.changed = wave % 2 === 1
    this.flooded = this.map === 1 && this.changed
    this.turn = this.map === 2 && this.changed
    this.bridge.off = this.map !== 1 && this.changed
    if (this.snowbank) this.snowbank.off = !this.changed
    if (this.turnedBridge) this.turnedBridge.off = !this.turn
    for (const gate of this.gates) gate.off = this.changed
    this.drop = false
  }
  floor(x, z, limit = Infinity) {
    let y = 0
    for (const b of this.blocks) {
      const { min, max } = b.box
      if (
        !b.off &&
        x >= min.x &&
        x <= max.x &&
        z >= min.z &&
        z <= max.z &&
        max.y <= limit &&
        max.y > y
      )
        y = max.y
    }
    return y
  }
  clear(p, margin = 0.24) {
    return (
      Math.abs(p.x) < 22 &&
      p.z < 25 &&
      p.z > -27 &&
      !this.blocks.some((b) => {
        const { min, max } = b.box
        return (
          !b.off &&
          p.y < max.y - 0.01 &&
          p.y + 1.7 > min.y &&
          p.x > min.x - margin &&
          p.x < max.x + margin &&
          p.z > min.z - margin &&
          p.z < max.z + margin
        )
      })
    )
  }
  surface(ray, layer = 'all', limit = Infinity) {
    let result
    const p = v()
    for (const b of this.blocks) {
      if (b.off || (layer !== 'all' && b.box.min.y > 2)) continue
      if (!ray.intersectBox(b.box, p)) continue
      const d = ray.origin.distanceTo(p)
      if (d >= limit || d < 0.002) continue
      limit = d
      const n = v()
      for (const axis of ['y', 'x', 'z']) {
        if (Math.abs(p[axis] - b.box.max[axis]) < 0.001) {
          n[axis] = 1
          break
        }
        if (Math.abs(p[axis] - b.box.min[axis]) < 0.001) {
          n[axis] = -1
          break
        }
      }
      result = { p: p.clone(), n, b, d }
    }
    if (layer === 'ceiling') {
      // Pick the underside of the permanent span from a cutaway overhead plan.
      const span = this.blocks.find((b) => b.kind === 'arch')
      const t = (span.box.min.y - ray.origin.y) / ray.direction.y
      const q = ray.at(t, v())
      if (Math.abs(q.x) < span.size.x / 2 && Math.abs(q.z - this.cross) < 2 && t > 0)
        return { p: q, n: v(0, -1, 0), b: span, d: t }
    }
    return result
  }
  sight(a, b) {
    return !this.surface(cast(a, b.clone().sub(a)), 'all', a.distanceTo(b) - 0.04)
  }
  // Ground, gallery, climbing and outer lanes meet at the same objective.
  route(lane, sign = 1) {
    const { side: s, h, map, cross: z } = this
    let x = s * sign,
      c = sign * 2.2
    const path = [v(sign * 4, 0, -26)]
    if (lane === 'rift') {
      if (this.flooded)
        return [v(c, h, z), v(x, h, z), v(x, h, 12), v(x, 0, 22), v(sign * 3, 0, 22), core.clone()]
      if (map === 3) return [v(sign * 3, 0, -2), v(-sign * 2.7, 0, 6), v(c, 0, 14), core.clone()]
      if (map === 4)
        return [v(sign * 5, 0, 0), v(sign * 4, 0, 3), v(sign * 2.5, 0, 13), core.clone()]
      return [v(c, 0, -3.5), v(c, 0, 12), core.clone()]
    }
    if (lane === 'climb') {
      path.push(
        v(x, 0, -23),
        v(x + sign * 4, 0, -16),
        v(x + sign * 3, 0, -10),
        v(x + sign * 2, h, -10),
        v(x, h, -8),
      )
    } else if (lane === 'high' || (lane === 'low' && this.flooded)) {
      path.push(v(x, 0, -22), v(x, h, -12), v(x, h, -10))
      if (!this.bridge.off) {
        x = -x
        path.push(v(x, h, -10))
      }
    } else if (lane === 'outer') {
      return [
        ...path,
        v(sign * 19.8, 0, -23),
        v(sign * 20.6, 0, 13),
        v(sign * 14, 0, 22.6),
        v(sign * 6, 0, 22.6),
        core.clone(),
      ]
    } else {
      if (map === 3) {
        const bend = this.changed ? 5.01 : 1.48
        return [
          ...path,
          v(sign * bend, 0, -18),
          v(sign * bend, 0, -13),
          v(c, 0, -8),
          v(-c, 0, z),
          v(c, 0, 14),
          core.clone(),
        ]
      }
      if (map === 4)
        return [
          ...path,
          v(sign * 2.5, 0, -12),
          v(-sign * 4, 0, 3),
          v(-sign * 2.5, 0, 13),
          core.clone(),
        ]
      return [...path, v(c, 0, -12), v(map === 1 ? -c : c, 0, z), v(c, 0, 12), core.clone()]
    }
    path.push(v(x, h, z))
    if (!this.turn) {
      x = -x
      path.push(v(x, h, z))
    }
    if (map === 4 && !this.changed) {
      path.push(v(x, h, 6))
      x = -x
      path.push(v(x, h, 6))
    }
    return [...path, v(x, h, 12), v(x, 0, 22), v(sign * 3, 0, 22), core.clone()]
  }
  lanes() {
    return this.map !== 1 && this.changed ? ['low', 'outer', 'high'] : ['low', 'high', 'low']
  }
}
