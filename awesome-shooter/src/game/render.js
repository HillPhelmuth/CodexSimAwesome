import * as T from 'three'
import { Shapes, half } from './shapes.js'
import { lighting, buildWorld } from './world.js'
import { monster, viewModel } from './models.js'
import { at, ground, shades } from './maps.js'

const gold = 0xd89c59,
  iron = 0x352936
function treasure(b, item, time, ready) {
  const { type, x, y, z, value } = item
  const c = {
    health: '#30ffac',
    ammo: '#ffc544',
    armor: '#50afff',
    weapon: '#ffd979',
    secret: '#de62ff',
    key: shades[value],
  }[type]
  if (type === 'exit') {
    b.ring(x, y + 2, z, 5.66, ready ? '#fff4ad' : '#ff3f22')
    if (ready) {
      b.tube(x, y + 2, z, 5.14, 0.32, 5.14, '#ff5f18', half)
      for (let i = 0; i < 6; i++) b.ring(x, y + 2, z + 0.21, (time * 3 + i) % 5.35, '#ffeaa3')
    }
    return
  }
  b.local(
    x,
    y + Math.sin(time * 3 + x) * 0.14,
    z,
    time * 1.8,
    () => {
      if (type === 'key') {
        b.ring(0, 0.59, 0, 0.98, c)
        b.box(0, -0.34, 0, 0.21, 1.14, 0.22, c)
        b.box(0.19, -0.78, 0, 0.47, 0.2, 0.22, c)
        b.box(0.17, -0.43, 0, 0.38, 0.14, 0.22, c)
        if (!ready) for (const side of [-1, 1]) b.ring(0, 0, 0, 2.7, iron, side * 0.6, 0)
      } else if (type === 'weapon') {
        b.box(0, 0.09, 0, 2.2, 0.39, 0.43, iron)
        b.tube(-0.45, 0.21, 0, 0.22, 2, 0.24, gold, 0, 0, half)
        b.box(0.52, -0.25, 0, 0.31, 0.61, 0.3, iron, 0, 0, 0.35)
        b.box(0, 0.11, 0, 2.02, 0.12, 0.46, c)
      } else if (type === 'health') {
        b.box(0, 0, 0, 0.32, 1, 0.33, c)
        b.box(0, 0, 0, 1, 0.32, 0.33, c)
      } else if (type === 'ammo') {
        b.box(0, 0, 0, 1, 0.72, 0.61, iron)
        for (const j of [-1, 0, 1]) b.box(j * 0.28, 0, 0, 0.14, 0.49, 0.65, c)
      } else {
        b.rock(0, 0, 0, 0.92, 1.49, 0.94, c)
        b.ring(0, 0, 0, 1.51, gold)
      }
    },
    item.drop ? 0.65 : 1,
  )
  b.ring(x, y - (item.drop ? 0.57 : 0.9), z, type === 'key' || type === 'weapon' ? 2.5 : 1.27, c, half)
}

function furniture(b, game, low) {
  const { map, s } = game
  for (const room of map.rooms) {
    if (Math.hypot(room.x - game.p.x, room.z - game.p.z) > 46) continue
    const span = room.r * 6 - 1,
      time = s.time + room.id
    b.local(room.x, room.h, room.z, 0, () => {
      for (const side of [-1, 1]) {
        if (map.index === 1 || map.index === 3) {
          b.local(
            side * 7,
            8.18,
            0,
            0,
            () => {
              b.tube(0, -1.54, 0, 2.74, 3, 2.74, 0xaf7140)
              b.cone(0, -2.19, 0, 4, 3.6, 4, 0xaf7140)
              b.tube(0, -2.52, 0, 2.92, 0.18, 2.92, iron)
              b.tube(0, -3.79, 0, 4, 0.25, 4, gold)
              b.ball(0, -4.17, 0, 0.92, 1, 0.92, iron)
              b.tube(0, -0.37, 0, 2.89, 0.19, 2.89, gold)
            },
            1,
            side * Math.sin(time * 1.9) * 0.29,
          )
        } else if (map.index === 0 || map.index === 2) {
          b.local(side * (span - 0.1), 6.6, 0, half, () => {
            const spin = side * time * 0.62
            b.ring(0, 0, 0, 4.83, iron)
            b.ring(0, 0, 0, 4.15, gold)
            b.tube(0, 0, 0, 1.17, 0.92, 1.17, iron, half)
            b.tube(0, 0, 0, 0.57, 0.97, 0.57, map.index === 0 ? '#ff5d19' : '#b9ec3d', half)
            for (let n = 0; n < 12; n++) {
              const a = spin + (n * Math.PI) / 6
              b.box(Math.sin(a) * 2.45, Math.cos(a) * 2.45, 0, 0.58, 0.74, 0.33, iron, 0, 0, -a)
              if (n % 3 === 0)
                b.box(Math.sin(a) * 1.12, Math.cos(a) * 1.12, 0, 0.28, 1.96, 0.23, iron, 0, 0, -a)
            }
          })
        }
      }
      if (map.index === 4) {
        const pulse = 3.75 + 0.26 * Math.sin(time * 5)
        b.rock(0, 10.2, 0, pulse, pulse * 1.32, pulse, '#ff152b', 0, time)
        for (const side of [-1, 1]) b.ring(0, 10.2, 0, 7, gold, side * 0.54, time * side)
      }
      if (!low) {
        for (let i = 0; i < 45; i++) {
          const x = Math.sin(i * 17.6) * span,
            z = Math.sin(i * 42.1) * span,
            y = (i * 3.41 + time * 1.31) % 10
          b.rock(
            x + 0.37 * Math.sin(i + time),
            y,
            z,
            0.039,
            0.109,
            0.039,
            map.index === 2 ? '#daff6a' : '#ff872a',
          )
        }
      }
    })
  }
  for (const a of map.anchors) {
    const yaw = Math.atan2(game.p.x - a.x, game.p.z - a.z)
    b.ring(a.x, a.y, a.z, 2.17, gold, 0, yaw)
    b.ring(a.x, a.y, a.z, 1.67, '#ffce3f', 0, yaw)
    b.rock(a.x, a.y, a.z, 0.49, 0.86, 0.48, '#fff3af', 0, s.time)
    b.tube(a.x, a.y + 4, a.z, 0.12, 6, 0.12, iron)
  }
  for (const t of map.pads) {
    b.tube(t.x, t.y + 0.06, t.z, 3.89, 0.14, 3.89, iron)
    b.ring(t.x, t.y + 0.17, t.z, 3.54, '#32e2ff', half)
    for (let j = 0; j < 3; j++)
      for (const d of [-1, 1]) {
        b.box(t.x + d * 0.43, t.y + 0.2, t.z + j * 0.63 - 0.56, 1.06, 0.07, 0.21, '#a8faff', 0, -d * 0.56)
      }
  }
  for (const t of [map.gate, map.crack, ...map.drains]) {
    if (!game.blocked(t)) continue
    b.local(
      t.x,
      t.y,
      t.z,
      t.gate ? 0 : t.drain ? half : t.i === map.rooms[map.secrets[0]].i ? 0 : half,
      () => {
        b.slab(0, 4, 0, 6.05, 10, 6.01, iron)
        for (const n of [-1, 1]) {
          if (t.drain) {
            for (let i = -2; i <= 2; i++) b.box(i, 2, n * 3.08, 0.16, 6, 0.12, '#9dde0f')
            b.ring(0, 2, 3.19 * n, 2.1, shades.ruby)
          } else if (t.gate) {
            for (const side of [-1, 1]) {
              b.box(side * 2.7, 5, 3 * n, 0.42, 11, 0.45, gold)
              b.box(0, 3, 3 * n, 0.21, 7.8, 0.26, 0x732232, 0, 0, 0.74 * side)
            }
            map.keys.forEach((color, i) => {
              const x = (i - (map.keys.length - 1) / 2) * 1.31
              b.ring(x, 2.1, 3.21 * n, 1.15, shades[color])
              if (s.keys.includes(color)) b.rock(x, 2.1, 3.22 * n, 0.68, 0.94, 0.6, shades[color])
            })
          } else
            for (let i = 0; i < 7; i++) {
              b.box(
                (i % 2) * 0.25,
                1 + i * 0.51,
                3.04 * n,
                0.06,
                0.74,
                0.08,
                '#fe7943',
                0,
                0,
                (i % 2 ? 1 : -1) * 0.72,
              )
            }
        }
      },
    )
  }
}

export class Renderer {
  constructor(canvas) {
    this.gpu = new T.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.gpu.autoClear = false
    this.scene = new T.Scene()
    this.hand = new T.Scene()
    this.camera = new T.PerspectiveCamera(75, 1, 0.045, 300)
    this.gunCamera = new T.PerspectiveCamera(61, 1, 0.015, 5)
    this.fx = new Shapes(this.scene, true)
    this.gun = new Shapes(this.hand, true)
    this.flash = new T.PointLight(0xff9a3c, 0, 12)
    this.scene.add(this.flash)
    lighting(this.scene)
    lighting(this.hand, 1.2)
    this.effects = []
  }
  resize(settings) {
    const w = window.innerWidth,
      h = window.innerHeight
    this.gpu.setPixelRatio(Math.min(window.devicePixelRatio, 1.4) * (settings.low ? 0.72 : 1))
    this.gpu.setSize(w, h, false)
    for (const camera of [this.camera, this.gunCamera]) {
      camera.aspect = w / h
      camera.updateProjectionMatrix()
    }
  }
  change(map) {
    this.effects.length = 0
    if (this.map === map) return
    this.world?.dispose()
    this.map = map
    this.world = buildWorld(this.scene, map)
  }
  effect(e, low) {
    if (e.type === 'bits') {
      if (this.effects.length > 360) return
      const floor = ground(at(this.map, e.pos.x, e.pos.z), e.pos.x, e.pos.z)
      for (let i = 0; i < e.count * (low ? 0.4 : 1); i++) {
        const size = e.chunk ? 0.09 + Math.random() * 0.24 : 0.025 + Math.random() * 0.077
        this.effects.push({
          type: 'piece',
          ...e.pos,
          color: e.chunk ? parseInt(e.color.slice(1), 16) : e.color,
          size,
          floor,
          vx: Math.random() * 12 - 6,
          vy: Math.random() * 10,
          vz: Math.random() * 12 - 6,
          life: e.chunk ? 1.6 : 0.44,
        })
      }
    } else if (e.type === 'boom' || e.type === 'beam' || e.type === 'arc') {
      this.effects.push({ ...e, life: e.type === 'boom' ? 0.27 : e.type === 'arc' ? 0.14 : 0.055 })
    }
  }
  render(game, settings, dt) {
    const { scene, gpu, camera, fx: b } = this
    const { map, p, s } = game,
      time = s.time
    const jitter = () => settings.shake * p.shake * (Math.random() - 0.5)
    camera.position.set(p.x, p.y + 1.55 + Math.sin(p.bob) * 0.038, p.z)
    camera.rotation.set(p.pitch + jitter() * 0.077, -p.yaw + jitter() * 0.06, jitter() * 0.12, 'YXZ')
    camera.fov = settings.fov + p.streak * 56 + (p.rope ? 6 : 0)
    camera.updateProjectionMatrix()
    this.flash.position.copy(camera.position)
    this.flash.intensity = p.flash * 350
    this.world.update(p)
    b.reset()
    furniture(b, game, settings.low)
    for (const l of s.loot) treasure(b, l, time, s.rooms[l.room]?.cleared)
    for (const e of s.enemies) {
      const tile = at(map, e.x, e.z)
      b.tube(e.x, ground(tile, e.x, e.z) + 0.087, e.z, e.height * 0.76, 0.025, e.height * 0.59, 0x191621)
      monster(b, e, time)
      if (e.protected) {
        const core = { x: e.x, y: e.y + e.height * 0.6, z: e.z }
        for (const side of [-1, 1]) b.ring(core.x, core.y, core.z, 8.3, '#57eaff', side * 1.1, time)
        for (const other of s.enemies)
          if (other.guard === e.id) {
            b.rod(core, { x: other.x, y: other.y + other.height * 0.56, z: other.z }, 0.06, '#57eaff')
          }
      }
      if (e.aim && e.kind === 's') b.rod({ ...e, y: e.y + e.height * 0.55 }, e.aim, 0.039, '#ff216d')
    }
    for (const q of s.shots) {
      const size = q.toxic || q.remote ? 0.87 : 0.51
      b.rock(q.x, q.y, q.z, size, size, size, q.color, time * 6)
      b.ring(q.x, q.y, q.z, size * 1.41, '#fff0cc', time * 4, time * 6)
      b.rod(q, { x: q.x - q.v.x * 1.05, y: q.y - q.v.y * 1.05, z: q.z - q.v.z * 1.05 }, 0.17, q.color)
    }
    for (const pool of s.pools) b.tube(pool.x, pool.y + 0.03, pool.z, pool.r * 2, 0.11, pool.r * 2, '#a5e520')
    const muzzle = new T.Vector3(0.13, -0.13, -0.91).applyQuaternion(camera.quaternion).add(camera.position)
    if (p.rope) b.rod(muzzle, p.rope, 0.062, '#fff298')
    this.effects = this.effects.filter((e) => {
      e.life -= dt
      if (e.life <= 0) return false
      if (e.type === 'piece') {
        e.vy -= 24 * dt
        e.y += e.vy * dt
        e.x += e.vx * dt
        e.z += e.vz * dt
        if (e.y < e.floor) {
          e.y = e.floor + 0.08
          e.vy *= -0.38
          e.vx *= 0.6
          e.vz *= 0.6
        }
        b.rock(e.x, e.y, e.z, e.size, e.size * 1.64, e.size, e.color, e.y * 3, e.x * 2)
      } else if (e.type === 'beam') b.rod(muzzle, e.end, e.wide ? 0.041 : 0.017, e.color)
      else if (e.type === 'arc') b.rod(e.a, e.b, 0.097, e.color)
      else if (e.type === 'boom') {
        const r = (1 - e.life / 0.27) * e.radius
        b.ring(e.pos.x, e.pos.y, e.pos.z, r * 2, e.color, half)
        if (!e.ring) b.rock(e.pos.x, e.pos.y, e.pos.z, r, r, r, e.color, time * 8)
      }
      return true
    })
    b.flush()
    this.gun.reset()
    viewModel(this.gun, p, time)
    this.gun.flush()
    gpu.clear()
    gpu.render(scene, camera)
    gpu.clearDepth()
    gpu.render(this.hand, this.gunCamera)
  }
  dispose() {
    this.world?.dispose()
    this.gun.dispose()
    this.fx.dispose()
    this.gpu.dispose()
  }
}
