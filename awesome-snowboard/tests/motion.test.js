import test from 'node:test'
import assert from 'node:assert/strict'
import { Snow, step, sanitize, player } from '../src/sim.js'
import { solvePose } from '../src/pose.js'
import { height, nearby } from '../src/mountain.js'
import { PerspectiveCamera, Vector4 } from 'three'
import { cameraRig, clearance } from '../src/camera.js'
import { initialView, startTape, record, projector } from '../src/tape.js'

function run(p, snow, count, u = {}) {
  const input = sanitize(u)
  for (let i = 0; i < count; i++) step(p, input, snow, p.age, [])
  return solvePose(p)
}
function atPine(offset, speed) {
  let tree
  nearby(1190, 15, 15, (o) => {
    if (o.seed === 10227) tree = o
  })
  const x = tree.x + offset,
    s = tree.s - 0.58
  return { ...player(1), x, s, y: height(x, s), speed }
}
test('A new edge leads the shoulders, bends the knees and swings the hands independently', () => {
  const p = player(3),
    snow = new Snow()
  p.speed = 18
  const initial = solvePose(p)
  const left = run(p, snow, 32, { turn: -1, body: -0.6 })
  assert.ok(p.load < p.shoulders)
  assert.ok(left.hips.y < initial.hips.y - 0.1)
  const right = run(p, snow, 34, { turn: 1, body: 0.6 })
  assert.ok(p.load > p.shoulders)
  assert.ok(right.hips.x > left.hips.x + 0.15)
  assert.ok(right.chest.angleTo(left.chest) > 0.17)
  assert.ok(right.arms[0].hand.distanceTo(left.arms[0].hand) > 0.29)
  for (const q of [left, right, initial])
    for (const leg of q.legs) {
      assert.ok(Math.abs(leg.hip.distanceTo(leg.knee) - 0.398) < 1e-6)
      assert.ok(Math.abs(leg.ankle.distanceTo(leg.knee) - 0.398) < 1e-6)
    }
})
test('Slope compression, jump loading and recovery survive replay interpolation', () => {
  const p = player(4),
    snow = new Snow(),
    tape = startTape(snow, 'Kicker')
  p.s = 2909
  p.speed = 17
  run(p, snow, 15)
  assert.ok(p.flex > 0.15)
  for (let i = 0; i < 2; i++) {
    record(tape, p.age, { p, snow, time: p.age, events: [], people: [] })
    run(p, snow, 5, { pop: true })
  }
  const f = projector(tape)((tape.frames[0].at + tape.end) * 0.5)
  assert.ok(Math.abs(f.p.flex - (tape.frames[0].p.flex + tape.frames[1].p.flex) / 2) < 1e-5)
  assert.ok(Number.isFinite(solvePose(f.p).base))
})
test('Impact direction deflects the slide, momentum decays and the rider stays above the slope', () => {
  const snow = new Snow(),
    p = atPine(-0.21, 22),
    q = atPine(0.21, 12)
  run(p, snow, 2)
  run(q, new Snow(), 3)
  assert.ok(p.vx < 0 && q.vx > 0)
  assert.ok(p.fall > q.fall && q.fall > 0)
  const speed = p.speed
  let ticks = 0
  while (p.fall && ticks++ < 350) {
    const x = p.x,
      s = p.s,
      pose = run(p, snow, 1)
    assert.ok(Math.hypot(p.x - x, p.s - s) < 0.32)
    assert.ok(Math.abs(p.y - height(p.x, p.s)) < 0.001)
    for (const point of [
      pose.head,
      pose.hips,
      ...pose.arms.map((a) => a.hand),
      ...pose.legs.map((l) => l.knee),
    ]) {
      const v = point.clone().applyQuaternion(pose.board)
      assert.ok(pose.base + v.y >= height(p.x + v.x, p.s - v.z))
    }
    if (ticks === 45) assert.ok(Math.abs(p.speed - speed) > 0.25)
  }
  assert.ok(ticks < 350 && !p.fall && p.speed < speed)
  assert.ok(snow.cells.size > 1)
})
test('A walking-speed contact slips around the same trunk without looping impacts', () => {
  const p = atPine(0.001, 0.4),
    start = p.s
  run(p, new Snow(), 200)
  assert.ok(!p.fall && !p.duration)
  assert.ok(p.s > start + 1)
})
test('A mounted rider keeps the chair solid and restores obstacle fading on exit', () => {
  const camera = new PerspectiveCamera()
  const focus = new Vector4()
  const aim = cameraRig(camera, focus)
  const p = player(5),
    snow = new Snow()
  p.s = 4550
  run(p, snow, 1, { act: true })
  for (let i = 0; i < 12; i++) {
    const pose = run(p, snow, 45)
    aim(p, pose, initialView(), false)
    assert.equal(p.ride, 4)
    assert.equal(focus.w, 0)
    const seatTop = p.y + 0.76 - 0.26 + 0.156 / 2
    const hipBottom = pose.base + pose.hips.y - 0.149
    assert.ok(Math.abs(hipBottom - seatTop) < 0.01)
  }
  aim(p, run(p, snow, 1, { act: true }), initialView(), false)
  assert.equal(p.ride, 0)
  assert.equal(focus.w, 1)
})
test('Follow sightline clears the lip with the camera on the far side', () => {
  const x = 0,
    s = 2923,
    y = height(x, s) + 0.29,
    dx = 1,
    ds = -6
  const high = clearance(x, s, y, dx, ds)
  assert.ok(high > height(x + dx, s + ds) + 0.68)
  for (let i = 0; i <= 100; i++) {
    const f = i / 100
    assert.ok(y + f * (high - y) > height(x + f * dx, s + f * ds))
  }
})
test('Weight selects a distinct grab and the matching glove reaches the deck', () => {
  for (const [weight, trick, index, tip] of [
    [0, 'Indy', 1, 0.045],
    [1, 'Nose grab', 0, -0.7],
    [-1, 'Tail grab', 1, 0.7],
  ]) {
    const p = player(4),
      snow = new Snow()
    run(p, snow, 50, { pop: true })
    const q = run(p, snow, 37, { weight, grab: true })
    assert.equal(p.trick, trick)
    assert.ok(Math.abs(q.arms[index].hand.z - tip) < 0.05 && q.arms[index].hand.y < 0.14)
    run(p, snow, 90)
    assert.ok(p.result.includes(trick), p.result)
  }
})
