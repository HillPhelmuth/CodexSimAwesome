import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { enemyModel, poseCreature } from '../src/game/creatures.js'
import { Game } from '../src/game/game.js'
import {
  recipes,
  towers,
  blankProfile,
  maps,
  difficulties,
  loot,
  enemies,
  wavePlan,
} from '../src/game/content.js'
import { v, cast, up, raised, core } from '../src/game/arena.js'
import { preview, proposal, range, upgradeCost } from '../src/game/build.js'
import {
  movePlayer,
  attack,
  weakSpots,
  travel,
  damage,
  updateTower,
  melee,
  body,
} from '../src/game/combat.js'

const down = v(0, -1, 0)
const dt = 1 / 60
function plan(g, x, z, id) {
  return preview(g, g.arena.surface(cast(v(x, 40, z), down)), id)
}
function buy(g, x, z, id) {
  g.swap(Math.floor(id / 4))
  const choice = plan(g, x, z, id)
  assert.equal(choice.reason, '')
  return g.place(choice)
}
test('placement resolves stacked surfaces, cuts away upper levels and rejects invalid mounts', () => {
  for (let map = 0; map < maps.length; map++) {
    const g = new Game(map),
      a = g.arena,
      z = a.cross
    const overhead = cast(v(0, 30, z), down)
    assert.equal(a.surface(overhead).p.y, a.h)
    assert.equal(a.surface(overhead, 'lower').p.y, 0)
    assert.equal(a.surface(overhead, 'ceiling').n.y, -1)
    const hit = a.surface(cast(v(0, 2, z), up))
    assert.equal(preview(g, hit, 11).reason, '')
    assert.equal(preview(g, hit, 8).reason, 'Needs a level floor')
    const wall = a.surface(cast(v(0, 2, z), v(1, 0, 0)))
    assert.equal(preview(g, wall, 11).reason, '')
    assert.equal(plan(g, 0, -10, 11).reason, 'Unstable surface')
    assert.equal(g.place(plan(g, 0, -10, 11)), null)
    assert.equal(g.cash, 275)
    assert.equal(a.sight(v(0, 2, z), v(0, 11, z)), false)
    assert.equal(a.sight(v(0, 1, -12), v(0, 1, 12)), true)
  }
})
test('every hero can climb the stairs and reach a high crossing with a movement skill', () => {
  for (let m = 0; m < 3; m++) {
    const g = new Game(m),
      a = g.arena
    g.player.p.copy(v(a.side, 0, 23))
    for (let i = 0; i < 125; i++) movePlayer(g, dt, { z: -1 })
    assert.equal(g.player.p.y, a.h)
    for (let id = 0; id < 3; id++) {
      g.swap(id)
      g.player.p.copy(v(0, 0, 11))
      const origin = raised(g.player.p, 1.4)
      travel(g, cast(origin, v(0, a.h - 0.38, a.cross + 2).sub(origin)))
      for (let i = 0; i < 49; i++) movePlayer(g, dt, {})
      assert.equal(g.player.p.y, a.h)
      assert.ok(g.player.travel > 0)
    }
  }
})
test('moving spans change collision and cannot support a tower in either orientation', () => {
  const a = new Game(2)
  const h = a.arena.h
  assert.equal(a.arena.floor(4, -10), h)
  assert.equal(a.arena.floor(0, -15), 0)
  a.arena.shift(1)
  assert.equal(a.arena.floor(4, -10), 0)
  assert.equal(a.arena.floor(0, -15), h)
  assert.equal(plan(a, 0, -15, 11).reason, 'Unstable surface')
  const keep = new Game(0)
  assert.ok(!keep.arena.sight(v(20, 1, -16), v(20, 1, -11)))
  keep.arena.shift(1)
  assert.ok(keep.arena.sight(v(20, 1, -16), v(20, 1, -11)))
})
test('repeated fuse, undo and sell never duplicate currency', () => {
  const g = new Game()
  buy(g, -1, 8, 2)
  buy(g, 1, 8, 4)
  for (let i = 0; i < 20; i++) {
    g.merge(g.towers[0])
    assert.equal(g.towers.length, 1)
    g.sell(g.towers[0])
    assert.equal(g.cash, 275)
    g.undo()
    g.undo()
    assert.equal(g.cash, 165)
    assert.equal(g.towers.length, 2)
  }
})
test('all six combinations stay optional, snap across hero swaps and undo without creating shards', () => {
  for (const [i, [left, right]] of recipes.entries()) {
    const g = new Game()
    const a = buy(g, -1, 8, left)
    const b = buy(g, 1.28, 8, right)
    const balance = 275 - towers[left].cost - towers[right].cost
    assert.equal(b.p.x, 1)
    assert.equal(g.towers.length, 2)
    assert.equal(g.cash, balance)
    assert.equal(proposal(g, a).result.type, 12 + i)
    assert.equal(g.merge(a).type, 12 + i)
    assert.equal(g.towers.length, 1)
    assert.equal(g.cash, balance)
    g.undo()
    assert.deepEqual(
      g.towers.map((t) => t.type),
      [left, right],
    )
    assert.equal(g.cash, balance)
    g.undo()
    assert.equal(g.cash, 275 - towers[left].cost)
    g.undo()
    g.undo()
    assert.equal(g.cash, 275)
  }
})
test('move and repair costs roll back only during setup, and wave retries restore snapshots', () => {
  const g = new Game(),
    t = buy(g, 4, 8, 11)
  const before = g.cash
  g.place(plan(g, 1, 10, 11), t)
  assert.equal(g.cash, before)
  g.undo()
  assert.equal(g.towers[0].p.x, 4)
  g.towers[0].hp -= 60
  g.start()
  g.repair(g.towers[0])
  g.undo()
  assert.equal(g.cash, before - 10)
  assert.equal(g.towers[0].hp, towers[11].hp)
  const restored = new Game(0, JSON.parse(JSON.stringify(g.profile)), true)
  assert.equal(restored.towers[0].hp, towers[11].hp - 60)
  assert.equal(restored.cash, before)
  assert.ok(restored.towers[0].p.isVector3)
})
test('bridge collapse drops current travelers and diverts arrivals, with every route ending at the core', () => {
  const g = new Game()
  g.start()
  const crossing = g.spawn('brute', 'high'),
    approaching = g.spawn('drone', 'high')
  crossing.index = 4
  crossing.p.set(0, g.arena.h, -10)
  g.trigger()
  assert.equal(g.arena.bridge.off, true)
  assert.equal(crossing.falling, true)
  assert.equal(approaching.path[4].x, g.arena.side)
  for (let i = 0; i < 40; i++) g.advance(crossing, dt)
  assert.equal(crossing.p.y, 0)
  for (const m of maps.keys())
    for (const w of [0, 1]) {
      const s = new Game(m)
      s.arena.shift(w)
      for (const lane of [...s.arena.lanes(), 'climb'])
        for (const sign of [-1, 1]) {
          const e = s.spawn('runner', lane, sign)
          for (let i = 0; i < 3000; i++) s.advance(e, dt)
          assert.ok(e.p.distanceTo(core) < 0.15)
        }
    }
})
test('oil ignition creates persistent fire, a Vanguard slam shatters ice and totems respond to melee', () => {
  const g = new Game()
  const oil = buy(g, 0, 9, 9),
    totem = buy(g, 2, 11, 1)
  const e = g.spawn('brute', 'low')
  e.p.set(0, 0, 9)
  updateTower(g, oil, dt)
  assert.ok(e.oil > 0)
  g.swap(1)
  attack(g, body(e))
  assert.ok(e.burn > 0 && g.fields.length === 1)
  attack(g, body(e), true)
  assert.ok(e.freeze > 0)
  g.swap(0)
  attack(g, body(e), true)
  assert.ok(e.hp <= 0)
  assert.ok(totem.charge > 0)
  const f = g.spawn('brute', 'low')
  f.p.set(3, 0, 10)
  g.player.attack = 0
  totem.charge = 0
  melee(g)
  assert.ok(f.hp < f.max - 49)
})
test('prism splits a piercing arrow and tower effects follow their owner through swaps', () => {
  const g = new Game()
  const prism = buy(g, 0, 7, 4)
  g.swap(2)
  const e = g.spawn('drone', 'low')
  e.p.set(1.7, 0, 0)
  attack(g, raised(prism.p, 1.25))
  assert.ok(e.hp < e.max)
  g.profile.items.push(0, 3)
  g.equip(0)
  const cannon = buy(g, 2, 7, 2)
  const hybrid = g.merge(cannon)
  g.swap(2)
  const remote = g.spawn('brute', 'low')
  remote.p.set(5.6, 0, 0)
  updateTower(g, hybrid, dt)
  assert.ok(remote.p.x < 5.6)
  g.equip(3)
  assert.equal(g.has(0), false)
  assert.equal(g.has(3), true)
})
test('sappers disable defenses, enemy death frees them, and loose shards can be collected', () => {
  const g = new Game(),
    t = buy(g, 1, 11, 11)
  g.start()
  const e = g.spawn('sapper', 'low')
  e.p.set(1, 0, 12)
  g.step(dt)
  assert.ok(t.disabled > 0)
  const cash = g.cash
  damage(g, e, 500)
  g.step(dt)
  assert.equal(t.disabled, 0)
  assert.equal(g.cash, cash + e.loot)
})
test('ordinary damage cannot bypass boss armor and a neglected core can fall', () => {
  const g = new Game(2)
  g.start()
  const boss = g.spawn('boss', 'low')
  damage(g, boss, 100000)
  assert.equal(boss.hp, boss.max)
  assert.equal(weakSpots(boss, 2).length, 2)
  for (let i = 0; i < 5000 && g.phase === 'fight'; i++) g.step(dt)
  assert.equal(g.phase, 'lost')
  assert.equal(g.profile.unlocked, 0)
})
for (const difficulty of Object.keys(difficulties))
  test('complete all 30 waves on ' + difficulty + ' with earned gear and legal upgrades', () => {
    const profile = { ...blankProfile(), difficulty }
    for (let map = 0; map < maps.length; map++) {
      assert.equal(profile.unlocked, map)
      const g = new Game(map, profile)
      for (let wave = 0; wave < 6; wave++) {
        assert.equal(g.phase, 'build')
        const sites =
          wave === 0
            ? [
                [-3, 13, 8],
                [3, 13, 8],
                [-1, 15, 7],
                [1, 15, 2],
              ]
            : [
                [5, 18, 8],
                [-5, 18, 8],
                [-3, 17, 7],
                [3, 17, 7],
                [1, 11, 2],
                [-1, 11, 5],
                [5, 11, 8],
                [-5, 11, 8],
                [3, 21, 7],
                [-3, 21, 7],
              ]
        for (const [x, z, id] of sites) {
          if (g.cash < towers[id].cost || g.towers.some((t) => t.p.x === x && t.p.z === z)) continue
          if (!plan(g, x, z, id).reason) buy(g, x, z, id)
        }
        for (const t of g.towers) if (upgradeCost(t) <= g.runes && upgradeCost(t)) g.upgrade(t)
        // The two harder modes need focused fire and the gear earned on earlier waves.
        if (g.rules.hp > 1) {
          for (const id of [0, 1, 6, 2, 10])
            if (profile.items.includes(id) && !g.has(id)) g.equip(id)
        }
        g.swap(2)
        g.start()
        for (let step = 0; step < 9000 && g.phase === 'fight'; step++) {
          if (step % 3 === 0) {
            const target = g.foes
              .filter((e) => g.arena.sight(raised(g.player.p, 1.35), body(e)))
              .sort((a, b) =>
                g.rules.hp > 1
                  ? weakSpots(b, map).length - weakSpots(a, map).length ||
                    a.p.distanceTo(core) - b.p.distanceTo(core)
                  : a.p.distanceTo(g.player.p) - b.p.distanceTo(g.player.p),
              )[0]
            if (target) {
              const aim = weakSpots(target, map)[0]?.p || body(target)
              attack(g, aim)
              if (target.p.distanceTo(g.player.p) < 15) attack(g, aim, true)
            }
          }
          if (step === 885) g.trigger()
          g.step(dt)
        }
        assert.equal(g.phase, wave === 5 ? 'victory' : 'build', 'map ' + map + ' wave ' + wave)
      }
    }
    assert.deepEqual(profile.cleared, [0, 1, 2, 3, 4])
    assert.equal(new Set(profile.items).size, loot.length)
    assert.equal(profile.checkpoint, null)
  })
test('telegraphed rifts bypass gate camping, and an active Ranger can save the same defense', () => {
  for (const id of [2, 4, 7, 8, 11]) {
    for (const defend of [false, true]) {
      const g = new Game()
      for (const x of [-4, 4]) buy(g, x, -23, id)
      g.swap(2)
      g.start()
      let warned = false,
        entered = false
      for (let i = 0; i < 3600 && g.phase === 'fight'; i++) {
        if (g.toast.startsWith('Rifts opening')) warned = true
        if (g.foes.some((e) => e.lane === 'rift')) {
          assert.ok(warned)
          entered = true
        }
        if (defend) {
          const target = g.foes
            .filter(
              (e) =>
                e.p.distanceTo(g.player.p) < 15 && g.arena.sight(raised(g.player.p, 1.35), body(e)),
            )
            .sort((a, b) => a.p.distanceTo(core) - b.p.distanceTo(core))[0]
          if (target) {
            attack(g, body(target))
            attack(g, body(target), true)
          }
        }
        g.step(dt)
      }
      assert.ok(entered)
      assert.equal(g.phase, defend ? 'build' : 'lost', 'tower ' + id)
      if (defend) assert.equal(g.kills, 12)
    }
  }
})
test('the Foundry rifts move above the flood and feed the gallery routes', () => {
  const a = new Game(1).arena
  a.shift(1)
  for (const sign of [-1, 1]) {
    const path = a.route('rift', sign)
    assert.equal(path[0].y, a.h)
    assert.equal(path[0].y, a.floor(path[0].x, path[0].z))
    assert.ok(path.at(-1).equals(core))
  }
})
test('difficulty scales every wave, enemy health and damage, and both currencies', () => {
  let previous
  for (const difficulty of Object.keys(difficulties)) {
    const profile = { ...blankProfile(), difficulty }
    const counts = []
    for (const map of maps.keys())
      for (let i = 0; i < 6; i++) {
        const wave = new Game(map, profile)
        wave.wave = i
        wave.start()
        counts.push(wave.remaining)
        const total = wave.remaining
        while (wave.gateLeft > 0) wave.spawnNext()
        while (wave.breaches > 0) wave.breach(10)
        assert.equal(wave.remaining, 0)
        assert.equal(wave.foes.length, total)
        assert.equal(wave.foes.filter((e) => e.armor).length, i === 5 ? 1 : 0)
      }
    const g = new Game(0, profile)
    g.start()
    const first = g.spawn('drone', 'low')
    first.p.copy(g.player.p)
    g.advance(first, dt)
    const hit = 150 - g.player.hp
    for (let i = 0; i < 60; i++) damage(g, g.spawn('drone', 'low'), 999)
    const shards = g.drops.reduce((sum, d) => sum + d.amount, 0)
    const runes = g.drops.reduce((sum, d) => sum + d.runes, 0)
    assert.equal(runes, 60 / difficulties[difficulty].interval)
    if (previous) {
      assert.ok(counts.every((n, i) => n > previous.counts[i]))
      assert.ok(hit > previous.hit && first.max > previous.hp)
      assert.ok(shards > previous.shards && runes > previous.runes)
    }
    previous = { counts, hit, hp: first.max, shards, runes }
    assert.equal(new Game(0, profile, true).difficulty, difficulty)
  }
})
test('runes can be picked up during play, bank at wave end and roll back with a retry', () => {
  const g = new Game()
  const t = buy(g, 0, 7, 4)
  assert.equal(g.upgrade(t), false)
  g.start()
  for (let i = 1; i <= 12; i++) {
    const e = g.spawn('drone', 'low')
    if (i <= 8) e.p.copy(g.player.p)
    damage(g, e, 1000)
  }
  g.step(dt)
  assert.equal(g.runes, 2)
  assert.equal(g.upgrade(t), true)
  assert.equal(g.runes, 0)
  const retry = new Game(0, g.profile, true)
  assert.equal(retry.runes, 0)
  assert.equal(retry.towers[0].level, 1)
  g.finish()
  assert.equal(g.runes, 1)
  assert.equal(g.profile.checkpoint.towers[0].level, 2)
  assert.equal(g.profile.checkpoint.runes, 1)
})
test('levels extend actual reach, increase damage only for the chosen tower and cap at five', () => {
  const g = new Game()
  const t = buy(g, 0, 9, 4),
    other = buy(g, -3, 9, 4)
  const e = g.spawn('brute', 'low')
  e.p.set(0, 0, -2.3)
  updateTower(g, t, dt)
  assert.equal(e.hp, e.max)
  g.runes = 14
  const cash = g.cash
  for (let i = 1; i <= 4; i++) {
    assert.equal(upgradeCost(t), i + 1)
    assert.ok(g.upgrade(t))
    assert.equal(t.level, i + 1)
    assert.equal(range(t), 11 * (1 + i * 0.05))
    t.cd = 0
    const before = e.hp
    updateTower(g, t, dt)
    assert.equal(before - e.hp, 25 + i * 2)
  }
  assert.equal(g.runes, 0)
  assert.equal(g.cash, cash)
  assert.equal(g.upgrade(t), false)
  assert.equal(other.level, 1)
  assert.equal(range(other), 11)
})
test('moving, fusing and selling preserve rune investments, older towers load at level one', () => {
  const g = new Game()
  g.runes = 12
  const t = buy(g, -1, 8, 4),
    paired = buy(g, 1, 8, 2)
  g.upgrade(t)
  g.upgrade(t)
  g.upgrade(paired)
  g.place(plan(g, -1, 8, 4), t)
  assert.equal(t.level, 3)
  const result = g.merge(t)
  assert.equal(result.level, 3)
  assert.equal(g.runes, 7)
  g.sell(result)
  assert.equal(g.runes, 12)
  g.undo()
  assert.equal(g.runes, 7)
  g.undo()
  assert.equal(g.runes, 5)
  assert.deepEqual(
    g.towers.map((t) => t.level),
    [3, 2],
  )
  g.checkpoint()
  const old = JSON.parse(JSON.stringify(g.profile))
  delete old.difficulty
  delete old.checkpoint.difficulty
  delete old.checkpoint.runes
  for (const tower of old.checkpoint.towers) delete tower.level
  const legacy = new Game(0, old, true)
  assert.equal(legacy.runes, 0)
  assert.equal(legacy.difficulty, 'normal')
  assert.ok(legacy.towers.every((t) => t.level === 1))
})
test('new maps shift routes, expose boss seals, and have independent one-shot hazards', () => {
  const frost = new Game(3),
    fire = new Game(4)
  for (const [g, count] of [
    [frost, 2],
    [fire, 3],
  ]) {
    const a = g.arena
    const high = a.route('high')
    a.shift(1)
    assert.notDeepEqual(a.route('high'), high)
    assert.equal(a.bridge.off, true)
    a.shift(0)
    g.start()
    const boss = g.spawn('boss', 'low')
    assert.equal(weakSpots(boss, g.map).length, count)
  }
  assert.ok(plan(frost, 0, -15, 4).reason)
  frost.arena.shift(1)
  assert.equal(frost.arena.floor(0, -15), 3.2)
  assert.ok(frost.arena.route('low')[1].x > 4)
  const traveler = frost.spawn('brute', 'low')
  frost.trigger()
  assert.equal(traveler.freeze, 4.5)
  const onVent = fire.spawn('brute', 'low')
  onVent.p.copy(fire.arena.vents[0])
  const far = fire.spawn('brute', 'low')
  fire.trigger()
  assert.equal(fire.fields.length, fire.arena.vents.length)
  assert.ok(onVent.hp < onVent.max)
  assert.equal(far.hp, far.max)
  const hp = onVent.hp
  fire.trigger()
  assert.equal(onVent.hp, hp)
})
test('scouting matches all spawns across 120 fortress, wave and difficulty combinations', () => {
  for (const difficulty of Object.keys(difficulties)) {
    for (const map of maps.keys()) {
      const g = new Game(map, { ...blankProfile(), difficulty })
      for (let wave = 0; wave < 6; wave++) {
        g.wave = wave
        g.arena.shift(wave)
        const { gate, rifts } = wavePlan(map, wave, g.rules)
        g.start()
        while (g.gateLeft) g.spawnNext()
        while (g.breaches) g.breach(10)
        const spawned = g.foes.map((e) => e.type)
        assert.deepEqual(spawned, [...gate, ...rifts.flat()])
        assert.equal(new Set(spawned).size, [3, 4, 5, 7, 9, 10][wave])
        assert.equal(spawned.filter((t) => t === 'boss').length, wave === 5 ? 1 : 0)
        for (const e of g.foes) assert.equal(e.lane === 'climb', e.type === 'climber')
        g.foes = []
        g.phase = 'build'
      }
    }
  }
})

test('raiders hit barricades twice as hard and drakes bypass ground defenses but take ballista hits', () => {
  const g = new Game()
  const wall = buy(g, 0, 7, 0)
  for (const [type, loss] of [
    ['drone', 22],
    ['raider', 44],
    ['drake', 0],
  ]) {
    const e = g.spawn(type, 'low')
    e.p.copy(wall.p)
    const hp = wall.hp
    g.advance(e, dt)
    assert.equal(hp - wall.hp, loss)
  }
  const a = new Game()
  const drake = a.spawn('drake', 'low')
  drake.p.set(0, 0, 7)
  for (const id of [3, 9, 8]) {
    const t = buy(a, 0, 7, id)
    t.cd = 0
    updateTower(a, t, dt)
    assert.equal(drake.hp < drake.max, id === 8)
    assert.equal(drake.oil, 0)
    a.towers = []
  }
})
test('the Briarsage heals living allies on a cooldown and cannot restore a boss or itself', () => {
  const g = new Game()
  const units = ['boss', 'mender', 'drone', 'brute'].map((t) => g.spawn(t, 'low'))
  const [boss, healer, dead, brute] = units
  for (const e of units) {
    e.p.set(0, 0, 7)
    e.hp = e.max - 1
  }
  dead.hp = 0
  g.advance(healer, dt)
  assert.equal(boss.hp, boss.max - 1)
  assert.equal(healer.hp, healer.max - 1)
  assert.equal(dead.hp, 0)
  assert.equal(brute.hp, brute.max)
  brute.hp = 8
  for (let i = 0; i < 60; i++) g.advance(healer, dt)
  assert.equal(brute.hp, 8)
  assert.ok(g.effects.some((f) => f.kind === 'beam' && f.color === enemies.mender.color))
})

test('every enemy and map boss has a cloneable animated model enclosing its aim point', () => {
  for (const type of Object.keys(enemies))
    for (const map of type === 'boss' ? maps.keys() : [0]) {
      const g = new Game(map)
      const e = g.spawn(type, 'low')
      const model = enemyModel(type, map).clone()
      assert.ok(model.getObjectByName('focus'))
      model.position.copy(e.p)
      poseCreature(model, { ...e, age: 0.41, stride: 0.35, strike: 0.13 })
      const bounds = new Box3().setFromObject(model, true)
      assert.ok(bounds.containsPoint(body(e)), type + ' ' + map)
      if (e.armor) {
        const targets = weakSpots(e, map)
        e.yaw = Math.PI
        for (const { i, p } of weakSpots(e, map)) {
          assert.ok(
            p.clone().sub(e.p).applyAxisAngle(up, Math.PI).add(e.p).distanceTo(targets[i].p) <
              0.001,
          )
        }
      }
    }
})
