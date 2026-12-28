import test from 'node:test'
import assert from 'node:assert/strict'
import { Bout } from '../src/game.js'
import { physicsReady } from '../src/fall.js'
import { react, recover, reactionState } from '../src/exchange.js'
import { V } from '../src/pose.js'
await physicsReady

const practice = (range = 1.1) => {
  const g = new Bout()
  g.skip()
  g.ai.think = 100
  g.f.forEach((f, i) => {
    f.pos.x = (i - 0.5) * range
    f.feet = []
  })
  g.step()
  return g
}

test('rolling changes level beneath a hook and a guarded backstep takes the chin out of range', () => {
  for (const roll of [true, false]) {
    const g = practice(1.17)
    const f = g.f[0],
      o = g.f[1],
      from = f.pose.head
    for (let i = 0; i < 36; i++) {
      g.ai.intent = i === 8 ? { punch: roll ? 2 : 1 } : {}
      g.step({ guard: true, slip: roll && !i ? 1 : 0, forward: roll ? 0 : -1 })
      if (i === 26) {
        if (roll) assert.ok(f.pose.head.y < from.y - 0.22)
        else assert.ok(f.pose.head.x < from.x - 0.22)
      }
    }
    assert.equal(o.stats.landed, 0)
    assert.equal(f.stats.blocked, 0)
    assert.equal(f.health, 100)
  }
})

test('the AI reads punches after a delay, commits to one answer and exits laterally', () => {
  for (const [kind, move] of [
    [0, 'slip'],
    [1, 'slip'],
    [2, 'roll'],
    [3, 'pull'],
    [5, 'low'],
  ]) {
    const g = practice()
    const o = g.f[1]
    g.ai.plan = 'angle'
    g.ai.circle = 1
    g.random = () => 0.1
    g.step({ punch: kind % 4, body: kind >= 4 })
    g.step()
    const defense = g.ai.defense
    assert.equal(defense.move, move)
    assert.ok(defense.start > g.time + 0.09)
    assert.equal(o.guard, 0)
    const before = o.pos.clone()
    let magnitude = 0,
      pivot = false
    for (let i = 0; i < 108; i++) {
      g.step()
      magnitude = Math.max(magnitude, Math.abs(o[move]))
      if (g.time > defense.start + defense.hold && Math.abs(o.strafe) > 0.6) pivot = true
    }
    assert.ok(magnitude > 0.65, move)
    assert.ok(pivot && before.distanceTo(o.pos) > 0.08)
    assert.ok(g.ai.counterUntil > g.time)
  }
})

test('short flurries stay quick, extended bursts and misses cost more, rest resets the chain', () => {
  const g = practice(2.5),
    f = g.f[0]
  g.step({ taps: [{ punch: 0 }, { punch: 1 }, { punch: 0 }] })
  const initial = 100 - f.stamina
  for (let i = 0; i < 80; i++) g.step()
  assert.equal(f.stats.thrown, 3)
  assert.equal(f.stats.landed, 0)
  assert.equal(f.chain, 3)
  assert.ok(f.stamina < 100 - (initial * 2 + 7 + 4))
  const gas = f.stamina
  for (let i = 0; i < 115; i++) g.step()
  assert.ok(f.stamina > gas + 8)
  const before = f.stamina
  g.step({ punch: 0 })
  assert.equal(f.chain, 1)
  assert.equal(before - f.stamina, initial)
  const empty = practice()
  empty.f[0].stamina = 4
  empty.step({ punch: 3 })
  assert.equal(empty.f[0].attack, null)
})
test('a body shot takes the wind out of the opponent and delays stamina recovery', () => {
  const g = practice()
  const o = g.f[1]
  g.step({ punch: 1, body: true })
  for (let i = 0; i < 45; i++) g.step()
  assert.equal(g.f[0].stats.body, 1)
  assert.ok(o.winded > 1 && o.capacity < 99)
  const gas = o.stamina
  for (let i = 0; i < 48; i++) g.step()
  assert.ok(o.stamina - gas < 3)
  for (let i = 0; i < 280; i++) g.step()
  assert.equal(o.winded, 0)
  assert.ok(o.stamina > gas + 10)
})
test('even at equal strength hooks turn the head, uppercuts lift the jaw and jabs settle sooner', () => {
  const snaps = [0, 1, 2, 3].map((kind) => {
    const f = { ...reactionState(), yaw: 0 }
    react(f, V(0, 0, -1), kind, 1, 1, false)
    for (let i = 0; i < 8; i++) recover(f, 1 / 120)
    return f.recoil
  })
  const [jab, cross, hook, upper] = snaps
  assert.ok(hook.x > cross.x * 2 && Math.abs(cross.z) > Math.abs(hook.z))
  assert.ok(upper.y > cross.y * 2 && Math.abs(cross.z) > Math.abs(jab.z))
})
