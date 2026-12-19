import test from 'node:test'
import assert from 'node:assert/strict'
import { Bout, dt } from '../src/game.js'
import { levels } from '../src/difficulty.js'
import { physicsReady } from '../src/fall.js'
import { V } from '../src/pose.js'
import { defaults, controller } from '../src/runtime.js'
await physicsReady

test('a controller poll captures both new punch buttons without repeating held ones', () => {
  const pad = {
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: [2, 3, 6].includes(i) })),
    axes: [0, 0],
  }
  const first = controller(pad)
  assert.deepEqual(first.move.taps, [
    { punch: 0, body: true },
    { punch: 1, body: true },
  ])
  assert.deepEqual(controller(pad, first.buttons).move.taps, [])
})

function practice(range = 1) {
  const g = new Bout()
  g.skip()
  g.f.forEach((f, i) => {
    f.pos.x = range * (i - 0.5)
    f.feet = []
  })
  g.ai.think = 100
  g.step()
  return g
}

test('fast taps retain target and order, with overlapping retraction but no hand teleport', () => {
  const g = practice()
  const f = g.f[0],
    times = []
  const taps = [{ punch: 0 }, { punch: 1, body: true }, { punch: 0 }]
  for (let tick = 0; tick < 120; tick++) {
    const old = f.pose
    g.step(tick === 0 ? { taps } : {})
    if (f.attack?.age === 0) times.push(tick * dt)
    for (const side of ['l', 'r']) {
      assert.ok(old['hand' + side].distanceTo(f.pose['hand' + side]) < 0.13)
    }
  }
  assert.deepEqual(
    g.events.filter((e) => e.type === 'swing').map((e) => e.kind),
    [0, 5, 0],
  )
  assert.equal(times[0], 0)
  assert.ok(times[1] <= 0.17 && times[2] - times[1] < 0.23)
  assert.equal(f.stats.thrown, 3)
  assert.equal(f.stats.body, 1)
  assert.equal(f.queue.length, 0)
  assert.equal(f.attack, null)
})
test('one-two-one makes three distinct contacts within half a second in range', () => {
  const g = practice()
  for (let i = 0; i < 60; i++) g.step(i ? {} : { taps: [{ punch: 0 }, { punch: 1 }, { punch: 0 }] })
  const hits = g.events.filter((e) => e.type === 'impact')
  assert.deepEqual(
    hits.map((e) => e.kind),
    [0, 1, 0],
  )
  assert.ok(hits[1].weight > hits[0].weight)
})
test('double jab needs a short reload, switching to defense clears waiting inputs', () => {
  for (const defense of [{}, { guard: true }, { slip: 1 }]) {
    const g = practice()
    g.step({ punch: 0 })
    g.step({ punch: 0 })
    const f = g.f[0]
    for (let j = 0; j < 22; j++) g.step(defense)
    assert.equal(f.stats.thrown, 1)
    for (let j = 0; j < 5; j++) g.step(defense)
    assert.equal(f.stats.thrown, defense.guard || defense.slip ? 1 : 2)
  }
})
test('open the stance in the direction of travel and always keep a foot planted', () => {
  for (const [axis, sign, first] of [
    ['forward', 1, 0],
    ['forward', -1, 1],
    ['strafe', 1, 0],
    ['strafe', -1, 1],
  ]) {
    const g = practice(2)
    const f = g.f[0],
      order = []
    for (let i = 0; i < 130; i++) {
      const old = f.feet.map((step) => step.at.clone())
      g.step(i < 78 ? { [axis]: sign } : {})
      const active = f.feet.filter((foot) => foot.start != null)
      assert.ok(active.length <= 1)
      assert.ok(f.feet.some((foot, k) => foot.at.distanceTo(old[k]) < 1e-6))
      f.feet.forEach((step, k) => {
        if (step.start === g.time) order.push(k)
      })
      assert.ok(f.pose.footl.distanceTo(f.pose.footr) > 0.26)
    }
    assert.deepEqual(order.slice(0, 2), [first, 1 - first])
    assert.ok(f.feet.every((foot) => foot.start == null))
    assert.ok(g.events.some((e) => e.type === 'step' && e.id === 0))
  }
})

test('rear foot rotates around the ball, hip peak precedes shoulder and glove extension', () => {
  const g = practice(2),
    f = g.f[0]
  const initial = f.pose
  function toe(p) {
    const heading = p.bootr.clone().setY(0)
    const theta = p.bootr.y
    return p.footr
      .clone()
      .addScaledVector(heading, 0.19 * Math.cos(theta) - 0.086 * Math.sin(theta))
      .sub(V(0, 0.19 * Math.sin(theta) + 0.086 * Math.cos(theta), 0))
  }
  const pelvis = [],
    chest = [],
    glove = []
  for (let i = 0; i < 52; i++) {
    g.step(i ? {} : { punch: 1 })
    const p = f.pose
    assert.ok(toe(p).distanceTo(toe(initial)) < 0.0001)
    pelvis.push(p.belt.angleTo(initial.belt))
    chest.push(p.across.angleTo(initial.across))
    glove.push(p.handr.x)
    if (i === 12) {
      assert.ok(p.bootr.y > 0.24)
      assert.ok(p.footr.y > initial.footr.y + 0.03)
    }
  }
  const peak = (values) => values.indexOf(Math.max(...values))
  assert.ok(Math.max(...pelvis) > 0.6 && Math.max(...chest) > 1)
  assert.ok(peak(pelvis) < peak(chest) && peak(chest) <= peak(glove))
  assert.ok(f.pose.footr.distanceTo(initial.footr) < 0.001)
})
test('head snap leads the torso, body shots fold the trunk and blocks load the arms', () => {
  for (const [punch, body, guard] of [
    [1, false, false],
    [3, false, false],
    [1, true, false],
    [1, false, true],
  ]) {
    const g = practice(),
      o = g.f[1]
    g.ai.intent = { guard }
    g.step({ punch, body })
    const head = [],
      torso = [],
      brace = []
    for (let i = 0; i < 115; i++) {
      g.step()
      head.push(o.recoil.clone())
      torso.push(o.torso.clone())
      brace.push(o.brace)
    }
    const peak = (vectors) =>
      vectors.map((v) => v.length()).indexOf(Math.max(...vectors.map((v) => v.length())))
    const h = peak(head),
      t = peak(torso)
    if (guard) {
      assert.equal(o.health, 100)
      assert.equal(head[h].length(), 0)
      assert.ok(Math.max(...brace) > 0.03)
    } else {
      assert.ok(h < t && h > 0)
      if (body) assert.ok(torso[t].y < -0.045 && torso[t].z > 0)
      else {
        assert.ok(head[h].z < -0.06)
        if (punch === 3) assert.ok(head[h].y > 0.09)
      }
    }
    assert.ok(o.recoil.length() < 0.001 && o.torso.length() < 0.002)
  }
})
test('a tired cross takes longer and carries less force than a fresh cross', () => {
  const strikes = [100, 25].map((stamina) => {
    const g = practice()
    g.f[0].stamina = stamina
    g.step()
    g.step({ punch: 1 })
    const duration = g.f[0].attack.duration
    for (let j = 0; j < 65; j++) g.step()
    return { duration, weight: g.events.find((e) => e.type === 'impact').weight }
  })
  assert.ok(strikes[0].duration < strikes[1].duration)
  assert.ok(strikes[0].weight > strikes[1].weight)
})
test('Easy limits incoming pressure and damage while leaving player controls unchanged', () => {
  assert.equal(defaults.difficulty, 'Easy')
  const trials = levels.map((level, difficulty) => {
    const g = new Bout({ difficulty, seed: 42 })
    g.skip()
    const f = g.f[g.player]
    f.stamina = 55
    for (let j = 0; j < 120; j++) g.step()
    const recovery = f.stamina
    for (let j = 0; j < 2400; j++) g.step()
    const swings = g.events.filter((e) => e.type === 'swing')
    const hit = g.events.find((e) => e.type === 'impact')
    assert.ok(hit)
    assert.equal(hit.damage, hit.weight * level.damage)
    return { swings: swings.length, recovery }
  })
  assert.ok(trials[0].swings < trials[1].swings && trials[0].swings < trials[3].swings)
  assert.ok(trials[0].recovery > trials[1].recovery && trials[1].recovery > trials[2].recovery)
  const g = practice()
  const remaining = g.remaining
  g.step({ punch: 0 })
  const attack = g.f[0].attack
  g.setDifficulty(3)
  assert.equal(g.tuning.name, 'Champion')
  assert.equal(g.remaining, remaining - dt)
  assert.equal(g.f[0].attack, attack)
  assert.equal(attack.duration, 0.25)
  g.setDifficulty(0)
  assert.equal(g.tuning.name, 'Easy')
})
