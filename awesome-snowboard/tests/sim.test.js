import test from 'node:test'
import assert from 'node:assert/strict'
import { step, player, DT, sanitize, landing, Snow } from '../src/sim.js'
import { lifts, surface, height } from '../src/mountain.js'
import { record, startTape, projector, viewAt, initialView } from '../src/tape.js'

function ride(p, w, ticks, keys = {}, events = []) {
  const u = sanitize(keys)
  for (let i = 0; i < ticks; i++) step(p, u, w, p.age, events)
  return p
}
test('All surfaces exist. Following a track increases speed, and grooming leaves the backcountry alone', () => {
  assert.deepEqual(
    [1520, 1780, 4100, 54].map((s) => surface(0, s)),
    [0, 1, 2, 3],
  )
  const snow = new Snow({ mode: 0 })
  const fresh = ride(player(), snow, 750)
  const tracks = new Snow(snow.save())
  const packed = ride(player(), tracks, 750)
  assert.ok(packed.speed > fresh.speed)
  tracks.stamp(42, 1620, 0.8)
  tracks.stamp(0, 1620, 0.6)
  tracks.groomAt(12)
  assert.equal(tracks.pack(0, 1620), 0)
  assert.equal(tracks.pack(42, 1620), 0.8)
  tracks.mode = 2
  tracks.advance(110)
  assert.equal(tracks.pack(42, 1620), 0)
})
test('Optional recovery never turns a poor alignment into a clean stomp', () => {
  const p = player(3)
  p.rot = 0.7
  assert.equal(landing(p, true), 'skid')
  assert.equal(landing(p, false), 'fall')
  p.rot = 0
  assert.equal(landing(p, false), 'clean')
  p.rot = 1.5
  assert.equal(landing(p, true), 'fall')
})
test('Independent edge and weight, pop timing, airtime and landing', () => {
  const w = new Snow(),
    p = player(3)
  ride(p, w, 55, { turn: 0.45, body: -0.35, pop: true })
  assert.ok(p.edge > 0 && p.lean < 0 && p.charge > 0.8)
  ride(p, w, 1)
  assert.ok(p.air)
  const initial = p.vy
  ride(p, w, 35, { pop: true })
  ride(p, w, 1)
  assert.ok(p.vy < initial)
  ride(p, w, 150)
  assert.ok(!p.air)
})
test('Street winch, rail, board wear and lift', () => {
  const p = player(5),
    s = new Snow()
  ride(p, s, 1, { act: true })
  assert.ok(p.winch > 0)
  for (let i = 0; i < 700 && p.rail < 0; i++) ride(p, s, 1)
  assert.ok(p.rail >= 0)
  ride(p, s, 45)
  assert.ok(p.wear > 0.01)
  const lift = lifts[3]
  Object.assign(p, {
    x: lift.x,
    s: lift.bottom - 5,
    rail: -1,
    y: height(lift.x, lift.bottom - 5),
    air: false,
  })
  ride(p, s, 1, { act: true })
  ride(p, s, 100)
  assert.equal(p.ride, 4)
  assert.ok(p.s < lift.bottom - 6)
  ride(p, s, 1, { act: true })
  assert.equal(p.ride, 0)
})
test('An unstable slope releases a single avalanche', () => {
  const e = []
  ride(player(2), new Snow(), 1700, {}, e)
  assert.equal(e.length, 1)
})
test('Replay restores pristine snow and interpolates camera keys without modifying the live mountain', () => {
  const snow = new Snow(),
    p = player(4),
    tape = startTape(snow, 'Glade')
  const sample = () => record(tape, p.age, { p, snow, time: p.age, events: [], people: [] })
  sample()
  ride(p, snow, 90)
  sample()
  const size = snow.cells.size,
    view = projector(tape)
  assert.ok(size)
  assert.equal(view(2).snow.cells.size, size)
  assert.equal(view(0).snow.cells.size, 0)
  assert.equal(snow.cells.size, size)
  tape.keys = [
    { at: 0, view: initialView() },
    { at: 2, view: { ...initialView(), fish: 1 } },
  ]
  assert.equal(viewAt(tape, 1).fish, 0.5)
  assert.ok(Math.abs(view(0.5).p.age - 0.5) < DT)
})
