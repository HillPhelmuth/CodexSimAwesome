import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  Duel,
  cars,
  tracks,
  clamp,
  water,
  step,
  edge,
  impact,
  weather,
  length,
  rival,
} from '../src/race.js'

test('countdown locks the start and a rematch clears damage', () => {
  const duel = new Duel(1)
  for (let i = 0; i < 359; i++) duel.advance({ gas: 1 })
  assert.equal(duel.a.s, 0)
  assert.equal(duel.a.id, 1)
  impact(duel.a, 1, 8, 0)
  assert.ok(duel.a.damage > 0)
  assert.equal(new Duel(1).a.damage, 0)
})
test('rain changes tire grip while tunnels stay dry', () => {
  assert.equal(water(900, 0, 1), 0)
  assert.ok(water(25, 0, 1) > 0.7)
  function braking(t) {
    const d = new Duel()
    d.tick = (t + 3) / step
    Object.assign(d.a, { v: 40, x: 0, s: 18 })
    d.b.s = 200
    for (let i = 0; i < 600 && d.a.v > 0; i++) d.advance({ brake: 1 })
    return d.a.s
  }
  assert.ok(braking(42) > braking(0) + 5)
  assert.equal(weather(80).night, 1)
})
test('continuous contact damages once and new contact adds another hit', () => {
  const d = new Duel()
  d.tick = 360
  d.a.x = edge
  d.a.v = 33
  d.a.vx = 4
  for (let i = 0; i < 42; i++) d.advance({ steer: 1 })
  assert.equal(d.a.hits.length, 1)
  const frame = d.snapshot()
  d.a.x = 4
  d.advance({})
  d.a.x = edge
  d.a.vx = 4
  d.advance({})
  assert.equal(d.a.hits.length, 2)
  assert.equal(frame.a.hits.length, 1)
  assert.ok(d.a.damage > frame.a.damage)
  assert.equal(d.winner, null)
  d.a.x = -edge
  d.a.vx = -24
  d.advance({})
  assert.equal(d.winner, 'rival')
  assert.ok(d.a.dead)
  assert.ok(d.replay(d.time).a.dead)
})
test('AI brakes earlier when a slick approach reduces grip', () => {
  const d = new Duel()
  function onset(w) {
    for (let s = 1700; s < 1920; s += 2) {
      Object.assign(d.b, { s, v: 55 })
      d.a.s = s - 30
      if (rival(d.b, d.a, w, 5).brake > 0) return s
    }
    throw Error('Rival failed to brake before the hairpin')
  }
  assert.ok(onset(weather(45)) < onset(weather(3)) - 20)
})
for (const track of tracks)
  for (const [id, car] of cars.entries()) {
    test(car.name + ' can finish and replay ' + track.name, () => {
      const { bend, length } = track
      const d = new Duel(id, track)
      assert.notEqual(d.a.id, d.b.id)
      while (!d.winner && d.time < 120) {
        const a = d.a
        d.advance({
          gas: Number(a.v < (track.theme === 'canyon' ? 76 : 59)),
          steer: clamp(bend(a.s + 4) * a.v * a.v * 0.014 - a.x * 0.22 - a.vx * 0.12, -1, 1),
        })
      }
      assert.equal(d.winner, 'player')
      assert.ok(d.a.s >= length && d.b.s > length * 0.75)
      assert.ok(d.a.wear > 0)
      const final = d.snapshot()
      const first = d.replay(32)
      assert.equal(first.track, track)
      assert.deepEqual(first.w, track.weather(32))
      assert.ok(first.a.s < d.a.s)
      assert.deepEqual(d.replay(32), first)
      assert.deepEqual(d.replay(d.time), final)
      d.advance({ gas: 1 })
      assert.deepEqual(d.snapshot(), final)
    })
  }
test('finish order uses fractional crossing times inside a single tick', () => {
  const d = new Duel()
  d.tick = 360
  d.a.s = length - 0.2
  d.a.v = 80
  d.b.s = length - 0.07
  d.b.v = 35
  d.advance({})
  assert.equal(d.winner, 'rival')
})
