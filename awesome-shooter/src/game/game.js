import { ground, at, buildMap, maps, shades } from './maps.js'

export const weapons = [
  { name: 'Brand', max: 0, delay: 0.19, alt: 0.78, color: '#ffad42', desc: 'Precision bolts · Charge lance' },
  { name: 'Judgment', max: 40, delay: 0.63, alt: 0.85, color: '#ff6435', desc: 'Twin blast · Hammer slug' },
  {
    name: 'Ravager',
    max: 240,
    delay: 0.067,
    alt: 0.58,
    color: '#ffcb58',
    desc: 'Rotary fire · Six-round burst',
  },
  {
    name: 'Cataclysm',
    max: 24,
    delay: 0.77,
    alt: 0.28,
    color: '#61efff',
    desc: 'Blast orb · Plant / detonate',
  },
  {
    name: 'Absolution',
    max: 140,
    delay: 0.075,
    alt: 0.56,
    color: '#be83ff',
    desc: 'Plasma stream · Chain lightning',
  },
]
// Health, standing height, pace, ranged attack interval, attack tint
export const species = {
  g: [66, 1.48, 8, 1.05, '#ff573b'],
  a: [115, 2.48, 3.4, 2.3, '#ff592a'],
  b: [175, 2.74, 2.8, 3.65, '#adff29'],
  s: [96, 2.95, 1.4, 3.55, '#ff3090'],
  w: [102, 1.9, 6.6, 2.55, '#55eaff'],
  i: [340, 3.42, 3.05, 3.4, '#ffb71d'],
  c: [4500, 6.8, 3.4, 2.6, '#ff174e'],
}
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const length = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const point = ({ x, y, z }, h = 0) => ({ x, y: y + h, z })
const center = (e) => point(e, e.id ? e.height * 0.55 : 1.18)
const scaled = (p, v, d) => ({ x: p.x + v.x * d, y: p.y + v.y * d, z: p.z + v.z * d })
function unit(a, b) {
  const n = length(a, b) || 1
  return { x: (b.x - a.x) / n, y: (b.y - a.y) / n, z: (b.z - a.z) / n }
}
export function direction(yaw, pitch) {
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) }
}
export const stepTime = 1 / 90
export const formatTime = (seconds) =>
  Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0')

export class Game {
  constructor(index = 0, carry = null, save = null) {
    this.map = buildMap(index)
    const { x, h, z } = this.map.rooms[0]
    this.s = save ?? {
      index,
      time: 0,
      uid: 1,
      results: carry?.results ?? [],
      kills: 0,
      found: 0,
      p: {
        x,
        y: h,
        z: z + 11,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        pitch: 0,
        hp: 100,
        armor: 25,
        maxHp: 100,
        maxArmor: 100,
        boost: 1,
        ammo: [0, 0, 0, 0, 0],
        owned: [true, false, false, false, false],
        weapon: 0,
        last: 0,
        ...carry?.gear,
        cool: [0, 0, 0, 0, 0],
        dash: 0,
        hook: 0,
        air: 0,
        flash: 0,
        hit: 0,
        hurt: 0,
        shield: 0,
        shake: 0,
        ground: true,
        bob: 0,
        charge: 0,
        streak: 0,
      },
      keys: [],
      open: false,
      broken: false,
      enemies: [],
      shots: [],
      pools: [],
      loot: structuredClone(this.map.items),
      rooms: this.map.rooms.map(() => ({ wave: 0, cleared: false, active: false, seen: false })),
    }
    this.p = this.s.p
    this.events = []
    this.flow = new Map()
    this.navTime = 0
    this.checkpoint = structuredClone(this.s)
    this.toast(
      index === 0 && !save
        ? 'WASD   Move     /     Space   Jump     /     Shift   Dash'
        : save
          ? 'Checkpoint restored'
          : this.map.name,
      3,
    )
  }
  emit(type, params = {}) {
    this.events.push({ type, ...params })
  }
  sound(name, pos) {
    this.emit('sound', { name, pos: pos && point(pos) })
  }
  toast(text, duration = 2) {
    this.s.message = text
    this.s.until = this.s.time + duration
  }
  blocked(t) {
    return (
      !t ||
      (t.gate && !this.s.open) ||
      (t.crack && !this.s.broken) ||
      (t.drain && !this.s.keys.includes('ruby'))
    )
  }
  solid(x, y, z, r = 0) {
    const t = at(this.map, x, z)
    return (
      this.blocked(t) ||
      ground(t, x, z) > y ||
      (t.pillar && Math.abs(x - t.x) < 1.2 + r && Math.abs(z - t.z) < 1.2 + r)
    )
  }
  walk(e, dx, dz, r) {
    for (const axis of ['x', 'z']) {
      const v = axis === 'x' ? dx : dz
      if (!v) continue
      const x = e.x + (axis === 'x' ? v : 0),
        z = e.z + (axis === 'z' ? v : 0)
      let ok = true
      for (const side of [-r, r]) {
        const ex = x + (axis === 'x' ? Math.sign(v) * r : side),
          ez = z + (axis === 'z' ? Math.sign(v) * r : side)
        const tile = at(this.map, ex, ez)
        if (
          this.blocked(tile) ||
          (tile.pillar && Math.abs(ex - tile.x) < 1.2 && Math.abs(ez - tile.z) < 1.2) ||
          (ground(tile, ex, ez) > e.y + 0.7 && ground(at(this.map, x, z), x, z) > e.y + 0.6)
        ) {
          ok = false
          break
        }
      }
      if (ok) e[axis] += v
      else if (!e.id) e['v' + axis] = 0
    }
  }
  clear(a, b) {
    const n = Math.ceil(length(a, b) / 0.55)
    for (let i = 1; i < n; i++) {
      const f = i / n
      if (this.solid(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f)) return false
    }
    return true
  }
  // Intersect the same head, torso and leg volumes used to place damage effects.
  trace(o, v, limit = 90, pierce = false) {
    const hits = []
    for (const e of this.s.enemies) {
      if (e.hp <= 0) continue
      const h = e.height
      const dx = e.x - o.x,
        dz = e.z - o.z
      if (Math.abs(dx * v.z - dz * v.x) > h * 0.65) continue
      for (const [y, r] of [
        [0.83, 0.22],
        [0.5, e.kind === 'g' ? 0.49 : 0.32],
        [0.2, 0.23],
      ]) {
        const dy = e.y + h * y - o.y,
          d = dx * v.x + dy * v.y + dz * v.z
        const r2 = (h * r) ** 2 - (dx * dx + dy * dy + dz * dz - d * d)
        if (d < 0 || d > limit || r2 < 0) continue
        hits.push({ e, d: Math.max(0.01, d - Math.sqrt(r2)), head: y > 0.8 })
      }
    }
    hits.sort((a, b) => a.d - b.d)
    let d = 0,
      wall
    const end = pierce ? limit : (hits[0]?.d ?? limit)
    for (; d < end; d += 0.16) {
      const pt = scaled(o, v, d)
      if (this.solid(pt.x, pt.y, pt.z)) {
        wall = at(this.map, pt.x, pt.z)
        break
      }
    }
    const unique = new Set()
    return {
      hits: hits.filter((hit) => {
        if (hit.d > d || unique.has(hit.e)) return false
        unique.add(hit.e)
        return true
      }),
      end: scaled(o, v, Math.min(d, end)),
      wall,
    }
  }
  grappleTarget() {
    const p = this.p,
      o = point(p, 1.55),
      v = direction(p.yaw, p.pitch)
    let best = 0.953,
      target
    for (const e of this.s.enemies.concat(this.map.anchors)) {
      const t = e.id ? center(e) : e
      const d = length(o, t)
      if (d > 39 || d < 2) continue
      const score = ((t.x - o.x) * v.x + (t.y - o.y) * v.y + (t.z - o.z) * v.z) / d
      if (score > best && this.clear(o, t)) {
        best = score
        target = point(t)
      }
    }
    return target
  }
  move(dt, k) {
    const p = this.p
    for (const timer of [
      'dash',
      'hook',
      'air',
      'flash',
      'hit',
      'hurt',
      'shield',
      'shake',
      'streak',
      'pad',
      'swap',
    ]) {
      p[timer] = Math.max(0, (p[timer] || 0) - dt)
    }
    p.cool = p.cool.map((c) => Math.max(0, c - dt))
    const mx = Number(!!k.KeyD) - Number(!!k.KeyA),
      mz = Number(!!k.KeyW) - Number(!!k.KeyS)
    const mag = Math.hypot(mx, mz)
    const si = Math.sin(p.yaw),
      co = Math.cos(p.yaw)
    const dx = mag ? (co * mx + si * mz) / mag : 0,
      dz = mag ? (si * mx - co * mz) / mag : 0
    if (k.dash && !p.dash) {
      p.dash = 0.72
      p.streak = 0.145
      p.shield = 0.115
      p.vx = (mag ? dx : si) * 37
      p.vz = (mag ? dz : -co) * 37
      p.rope = null
      p.vy = Math.max(0, p.vy)
      this.sound('dash')
    }
    if (k.grapple && !p.hook) {
      const target = this.grappleTarget()
      if (target) {
        p.rope = target
        p.hook = 0.95
        p.air = 1.6
        this.sound('grapple')
      } else this.toast('Aim at a gold ring or enemy', 1.1)
    }
    if (k.jump && (p.ground || p.rope || p.grace > 0)) {
      p.vy = 11.6
      p.ground = false
      p.grace = 0
      p.rope = null
      this.sound('jump')
    }
    if (p.rope) {
      const v = unit(point(p, 0.8), p.rope)
      if (length(point(p, 0.8), p.rope) < 2.1 || !p.air || !k.KeyE) p.rope = null
      else {
        p.vx = v.x * 33
        p.vz = v.z * 33
        p.vy = v.y * 33 + 2
        p.ground = false
      }
    } else if (!p.streak) {
      const a = 1 - Math.exp(-dt * (p.ground ? 17 : mag ? 4 : 0.6))
      p.vx += (dx * 12.5 - p.vx) * a
      p.vz += (dz * 12.5 - p.vz) * a
    }
    this.walk(p, p.vx * dt, p.vz * dt, 0.37)
    const t = at(this.map, p.x, p.z),
      floor = ground(t, p.x, p.z)
    p.vy -= 29 * dt
    p.y += p.vy * dt
    if (p.y <= floor + 0.01 || (p.ground && p.vy <= 0 && floor >= p.y - 0.36)) {
      p.vy = 0
      p.y = floor
      p.ground = true
      p.grace = 0.09
      if (mag) p.bob += dt * 13
      if (t.pad && !p.pad && Math.abs(p.x - t.x) < 1.65 && Math.abs(p.z - t.z) < 1.65) {
        p.vy = 24.8
        p.pad = 0.55
        p.ground = false
        this.sound('pad')
      }
      if (t.hot) this.harm(9, t)
    } else {
      p.ground = false
      p.grace = Math.max(0, (p.grace || 0) - dt)
    }
    if (t.room !== undefined) this.enter(t.room)
  }
  select(w) {
    const p = this.p
    if (w === p.weapon || !p.owned[w]) return
    p.last = p.weapon
    p.weapon = w
    p.swap = 0.13
    p.charge = 0
    this.sound('swap')
  }
  fire(dt, k) {
    const p = this.p,
      w = p.weapon
    if (p.burst && p.burst.next <= this.s.time) {
      this.beam(2, false)
      if (--p.burst.left === 0) p.burst = null
      else p.burst.next += 0.032
    }
    if (p.cool[w]) return
    if (!w && k.alt && p.charge < 0.55) {
      p.charge += dt
      return
    }
    const alt = k.alt || p.charge > 0
    if (!alt && !k.fire) return
    p.charge = 0
    if (w === 3 && alt) {
      const orb = this.s.shots.find((q) => q.remote)
      if (orb) {
        this.explode(orb)
        orb.life = 0
        p.cool[w] = 0.2
        return
      }
    }
    const cost = alt ? [0, 2, 6, 1, 8][w] : 1
    if (w && p.ammo[w] < cost) {
      if (!p.ammo[w]) this.select(0)
      this.toast('Low ammo   /   Finish enemies up close', 1)
      return
    }
    if (w) p.ammo[w] -= cost
    p.cool[w] = alt ? weapons[w].alt : weapons[w].delay
    p.flash = 0.105
    p.shake = [0.045, 0.19, 0.055, 0.14, 0.04][w]
    this.sound('fire' + w + (alt ? 'alt' : ''))
    if (w === 2 && alt) p.burst = { left: 5, next: this.s.time + 0.032 }
    if (w === 3) {
      const v = direction(p.yaw, p.pitch)
      this.s.shots.push({
        ...point(p, 1.52),
        id: this.s.uid++,
        v,
        speed: 36,
        owner: 0,
        color: '#55eaff',
        life: alt ? 12 : 3,
        remote: alt,
      })
    } else this.beam(w, alt)
  }
  beam(w, alt) {
    const p = this.p,
      o = point(p, 1.55),
      spread = w === 1 && !alt ? 0.14 : w === 2 ? 0.018 : 0
    const count = w === 1 && !alt ? 18 : 1
    for (let n = 0; n < count; n++) {
      const a = n * 2.4,
        r = spread * (count === 1 ? Math.random() : Math.sqrt(n / count))
      const v = direction(
        p.yaw + Math.cos(a) * r,
        p.pitch + (count === 1 ? Math.random() - 0.5 : Math.sin(a)) * r,
      )
      const { hits, end, wall } = this.trace(o, v, 84, !w && alt)
      const color = weapons[w].color
      this.emit('beam', { end, color, wide: alt || w === 4 })
      if (wall?.crack && !this.s.broken) this.breakWall(end)
      if (!hits.length && n < 3) this.emit('bits', { pos: end, color, count: 3 })
      for (const { e, head, d } of hits) {
        const base = alt ? [106, 165, 19, 0, 102][w] : [28, 17, 21, 0, 29][w]
        const falloff = w === 1 && !alt ? clamp(1.3 - d * 0.053, 0.17, 1) : 1
        this.damage(e, base * falloff * (head ? 1.38 : 1), 0, scaled(o, v, d))
        if (alt && w === 1 && e.kind !== 'c') this.walk(e, v.x * 1.8, v.z * 1.8, 0.52)
        if (alt && w === 4) {
          const chain = [e]
          for (let j = 0; j < 4; j++) {
            const last = chain.at(-1)
            const next = this.s.enemies.find(
              (other) =>
                other.hp > 0 &&
                !chain.includes(other) &&
                dist(last, other) < 13 &&
                this.clear(center(last), center(other)),
            )
            if (!next) break
            this.emit('arc', { a: center(last), b: center(next), color })
            this.damage(next, 86, 0)
            chain.push(next)
          }
        }
      }
    }
  }
  breakWall(pos) {
    this.s.broken = true
    this.sound('blast', pos)
    this.emit('bits', { pos, color: '#d3a882', count: 25, chunk: true })
    this.toast('A hidden passage opens')
  }

  harm(amount, source) {
    const p = this.p
    if (p.shield > 0 || p.hp <= 0) return
    const absorb = Math.min(p.armor, Math.ceil(amount * 0.65))
    p.armor -= absorb
    p.hp = Math.max(0, p.hp - amount + absorb)
    p.hurt = 0.36
    p.shield = 0.28
    p.shake = 0.12
    p.angle = Math.atan2(source.x - p.x, p.z - source.z)
    this.sound('hurt')
  }
  damage(e, amount, owner, pos = center(e)) {
    if (e.hp <= 0) return
    if (e.kind === 'c' && e.protected) {
      this.emit('bits', { pos, color: '#88eaff', count: 3 })
      return
    }
    if (owner && owner !== e.id) {
      e.enemy = owner
      e.angry = 4.5
      if (e.kind === 'c') amount *= 0.35
    }
    if (e.kind === 'c' && e.phase > 0 && pos.y > e.y + e.height * 0.64) amount *= 1.7
    const stage = Math.floor((3 * e.hp) / e.max)
    e.hp -= amount
    e.flash = 0.088
    if (e.kind === 'c' && e.phase < 2) {
      const threshold = (e.max * (2 - e.phase)) / 3
      if (e.hp <= threshold) {
        e.hp = threshold
        e.protected = true
        e.phase++
        this.sound('blast', e)
        this.toast('Shield raised   /   Destroy the linked guardians', 3)
        const spots = Array.from(this.map.tiles.values()).filter(
          (t) => t.room === e.room && !t.pillar && !t.hot && dist(e, t) > 8,
        )
        const brood = e.phase === 1 ? 'wagg' : 'wbia'
        for (let n = 0; n < 4; n++) {
          const guard = this.spawn(brood[n], e.room, spots[Math.floor((spots.length * (n + 0.5)) / 4)])
          guard.guard = e.id
        }
      }
    }
    if (!owner) this.p.hit = 0.12
    this.emit('bits', { pos, color: '#cf1234', count: 4 })
    if (e.hp > 0) {
      if (stage > Math.floor((3 * e.hp) / e.max) && stage < 3) {
        this.emit('bits', { pos, color: '#cb8b65', count: 8, chunk: true })
        this.sound('break', e)
      }
      return
    }
    this.s.kills++
    this.sound('gib', e)
    this.emit('bits', { pos: center(e), color: '#ad1022', count: e.kind === 'c' ? 75 : 21, chunk: true })
    this.emit('bits', { pos: center(e), color: '#ffe0ab', count: 7, chunk: true })
    if (owner || dist(e, this.p) > 9) return
    const t = at(this.map, e.x, e.z)
    for (const [i, type] of ['health', 'ammo', 'armor'].entries()) {
      if (i === 2 && this.p.ground && !this.p.air) continue
      const x = e.x + Math.cos(i * 2) * 0.75,
        z = e.z + Math.sin(i * 2) * 0.75
      const clamped = at(this.map, x, z) === t ? { x, z } : e
      this.s.loot.push({
        x: clamped.x,
        z: clamped.z,
        y: ground(t, clamped.x, clamped.z) + 0.65,
        type,
        value: [14, 3, 16][i],
        drop: true,
        until: this.s.time + 22,
      })
    }
  }
  explode(q) {
    if (q.life <= 0) return
    q.life = 0
    this.sound('blast', q)
    this.emit('bits', { pos: point(q), color: q.color, count: 34, chunk: true })
    this.emit('boom', { pos: point(q), radius: 6, color: q.color })
    for (const e of this.s.enemies) {
      const d = length(center(e), q)
      if (d < 7 && this.clear(q, center(e))) this.damage(e, 280 * (1 - d / 8), 0)
    }
    if (dist(this.p, q) < 14) this.p.shake = 0.16
  }
  projectiles(dt) {
    const { s, p } = this
    for (const q of s.shots) {
      if (q.life <= 0) continue
      q.life -= dt
      if (q.stuck) continue
      const next = scaled(q, q.v, q.speed * dt)
      const wall = this.solid(next.x, next.y, next.z)
      let hit
      if (!wall) {
        Object.assign(q, next)
        hit = s.enemies.find(
          (e) =>
            e.hp > 0 &&
            e.id !== q.owner &&
            q.y > e.y - 0.2 &&
            q.y < e.y + e.height + 0.22 &&
            dist(q, e) < e.height * 0.29 + 0.26,
        )
      }
      if (!q.owner) {
        if (wall && at(this.map, next.x, next.z)?.crack) this.breakWall(q)
        if (wall || hit) {
          if (q.remote) q.stuck = true
          else this.explode(q)
        }
      } else {
        const touches = length(center(p), q) < 0.93
        if (wall || hit || touches) {
          q.life = 0
          if (hit) this.damage(hit, q.damage * 2, q.owner, point(q))
          else if (touches && !wall) this.harm(q.damage, q)
          if (q.toxic) {
            const t = at(this.map, q.x, q.z)
            s.pools.push({ ...point(q), y: ground(t, q.x, q.z) + 0.07, life: 5, r: 3.45 })
          }
          this.emit('bits', { pos: point(q), color: q.color, count: 7 })
        }
      }
    }
    s.shots = s.shots.filter((q) => q.life > 0)
    for (const b of s.pools) {
      b.life -= dt
      if (dist(b, p) < b.r && Math.abs(p.y - b.y) < 1.1) this.harm(7, b)
    }
    s.pools = s.pools.filter((b) => b.life > 0)
  }
  enter(id) {
    const { s, map } = this
    const state = s.rooms[id]
    if (state.seen) return
    state.seen = true
    if (id > 0 && this.p.hp > 0) {
      this.checkpoint = structuredClone(s)
      this.checkpoint.rooms[id].seen = false
      Object.assign(this.checkpoint.p, {
        hp: Math.max(60, this.p.hp),
        shield: 1,
        rope: null,
        vx: 0,
        vz: 0,
        vy: 0,
        streak: 0,
      })
      this.emit('save')
    }
    state.active = true
    if (id > 0) this.toast(map.rooms[id].name)
    this.wave(id)
  }
  wave(id) {
    const state = this.s.rooms[id],
      room = this.map.rooms[id]
    const types = room.waves[state.wave++]
    const sites = Array.from(this.map.tiles.values()).filter(
      (t) => t.room === id && !t.pillar && !t.hot && !t.pad && dist(t, this.p) > 9,
    )
    for (const [i, kind] of [...types].entries()) {
      sites.sort((a, b) => this.spawnScore(b, kind, i) - this.spawnScore(a, kind, i))
      const site = sites.shift() ?? room
      this.spawn(kind, id, site)
    }
  }
  spawnScore(t, kind, i) {
    const d = dist(this.p, t)
    const gap = this.s.enemies.reduce((n, e) => Math.min(n, dist(e, t)), 10)
    return (
      gap -
      Math.abs(d - (kind === 'g' ? 12 : kind === 'c' ? 23 : 22)) * 0.58 +
      (kind === 's' ? t.y * 1.8 : 0) +
      Math.cos(t.i * 47 + t.j * 17 + i * 5)
    )
  }
  spawn(kind, room, site) {
    const [hp, height] = species[kind],
      t = at(this.map, site.x, site.z)
    const e = {
      kind,
      room,
      id: this.s.uid++,
      x: site.x,
      z: site.z,
      y: t.y + (kind === 'w' ? 4 : 0),
      hp,
      max: hp,
      height,
      flash: 0,
      cd: 1.15 + (this.s.uid % 5) * 0.24,
      angry: 0,
      phase: 0,
      yaw: 0,
    }
    this.s.enemies.push(e)
    this.emit('bits', { pos: center(e), color: species[kind][4], count: 12 })
    return e
  }
  navigate() {
    const start = at(this.map, this.p.x, this.p.z),
      queue = [start]
    this.flow.clear()
    this.flow.set(start, start)
    for (let i = 0; i < queue.length; i++) {
      const t = queue[i]
      for (const near of t.neighbors) {
        if (this.blocked(near) || near.pillar || this.flow.has(near)) continue
        this.flow.set(near, t)
        queue.push(near)
      }
    }
  }
  monster(e, dt) {
    const { p, s } = this,
      k = e.kind
    const [, , speed, interval, color] = species[k]
    e.angry -= dt
    e.flash = Math.max(0, e.flash - dt)
    const target = (e.angry > 0 && s.enemies.find((o) => o.id === e.enemy && o.hp > 0)) || p
    const d = dist(e, target),
      a = center(e),
      b = center(target)
    const visible = this.clear(a, b)
    const tile = at(this.map, e.x, e.z)
    if (k === 'c' && e.protected && !s.enemies.some((o) => o.guard === e.id && o.hp > 0)) {
      e.protected = false
      this.sound('break', e)
      this.toast('Shield shattered   /   Strike the crown')
    }
    const needMove = !visible || d > { g: 1.7, i: 4, c: 7, w: 8, s: 28, b: 18, a: 14 }[k]
    if (k === 'w' && e.dive > 0) {
      e.dive -= dt
      this.walk(e, e.lunge.x * dt * 20, e.lunge.z * dt * 20, 0.32)
      if (dist(e, p) < 1.7 && Math.abs(e.y - p.y) < 2) this.harm(14, e)
    } else if (needMove && !e.aim) {
      // Pursue the player around corners. Large steps are traversed with a short leap.
      const via = this.flow.get(tile)
      const dest = !visible && via && via !== tile ? via : target
      const v = unit(point(e), { ...point(dest), y: e.y })
      const side = k === 'w' ? Math.sin(e.id + s.time * 1.8) * 0.64 : 0
      let dx = (v.x + v.z * side) * speed * dt,
        dz = (v.z - v.x * side) * speed * dt
      for (const other of s.enemies) {
        if (e === other) continue
        const sep = dist(e, other)
        if (sep < 1.55 && sep > 0.01) {
          dx += ((e.x - other.x) / sep) * dt * 4
          dz += ((e.z - other.z) / sep) * dt * 4
        }
      }
      const ahead = at(this.map, e.x + dx * 10, e.z + dz * 10)
      if (ahead && ahead.y > e.y + 0.5 && !this.blocked(ahead)) e.y = Math.min(ahead.y, e.y + dt * 15)
      this.walk(e, dx, dz, 0.32)
    }
    const under = at(this.map, e.x, e.z)
    const floor =
      ground(under, e.x, e.z) + (k === 'w' && !(e.dive > 0) ? 4.4 + Math.sin(s.time * 2 + e.id) : 0)
    e.y += clamp(floor - e.y, -dt * 11, dt * 9)
    e.y = Math.max(e.y, ground(under, e.x, e.z))
    e.yaw = Math.atan2(target.x - e.x, target.z - e.z)
    e.cd -= dt
    if (!e.aim && visible && e.cd <= 0 && d < 52 && (k !== 'g' || d < 2.6) && (k !== 'i' || d < 7)) {
      e.aim = b
      e.wind = { g: 0.2, i: 0.85, s: 1.25, b: 0.57, a: 0.44, w: 0.4, c: 0.79 }[k]
      this.sound(k, e)
    }
    if (!e.aim) return
    e.wind -= dt
    if (e.wind > 0) return
    const aim = e.aim
    e.aim = null
    e.cd = interval - e.phase * 0.57
    if (k === 'g' || k === 'i') {
      const r = k === 'g' ? 2.6 : 7
      if (k === 'i') {
        this.emit('boom', { pos: point(e, 0.18), radius: r, color, ring: true })
        this.sound('slam', e)
      }
      if (visible && d < r && Math.abs(target.y - e.y) < 2.2) {
        if (target === p) this.harm(k === 'g' ? 11 : 24, e)
        else this.damage(target, 42, e.id)
      }
    } else if (k === 's') {
      // A sniper's line is fixed throughout the warning, so a sidestep evades it.
      const ray = unit(a, aim)
      let pos = a
      for (let i = 1; i < 65; i += 0.35) {
        pos = scaled(a, ray, i)
        if (this.solid(pos.x, pos.y, pos.z)) break
        const victim = s.enemies.find((o) => o !== e && length(center(o), pos) < o.height * 0.37)
        if (victim) {
          this.damage(victim, 75, e.id)
          break
        }
        if (length(center(p), pos) < 0.79) {
          this.harm(27, e)
          break
        }
      }
      this.emit('arc', { a, b: pos, color })
      this.sound('snap', e)
    } else {
      const total = k === 'c' ? 9 + e.phase * 3 : k === 'a' ? 3 : 1
      for (let n = 0; n < total; n++) {
        const angle = (n - (total - 1) / 2) * (k === 'c' ? 0.15 : 0.105)
        const v = unit(a, k === 'b' ? { ...aim, y: aim.y - 0.85 } : aim)
        const vx = v.x * Math.cos(angle) - v.z * Math.sin(angle),
          vz = v.z * Math.cos(angle) + v.x * Math.sin(angle)
        s.shots.push({
          ...a,
          v: { x: vx, y: v.y, z: vz },
          id: s.uid++,
          speed: k === 'b' ? 12 : k === 'c' ? 17 : 15,
          damage: k === 'c' ? 18 : k === 'b' ? 12 : 10,
          life: 5,
          owner: e.id,
          color,
          toxic: k === 'b',
        })
      }
      if (k === 'w' && d < 13) {
        e.lunge = unit(a, aim)
        e.dive = 0.73
      }
      if (k === 'c' && e.phase) {
        s.pools.push({ ...point(p), y: ground(at(this.map, p.x, p.z), p.x, p.z), r: 4.5, life: 4 })
      }
    }
  }

  capacity(i) {
    return Math.round(weapons[i].max * this.p.boost)
  }
  pickup(t) {
    const { s, p } = this
    const { type, value } = t
    if (type === 'weapon' || (type === 'secret' && typeof value === 'number')) {
      if (!p.owned[value]) {
        p.owned[value] = true
        this.select(value)
      }
      p.ammo[value] = this.capacity(value)
      this.toast(
        (type === 'secret' ? 'Secret   /   ' : '') + weapons[value].name + '   ·   ' + weapons[value].desc,
        3,
      )
    } else if (type === 'key') {
      if (!s.rooms[t.room].cleared) return false
      if (s.keys.includes(value)) return true
      s.keys.push(value)
      this.toast(
        value +
          (s.index === 4 ? ' seal broken' : ' key acquired') +
          '   /   ' +
          s.keys.length +
          ' of ' +
          this.map.keys.length,
      )
      if (s.index === 2 && value === 'ruby') {
        this.toast('Pump offline   /   Drainage shortcut open', 3)
        this.sound('gate')
      }
    } else if (type === 'secret') {
      if (value === 'armor') {
        p.maxArmor += 30
        p.armor = p.maxArmor
      }
      if (value === 'vitality') {
        p.maxHp += 20
        p.hp = p.maxHp
      }
      if (value === 'reserve') p.boost += 0.25
      this.toast(
        'Secret   /   ' +
          { armor: '+30 max armor', vitality: '+20 max health', reserve: '+25% ammo capacity' }[value],
      )
    } else if (type === 'ammo') {
      if (!p.owned.some((has, i) => has && p.ammo[i] < this.capacity(i))) return false
      p.ammo = p.ammo.map((old, i) =>
        p.owned[i] ? Math.min(this.capacity(i), old + Math.ceil(value * [0, 1, 6, 0.6, 3.5][i])) : old,
      )
    } else {
      const stat = type === 'health' ? 'hp' : 'armor',
        cap = type === 'health' ? p.maxHp : p.maxArmor
      if (p[stat] === cap) return false
      p[stat] = Math.min(cap, p[stat] + value)
    }
    if (type === 'secret') s.found++
    this.sound(type === 'key' || type === 'secret' || type === 'weapon' ? 'key' : 'pickup')
    return true
  }
  interact(use) {
    const { s, p, map } = this
    s.prompt = ''
    s.loot = s.loot.filter((t) => {
      if (t.until < s.time) return false
      if (t.type === 'exit') {
        if (dist(t, p) < 4 && s.rooms[t.room].cleared) {
          s.prompt = '[ F ]   ' + (s.index === 4 ? 'Silence the engine' : 'Enter the portal')
          if (use) s.done = true
        }
        return true
      }
      if (t.type === 'key' && !s.rooms[t.room].cleared) return true
      return !(length(t, point(p, 1)) < (t.drop ? 4.4 : 2.4) && this.pickup(t))
    })
    if (!s.open && dist(map.gate, p) < 7.5) {
      const ready = map.keys.every((color) => s.keys.includes(color))
      s.prompt = ready
        ? '[ F ]   Open the gate'
        : 'Locked   /   ' + map.keys.filter((x) => !s.keys.includes(x)).join(' + ')
      if (ready && use) {
        s.open = true
        this.sound('gate')
        s.prompt = ''
      }
    }
  }
  step(dt, k = {}) {
    const { s, p } = this
    if (s.done || p.hp <= 0) return
    s.time += dt
    this.move(dt, k)
    this.interact(k.use)
    this.fire(dt, k)
    this.navTime -= dt
    if (this.navTime < 0) {
      this.navigate()
      this.navTime = 0.25
    }
    for (const e of s.enemies) if (e.hp > 0) this.monster(e, dt)
    this.projectiles(dt)
    s.enemies = s.enemies.filter((e) => e.hp > 0)
    s.rooms.forEach((room, id) => {
      if (!room.active || s.enemies.some((e) => e.room === id)) return
      const zone = this.map.rooms[id]
      if (room.wave < zone.waves.length) {
        room.next ??= s.time + 1.65
        if (s.time >= room.next) {
          delete room.next
          this.wave(id)
        }
      } else {
        room.active = false
        room.cleared = true
        const item = s.loot.find((t) => t.room === id)
        this.toast(
          item?.gallery
            ? 'Grapple to the upper gallery'
            : item
              ? item.type === 'exit'
                ? 'Portal open'
                : 'Collect the ' + zone.role + (s.index === 4 ? ' seal' : ' key')
              : 'Sector cleared',
        )
        this.sound('clear')
      }
    })
  }
  objective() {
    const { map, s, p } = this
    const targets = s.loot.filter((t) => t.type === 'key').sort((a, b) => dist(p, a) - dist(p, b))
    let target = targets[0] ?? (s.open ? s.loot.find((t) => t.type === 'exit') : map.gate)
    let text = targets.length
      ? s.index === 4
        ? 'Break the seals'
        : 'Find the keys'
      : s.open
        ? 'Reach the portal'
        : 'Open the gate'
    let color = shades[target.value] ?? '#ffd28a'
    const room = at(map, p.x, p.z)?.room
    if (s.rooms[room]?.active) {
      const monsters = s.enemies.filter((e) => e.room === room).sort((a, b) => dist(p, a) - dist(p, b))
      const shielded = monsters.find((e) => e.protected)
      text =
        room === map.rooms.length - 1 && s.index === 4
          ? 'Slay the Grand Cantor'
          : 'Purge ' + map.rooms[room].name
      target = monsters[0] ?? map.rooms[room]
      if (shielded) {
        text = 'Destroy the guardians'
        target = monsters.find((e) => e.guard === shielded.id) ?? target
      }
      color = '#ff563b'
    }
    return { target, text, color }
  }
  results() {
    return [
      ...this.s.results,
      { name: maps[this.s.index].name, time: this.s.time, kills: this.s.kills, found: this.s.found },
    ]
  }
  carry() {
    const { hp, maxHp, maxArmor, armor, owned, ammo, weapon, last, boost } = this.p
    return {
      gear: {
        hp: Math.max(hp, 90),
        armor: Math.max(armor, 25),
        maxHp,
        maxArmor,
        owned: [...owned],
        ammo: [...ammo],
        weapon,
        last,
        boost,
      },
      results: this.results(),
    }
  }
}
