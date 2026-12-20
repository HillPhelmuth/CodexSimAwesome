import * as T from 'three'
import { v, raised } from './arena.js'

// Reuse the same radial falloff for luminous cores, ground contact and
// highlights. Depth testing keeps the additive light behind opaque scenery.
function falloff() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.08, 0.89],
    [0.18, 0.61],
    [0.31, 0.38],
    [0.57, 0.153],
    [0.79, 0.054],
    [1, 0],
  ])
    g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
export class Radiance {
  constructor(scene, map) {
    this.scene = scene
    this.map = map
    this.pool = []
    this.tex = falloff()
    this.geo = new T.PlaneGeometry()
    const cloud = new T.BufferGeometry(),
      coords = []
    for (let i = 0; i < (map >= 3 ? 460 : 180); i++)
      coords.push(19 * Math.sin(i * 9.23), 0.3 + ((i * 4.3) % 9), 23 * Math.sin(i * 2.399))
    cloud.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
    this.motes = new T.Points(
      cloud,
      new T.PointsMaterial({
        map: this.tex,
        size: 0.236,
        color: [0xffe092, 0xff9930, 0xbbfaff, 0xf0fbff, 0xff6014][map],
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(this.motes)
  }
  begin(cam, time) {
    this.cam = cam
    this.count = 0
    this.motes.visible = cam.isPerspectiveCamera
    this.motes.position.set(
      Math.sin(time * 0.62) * 1.6,
      Math.sin(time * 1.28) * 0.431,
      Math.cos(time * 0.28) * 2,
    )
    this.motes.rotation.y = time * 0.025
    if (this.map >= 3) {
      const pos = this.motes.geometry.attributes.position
      const drift = time * (this.map === 3 ? -1.51 : 1.11)
      for (let i = 0; i < pos.count; i++) {
        const y = i * 4.3 + drift
        pos.setY(i, y - Math.floor(y / 14) * 14 - 0.6)
      }
      pos.needsUpdate = true
    }
  }
  draw(p, c, size, opacity, ground = false, shade = false) {
    let m = this.pool[this.count]
    if (!m) {
      m = new T.Mesh(
        this.geo,
        new T.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false }),
      )
      this.pool.push(m)
      this.scene.add(m)
    }
    this.count++
    m.visible = true
    m.material.color.set(c)
    m.material.blending = shade ? T.NormalBlending : T.AdditiveBlending
    m.material.opacity = opacity
    m.position.copy(p)
    m.scale.setScalar(size)
    if (ground) m.rotation.set(-Math.PI / 2, 0, 0)
    else m.quaternion.copy(this.cam.quaternion)
    return m
  }
  flare(p, c, size, power) {
    this.draw(p, c, size * 2.6, power)
    this.draw(p, 0xfffce8, size, power).scale.y *= 0.11
    this.draw(p, c, size * 0.74, power).scale.x *= 0.096
  }
  end() {
    for (let i = this.count; i < this.pool.length; i++) this.pool[i].visible = false
  }
}

export function rifts(view) {
  const { g, lights } = view
  const active = g.phase === 'fight' && g.breaches && g.breachTime < 2.5
  if (!active && g.phase !== 'build') return
  for (const k of [-1, 1]) {
    const center = raised(g.arena.route('rift', k)[0], 0.048)
    const r = active ? 2.6 + Math.sin(g.time * 12) * 0.16 : 1.86
    const color = active ? 0xff4b12 : 0xea7724
    view.effect(center, null, color, r, active ? 1 : 0.78, 'ring')
    view.effect(center, null, color, r * 0.735, 0.7, 'ring')
    if (active) {
      lights.draw(center, color, 6, 1, true)
      view.effect(center, null, 0x7b2249, r * 0.717, 0.75, 'disc')
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + g.time * 2.9
        const p = v(Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.88).add(center)
        p.y += ((i + 0.22) * 0.27 + g.time * 1.13) % 1.26
        const spark = view.effect(p, null, i % 2 ? 0xff7621 : 0xffde6b, 0.107, 0.9, 'gem')
        spark.scale.y = 0.572
      }
    }
    view.mark(
      raised(center, active ? 2.4 : 0.63),
      active ? 'RIFT  ' + Math.ceil(g.breachTime) : 'RIFT',
      '#ffb267',
    )
  }
}

export function beam(view, a, b, c, width, power) {
  if (a.distanceToSquared(b) < 0.0001) return
  const core = Math.max(0.036, width) * (0.72 + power * 0.81)
  view.effect(a, b, c, core * 4.7, power * 0.135)
  view.effect(a, b, c, core * 2.36, power * 0.77)
  view.effect(a, b, 0xfffff3, core * 0.91, Math.min(1, power * 2.5))
  view.lights.draw(a, c, 1.82, power)
  view.lights.flare(b, c, 1.216, power)
  view.lights.draw(a.clone().lerp(b, 1 - power), c, 0.935, power)
}
export function conflagration(view, f, t) {
  const p = raised(f.p, 0.08)
  view.lights.draw(p, 0xff5000, f.r * 3.3, 0.97, true)
  view.effect(p, null, 0xf34e0c, f.r * 1.92, 0.32, 'disc')
  for (let i = 0; i < 15; i++) {
    const angle = i * 2.399
    const age = (t * 1.76 + i * 0.371) % 1
    const rad = f.r * Math.sqrt(i / 16)
    const q = v(Math.cos(angle) * rad, 0.17 + age * 1.41, Math.sin(angle) * rad).add(f.p)
    q.x += Math.sin(i + t * 7) * 0.15
    const o = view.effect(
      q,
      null,
      age < 0.26 ? 0xffef71 : 0xff6115,
      0.982 * (1 - age),
      0.86 * (1 - age),
      'gem',
    )
    o.scale.y = 1.47 - age * 0.79
    o.rotation.z = 0.4 * Math.cos(angle + t * 8)
    view.lights.draw(q, 0xff610c, 2.175 - age, 0.77 - age * 0.47)
  }
}
export function burst(view, f, k, fade) {
  const large = f.kind === 'burst'
  const energy = Math.min(1.75, f.r)
  if (large) view.lights.flare(f.p, f.color, energy * 2.07, fade)
  else view.lights.draw(f.p, f.color, 1.84, fade)
  for (let i = 0; i < (large ? 13 : 5); i++) {
    const velocity = v(
      Math.cos(i * 2.399),
      0.34 + (i % 4) * 0.537,
      Math.sin(i * 2.399),
    ).multiplyScalar((i % 3) * 0.27 + 0.58)
    const q = f.p.clone().addScaledVector(velocity, k * f.r)
    q.y -= 1.61 * energy * k * k
    const m = view.effect(
      q,
      null,
      i % 4 === 2 ? 0xfffbda : f.color,
      (large ? 0.19 : 0.12) * fade,
      fade,
      'gem',
    )
    m.scale.y = (large ? 0.69 : 0.36) * fade
    velocity.y -= 3.22 * k
    m.quaternion.setFromUnitVectors(v(0, 1, 0), velocity.normalize())
  }
}
