import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, stepTime as dt, species } from '../src/game/game.js'
import { maps, at, ground } from '../src/game/maps.js'

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
function face(p, t, height = 0) {
  p.yaw = Math.atan2(t.x - p.x, p.z - t.z)
  p.pitch = Math.atan2(t.y + height - p.y - 1.55, dist(t, p))
}
function simulate(g, seconds, keys = {}) {
  for (let n = 0; n < seconds / dt; n++) g.step(dt, keys)
}
function quiet() {
  const g = new Game()
  g.s.rooms[0].seen = true
  return g
}
test('jump, dash, steering, grapple and launch pad respect world collision', () => {
  const g = quiet(),
    p = g.p
  g.step(dt, { jump: true })
  simulate(g, 0.18, { KeyW: true })
  assert.ok(p.y > 1 && !p.ground)
  const z = p.z
  g.step(dt, { dash: true, KeyW: true })
  simulate(g, 0.14)
  assert.ok(z - p.z > 5 && p.dash > 0)
  simulate(g, 0.35, { KeyD: true })
  assert.ok(p.vx > 7)
  Object.assign(p, { x: 6, z: 66, y: 0, vy: 0, vx: 0, vz: 0 })
  g.step(dt)
  assert.ok(p.vy > 23)
  simulate(g, 0.83)
  assert.ok(p.y > 9)
  const o = quiet()
  simulate(o, 2, { KeyS: true })
  assert.ok(o.p.z < 75 && o.p.z > 74)
})
test('switching bypasses the old weapon delay, never its own timer or ammo cost', () => {
  const g = quiet(),
    p = g.p
  g.pickup({ type: 'weapon', value: 1 })
  g.step(dt, { fire: true })
  assert.equal(p.ammo[1], 39)
  g.select(0)
  g.step(dt, { fire: true })
  assert.ok(p.cool[0] && p.cool[1])
  g.select(1)
  g.step(dt, { alt: true })
  assert.equal(p.ammo[1], 39)
  simulate(g, 0.7)
  g.step(dt, { alt: true })
  assert.equal(p.ammo[1], 37)
  simulate(g, 1)
  p.ammo[1] = 0
  g.step(dt, { fire: true })
  assert.equal(p.weapon, 0)
})
test('charged piercing, rapid burst, remote explosive and chain attacks', () => {
  const g = quiet()
  const a = g.spawn('i', 0, { x: 0, z: 63 }),
    b = g.spawn('i', 0, { x: 0, z: 57 })
  simulate(g, 0.58, { alt: true })
  assert.ok(a.hp < a.max && b.hp < b.max)
  g.pickup({ type: 'weapon', value: 2 })
  g.step(dt, { alt: true })
  simulate(g, 0.21)
  assert.equal(g.p.ammo[2], 234)
  assert.ok(!g.p.burst)
  g.pickup({ type: 'weapon', value: 3 })
  g.step(dt, { alt: true })
  simulate(g, 0.3)
  assert.ok(g.s.shots.some((q) => q.remote))
  g.step(dt, { alt: true })
  assert.ok(!g.s.shots.some((q) => q.remote))
  assert.ok(g.events.some((e) => e.type === 'boom'))
  g.s.enemies = []
  const first = g.spawn('i', 0, { x: 0, z: 62 }),
    second = g.spawn('i', 0, { x: 4, z: 59 })
  g.pickup({ type: 'weapon', value: 4 })
  g.step(dt, { alt: true })
  assert.ok(first.hp < first.max && second.hp < second.max)
  assert.ok(g.events.some((e) => e.type === 'arc'))
})
test('a stray volley provokes retaliation, with timed return to player aggression', () => {
  const g = quiet()
  const shooter = g.spawn('a', 0, { x: 0, z: 51 }),
    victim = g.spawn('i', 0, { x: 0, z: 59 })
  shooter.cd = 0
  simulate(g, 1.38)
  assert.ok(victim.angry > 0 && victim.hp < victim.max)
  assert.equal(victim.enemy, shooter.id)
  assert.ok(Math.abs(victim.yaw) > 2)
  g.s.enemies = [victim]
  simulate(g, 5)
  assert.ok(victim.angry < 0)
})
test('wounds shed armor, aerial close kills drop all resources, distant kills drop none', () => {
  const g = quiet()
  g.pickup({ type: 'weapon', value: 1 })
  const e = g.spawn('i', 0, { x: 0, z: 68 })
  g.damage(e, 100, 0)
  g.damage(e, 60, 0)
  assert.ok(g.events.some((event) => event.chunk))
  g.p.ground = false
  g.damage(e, 300, 0)
  assert.deepEqual(
    g.s.loot.filter((l) => l.drop).map((l) => l.type),
    ['health', 'ammo', 'armor'],
  )
  g.p.hp = 64
  g.p.ammo[1] = 4
  g.interact(false)
  assert.ok(g.p.hp > 64 && g.p.ammo[1] > 4 && g.p.armor > 25)
  const far = g.spawn('a', 0, { x: 0, z: 52 })
  g.damage(far, 200, 0)
  assert.equal(g.s.loot.filter((l) => l.drop).length, 0)
})
test('crossing a live grate hurts, dashing grants a short invulnerable window', () => {
  const g = quiet()
  const t = Array.from(g.map.tiles.values()).find((t) => t.hot)
  Object.assign(g.p, { x: t.x, z: t.z, y: t.y })
  g.step(dt)
  assert.ok(g.p.hp < 100)
  g.p.shield = 0
  const hp = g.p.hp
  g.step(dt, { dash: true })
  assert.equal(g.p.hp, hp)
})

// Exercise routes with normal movement and pickup collision. Damage is injected to
// isolate navigation and progression from the combat tests above.
const paths = [
  [0, 1, 2, 1, 3, 1, 4],
  [0, 1, 2, 1, 4, 3, 4, 5],
  [0, 1, 2, 1, 3, 4, 3, 1, 5],
  [0, 1, 2, 3, 4, 5, 4, 3, 6],
  [0, 4, 3, 1, 2, 1, 5],
]
function walk(g, dest) {
  const { p } = g
  for (let tick = 0; tick < 1350; tick++) {
    const d = dist(p, dest)
    if (d < 0.65 || g.s.done) break
    face(p, dest)
    g.step(dt, { KeyW: true, use: true })
    g.events.length = 0
  }
  assert.ok(
    dist(p, dest) < (dest.type === 'exit' ? 4.1 : 0.7),
    'route blocked at ' + JSON.stringify([p.x, p.y, p.z, dest.x, dest.z]),
  )
  assert.ok(Math.abs(ground(at(g.map, p.x, p.z), p.x, p.z) - p.y) < 0.3)
  simulate(g, 0.27, { use: true })
}
function clear(g, id) {
  let waves = 0
  while (!g.s.rooms[id].cleared && waves++ < 5) {
    const boss = g.s.enemies.find((e) => e.kind === 'c')
    if (boss) {
      for (let n = 1; n <= 2; n++) {
        g.damage(boss, boss.max, 0)
        g.step(dt)
        assert.equal(boss.phase, n)
        assert.equal(g.s.enemies.length, 5)
        const hp = boss.hp
        g.damage(boss, 100, 0)
        assert.equal(boss.hp, hp)
        for (const guard of g.s.enemies.filter((e) => e.guard)) g.damage(guard, guard.max, 0)
        g.step(dt)
        assert.ok(!boss.protected)
      }
    }
    for (const e of g.s.enemies) g.damage(e, e.hp + 1, 0)
    simulate(g, 1.7)
  }
  assert.ok(g.s.rooms[id].cleared)
}
test('five-map campaign, all mandatory routes, checkpoints, keys, boss, and ten secrets', () => {
  let carry
  for (const [index, path] of paths.entries()) {
    const g = new Game(index, carry),
      p = g.p,
      { map } = g
    assert.equal(map.name, maps[index].name)
    assert.ok(g.blocked(map.gate))
    g.step(dt)
    assert.equal(g.s.enemies.length, map.rooms[0].waves[0].length)
    clear(g, 0)
    let grappled = false
    for (const id of path) {
      const room = map.rooms[id]
      walk(g, room)
      if (!g.s.rooms[id].cleared) {
        const retry = new Game(index, null, JSON.parse(JSON.stringify(g.checkpoint)))
        assert.equal(retry.s.rooms[id].seen, false)
        retry.step(dt)
        assert.equal(retry.s.enemies.length, room.waves[0].length)
        assert.equal(retry.p.weapon, g.checkpoint.p.weapon)
        clear(g, id)
      }
      const key = g.s.loot.find((l) => l.room === id && l.gallery)
      if (key) {
        const anchor = map.anchors.find((a) => dist(a, key) < 1)
        face(p, anchor)
        g.step(dt, { grapple: true, KeyE: true })
        simulate(g, 2.2, { KeyE: true })
        if (!g.s.keys.includes(key.value)) walk(g, key)
        assert.ok(g.s.keys.includes(key.value))
        walk(g, room)
      }
      if (id === map.secrets[0] && !g.s.broken) {
        const hidden = map.items.find((l) => l.type === 'secret')
        face(p, hidden)
        g.select(0)
        g.step(dt, { fire: true })
        assert.ok(g.s.broken)
        walk(g, hidden)
        walk(g, room)
      }
      if (id === map.secrets[1] && !grappled) {
        grappled = true
        const a = map.anchors.at(-1)
        face(p, a)
        assert.deepEqual(g.grappleTarget(), a)
        g.step(dt, { KeyE: true, grapple: true })
        simulate(g, 2.4, { KeyE: true })
        const reward = g.s.loot.find((t) => t.type === 'secret' && dist(t, a) < 10)
        if (reward) walk(g, reward)
        walk(g, room)
      }
    }
    assert.ok(g.s.open)
    assert.equal(g.s.found, 2)
    assert.deepEqual(g.s.keys.sort(), map.keys.sort())
    walk(
      g,
      g.s.loot.find((t) => t.type === 'exit'),
    )
    assert.ok(g.s.done)
    assert.ok(g.s.kills >= map.rooms.flatMap((r) => r.waves).join('').length)
    assert.ok(g.p.owned.slice(0, index + 2).every(Boolean))
    carry = g.carry()
  }
  assert.equal(carry.results.length, 5)
  assert.equal(
    carry.results.reduce((n, r) => n + r.found, 0),
    10,
  )
  assert.equal(Object.keys(species).length, 7)
})

test('draining the reservoir opens a traversable return channel to the keyed gate', () => {
  const g = new Game(2)
  assert.equal(g.map.drains.length, 2)
  for (const tile of g.map.drains) assert.ok(g.blocked(tile))
  for (const room of g.s.rooms) Object.assign(room, { seen: true, cleared: true })
  for (const key of g.s.loot.filter((l) => l.type === 'key')) {
    Object.assign(g.p, { x: key.x, y: key.y - 1, z: key.z })
    g.interact(false)
  }
  for (const tile of g.map.drains) assert.ok(!g.blocked(tile))
  Object.assign(g.p, { x: -60, y: -4, z: -60 })
  walk(g, { x: -30, z: -60 })
  walk(g, { x: -30, z: -30 })
  walk(g, g.map.gate)
  assert.ok(g.s.open)
})

// Each fight is seeded separately with the standard guns available by that level.
// Use only normal fire, swap, movement, jump and look inputs during the encounter.
test('all 30 encounters can be won against live enemies with normal weapon damage', () => {
  for (let index = 0; index < maps.length; index++) {
    for (const room of new Game(index).map.rooms) {
      const g = new Game(index)
      const p = g.p
      Object.assign(p, {
        x: room.x, y: room.h, z: room.z + room.r * 6 - 1, weapon: 1,
        owned: [true, true, index > 0, index > 1, index > 2],
        ammo: [0, 40, 240, 24, 140],
      })
      const clear = () => g.s.rooms[room.id].cleared
      for (let n = 0; n < 60 / dt && p.hp > 0 && !clear(); n++) {
        const eye = { x: p.x, y: p.y + 1.55, z: p.z }
        const target = g.s.enemies
          .filter((e) => !e.protected && g.clear(eye, { ...e, y: e.y + 0.7 * e.height }))
          .sort((a, b) => dist(p, a) - dist(p, b))[0]
        if (target) {
          face(p, target, target.height * 0.79)
          if (p.cool[p.weapon] || !p.ammo[p.weapon]) {
            const next = [1, 2, 4, 3, 0].find((i) => p.owned[i] && (!i || p.ammo[i]) && !p.cool[i])
            if (next !== undefined) g.select(next)
          }
        }
        g.step(dt, {
          fire: !!target,
          KeyW: target && dist(p, target) > 6,
          KeyD: target && dist(p, target) < 4,
          KeyA: !target && g.s.enemies.length > 0,
          jump: n % 124 === 0,
        })
        g.events.length = 0
      }
      assert.ok(clear(), room.name + ' was not cleared')
    }
  }
})
