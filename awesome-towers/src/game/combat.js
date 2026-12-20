import { Sphere } from 'three'
import { v, up, raised, near, cast, clamp } from './arena.js'
import { towers, heroes, enemies } from './content.js'
import { center, hitPoint, range, power, reach } from './build.js'

export const body = (e) => raised(e.p, enemies[e.type].height)
// Local sockets follow the brow, vent, pauldrons, tusks and crown as a boss turns.
const seals = [
  [[0, 2.53, 2.32]],
  [[0, 2.48, 1.67]],
  [
    [-1.45, 3.25, 1.06],
    [1.45, 3.25, 1.06],
  ],
  [
    [-1.45, 2.75, 2.24],
    [1.45, 2.75, 2.24],
  ],
  [
    [-1.46, 3.83, 1.19],
    [0, 4.22, 1.38],
    [1.46, 3.83, 1.19],
  ],
]
export function weakSpots(e, map) {
  if (!e.armor) return []
  return e.armor.flatMap((hp, i) =>
    hp > 0
      ? [
          {
            i,
            p: v(...seals[map][i])
              .applyAxisAngle(up, e.yaw)
              .add(e.p),
          },
        ]
      : [],
  )
}
const fire = 0xff7022,
  ice = 0x75ecff,
  electric = 0xcdaaff
function area(g, p, r, exclude = null) {
  return g.foes.filter(
    (e) =>
      e !== exclude && e.hp > 0 && near(body(e), p, r) && g.arena.sight(raised(p, 0.06), body(e)),
  )
}
export function damage(g, e, amount, element = 'normal') {
  if (e.hp <= 0) return
  if (e.armor?.some((n) => n > 0)) amount = 0
  if (element === 'fire') {
    if (e.oil > 0) {
      e.oil = 0
      field(g, e.p, 3.6, 4)
      g.message('Oil ignited!', 1)
    }
    e.burn = Math.max(e.burn, 2)
  }
  if (element === 'ice' && !e.armor) e.freeze = 1.65
  if (element === 'slam' && e.freeze > 0) {
    amount += 170
    g.fx('burst', body(e), ice, 3)
    g.message('Shatter!', 0.85)
  }
  e.hp -= amount
  if (amount > 0 && element !== 'tick') {
    e.flash = 0.09
    g.fx('hit', body(e), element === 'ice' ? ice : element === 'fire' ? fire : 0xffecc2, 0.6)
  }
  if (e.hp <= 0) {
    g.kills++
    const runes = e.armor ? 3 : g.kills % g.rules.interval === 0 ? 1 : 0
    g.waveRunes += runes
    g.drops.push({ p: e.p.clone(), amount: e.loot, runes })
    if (g.has(19) && e.burn > 0) field(g, e.p, 3, 2)
    g.fx('burst', body(e), e.freeze > 0 ? ice : enemies[e.type].color, e.armor ? 3.3 : 1.4)
    if (e.freeze > 0 && g.has(2)) for (const other of area(g, body(e), 4, e)) damage(g, other, 50)
  }
}
export function field(g, p, r, time, power = 1) {
  const old = g.fields.find((f) => near(f.p, p, 1))
  if (old) {
    old.life = Math.max(old.life, time)
    old.r = Math.max(old.r, r)
    old.power = Math.max(old.power, power)
    return
  }
  g.fields.push({ p: p.clone(), r, life: time, power })
  g.fx('ring', raised(p, 0.12), fire, r)
}
function chain(g, e, amount, count, radius = 5, burst = false) {
  const seen = new Set([e])
  for (let i = 0; i < count; i++) {
    const next = area(g, body(e), radius).find((x) => !seen.has(x))
    if (!next) break
    seen.add(next)
    g.fx('beam', body(e), electric, 0.08, body(next))
    damage(g, next, amount)
    e = next
    if (burst) pulse(g, body(e), 3.8, 38)
  }
}
function pulse(g, p, r, amount) {
  g.fx('ring', p, 0xffce66, r)
  for (const e of area(g, p, r)) {
    damage(g, e, amount)
    if (!e.armor) e.stun = 0.42
  }
}
function contact(g, t) {
  const p = center(t)
  pulse(g, p, 6 * reach(t), 90 * power(t))
  const e = area(g, p, 9 * reach(t))[0]
  if (t.type === 14 && e) chain(g, e, 45 * power(t), 5, 8 * reach(t), true)
  t.charge = 2
  g.sound('slam')
}
function bomb(g, p, gravity, power) {
  g.fx('burst', p, 0xff9840, 2.9)
  for (const foe of area(g, p, gravity ? 5 : 2.9)) {
    if (gravity && !foe.armor && Math.abs(p.y - body(foe).y) < 2) {
      const to = p.clone().setY(foe.p.y)
      if (g.arena.clear(to)) foe.p.lerp(to, 0.62)
      foe.stun = 0.5
    }
    damage(g, foe, power)
  }
  if (gravity) g.fx('ring', p, 0xb37cff, 5)
}

export function updateTower(g, t, dt) {
  const id = t.type,
    s = towers[id]
  t.charge -= dt
  t.cd -= dt
  if (t.cd > 0 || t.disabled > 0 || id === 0 || id === 13 || t.hp <= 0) return
  const from = hitPoint(t)
  const multiplier = power(t)
  const targets = area(g, from, range(t)).filter(
    (foe) => foe.type !== 'drake' || (id !== 3 && id !== 9),
  )
  if (!targets.length) {
    t.cd = 0.12
    return
  }
  targets.sort((a, b) => a.p.distanceToSquared(from) - b.p.distanceToSquared(from))
  const e = targets[0],
    to = body(e)
  t.angle = Math.atan2(to.x - from.x, to.z - from.z)
  t.cd = s.delay
  t.aim = to.toArray()
  if (![1, 3, 9, 14].includes(id)) g.fx('beam', from, s.color, 0.059, to, t)
  switch (id) {
    case 1:
    case 14:
      pulse(g, from, 6 * reach(t), multiplier * (id === 14 ? 49 : 29))
      if (id === 14) chain(g, e, 18 * multiplier, 3)
      break
    case 2:
    case 12:
      if (id === 12 && g.has(6)) damage(g, e, 0, 'ice')
      bomb(g, to, g.has(0), 46 * multiplier)
      if (g.has(18)) field(g, e.p, 2.6, 2.1, multiplier)
      if (id === 12)
        for (const side of [-1, 1]) {
          const p = to.clone().add(v(2.65 * side, 0, 0).applyAxisAngle(up, t.angle))
          if (g.arena.sight(from, p)) {
            g.fx('beam', from, s.color, 0.08, p, t)
            bomb(g, p, false, 34 * multiplier)
          }
        }
      break
    case 3:
    case 15:
      for (const foe of targets.slice(0, id === 15 ? 4 : 12)) {
        if (id === 15 && !foe.armor) {
          foe.p.copy(t.p)
          foe.stun = 0.9
          if (g.has(7)) foe.poison = 3
        }
        damage(g, foe, multiplier * (id === 15 ? 57 : 32))
      }
      g.fx('ring', raised(t.p, 0.2), s.color, 2.3)
      break
    case 4:
      damage(g, e, 25 * multiplier, g.has(6) ? 'ice' : 'normal')
      break
    case 5:
    case 10:
      for (const foe of area(g, to, 2.85)) {
        if (id === 5) {
          damage(g, foe, 16 * multiplier, 'ice')
          if (g.has(13)) foe.oil = 4
        } else {
          if (!foe.armor) foe.stun = 1.25
          if (g.has(7)) foe.poison = 3
          damage(g, foe, 20 * multiplier)
        }
      }
      g.fx('ring', to, s.color, 2.85)
      break
    case 6:
    case 16:
      for (const foe of area(g, to, 2.4)) damage(g, foe, 17 * multiplier, 'fire')
      if (g.has(9) || id === 16) field(g, e.p, 2.5, 2.6, multiplier)
      if (id === 16)
        for (let i = 1; i < 4; i++) {
          const p = t.p.clone().lerp(e.p, i / 4)
          if (g.arena.clear(p)) field(g, p, 2.3, 2.6, multiplier)
        }
      break
    case 7:
    case 11:
    case 17:
      damage(g, e, multiplier * (id === 17 ? 70 : 24))
      chain(g, e, multiplier * (id === 17 ? 47 : 19), id === 17 ? 6 : 2, id === 11 ? 7 : 5)
      if (id === 17 && g.has(10)) push(g, e, from)
      break
    case 8: {
      const ray = cast(from, to.clone().sub(from))
      for (const foe of targets) {
        if (ray.distanceToPoint(body(foe)) > 0.94) continue
        damage(g, foe, 53 * multiplier)
        if (g.has(10)) push(g, foe, from)
      }
      break
    }
    case 9:
      for (const foe of targets) {
        foe.oil = 4
        if (g.has(17) || t.level > 1)
          damage(g, foe, 2 * (t.level - 1), g.has(17) ? 'fire' : 'normal')
      }
      g.fx('ring', raised(t.p, 0.14), 0xffbf49, range(t))
      break
  }
}
function push(g, e, from) {
  if (e.armor) return
  const p = e.p.clone().add(e.p.clone().sub(from).setY(0).normalize().multiplyScalar(1.65))
  if (g.arena.clear(p) && Math.abs(g.arena.floor(p.x, p.z, p.y + 0.3) - p.y) < 0.6) e.p.copy(p)
}

// Resolve a shot in distance order. The same ray tests solid scenery, prisms and armor.
function shot(g, origin, dir, power, split = true, phantom = true, pierce = false, frost = false) {
  const ray = cast(origin, dir),
    events = []
  let length = g.arena.surface(ray, 'all', 54)?.d ?? 54
  const add = (pos, r, data) => {
    const at = ray.intersectSphere(new Sphere(pos, r), v())
    if (at && at.distanceTo(origin) < length) events.push({ ...data, at, d: at.distanceTo(origin) })
  }
  if (split)
    for (const t of g.towers) {
      if (t.disabled <= 0 && (t.type === 4 || t.type === 12)) add(center(t), 1, { prism: t })
    }
  for (const e of g.foes)
    if (e.hp > 0) {
      const weak = weakSpots(e, g.map)
      for (const spot of weak) add(spot.p, 0.7, { e, spot })
      if (!weak.length) add(body(e), e.armor ? 1.95 : e.type === 'brute' ? 1.15 : 0.85, { e })
    }
  for (const ev of events.sort((a, b) => a.d - b.d)) {
    const { prism, e, spot, d, at } = ev
    if (prism) {
      for (const a of [-0.23, 0, 0.23])
        shot(g, at, dir.clone().applyAxisAngle(up, a), power * 0.86, false, phantom, pierce, frost)
      g.fx('burst', at, ice, 1)
      length = d
      break
    }
    if (spot) {
      e.armor[spot.i] -= power
      g.fx('burst', at, 0xffdb52, 1.5)
      if (e.armor.every((n) => n <= 0)) {
        g.message('Armor broken! Strike the boss')
        e.stun = 2.2
      }
      g.sound('hit')
      length = d
      break
    }
    damage(g, e, power, frost ? 'ice' : g.hero === 1 ? 'fire' : 'normal')
    if (g.hero === 0 && g.has(11)) chain(g, e, 24, 2)
    if (g.hero === 2 && g.has(1) && phantom) {
      for (const a of [-0.13, 0.13])
        shot(
          g,
          at.clone().addScaledVector(dir, 2),
          dir.clone().applyAxisAngle(up, a),
          power * 0.68,
          false,
          false,
          true,
        )
    }
    if (!pierce) {
      length = d
      break
    }
  }
  g.fx(
    ['hammer', 'ember', 'arrow'][g.hero],
    origin,
    heroes[g.hero].color,
    g.hero === 0 ? 0.11 : 0.045,
    ray.at(length, v()),
  )
}
export function attack(g, aim, special = false) {
  const h = g.player,
    id = g.hero
  if (h.dead || h.dash || h[special ? 'special' : 'attack'] > 0) return
  const start = raised(h.p, 1.35),
    dir = aim.clone().sub(start).normalize()
  h.swing = 0.28
  if (!special) {
    h.attack = [0.53, 0.35, 0.25][id]
    shot(g, start, dir, [73, 43, 32][id], true, true, id === 2)
    if (id === 1 && g.has(8)) shot(g, start, dir.clone().applyAxisAngle(up, 0.09), 34)
    g.sound('shoot')
    return
  }
  h.special = [4, 5, 4][id]
  if (id === 2) {
    for (let i = -3; i <= 3; i++)
      shot(g, start, dir.clone().applyAxisAngle(up, i * 0.095), 46, true, true, true, g.has(12))
  } else {
    const pos = raised(h.p, 0.5)
    for (const e of area(g, pos, 7.4)) damage(g, e, id === 0 ? 93 : 39, id === 0 ? 'slam' : 'ice')
    if (id === 0 && g.has(5)) field(g, h.p, 6, 4)
    g.fx('ring', pos, id === 0 ? 0xffd26e : ice, 7.4)
  }
  // Any hero can strike a nearby totem with a melee attack.
  if (id === 0) melee(g, true)
  g.sound('slam')
}
export function melee(g, slam = false) {
  const p = g.player
  if (p.dead || (!slam && p.attack > 0)) return
  p.swing = 0.32
  if (!slam) {
    p.attack = 0.48
    for (const e of area(g, raised(p.p), 3.3)) damage(g, e, 49)
    g.fx('ring', raised(p.p, 0.45), 0xffdd91, 3)
  }
  for (const t of g.towers)
    if (
      [1, 14].includes(t.type) &&
      t.charge <= 0 &&
      t.disabled <= 0 &&
      near(center(t), raised(p.p), 3.9)
    )
      contact(g, t)
}
export function traversalTarget(g, ray) {
  const max = [15, 16, 25][g.hero],
    h = g.player
  const hit = g.arena.surface(ray, 'all', max + 5)
  let end = hit?.p.clone()
  if (hit && hit.n.y === 0) {
    end.addScaledVector(hit.n, -0.48)
    end.y = hit.b.box.max.y
  }
  if (g.hero === 2)
    for (const t of g.towers) {
      if (![8, 17].includes(t.type)) continue
      const top = raised(t.p, towers[t.type].height)
      if (ray.distanceToPoint(top) < 2 && g.arena.sight(raised(h.p, 1.5), top)) end = top
    }
  const forward = ray.direction.clone().setY(0).normalize()
  if (!end || end.distanceTo(h.p) > max || end.distanceTo(h.p) < 1.2) {
    end = h.p.clone().addScaledVector(forward, max * 0.66)
    end.y = g.arena.floor(end.x, end.z, h.p.y + 7.2)
  }
  if (!g.arena.clear(end) || end.distanceTo(h.p) > max || Math.abs(end.y - h.p.y) > 8) return null
  const arc = g.hero === 0 ? 3.4 : g.hero === 2 ? 1.5 : 0
  const start = h.p.clone()
  // Allow a hook to clear a parapet by gaining altitude at the start of its arc.
  const at = (t) =>
    start
      .clone()
      .lerp(end, t)
      .setY(
        start.y +
          (end.y - start.y) * (end.y > start.y ? 1 - (1 - t) ** 3 : t) +
          4 * arc * t * (1 - t),
      )
  if (g.hero === 1) {
    if (
      !g.arena.sight(raised(start, 1.6), raised(end, 1.1)) &&
      !g.arena.sight(raised(start, 1.6), hit?.p || end)
    )
      return null
  } else for (let i = 1; i < 24; i++) if (!g.arena.clear(at(i / 24), 0.1)) return null
  return { at, end }
}
export function travel(g, ray) {
  const p = g.player
  if (p.dead || p.travel > 0) return
  const target = traversalTarget(g, ray)
  if (!target) {
    g.message('Aim at a clear landing spot')
    return
  }
  const { end } = target
  p.travel = [3.2, 2.7, 2][g.hero]
  p.vy = 0
  p.dash = { ...target, t: 0, duration: [0.68, 0.1, 0.53][g.hero] }
  if (g.hero === 2 && g.has(4)) {
    const path = cast(raised(p.p), end.clone().sub(p.p))
    for (const e of g.foes)
      if (path.distanceToPoint(body(e)) < 3 && near(e.p, p.p, end.distanceTo(p.p) + 1))
        damage(g, e, 78)
  }
  g.fx('beam', raised(p.p), heroes[g.hero].color, 0.08, end)
  g.sound('travel')
}
export function movePlayer(g, dt, input) {
  const p = g.player
  for (const k of ['dead', 'attack', 'special', 'swing', 'travel', 'hurt'])
    p[k] = Math.max(0, p[k] - dt)
  if (p.hp <= 0) {
    if (p.dead <= 0) {
      p.hp = 150
      p.p.copy(v(0, 0, 15))
      p.hurt = 2
    }
    return
  }
  if (p.dash) {
    const d = p.dash
    d.t += dt / d.duration
    p.p.copy(d.at(Math.min(d.t, 1)))
    if (d.t >= 1) {
      p.dash = null
      if (g.hero === 0 && g.has(14)) pulse(g, raised(p.p, 0.45), 5.4, 72)
      if (g.hero === 1 && g.has(16)) field(g, p.p, 3.75, 3.5)
      g.fx('ring', raised(p.p, 0.15), heroes[g.hero].color, 2)
    }
    return
  }
  const dx = input.x || 0,
    dz = input.z || 0
  const stride = v(dx, 0, dz)
    .normalize()
    .applyAxisAngle(up, g.yaw)
    .multiplyScalar(dt * (input.run ? 10 : 7.1))
  p.moving = !!(dx || dz)
  if (p.moving) p.walk += dt * (input.run ? 15 : 11)
  for (const axis of ['x', 'z']) {
    if (!stride[axis]) continue
    const q = p.p.clone()
    q[axis] += stride[axis]
    const floor = g.arena.floor(q.x, q.z, q.y + 0.49)
    if (p.vy <= 0 && floor > q.y) q.y = floor
    if (g.arena.clear(q, 0)) p.p.copy(q)
  }
  let floor = g.arena.floor(p.p.x, p.p.z, p.p.y + 0.12)
  for (const t of g.towers)
    if ([8, 17].includes(t.type)) {
      const top = raised(t.p, towers[t.type].height)
      if (p.p.y >= top.y - 0.15 && near(top, p.p, 1.15)) floor = Math.max(floor, top.y)
    }
  if (input.jump && p.p.y <= floor + 0.03) p.vy = 9.5
  p.vy = clamp(p.vy - 24 * dt, -28, 16)
  const q = raised(p.p, p.vy * dt)
  if (p.vy > 0 && !g.arena.clear(q, 0.03)) p.vy = 0
  else p.p.y = q.y
  if (p.p.y < floor) {
    p.p.y = floor
    p.vy = 0
  }
}
