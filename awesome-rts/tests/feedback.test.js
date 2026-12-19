import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createGame,
  command,
  step,
  recruit,
  localEffects,
  snapshot,
  attackProfile,
  movementSpeed,
} from '../src/game/sim.js'
import { types, factions } from '../src/game/catalog.js'
import { model } from '../src/game/models.js'
import { unitInfo, structureInfo } from '../src/game/intel.js'

const unit = (s, p, type) => s.entities.find((e) => e.type === type && e.p === p)
test('feedback reports flank damage after mitigation and caps lethal hits at remaining HP', () => {
  for (const hp of [100, 3]) {
    const s = createGame({ online: true })
    const attacker = unit(s, 0, 2),
      target = recruit(s, 1, 4, 16, 24)
    Object.assign(target, { hp, face: Math.PI / 2, shield: 2 })
    assert.equal(command(s, 0, { kind: 'target', ids: [attacker.id], target: target.id }), '')
    step(s)
    const event = snapshot(s, 0).effects.find((e) => e.source === attacker.id)
    assert.equal(event.kind, 'bolt')
    assert.equal(event.target, target.id)
    assert.equal(event.bonus, 'Flank')
    assert.equal(event.fatal, hp === 3)
    assert.equal(event.amount, hp === 3 ? 3 : Math.round(16 * 1.35 * 0.55))
  }
})
test('support feedback matches health restored, then expires', () => {
  const s = createGame({ online: true }),
    target = unit(s, 0, 8)
  target.hp -= 10
  const healer = recruit(s, 0, 6, target.x + 1, target.z)
  step(s)
  assert.equal(target.hp, target.max)
  const event = localEffects(s, 0).find((e) => e.source === healer.id)
  assert.equal(event.kind, 'heal')
  assert.equal(event.amount, 10)
  for (let i = 0; i < 24; i++) step(s)
  assert.equal(localEffects(s, 0).length, 0)
})
test('hidden attackers produce only a local impact, with no location or identity leak', () => {
  const s = createGame({ online: true }),
    a = unit(s, 1, 2),
    b = unit(s, 0, 2)
  const hit = {
    kind: 'bolt',
    x: a.x,
    z: a.z,
    x2: b.x,
    z2: b.z,
    source: a.id,
    target: b.id,
    t: 1,
    p: 1,
    to: 0,
    amount: 20,
    fatal: false,
  }
  s.effects = [
    hit,
    { ...hit, x2: a.x, z2: a.z, to: 1, target: a.id },
    { ring: true, x: a.x, z: a.z, source: a.id, p: 1, t: 1 },
  ]
  const expected = [
    {
      kind: 'impact',
      x: b.x,
      z: b.z,
      x2: b.x,
      z2: b.z,
      t: 1,
      target: b.id,
      to: 0,
      amount: 20,
      fatal: false,
    },
  ]
  assert.deepEqual(localEffects(s, 0), expected)
  assert.deepEqual(snapshot(s, 0).effects, expected)
})
test('live unit stats reflect weather, fuel, tier and abilities', () => {
  const s = createGame({ online: true }),
    u = recruit(s, 0, 5, 18, 22)
  const base = attackProfile(s, u)
  assert.equal(base.interval, 2)
  assert.equal(base.strength, u.dmg)
  u.fuel = 0
  s.weather.snow = true
  assert.equal(movementSpeed(s, u), u.speed * 0.6 * 0.82)
  assert.equal(attackProfile(s, u).strength, u.dmg * 0.68)
  u.boost = 8
  s.players[0].tier = 2
  const enhanced = attackProfile(s, u)
  assert.equal(enhanced.interval, 1.3)
  assert.equal(enhanced.strength, u.dmg * 0.68 * 1.12)
  u.frozen = 2
  assert.equal(movementSpeed(s, u), 0)
})
test('each faction provides a complete illustrated roster with valid 3D geometry and stats', () => {
  for (const [f, faction] of factions.entries()) {
    const s = createGame({ f, online: true })
    const names = new Set()
    for (const type of [...types, ...Array.from({ length: 9 }, (_, i) => i)]) {
      const geo = model(type, f)
      geo.computeBoundingSphere()
      assert.ok(geo.boundingSphere.radius > 0 && Number.isFinite(geo.boundingSphere.radius))
      assert.equal(geo.attributes.position.count, geo.attributes.color.count)
      geo.dispose()
      const troop = typeof type === 'number'
      const details = troop ? unitInfo(f, type) : structureInfo(f, type)
      assert.ok(details.desc && details.hp > 0 && details.category)
      if (troop) {
        const u = recruit(s, 0, type, 19, 24)
        assert.deepEqual(
          [u.max, u.range, u.speed, u.dmg],
          [details.hp, details.range, details.speed, details.dmg],
        )
      }
      names.add(details.name)
    }
    assert.equal(names.size, 19, faction.name)
  }
})
