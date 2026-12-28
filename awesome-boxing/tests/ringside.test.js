import assert from 'node:assert/strict'
import test from 'node:test'
import { Bout, dt } from '../src/game.js'
import { physicsReady, Fall } from '../src/fall.js'
import { V, relative } from '../src/pose.js'
import { controller } from '../src/runtime.js'
await physicsReady

function ring(center = V(), yaw = Math.PI / 2, player = 0) {
  const g = new Bout({ player })
  g.skip()
  g.ai.think = 100
  g.f.forEach((f, i) => {
    f.pos.copy(relative(center, yaw, 0, 0, i - 0.5))
    f.feet = []
  })
  g.step()
  return g
}

test('the same uppercut that starts the count cannot launch the opponent', () => {
  const g = ring()
  const o = g.f[1]
  o.health = 1
  for (let i = 0; i < 60 && g.phase === 'fight'; i++) g.step(i ? {} : { punch: 3 })
  assert.equal(g.phase, 'count')
  const y = o.pose.hip.y
  let earlyDrop,
    headMotion = 0
  const start = o.pose.head
  for (let n = 0; n < 280; n++) {
    g.step()
    const p = o.pose
    assert.ok(p.hip.y < y + 0.04)
    assert.ok(Math.min(p.footl.y, p.footr.y) < 0.24)
    if (n === 36) earlyDrop = y - p.hip.y
    if (n < 17) headMotion = Math.max(headMotion, start.distanceTo(p.head))
  }
  assert.ok(headMotion > 0.054)
  assert.ok(earlyDrop > 0.14)
  assert.ok(o.pose.head.y < 0.62)
  assert.equal(g.events.filter((e) => e.type === 'canvas').length, 1)
  g.dispose()
})
test('changing only incoming momentum changes the collapse, keeping one ankle low', () => {
  const p = ring().f[1].pose
  const ends = [-1, 1].map((side) => {
    const fall = new Fall(p, V(2.8, 2.1, 0), p.head, {
      kind: 3,
      velocity: V(0, 0, side * 1.12),
      fatigue: 0.35,
    })
    let pose
    for (let i = 0; i < 180; i++) {
      pose = fall.step()
      assert.ok(Math.min(pose.footl.y, pose.footr.y) < 0.29)
      assert.ok(pose.hip.y < p.hip.y + 0.06)
    }
    fall.free()
    return pose.hip
  })
  assert.ok(ends[1].distanceTo(ends[0]) > 0.15)
})

test('both corners wait through a planted recovery and walk back without accepting early punches', () => {
  for (const [center, yaw, player] of [
    [V(), Math.PI / 2, 0],
    [V(2.45, 0, 2.3), -2.3, 0],
    [V(-2.4, 0, 2.1), 1.85, 1],
  ]) {
    const g = ring(center, yaw, player)
    const f = g.f[player],
      o = g.f[1 - player]
    o.shock = 36
    for (let i = 0; i < 60 && g.phase === 'fight'; i++) g.step(i ? {} : { punch: 3 })
    assert.equal(g.phase, 'count')
    const clock = g.remaining
    const route = g.route
    assert.ok(route.target.x * route.target.z < 0)
    let kneeling = false,
      reset = false
    for (let i = 0; i < 1800 && g.phase !== 'fight'; i++) {
      const start = f.pos.clone(),
        other = o.pose.head
      g.step({ punch: 1, forward: 1 })
      assert.equal(g.remaining, clock)
      assert.equal(f.stats.thrown, 1)
      assert.ok(start.distanceTo(f.pos) < 0.018)
      if (g.phase === 'count' && g.rise) {
        assert.ok(f.pos.distanceTo(route.target) < 0.075)
        assert.ok(f.pos.distanceTo(o.pos) > 2.1)
        assert.ok(other.distanceTo(o.pose.head) < 0.09)
        if (o.pose.hip.y > 0.39 && o.pose.kneer.y < 0.155) kneeling = true
      }
      if (g.phase === 'ready') {
        reset = true
        assert.ok(f.pos.distanceTo(o.pos) > 1.23)
      }
    }
    assert.ok(kneeling && reset)
    assert.equal(g.phase, 'fight')
    assert.equal(f.queue.length, 0)
    assert.equal(o.shock, 0)
    assert.ok(g.ai.readyAt > g.time)
    g.step()
    assert.equal(f.stats.thrown, 1)
    assert.ok(g.remaining < clock)
    g.dispose()
  }
})

test('the inside guard leaves space and the trunk shifts with footwork and defense', () => {
  const g = ring()
  g.think = () => ({ forward: 1 })
  for (let i = 0; i < 360; i++) {
    g.step({ forward: 1 })
    const [a, b] = g.f
    assert.ok(a.pos.distanceTo(b.pos) > 0.94)
    for (const l of ['handl', 'handr'])
      for (const r of ['handl', 'handr']) assert.ok(a.pose[l].distanceTo(b.pose[r]) > 0.19)
  }
  const drive = (action) => {
    const g = ring()
    const f = g.f[0]
    for (let i = 0; i < 32; i++) g.step(action)
    // Compare motion in boxer space as circling changes the facing angle.
    return f.pose.head
      .clone()
      .sub(f.pos)
      .applyAxisAngle(V(0, 1, 0), -f.yaw)
  }
  const retreat = drive({ forward: -1, guard: true }),
    pressure = drive({ forward: 1 })
  assert.ok(pressure.z > retreat.z + 0.086)
  assert.ok(pressure.y > retreat.y + 0.015)
  assert.ok(Math.abs(drive({ strafe: 1 }).x - drive({ strafe: -1 }).x) > 0.064)
})
test('feint sells a jab without scoring, losing stamina, or locking the real punch', () => {
  const pad = { axes: [0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 10 })) }
  const { move, buttons } = controller(pad)
  assert.ok(move.feint && !controller(pad, buttons).move.feint)
  const g = ring()
  const f = g.f[0],
    start = f.pose.handl
  for (let i = 0; i < 20; i++) g.step(i ? {} : move)
  assert.ok(f.feint > 0.8 && start.distanceTo(f.pose.handl) > 0.08)
  assert.equal(f.stats.thrown, 0)
  assert.equal(f.stamina, 100)
  assert.equal(g.f[1].health, 100)
  g.step({ punch: 1 })
  assert.equal(f.attack.kind, 1)
  assert.equal(f.attack.age, 0)
})
test('opponent varies tactics and respects single-shot Easy even over many decisions', () => {
  for (const difficulty of [0, 3]) {
    const g = new Bout({ difficulty, seed: 462 })
    g.skip()
    const plans = new Set()
    let combos = 0,
      fakes = 0
    for (let i = 0; i < 6000; i++) {
      const action = g.think()
      if (g.ai.plan) plans.add(g.ai.plan)
      if (action.feint) fakes++
      if (action.taps?.length > 1) combos++
      action.feint = false
      action.taps = undefined
      g.time += dt
    }
    assert.equal(plans.size, 3)
    assert.ok(fakes > 0)
    assert.equal(combos > 0, difficulty === 3)
  }
})
