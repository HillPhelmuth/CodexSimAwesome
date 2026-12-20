import { Radiance, beam, burst, conflagration, rifts } from './radiance.js'
import * as T from 'three'
import { v, raised, clamp, cast, up, core } from './arena.js'
import { heroModel } from './heroes.js'
import { enemyModel, poseCreature } from './creatures.js'
import { towerModel, part, shape, halo, group, gold, ink } from './models.js'
import { heroes, towers, enemies } from './content.js'
import { body, weakSpots, traversalTarget } from './combat.js'
import { range, center, pick, preview, proposal } from './build.js'
import { World } from './world.js'

function transparent(color, opacity = 0.6) {
  return new T.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: T.DoubleSide,
  })
}
const colors = new WeakMap()
function tint(o, mat) {
  o.traverse((child) => {
    if (!child.isMesh) return
    if (!colors.has(child)) colors.set(child, child.material)
    child.material = mat ?? colors.get(child)
  })
}
export class View {
  constructor(canvas, overlay, g) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.gl.shadowMap.enabled = true
    this.gl.shadowMap.type = T.PCFShadowMap
    this.gl.shadowMap.autoUpdate = false
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(61, 1, 0.08, 155)
    this.overhead = new T.OrthographicCamera(-26, 26, 26, -26, 0.1, 160)
    this.ctx = overlay.getContext('2d')
    this.g = g
    this.world = new World(this.scene, g.arena)
    this.lights = new Radiance(this.scene, g.map)
    this.avatars = heroes.map((_, i) => heroModel(i))
    for (const h of this.avatars) this.scene.add(h.root)
    this.dynamic = new Map()
    this.templates = new Map()
    this.pale = transparent(0x716382, 0.63)
    this.ghost = transparent(0x38ffce, 0.54)
    this.alt = transparent(0xffd96a, 0.62)
    this.circle = halo(this.scene, this.ghost, 0, 1)
    this.landing = halo(this.scene, transparent(0x5bffdf, 0.46), 0, 1.32)
    this.foot = halo(this.scene, this.ghost, 0, 1.8)
    this.effects = []
    this.mouse = new T.Vector2()
    this.pan = v(0, 0, 1)
    this.orbit = 0
    this.zoom = 23
    this.resize()
  }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.gl.domElement
    this.w = w
    this.h = h
    this.gl.setPixelRatio(Math.min(devicePixelRatio, 1.45))
    this.gl.setSize(w, h, false)
    this.ctx.canvas.width = w
    this.ctx.canvas.height = h
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  layout(state) {
    const { g } = this,
      h = g.player
    let cam
    const tactical = state.tactical
    this.layer = tactical ? state.layer : 'all'
    if (tactical) {
      cam = this.overhead
      cam.top = this.zoom
      cam.bottom = -this.zoom
      cam.left = (-this.zoom * this.w) / this.h
      cam.right = -cam.left
      cam.updateProjectionMatrix()
      cam.position.copy(this.pan).add(v(0, 51, 25).applyAxisAngle(up, this.orbit))
      cam.lookAt(this.pan)
    } else {
      cam = this.camera
      const angle = new T.Euler(g.pitch, g.yaw, 0, 'YXZ')
      const focus = raised(h.p, 1.63)
      const offset = v(1.19, 0.25, 2.57).applyEuler(angle)
      const wall = g.arena.surface(cast(focus, offset), 'all', offset.length() + 0.18)
      if (wall) offset.setLength(Math.max(0.09, wall.d - 0.22))
      cam.position.copy(focus).add(offset)
      cam.rotation.copy(angle)
      if (g.shake > 0) cam.position.y += Math.sin(g.time * 83) * g.shake * 0.32
      this.avatars[g.hero].root.visible = offset.length() > 1
    }
    cam.updateMatrixWorld()
    this.active = cam
    const caster = new T.Raycaster()
    caster.setFromCamera(tactical ? this.mouse : new T.Vector2(), cam)
    const ray = caster.ray
    const hit = g.arena.surface(ray, this.layer)
    state.ray = ray
    state.aim = hit ? hit.p : ray.at(60, v())
    this.target = null
    let nearest = hit?.d || 60
    // Align shoulder shots with the crosshair even at close range.
    for (const e of g.foes) {
      if (e.hp <= 0) continue
      const weak = weakSpots(e, g.map)
      for (const p of weak.length ? weak.map((s) => s.p) : [body(e)]) {
        const d = p.distanceTo(ray.origin)
        if (d < nearest && ray.distanceToPoint(p) < 0.72) {
          state.aim = ray.closestPointToPoint(p, v())
          nearest = d
          this.target = e
        }
      }
    }
    state.hover = pick(g, ray, this.layer)
    state.plan = preview(g, hit, state.build, state.moving)
    state.pair = state.hover ? proposal(g, state.hover) : null
    if (
      state.build < 0 &&
      !state.hover &&
      state.last &&
      g.towers.includes(state.last) &&
      g.time < state.lastTime
    ) {
      state.pair = proposal(g, state.last)
    }
    if (state.build >= 0 && hit && !tactical && !g.arena.sight(raised(h.p, 1.5), hit.p))
      state.plan.reason = 'Move into view'
    if (!tactical && state.build < 0 && !h.travel && !h.dash) {
      const target = traversalTarget(g, ray)
      this.landing.visible = !!target
      if (target) this.landing.position.copy(raised(target.end, 0.1))
    } else this.landing.visible = false
  }
  template(key, make) {
    if (!this.templates.has(key)) this.templates.set(key, make())
    return this.templates.get(key)
  }
  tower(type) {
    return this.template(type, () => towerModel(type)).clone()
  }
  object(key, make) {
    if (!this.dynamic.has(key)) {
      const obj = make()
      this.dynamic.set(key, obj)
      this.scene.add(obj)
    }
    const obj = this.dynamic.get(key)
    obj.visible = true
    obj.userData.frame = this.frame
    return obj
  }
  effect(a, b, color, width = 1, opacity = 1, kind = 'line') {
    let m = this.effects[this.index]
    if (!m) {
      m = part(this.scene, 'cyl', transparent(color, opacity), 0, 0, 0, 1)
      this.effects.push(m)
    }
    this.index++
    m.visible = true
    m.material.color.set(color)
    m.material.opacity = opacity
    m.geometry = shape(kind === 'line' ? 'cyl' : kind)
    if (kind === 'line') {
      const delta = b.clone().sub(a)
      m.position.copy(a).lerp(b, 0.5)
      m.scale.set(width, delta.length(), width)
      m.quaternion.setFromUnitVectors(up, delta.normalize())
    } else {
      m.position.copy(a)
      m.scale.setScalar(width)
      m.rotation.set(kind === 'ring' || kind === 'disc' ? -Math.PI / 2 : 0, 0, 0)
    }
    return m
  }
  mark(p, text, color, health, large = false) {
    const q = p.clone().project(this.active)
    if (q.z < -1 || q.z > 1 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) return
    const x = (this.w * (q.x + 1)) / 2,
      y = (this.h * (1 - q.y)) / 2
    const ctx = this.ctx
    if (health !== undefined) {
      const w = large ? 65 : 33
      ctx.fillStyle = '#131421bb'
      ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6)
      ctx.fillStyle = color
      ctx.fillRect(x - w / 2, y, w * clamp(health, 0, 1), 4)
    }
    if (text) {
      ctx.font = 'bold 15px "Barlow Condensed",sans-serif'
      ctx.lineWidth = 3
      ctx.strokeStyle = '#151624ee'
      ctx.textAlign = 'center'
      ctx.strokeText(text, x, y - 5)
      ctx.fillStyle = color
      ctx.fillText(text, x, y - 5)
    }
  }
  minimap() {
    if (this.w < 750 || this.h < 500) return
    const { ctx: c, g } = this
    const size = clamp(this.h * 0.2, 108, 169)
    c.save()
    c.translate(clamp(this.w * 0.02, 12, 26) + size / 2, 153 + size / 2)
    c.scale(size / 56, size / 56)
    c.fillStyle = '#07172de0'
    c.strokeStyle = '#efd38bb0'
    c.lineWidth = 0.5
    c.beginPath()
    c.roundRect(-25, -28, 50, 56, 3)
    c.fill()
    c.stroke()
    c.strokeStyle = '#f8dfb253'
    c.lineWidth = 0.52
    for (const sign of [-1, 1])
      for (const lane of new Set(g.arena.lanes())) {
        c.beginPath()
        for (const p of g.arena.route(lane, sign)) c.lineTo(p.x, p.z)
        c.stroke()
      }
    if (g.breaches && g.breachTime <= 2.5) {
      c.strokeStyle = '#ffbc4f'
      c.lineWidth = 0.85
      for (const k of [-1, 1]) {
        const p = g.arena.route('rift', k)[0]
        c.beginPath()
        c.arc(p.x, p.z, 1.61 + 0.31 * Math.sin(g.time * 11), 0, Math.PI * 2)
        c.stroke()
      }
    }
    c.fillStyle = '#67ece4'
    c.beginPath()
    c.moveTo(0, 16)
    c.lineTo(2.3, 19)
    c.lineTo(0, 22)
    c.lineTo(-2.3, 19)
    c.fill()
    for (const t of g.towers) {
      c.fillStyle = t.disabled > 0 ? '#e37aff' : '#5de2ff'
      c.fillRect(t.p.x - 0.75, t.p.z - 0.75, 1.5, 1.5)
    }
    for (const e of g.foes) {
      c.fillStyle = e.armor ? '#ffdc59' : '#' + enemies[e.type].color.toString(16).padStart(6, '0')
      c.beginPath()
      c.arc(e.p.x, e.p.z, e.armor ? 2.15 : 1, 0, Math.PI * 2)
      c.fill()
    }
    c.translate(g.player.p.x, g.player.p.z)
    c.rotate(-g.yaw)
    c.fillStyle = '#fff'
    c.beginPath()
    c.moveTo(0, -3)
    c.lineTo(1.9, 1.6)
    c.lineTo(0, 0.9)
    c.lineTo(-1.9, 1.6)
    c.closePath()
    c.fill()
    c.restore()
  }
  render(state) {
    this.frame = (this.frame || 0) + 1
    this.index = 0
    const { g } = this,
      t = g.time,
      h = g.player
    this.ctx.clearRect(0, 0, this.w, this.h)
    // Reuse the static shadow map until architecture or a defense changes.
    const key = [
      g.wave,
      g.arena.drop,
      this.layer,
      ...g.towers.map((o) => [o.id, ...o.p.toArray(), ...o.n.toArray()]),
    ].join()
    if (this.shadowKey !== key) {
      this.shadowKey = key
      this.gl.shadowMap.needsUpdate = true
    }
    this.world.update(g, this.layer)
    const lights = this.lights
    lights.begin(this.active, t)
    rifts(this)
    if (g.map === 3) lights.motes.material.size = g.hazardTime > 0 ? 0.72 : 0.32
    for (const vent of g.arena.vents)
      lights.draw(vent, 0xff4510, 3.13, 0.47 + 0.14 * Math.sin(g.time * 4 + vent.z), true)
    for (const o of this.world.chandeliers)
      if (o.visible) lights.draw(o.position, 0xed7cff, 4.735, 0.92)
    lights.draw(raised(core, 2.6), 0x1adaff, 6.73, 0.85)
    lights.draw(raised(core, 0.065), 0x00ceff, 8.5, 0.71, true)
    for (const k of [-1, 1]) {
      const q = v(k * 4, 1.79, -26.22)
      lights.draw(q, 0xff3908, 6.47, 0.96)
      lights.draw(v(k * 4, 0.027, -25), 0xff3a08, 6, 0.891, true)
      const portal = this.effect(q, null, 0xffbe3a, 2.62 + 0.13 * Math.sin(t * 4), 0.86, 'ring')
      portal.rotation.x = 0
      const gem = this.effect(q, null, 0xff9924, 0.893, 0.937, 'gem')
      gem.scale.y = 1.87
      gem.rotation.y = t * 2
      for (const z of [-8, 8]) {
        lights.draw(v(k * 6.58, 2.06, z), 0xff811e, 3 + Math.sin(t * 11 + z) * 0.293, 0.91)
        lights.draw(v(k * 6.58, 0.08, z), 0xff7c19, 4, 0.641, true)
      }
    }
    this.scene.fog.density = state.tactical ? 0.004 : 0.012
    for (const [i, a] of this.avatars.entries()) {
      a.root.visible =
        i === g.hero &&
        !h.dead &&
        (state.tactical || this.camera.position.distanceTo(raised(h.p, 1.6)) > 1)
      if (!a.root.visible) continue
      a.root.position.copy(h.p)
      a.root.rotation.y = g.yaw
      a.animate(h, t)
      if (!state.tactical) {
        const gem = a.root.getObjectByName('focus')
        if (gem)
          lights.draw(gem.getWorldPosition(v()), heroes[i].color, [0.571, 0.91, 0.31][i], 0.61)
      }
    }
    const shadow = (p, r) => {
      const top = g.arena.floor(p.x, p.z, p.y + 0.3)
      lights.draw(v(p.x, top + 0.035, p.z), 0x0c092b, r * 1.91, 0.86, true, true)
    }
    shadow(h.p, 1.28)
    if (h.dash && g.hero === 2) this.effect(raised(h.p, 1.4), h.dash.end, 0xffefbf, 0.055)
    if (state.tactical) this.mark(raised(h.p, 2.3), 'YOU', '#ffffff')
    this.mark(raised(core, 4.65), '◆ CORE', '#75faff', g.core / 500, true)
    for (const tower of g.towers) {
      const { type, p, n } = tower,
        s = towers[type]
      const o = this.object(tower, () => this.tower(type))
      o.position.copy(p)
      o.quaternion.setFromUnitVectors(up, n)
      const head = o.getObjectByName('head')
      if (tower.aim && ![1, 4, 5, 7, 14].includes(type)) {
        const dir = v(...tower.aim)
          .sub(head.getWorldPosition(v()))
          .applyQuaternion(o.quaternion.clone().invert())
        head.rotation.y = Math.atan2(dir.x, dir.z)
        head.rotation.x = -Math.atan2(dir.y, Math.hypot(dir.x, dir.z))
      }
      if ([4, 5, 7].includes(type)) head.rotation.y = t * 0.68
      if (tower.disabled > 0 || state.moving === tower) tint(o, this.pale)
      else {
        if (o.userData.grey) tint(o)
        const gem = o.getObjectByName('focus')
        if (gem) {
          const point = gem.getWorldPosition(v())
          lights.draw(
            point.addScaledVector(this.active.position.clone().sub(point).normalize(), 0.351),
            type === 4 ? 0x0089ff : s.color,
            2 + 0.28 * Math.sin(t * 4),
            0.61,
          )
          if (tower.cd > s.delay - 0.19) lights.flare(point, s.color, 1.3, 0.55)
        }
      }
      o.userData.grey = tower.disabled > 0 || state.moving === tower
      if (n.y === 1) shadow(p, 1.83)
      if (
        tower.level > 1 &&
        state.tactical &&
        tower !== state.hover &&
        tower.hp >= s.hp &&
        tower.disabled <= 0
      )
        this.mark(raised(center(tower), 0.762), 'Lv ' + tower.level, '#efc4ff')
      if (tower.disabled > 0 || tower.hp < s.hp || tower === state.hover)
        this.mark(
          raised(center(tower), 0.86),
          tower.disabled > 0
            ? 'DISABLED'
            : tower === state.hover
              ? s.name + ' · Lv ' + tower.level
              : '',
          '#63f8dc',
          tower.hp / s.hp,
        )
    }
    for (const e of g.foes) {
      const o = this.object(e, () => this.template(e.type, () => enemyModel(e.type, g.map)).clone())
      o.position.copy(e.p)
      o.rotation.set(e.type === 'climber' && e.index === 4 ? -1.34 : 0, e.yaw, 0, 'YXZ')
      poseCreature(o, e)
      if (e.freeze > 0) {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257
          const ice = this.effect(
            e.p
              .clone()
              .add(v(0.71 * Math.cos(a), e.type === 'drake' ? 1.66 : 0.441, 0.71 * Math.sin(a))),
            null,
            i % 2 ? 0x36d2ff : 0xb8faff,
            0.59,
            0.76,
            'gem',
          )
          ice.scale.y = 1.32 + (i % 2) * 0.662
          ice.rotation.set(0.36 * Math.sin(a), 0, -0.36 * Math.cos(a))
        }
      }
      const lens = o.getObjectByName('focus')
      if (lens) {
        const pos = lens.getWorldPosition(v())
        pos.add(
          v(Math.sin(e.yaw), 0, Math.cos(e.yaw)).multiplyScalar(e.armor?.length ? 0.418 : 0.211),
        )
        lights.draw(
          pos,
          e.freeze > 0 ? 0x00dbff : enemies[e.type].color,
          e.armor ? 3.65 : 1.42,
          0.74,
        )
      }
      if (e.type === 'sapper' || e.type === 'mender') {
        const tint = enemies[e.type].color
        for (const joint of o.children)
          if (joint.userData.motion === 'cast') {
            const p = joint.localToWorld(v(joint.userData.side * 0.318, -0.06, 0.493))
            lights.draw(p, tint, 0.9 + Math.max(0, e.strike) * 2, 0.79)
          }
      }
      if (e.type === 'gunner' && e.strike > 0.25 && lens)
        lights.flare(lens.getWorldPosition(v()), 0xff6412, 1.6, 0.88)
      if (e.burn > 0) lights.draw(body(e), 0xff5211, 3.39, 0.93)
      if (e.flash > 0) lights.flare(raised(body(e), 0.58), 0xffdb86, 1.52, e.flash * 8.6)
      shadow(e.p, e.armor ? 4.35 : e.type === 'brute' ? 2.5 : 1.67)
      if (e.burn > 0 || e.oil > 0 || e.stun > 0)
        this.effect(
          raised(e.p, 0.19),
          null,
          e.burn > 0 ? 0xff6119 : e.oil > 0 ? 0x442015 : 0xffd251,
          2,
          0.89,
          'ring',
        )
      if (e.link?.disabled > 0) beam(this, body(e), center(e.link), 0xd257ff, 0.068, 0.83)
      for (const { p } of weakSpots(e, g.map)) {
        this.effect(p, null, 0xffea32, 1.16, 1, 'gem').rotation.y = t * 3
        const ring = this.effect(p, null, 0xff6713, 1.56 + 0.1 * Math.sin(t * 8), 1, 'ring')
        ring.quaternion.copy(this.active.quaternion)
        lights.flare(p, 0xffbf00, 2.2, 0.72)
        // Keep the aim marker visible from the side or rear of an armored boss.
        if (g.arena.sight(this.active.position, p)) {
          const q = p.clone().project(this.active)
          if (q.z >= -1 && q.z <= 1) {
            const x = ((q.x + 1) * this.w) / 2,
              y = ((1 - q.y) * this.h) / 2
            const radius = 7 + Math.sin(t * 5) * 1.3
            this.ctx.save()
            this.ctx.translate(x, y)
            this.ctx.rotate(Math.PI / 4)
            this.ctx.strokeStyle = '#88360d'
            this.ctx.lineWidth = 4
            this.ctx.strokeRect(-radius, -radius, 2 * radius, 2 * radius)
            this.ctx.strokeStyle = '#ffe97f'
            this.ctx.lineWidth = 2
            this.ctx.strokeRect(-radius, -radius, 2 * radius, 2 * radius)
            this.ctx.restore()
          }
        }
      }
      if (
        (this.target === e ||
          e.hp < e.max ||
          e.armor ||
          e.link?.disabled > 0 ||
          (e.type === 'mender' && e.heal > 1)) &&
        g.arena.sight(this.active.position, body(e))
      ) {
        this.mark(
          raised(
            body(e),
            e.armor
              ? 3.54
              : e.type === 'brute' || e.type === 'mender' || e.type === 'sapper'
                ? 1.63
                : 1.32,
          ),
          this.target === e && !e.armor
            ? enemies[e.type].name.toUpperCase()
            : e.type === 'sapper'
              ? 'SAPPER'
              : e.type === 'mender'
                ? 'HEALER'
                : e.armor?.some((hp) => hp > 0)
                  ? 'HIT GOLD'
                  : '',
          e.freeze > 0
            ? '#83f0ff'
            : e.type === 'mender'
              ? '#55ffca'
              : e.type === 'sapper'
                ? '#ed9aff'
                : '#ff8051',
          e.hp / e.max,
          !!e.armor,
        )
      }
    }
    for (const d of g.drops) {
      const o = this.effect(
        raised(d.p, 0.6 + Math.sin(t * 4 + d.p.z) * 0.18),
        null,
        d.runes ? 0xd891ff : 0x35ffe2,
        d.runes ? 0.68 : 0.52,
        1,
        'gem',
      )
      o.rotation.y = t * 2
      o.scale.y = 0.76
      if (d.runes) {
        const band = this.effect(o.position, null, 0xf6ceff, 1.042, 0.87, 'ring')
        band.rotation.x = 1.235
        band.rotation.y = t * 1.96
        lights.draw(o.position, 0xa226ff, 2.62, 0.91)
      } else lights.draw(o.position, 0x14f5ca, 1.83, 0.793)
    }
    for (const f of g.fields) conflagration(this, f, t)
    for (const f of g.effects) {
      const fade = f.life / f.duration,
        k = 1 - fade
      if (f.kind === 'hammer') {
        const hammer = this.object(f, () => {
          const model = group()
          part(model, 'cyl', gold, 0, 0, 0, 0.076, 1, 0.076)
          part(model, 'box', ink, 0, 0.39, 0, 0.74, 0.32, 0.36)
          for (const k of [-1, 1]) part(model, 'box', gold, k * 0.31, 0.39, 0, 0.12, 0.38, 0.4)
          return model
        })
        hammer.position.copy(f.p).lerp(f.end, Math.sin(Math.PI * k))
        hammer.rotation.set(k * 13, k * 7, 0)
        this.effect(f.p, hammer.position, f.color, 0.04, 0.36 * fade)
      } else if (f.kind === 'ember' || f.kind === 'arrow') {
        const tip = f.p.clone().lerp(f.end, Math.min(1, k * 1.65))
        const tail = f.p.clone().lerp(f.end, Math.max(0, k * 1.5 - 0.55))
        const ember = f.kind === 'ember'
        beam(this, tail, tip, ember ? 0xff4715 : f.color, ember ? 0.081 : 0.031, fade)
        if (ember) lights.flare(tip, 0xff6216, 1.71, fade)
        this.effect(tip, null, ember ? 0xffd35f : 0x9cffff, ember ? 0.36 : 0.125, fade, 'gem')
      } else if (f.kind === 'beam') {
        const origin =
          this.dynamic.get(f.source)?.getObjectByName('focus')?.getWorldPosition(v()) ?? f.p
        beam(this, origin, f.end, f.source?.type === 4 ? 0x008eff : f.color, f.r, fade)
      } else if (f.kind === 'ring') {
        const size = 2 * f.r * (1 - fade * fade)
        this.effect(f.p, null, f.color, size, fade, 'ring')
        this.effect(raised(f.p, 0.051), null, 0xfff6ca, size * 0.933, fade * fade, 'ring')
        lights.draw(f.p, f.color, size * 1.4, fade * 0.69, true)
      } else burst(this, f, k, fade)
    }
    if (state.tactical || g.phase === 'build')
      for (const k of [-1, 1]) this.mark(v(k * 4, 3.8, -26), 'ENEMY GATE', '#ffad76')
    const plan = state.plan,
      hover = state.hover,
      pair = plan?.pair || state.pair
    const ghost = plan?.t
    const focus = ghost || hover
    if (focus) {
      this.ghost.color.set(plan?.reason ? 0xff4141 : 0x24ffdc)
      this.foot.visible = true
      this.foot.position.copy(focus.p).addScaledVector(focus.n, 0.075)
      this.foot.quaternion.setFromUnitVectors(v(0, 0, 1), focus.n)
      this.circle.visible = true
      this.circle.position.copy(this.foot.position)
      this.circle.scale.setScalar(range(focus) * 2)
      this.circle.quaternion.copy(this.foot.quaternion)
      if (ghost) {
        const o = this.object('preview' + ghost.type, () => this.tower(ghost.type))
        o.traverse((child) => (child.castShadow = false))
        tint(o, this.ghost)
        o.position.copy(ghost.p)
        o.quaternion.setFromUnitVectors(up, ghost.n)
        this.effect(ghost.p, ghost.p.clone().addScaledVector(ghost.n, 3), this.ghost.color, 0.055)
      }
    } else this.foot.visible = this.circle.visible = false
    if (pair) {
      const result = pair.result
      const o = this.object('pair' + result.type, () => this.tower(result.type))
      o.traverse((child) => (child.castShadow = false))
      tint(o, this.alt)
      o.position.copy(result.p)
      o.quaternion.setFromUnitVectors(up, result.n)
    }
    if (this.layer === 'ceiling') {
      this.world.upper.visible = false
      this.effect(v(0, g.arena.h - 0.9, g.arena.cross), null, 0x6ffff4, 1, 0.25, 'box').scale.set(
        2 * g.arena.side - 5,
        0.06,
        4,
      )
    }
    for (const [k, o] of this.dynamic)
      if (o.userData.frame !== this.frame) {
        this.scene.remove(o)
        this.dynamic.delete(k)
      }
    for (let i = this.index; i < this.effects.length; i++) this.effects[i].visible = false
    if (!state.tactical && g.phase === 'fight') this.minimap()
    lights.end()
    this.gl.render(this.scene, this.active)
  }
  dispose() {
    const seen = new Set()
    for (const o of [this.scene, ...this.templates.values()])
      o.traverse((m) => {
        if (!m.isMesh && !m.isLine && !m.isPoints) return
        if (!seen.has(m.geometry)) {
          m.geometry.dispose()
          seen.add(m.geometry)
        }
        if (!seen.has(m.material)) {
          m.material.map?.dispose()
          m.material.dispose()
          seen.add(m.material)
        }
      })
    this.world.sky.dispose()
    this.world.sun.shadow.dispose()
    this.gl.dispose()
  }
}
