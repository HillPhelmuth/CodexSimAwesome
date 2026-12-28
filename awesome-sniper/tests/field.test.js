import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  aperture,
  graduation,
  mission,
  step,
  STEP,
  aim,
  fire,
  selectTool,
  rangeAt,
  climate,
  card,
  projectile,
  bulletStep,
  angleStep,
  bonusWon,
  behindTrain,
} from '../src/game/sim.js'
import {
  blocked,
  ground,
  brace,
  drone,
  loads,
  supports,
  kitDefault,
  mass,
  maxMass,
  inShadow,
} from '../src/game/field.js'
import { evidence } from '../src/game/search.js'

function advance(s, dt) {
  for (let j = 0; j < Math.round(dt / STEP); j++) step(s, STEP)
}

test('All four assignments include repeatable, synchronized and unambiguous transfers', () => {
  const roles = new Set(),
    actions = new Set()
  for (let seed = 1; seed <= 135; seed++) {
    const s = mission(seed)
    roles.add(s.brief.role)
    const target = s.people.find((a) => a.target)
    assert.equal(target.uniform, true)
    if (!['give', 'take'].includes(target.action.key)) continue
    const aide = s.people.find((a) => a.partner === target.id)
    assert.ok(aide && !aide.target && aide.identifier === null)
    actions.add(aide.exchange)
    const windows = new Set()
    for (let t = 0; t < 19; t += 0.05) {
      step(s, 0.05)
      assert.ok(Math.abs(aide.x - target.x - 0.91) < 1e-6)
      assert.equal(aide.signal, target.signal)
      if (target.signal < 0.95 || behindTrain(target.x, s.t)) continue
      const local = s.t + target.phase
      if (local % 9 > 2.8 && local % 9 < 3.1) {
        assert.ok(!blocked(0, 0, 14, target.x, target.d, 1.25))
        windows.add(Math.floor(local / 9))
      }
    }
    assert.ok(windows.size >= 2, 'seed ' + seed)
  }
  assert.equal(roles.size, 4)
  assert.deepEqual([...actions].sort(), ['give', 'take'])
})
test('All kit permutations have reproducible weight and identical assignments in MIL and MOA', () => {
  const same = mission(42).people
  let light = 0,
    heavy = 0
  for (const ammo in loads)
    for (const support in supports)
      for (let i = 0; i < 8; i++) {
        const k = { ammo, support, drone: !!(i & 1), suppressor: !!(i & 2), ghillie: !!(i & 4) }
        if (mass(k) > maxMass) {
          heavy++
          continue
        }
        light++
        for (const unit of ['MIL', 'MOA']) {
          const s = mission(42, unit, k)
          assert.equal(s.weight, mass(k))
          assert.deepEqual(s.people, same)
          assert.equal(drone(s), k.drone)
          const sol = card(200, s.weather, ammo)
          const delta = angleStep(unit)
          assert.ok(Math.abs(sol.up - Math.round(sol.up / delta) * delta) <= delta / 2)
        }
      }
  assert.equal(heavy + light, 72)
  assert.ok(heavy > 0 && light > 0)
  assert.ok(mass({ ...kitDefault, support: 'tripod' }) > maxMass)
})
test('Drone supports course lock, altitude and exhaustion while the ridge and mission clock remain live', () => {
  const s = mission(42)
  drone(s)
  s.input.north = s.input.lift = 1
  s.drone.bearing = 0
  aim(s, 180, 70)
  advance(s, 2)
  assert.ok(s.drone.y > 30 && s.drone.pitch < -0.2 && Math.abs(s.drone.x) < 2 && s.drone.d > 39)
  assert.equal(s.player.d, 0)
  const aide = s.people.find((a) => a.partner === s.people.find((p) => p.target).id)
  assert.ok(aide.signal > 0.9)
  assert.ok(s.drone.battery < 89)
  drone(s)
  selectTool(s, 'spot')
  s.input.north = s.input.lift = 0
  advance(s, 0.5)
  assert.ok(aide.signal > 0.9)
  drone(s)
  advance(s, 90)
  assert.equal(s.tool, 'low')
  assert.equal(s.player.x, 0)
  assert.equal(s.drone.battery, 0)
  assert.equal(drone(s), false)
  assert.equal(s.shots, 0)
  selectTool(s, 'spot')
  assert.equal(s.tool, 'spot')
})
test('Wall contact, slope, support, foliage and exertion affect the actual player', () => {
  const s = mission(12)
  const p = s.player
  assert.equal(ground(0, 0), 12.35)
  p.x = 3.65
  s.input.north = 1
  advance(s, 1.7)
  assert.ok(p.d < 3 && p.d > 2)
  s.input.north = 0
  brace(s)
  assert.equal(p.support, 'barricade')
  advance(s, 0.7)
  assert.ok(p.y > ground(3.65, 3) + 1.13)
  s.input.east = -1
  s.input.run = true
  advance(s, 1)
  assert.equal(p.support, '')
  assert.ok(p.fatigue > 0.045)
  assert.ok(s.pulse > s.t * 1.04)
  assert.ok(blocked(3.65, 0, 12.7, 3.65, 210, 1))
  assert.ok(!blocked(3.65, 0, 15, 3.65, 210, 1))
  assert.ok(inShadow(-5, 4, 14, [-1, 1, 0]))
  const resting = mission(1)
  advance(resting, 1)
  for (const support of ['none', 'tripod', 'bipod']) {
    const trial = mission(1, 'MIL', { ...kitDefault, support, drone: false })
    brace(trial)
    advance(trial, 1)
    assert.ok(Math.abs(trial.ax) < Math.abs(resting.ax))
    assert.equal(trial.player.support, support === 'none' ? 'ground' : support)
  }
})
test('First focal plane spacing follows both optical zoom ranges and each turret unit', () => {
  for (const unit of ['MIL', 'MOA']) {
    const s = mission(12, unit)
    const expected = unit === 'MIL' ? 0.001 : Math.PI / 10800
    for (const tool of ['scope', 'spot']) {
      s.tool = tool
      let prev = 0
      for (let zoom = tool === 'spot' ? 5 : 4; zoom <= (tool === 'spot' ? 18 : 12); zoom++) {
        s.zoom = s.spotZoom = zoom
        const mark = graduation(s, 708)
        assert.ok(Math.abs((mark.pixels * aperture(s)) / 708 / mark.units - expected) < 1e-9)
        assert.ok(mark.pixels > prev)
        prev = mark.pixels
      }
    }
  }
})
test('Reflections follow the source and ambient masking covers all three events', () => {
  function report(t, x) {
    const s = mission(19)
    s.weather = climate(t, s.seed)
    s.player.x = x
    s.tool = 'scope'
    fire(s)
    const { echoes } = s.events.find((e) => e.type === 'shot')
    return { echoes, quiet: s.quiet, noise: s.weather.noise }
  }
  const outdoor = report(0, 0)
  assert.equal(outdoor.quiet, false)
  assert.ok(outdoor.echoes[0] < report(0, 15).echoes[0])
  assert.ok(outdoor.echoes[1] > report(0, 15).echoes[1])
  for (const [t, noise] of [
    [11, 'thunder'],
    [26, 'aircraft'],
    [37, 'artillery'],
  ]) {
    const sample = report(t, 0)
    assert.ok(sample.quiet && sample.noise === noise)
  }
})
test('The handheld reads the same train, person and ridge cover seen in the optics', () => {
  const s = mission(12)
  const person = s.people.find((a) => a.target)
  s.ax = Math.atan2(person.x, person.d)
  s.ay = Math.atan2(-13, person.d)
  assert.equal(rangeAt(s), Math.round(Math.hypot(person.d, person.x, 13)))
  s.t = 30
  assert.equal(rangeAt(s), 174)
  s.player.x = 3.65
  s.ay = -0.35
  s.ax = 0
  assert.equal(rangeAt(s), 3)
})
test('Subsonic ammunition has longer flight and no crack, AP passes masonry, suppressor attenuates the report', () => {
  const w = climate(0, 18)
  const low = card(200, w, 'sub')
  assert.ok(low.time > 2 * card(200, w, 'match').time)
  for (const ammo in loads) {
    const s = mission(1, 'MIL', { ...kitDefault, ammo, drone: false, suppressor: true })
    s.tool = 'scope'
    fire(s)
    assert.equal(s.quiet, ammo === 'sub')
    assert.ok(s.search.signals[0].volume < 0.3)
    s.people = []
    s.barriers = [{ x: 0, d: 189, w: 12, h: 5, kind: 'stone' }]
    const b = projectile(0, -0.064, 0, 0, ammo)
    for (let i = 0; i < 500; i++) if (bulletStep(s, b, STEP / 3)) break
    const impacts = s.events.filter((e) => e.type === 'impact')
    assert.equal(impacts[0].fast, ammo !== 'sub')
    assert.equal(impacts[0].kind, 'stone')
    assert.equal(impacts.length > 1, ammo === 'ap')
  }
})
test('A delayed sound changes estimates without pinpointing the shooter. Watch continues while flying', () => {
  const s = mission(12)
  evidence(s, 'echo', 0, 0, 0.63, 0)
  advance(s, 0.36)
  assert.equal(s.suspicion, 0)
  advance(s, 0.36)
  assert.ok(s.suspicion > 0.55 && !s.search.spotted)
  assert.ok(s.search.patrols.every((p) => p.estimate !== s.player.x))
  const exposed = mission(9, 'MIL', { ...kitDefault, ghillie: false })
  drone(exposed)
  for (const q of exposed.search.patrols) Object.assign(q, { estimate: 0, confidence: 1, focus: 0.94 })
  advance(exposed, 0.8)
  assert.equal(exposed.tool, 'drone')
  assert.ok(exposed.search.spotted)
})
function play(time, escape, mode) {
  const s = mission(12)
  s.lightMode = mode
  s.tool = 'scope'
  s.shade = true
  s.hold = true
  advance(s, time)
  const a = s.people.find((p) => p.target)
  s.ax = Math.atan2(a.x, a.d)
  s.ay = Math.atan2(-13, a.d)
  fire(s)
  advance(s, 65 * STEP)
  assert.ok(s.cleared && !s.outcome)
  assert.ok(s.search.smoke.length)
  selectTool(s, 'low')
  if (escape) {
    s.input.run = true
    s.input.east = 1
  }
  advance(s, 22)
  return s
}
test('Clean extraction, spotted escape, and a lethal search remain distinct at both lighting settings', () => {
  for (const [time, escape, outcome, spotted] of [
    [11, true, 'success', false],
    [2, true, 'success', true],
    [2, false, 'lost', false],
  ]) {
    const a = play(time, escape, 'ray'),
      b = play(time, escape, 'map')
    assert.equal(a.outcome, outcome)
    assert.equal(a.search.spotted, spotted)
    assert.deepEqual(a.search, b.search)
    assert.deepEqual(a.events, b.events)
    assert.equal(a.t, b.t)
    assert.equal(bonusWon(a), escape)
    if (!escape) {
      assert.ok(a.people.some((p) => p.flanker && p.active))
      for (const type of ['incoming', 'whistle', 'artillery'])
        assert.ok(a.events.some((e) => e.type === type))
    }
  }
})
