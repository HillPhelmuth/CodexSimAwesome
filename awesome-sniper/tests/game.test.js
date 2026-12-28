import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  mission,
  identifiers,
  actions,
  step,
  STEP,
  projectile,
  flight,
  climate,
  bulletStep,
  card,
  fire,
  rangeAt,
  adjust,
  selectTool,
  angleStep,
  unitStep,
  behindTrain,
  alertVillage,
  bonusWon,
} from '../src/game/sim.js'
function advance(s, t) {
  for (let i = 0; i < Math.round(t / STEP); i++) step(s, STEP)
}
function at(s, a) {
  s.tool = 'scope'
  s.hold = true
  s.x = a.x / a.d
  s.y = -13 / a.d
  step(s, STEP)
}
test('one unique pair of clues, even across weather and routine variations', () => {
  const areas = new Set(),
    pairs = new Set()
  for (let i = 1; i <= 135; i++) {
    const s = mission(i)
    assert.deepEqual(mission(i).people, s.people)
    const matches = s.people.filter(
      (a) => a.action === s.brief.action && a.identifier === s.brief.identifier,
    )
    assert.equal(matches.length, 1)
    const a = matches[0]
    assert.ok(a.target)
    areas.add(s.brief.sector)
    pairs.add(a.identifier.key + '/' + a.action.key)
    assert.ok(s.people.some((p) => !p.target && p.identifier === s.brief.identifier))
    assert.ok(s.people.some((p) => !p.target && p.action === s.brief.action))
    let chances = 0
    for (let j = 0; j < 180; j++) {
      step(s, 0.1)
      if (
        a.signal > 0.88 &&
        !behindTrain(a.x, s.t) &&
        !s.people.some((p) => p.d < a.d && Math.abs(p.x / p.d - a.x / a.d) < 0.0026)
      )
        chances++
    }
    assert.ok(chances >= 12, 'occluded run ' + i)
  }
  assert.equal(areas.size, 3)
  assert.equal(pairs.size, identifiers.length * actions.length)
})
test('clear target, civilian and guard each end in the correct debrief', () => {
  for (const [who, result] of [
    ['target', 'success'],
    ['civilian', 'civilian'],
    ['guard', 'guard'],
  ]) {
    const s = mission(12),
      a = s.people.find((p) => (who === 'civilian' ? !p.uniform : p[who]))
    s.people = [a]
    s.barriers = []
    a.amplitude = 0
    a.x = a.anchor
    advance(s, 1)
    at(s, a)
    assert.ok(Math.abs(rangeAt(s) - a.d) < 2)
    fire(s)
    fire(s)
    assert.equal(s.shots, 1)
    advance(s, 3)
    if (who === 'target') {
      assert.equal(s.cleared, true)
      assert.equal(s.outcome, '')
      assert.equal(s.tool, 'map')
      selectTool(s, 'low')
      s.input.east = 1
      s.input.run = true
      advance(s, 10)
    }
    assert.equal(s.outcome, result)
    assert.ok(s.finished)
    assert.equal(bonusWon(s), who === 'target')
    assert.equal(a.fall, 1)
    assert.deepEqual(mission(s.seed).effects, [])
  }
})
test('repeatable live flight, wind in every zone, temperature, spin, gravity and drag', () => {
  const track = (winds, air = 1.1) => {
    const b = projectile(0, 0)
    for (let j = 0; j < 104; j++) flight(b, STEP / 3, { winds, air })
    return b
  }
  const calm = track([0, 0, 0])
  assert.deepEqual(calm, track([0, 0, 0]))
  assert.ok(calm.x > 0)
  assert.ok(calm.y < 14)
  assert.ok(calm.vd < 760)
  for (let i = 0; i < 3; i++) {
    const w = [0, 0, 0]
    w[i] = 5
    assert.ok(track(w).x > calm.x)
  }
  const cold = climate(41, 9),
    warm = climate(0, 9)
  assert.ok(cold.temp < warm.temp && cold.air > warm.air)
  assert.ok(track([0, 0, 0], cold.air).d < track([0, 0, 0], warm.air).d)
  assert.ok(card(100, cold).up < card(300, cold).up)
})
test('delayed sound, material penetration, breakable glass, ricochet and train cover', () => {
  function shot(kind, ay = -0.066) {
    const s = mission(23)
    s.people = []
    s.barriers = [{ kind, x: 0, d: 185.5, h: 2.4, w: 4 }]
    const b = projectile(0, ay)
    let exitEnergy
    for (let j = 0; j < 500; j++) {
      if (bulletStep(s, b, STEP / 3)) break
      if (s.effects.length === 1) exitEnergy = b.energy
    }
    const noise = s.events.filter((e) => e.type === 'impact')
    assert.ok(noise.every((e) => e.delay > 0.48))
    return { b, s, noise, exitEnergy }
  }
  const g = shot('glass'),
    wood = shot('wood')
  assert.ok(g.s.barriers[0].broken)
  assert.equal(g.noise[0].kind, 'glass')
  assert.equal(g.noise[0].d, 185.5)
  assert.ok(g.b.d > 200)
  assert.ok(wood.noise[1].d > wood.noise[0].d)
  assert.ok(wood.b.d < g.b.d)
  assert.ok(wood.exitEnergy < g.exitEnergy)
  assert.ok(wood.noise.some((e) => !e.fast))
  assert.equal(shot('stone').s.effects.length, 1)
  assert.ok(shot('stone', -0.076).b.bounce)
  const s = mission(18)
  s.t = 30
  s.tool = 'scope'
  fire(s)
  advance(s, 0.5)
  assert.equal(s.effects[0].kind, 'steel')
})
test('ambient noise masks a shot, suspicion fades, full alarm can lead to escape', () => {
  const a = mission(1),
    b = mission(1)
  advance(a, 11)
  assert.equal(a.weather.noise, 'thunder')
  a.tool = b.tool = 'scope'
  fire(a)
  fire(b)
  assert.ok(a.suspicion < b.suspicion && a.quiet && !b.quiet)
  const s = mission(24)
  alertVillage(s, 0.51)
  advance(s, 5)
  assert.ok(s.suspicion < 0.4)
  alertVillage(s, 1)
  advance(s, 15)
  assert.equal(s.outcome, 'escape')
})
test('glint can be suppressed, adjustments survive tool changes and breath is limited', () => {
  const s = mission(18)
  selectTool(s, 'scope')
  adjust(s, 'up', 1)
  adjust(s, 'right', -1)
  selectTool(s, 'meter')
  selectTool(s, 'card')
  selectTool(s, 'card')
  assert.equal(s.tool, 'scope')
  assert.equal(s.up, 1)
  assert.equal(s.right, -1)
  assert.equal(unitStep('MOA'), 0.25)
  assert.ok(angleStep('MOA') < angleStep('MIL'))
  s.hold = true
  advance(s, 7)
  assert.ok(s.exhausted)
  s.hold = false
  s.shade = true
  advance(s, 5)
  assert.equal(s.glint, 0)
  assert.ok(!s.exhausted)
})
test('a fixed scenario produces the same shot at different render cadences', () => {
  function run(fps) {
    const s = mission(12)
    const ticks = Math.round(1 / fps / STEP)
    for (let frame = 0; frame < fps * 12; frame++) {
      if (frame === fps) {
        at(
          s,
          s.people.find((a) => a.target),
        )
        fire(s)
      }
      if (frame === 2 * fps) {
        selectTool(s, 'low')
        s.input.run = true
        s.input.east = 1
      }
      for (let k = 0; k < ticks; k++) step(s, STEP)
    }
    return { events: s.events, result: s.outcome, time: s.t }
  }
  const reference = run(120)
  assert.equal(reference.result, 'success')
  for (const fps of [24, 30, 60]) assert.deepEqual(run(fps), reference)
})
test('the first visible tool change cannot erase dial settings or create a shot', () => {
  const s = mission(907)
  fire(s)
  assert.equal(s.tool, 'scope')
  assert.equal(s.shots, 0)
  selectTool(s, 'spot')
  fire(s)
  assert.equal(s.shots, 0)
  selectTool(s, 'scope')
  fire(s)
  assert.equal(s.shots, 1)
  const q = mission(907)
  assert.deepEqual([q.rounds, q.bolt, q.events.length, q.suspicion, q.bullets.length], [5, 0, 0, 0, 0])
})
