import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame,
  step,
  command,
  snapshot,
  visible,
  validateLayout,
  examples,
  playerUnits,
  recruit,
  level,
} from '../src/game/sim.js'
import { grid, key, dist, path } from '../src/game/world.js'
import { HZ, weather } from '../src/game/catalog.js'

function tick(s, n) {
  for (let j = 0; j < n && !s.result; j++) step(s)
}
const game = (opts) => createGame({ online: true, ...opts })
const get = (s, type, p = 0) => s.entities.find((e) => e.type === type && e.p === p)
const order = (s, u, c) => command(s, u.p, { ids: [u.id], ...c })

test('every faction delivers resources, constructs and recruits', () => {
  for (let f = 0; f < 3; f++) {
    const s = game({ f }),
      p = s.players[0],
      start = playerUnits(s, 0).length
    const type = 'lab'
    assert.equal(command(s, 0, { kind: 'build', type, x: 14, z: 24 }), '')
    assert.equal(!!get(s, type).work, f !== 1)
    assert.equal(order(s, get(s, 'camp'), { kind: 'train', type: 1 }), '')
    tick(s, 24 * HZ)
    assert.ok(p.earned > 90, 'Missing deliveries ' + f + ': ' + p.earned)
    assert.equal(get(s, type).work, 0)
    assert.equal(playerUnits(s, 0).length, start + 1)
    assert.equal(order(s, get(s, type), { kind: 'research', type: 'tier' }), '')
    assert.equal(p.tier, 2)
  }
})
test('supply links, relocation and lost trade routes change production', () => {
  const s = game({ f: 2 }),
    p = s.players[0]
  assert.equal(command(s, 0, { kind: 'build', type: 'depot', x: 17, z: 24 }), '')
  tick(s, 8 * HZ)
  assert.equal(command(s, 0, { kind: 'build', type: 'camp', x: 21, z: 25 }), '')
  tick(s, 12 * HZ)
  const camp = s.entities.find((e) => e.type === 'camp' && e.x === 21)
  assert.equal(camp.offline, false)
  s.entities.find((e) => e.type === 'depot' && e.x === 17).hp = 0
  tick(s, 8)
  assert.equal(camp.offline, true)
  assert.ok(p.earned > 0)
  const trade = game({ f: 1 })
  const market = get(trade, 'depot')
  assert.equal(order(trade, market, { kind: 'pack', type: 'depot', x: 15, z: 24 }), '')
  assert.equal(market.x, 15)
  market.hp = 0
  tick(trade, HZ * 16)
  assert.equal(trade.players[0].earned, 16 + 60) // Passive income plus the single salvaged wreck
  tick(trade, HZ * 10)
  assert.equal(trade.players[0].earned, 26 + 60)
})
test('orders, repeat training, capacity checks and authority', () => {
  const s = game(),
    u = get(s, 1)
  assert.ok(command(s, 1, { kind: 'move', x: 18, z: 24, ids: [u.id] }))
  assert.ok(order(s, u, { kind: 'move', x: -1, z: 24 }))
  assert.equal(order(s, u, { kind: 'move', x: 17, z: 24 }), '')
  assert.equal(order(s, u, { kind: 'move', x: 21, z: 24, append: true }), '')
  assert.equal(u.orders.length, 2)
  order(s, get(s, 'hq'), { kind: 'auto' })
  tick(s, HZ * 12)
  assert.ok(dist(u, { x: 21, z: 24 }) < 1)
  assert.ok(playerUnits(s, 0).length > 10)
  const out = snapshot(s, 0)
  assert.equal(out.players[1].stock, undefined)
  assert.ok(!out.entities.some((e) => e.p === 1 && e.type === 'hq'))
})
test('weather, changing crossings, exposure and shelter', () => {
  const s = game(),
    b = s.entities.find((e) => e.kind === 'bridge'),
    k = b.span[3]
  assert.equal(grid(s, 0)[k], 0)
  b.hp = 0
  assert.equal(grid(s, 0)[k], 1)
  s.tick = 180 * HZ - 1
  step(s)
  assert.equal(grid(s, 0)[k], 0)
  const u = get(s, 1)
  u.x = 22
  u.z = 4
  u.hold = true
  s.tick = 230 * HZ - 1
  tick(s, 11 * HZ)
  assert.ok(s.weather.cold && u.hp < u.max)
  const h = u.hp
  u.x = 10
  u.z = 26
  tick(s, 5 * HZ)
  assert.equal(u.hp, h)
  s.tick = 300 * HZ - 1
  step(s)
  assert.equal(grid(s, 0)[k], 1)
  assert.equal(weather(900, 'skirmish').name, 'Final storm')
})
test('walls block both sides, gates admit allies, scouts reveal snares', () => {
  const s = game({ f: 1 })
  for (const [j, type] of ['wall', 'gate', 'trap'].entries())
    assert.equal(command(s, 0, { kind: 'build', type, x: 16, z: 23 + j }), '')
  assert.ok(grid(s, 0)[key(16, 23)])
  assert.ok(!grid(s, 0)[key(16, 24)] && grid(s, 1)[key(16, 24)])
  const trap = get(s, 'trap'),
    u = get(s, 1, 1)
  Object.assign(u, { x: 19, z: 25, hold: true })
  tick(s, 6)
  assert.equal(visible(s, 1, trap), false)
  Object.assign(get(s, 3, 1), { x: 21, z: 25, hold: true })
  tick(s, 6)
  assert.equal(visible(s, 1, trap), true)
  u.x = 16
  tick(s, 6)
  assert.ok(u.frozen > s.t)
  assert.ok(path(grid(s, 0), { x: 15, z: 24 }, { x: 17, z: 24 }).some((n) => n.x === 16 && n.z === 24))
})
test('orders ignite trees, destroy and restore bridges and recover salvage', () => {
  const s = game(),
    u = get(s, 1),
    tree = s.entities.find((e) => e.kind === 'tree')
  Object.assign(u, { x: tree.x + 1, z: tree.z })
  order(s, u, { kind: 'burn', target: tree.id })
  tick(s, 10 * HZ)
  assert.ok(!s.entities.includes(tree))
  const b = s.entities.find((e) => e.kind === 'bridge')
  Object.assign(u, { x: b.x - 3, z: b.z })
  order(s, u, { kind: 'break', target: b.id })
  tick(s, HZ * 26)
  assert.ok(b.hp <= 0)
  const worker = get(s, 0)
  Object.assign(worker, { x: b.x - 3, z: b.z, cargo: 0 })
  order(s, worker, { kind: 'target', target: b.id })
  tick(s, HZ * 5)
  assert.ok(b.hp > 0)
  u.hp = 0
  step(s)
  assert.ok(s.entities.some((e) => e.kind === 'scrap'))
})
test('commander progression, cooldown, pivot and revival', () => {
  const s = game(),
    p = s.players[0]
  p.xp = 410
  assert.equal(level(p), 5)
  assert.equal(command(s, 0, { kind: 'doctrine', type: 2 }), '')
  assert.equal(command(s, 0, { kind: 'power' }), '')
  assert.ok(command(s, 0, { kind: 'power' }))
  assert.equal(command(s, 0, { kind: 'doctrine', type: 1 }), '')
  assert.ok(command(s, 0, { kind: 'doctrine', type: 2 }))
  get(s, 8).hp = 0
  step(s)
  assert.ok(order(s, get(s, 'hq'), { kind: 'train', type: 8 }))
  tick(s, 31 * HZ)
  assert.equal(order(s, get(s, 'hq'), { kind: 'train', type: 8 }), '')
  tick(s, 46 * HZ)
  assert.ok(get(s, 8))
})
test('each skirmish outcome and contested relay timing', () => {
  const a = game()
  get(a, 'hq', 1).hp = 0
  step(a)
  assert.equal(a.result.winner, 0)
  const b = game()
  const relays = b.entities.filter((e) => e.kind === 'relay')
  for (const r of relays.slice(0, 2)) recruit(b, 0, 1, r.x, r.z)
  tick(b, 7 * HZ)
  assert.equal(relays[0].p, 0)
  b.tick = 900 * HZ - 1
  tick(b, 90 * HZ)
  assert.equal(b.result.winner, 0)
  const c = game()
  c.tick = 1200 * HZ - 1
  step(c)
  assert.equal(c.result.winner, -1)
  const d = game()
  d.players[1].control = 60
  d.tick = 1200 * HZ - 1
  step(d)
  assert.equal(d.result.winner, 1)
})
test('survival waves and save round-trip across a boss wave', () => {
  const a = game({ mode: 'survival' })
  a.wave = 4
  a.nextWave = 2
  tick(a, 3 * HZ)
  const b = JSON.parse(JSON.stringify(a))
  tick(a, 200)
  tick(b, 200)
  assert.equal(JSON.stringify(a), JSON.stringify(b))
  assert.equal(a.wave, 5)
  assert.ok(get(a, 7, 2))
  get(a, 'hq').hp = 0
  step(a)
  assert.ok(!a.result)
  get(a, 'hq', 1).hp = 0
  step(a)
  assert.equal(a.result.winner, 1)
})
test('raid budget, immutable layout, deadline and breach scoring', () => {
  for (const layout of examples) {
    assert.ok(validateLayout(layout))
    assert.ok(!validateLayout({ ...layout, items: [...layout.items, ...layout.items] }))
    const copy = JSON.stringify(layout),
      s = game({ mode: 'raid', layout })
    get(s, 'hq', 1).hp = 0
    step(s)
    assert.equal(s.result.winner, 0)
    assert.ok(s.score > 400)
    assert.equal(JSON.stringify(layout), copy)
    const t = game({ mode: 'raid', layout })
    t.tick = 240 * HZ - 1
    step(t)
    assert.equal(t.result.winner, 1)
  }
})
test('three factions face every opponent on all three maps', () => {
  for (let f = 0; f < 3; f++)
    for (let other = 0; other < 3; other++) {
      const s = createGame({ f, other, map: (f + other) % 3, difficulty: other })
      s.players[0].bot = true
      tick(s, 30 * HZ)
      for (const p of s.players) {
        assert.ok(p.earned > 35)
        assert.ok(p.stock >= 0)
      }
      assert.ok(s.entities.every((e) => Number.isFinite(e.x) && Number.isFinite(e.z)))
    }
})

test('armor runs on reserves away from the network and refills near home', () => {
  const s = game(),
    armor = recruit(s, 0, 4, 18, 4)
  armor.hold = true
  tick(s, HZ * 35)
  assert.equal(armor.fuel, 0)
  armor.x = 10
  armor.z = 26
  tick(s, HZ)
  assert.equal(armor.fuel, 35)
})
