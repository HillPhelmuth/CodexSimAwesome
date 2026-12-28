import test from 'node:test'
import assert from 'node:assert/strict'
import { Bout, score, sweep, treat, chooseCare } from '../src/game.js'
import { physicsReady } from '../src/fall.js'
import { V } from '../src/pose.js'
import { controller } from '../src/runtime.js'
await physicsReady
function boxing(distance = 1) {
  const g = new Bout()
  g.skip()
  g.f[0].pos.x = -distance / 2
  g.f[1].pos.x = distance / 2
  g.ai.think = 1e3
  g.step()
  return g
}
function strike(g, kind, guard = {}) {
  g.ai.intent = guard
  for (let i = 0; i < 103 && g.phase === 'fight'; i++)
    g.step({ punch: i ? null : kind % 4, body: kind > 3 })
}
test('glove swept through a moving frame can hit once, all 8 variants respect distance', () => {
  assert.ok(sweep(V(-1, 0, 0), V(1, 0, 0), V(), 0.15))
  assert.equal(sweep(V(-1, 0, 0), V(1, 0, 0), V(0, 1, 0), 0.15), null)
  for (let i = 0; i < 8; i++) {
    const game = boxing(0.96)
    strike(game, i)
    assert.equal(game.f[0].stats.landed, 1, 'punch ' + i)
    assert.equal(game.f[0].stats.body, Number(i >= 4))
    assert.equal(game.events.filter((e) => e.type === 'impact').length, 1)
    assert.ok(game.f[0].stamina < 100)
    const distant = boxing(2)
    strike(distant, i)
    assert.equal(distant.f[1].health, 100)
  }
})
test('high and low guards intercept the correct punch and expose the other level', () => {
  for (const body of [false, true]) {
    const g = boxing()
    strike(g, body ? 5 : 1, { guard: true, body })
    assert.equal(g.f[1].stats.blocked, 1)
    assert.equal(g.f[1].health, 100)
    const other = boxing()
    strike(other, body ? 1 : 5, { guard: true, body })
    assert.equal(other.f[0].stats.landed, 1)
  }
})
test('slipping away from the lead glove moves the head off the jab line', () => {
  const g = boxing()
  strike(g, 0, { slip: 1 })
  assert.equal(g.f[0].stats.landed, 0)
})
test('damage persists, cuts open, and treatment targets the right condition', () => {
  const g = boxing()
  for (let i = 0; i < 8; i++) {
    g.resetRing()
    g.ai.think = 5
    g.f[1].shock = 0
    g.f[0].pos.x = -0.5
    g.f[1].pos.x = 0.5
    strike(g, 1)
  }
  const f = g.f[1],
    e = f.eyes.sort((a, b) => b.swelling - a.swelling)[0]
  assert.ok(e.bruise > 0.3 && e.swelling > 0 && e.cut > 0 && e.flow > 0)
  const before = { ...e }
  treat(f, 'Bleeding')
  assert.ok(e.flow < before.flow * 0.11 && e.cut === before.cut)
  treat(f, 'Swelling')
  assert.ok(e.swelling < before.swelling * 0.5)
  f.stamina = 4
  treat(f, 'Recovery')
  assert.ok(f.stamina > 45)
})
test('one corner choice, skip and timeout have the same effect', () => {
  const g = boxing()
  g.f[0].eyes[0].swelling = 0.8
  assert.equal(chooseCare(g.f[0]), 'Swelling')
  g.endRound()
  g.care('Swelling')
  g.care('Bleeding')
  for (let i = 0; i < 530; i++) g.step()
  const first = g.f[0].eyes[0].swelling
  assert.ok(first < 0.4)
  g.skip()
  assert.equal(first, g.f[0].eyes[0].swelling)
  g.endRound()
  g.f[0].eyes[0].swelling = 0.8
  for (let i = 0; i < 2401; i++) g.step()
  assert.equal(g.phase, 'fight')
  assert.equal(first, g.f[0].eyes[0].swelling)
  assert.equal(g.round, 3)
})
test('ten-point round scoring handles a draw and a knockdown', () => {
  const blank = boxing().f[0].round
  assert.deepEqual(score(blank, blank), [10, 10])
  assert.deepEqual(score(blank, { ...blank, damage: 5 }), [9, 10])
  assert.deepEqual(score({ ...blank, downs: 1 }, blank), [10, 8])
})
test('three timed rounds with two breaks produce a decision at the final bell', () => {
  const g = boxing()
  g.think = () => ({})
  for (let i = 0; i < 38000 && g.phase !== 'result'; i++) g.step(i === 0 ? { punch: 0 } : {})
  assert.equal(g.phase, 'result')
  assert.equal(g.winner, 0)
  assert.equal(g.method, 'Decision')
  assert.equal(g.cards.length, 3)
})
test('jointed falls react differently to different punches, with count and recorded replay', () => {
  const finals = []
  for (const punch of [1, 2]) {
    const g = boxing()
    g.f[1].health = 1
    strike(g, punch)
    assert.equal(g.phase, 'count')
    for (let i = 0; i < 300; i++) g.step()
    const head = g.f[1].pose.head
    assert.ok(head.y < 0.75 && head.y > -0.03)
    finals.push(head)
    for (let i = 0; i < 902; i++) g.step()
    assert.equal(g.phase, 'replay')
    assert.ok(g.history.length > 70)
    g.skip()
    assert.equal(g.phase, 'result')
    assert.equal(g.method, 'KO')
    assert.equal(g.winner, 0)
  }
  assert.ok(finals[0].distanceTo(finals[1]) > 0.03)
})
test('a dazed fighter can stand up and resume', () => {
  const g = boxing()
  g.f[1].shock = 36
  strike(g, 3)
  assert.equal(g.phase, 'count')
  for (let i = 0; i < 1200; i++) g.step()
  assert.equal(g.phase, 'fight')
})
test('a clean shot to a severely cut fighter ends the bout by TKO', () => {
  // Start inside jab range, independent of the AI's exit after a count.
  const g = boxing()
  for (const eye of g.f[1].eyes) Object.assign(eye, { swelling: 1, cut: 1 })
  strike(g, 0)
  assert.equal(g.f[0].stats.landed, 1)
  for (let i = 0; i < 340; i++) g.step()
  assert.equal(g.method, 'TKO')
})
test('gamepad mapping holds guard and registers punches only on a new press', () => {
  const input = {
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: [3, 6, 7].includes(i) })),
    axes: [0.02, -1],
  }
  const a = controller(input)
  assert.equal(a.move.punch, 1)
  assert.ok(a.move.guard && a.move.body)
  assert.equal(a.move.forward, 1)
  assert.equal(controller(input, a.buttons).move.punch, null)
})
test('seeded full contest against AI completes with finite poses and bounded stamina', () => {
  const g = new Bout({ player: 1, seed: 42 })
  for (let n = 0; n < 50000 && g.phase !== 'result'; n++) {
    g.step({ forward: 0.6, punch: n % 105 === 0 ? (n / 105) % 4 : null, guard: n % 105 > 70 })
    if (n % 90 === 0)
      for (const f of g.f) {
        for (const v of Object.values(f.pose)) assert.ok(Number.isFinite(v.lengthSq()))
        assert.ok(f.stamina >= 0 && f.stamina <= 100)
      }
  }
  assert.equal(g.phase, 'result')
  assert.ok(g.f.every((f) => f.stats.landed > 0))
})

test('all eight finishing blows keep knee and elbow flexion bounded through the fall', () => {
  for (let kind = 0; kind < 8; kind++) {
    const g = boxing(0.96)
    g.f[1].health = 1
    strike(g, kind)
    assert.equal(g.phase, 'count')
    for (let frame = 0; frame < 300; frame++) {
      g.step()
      const p = g.f[1].pose
      for (const s of ['l', 'r']) {
        const hip = p.hip.clone().addScaledVector(p.belt, s === 'l' ? 0.11 : -0.11)
        const bend = (a, b, c) => b.clone().sub(a).angleTo(c.clone().sub(b))
        // Allow a small amount of solver drift at contact with the ring.
        assert.ok(bend(hip, p['knee' + s], p['foot' + s]) < 2.55)
        assert.ok(bend(p['shoulder' + s], p['elbow' + s], p['hand' + s]) < 2.55)
      }
    }
    g.dispose()
  }
})
