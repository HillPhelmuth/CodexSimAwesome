import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, step, cpu } from '../src/game/engine.js'
import {
  defaults,
  LEFT,
  RIGHT,
  UP,
  DOWN,
  LIGHT,
  HEAVY,
  SPECIAL,
  PULSE,
  lessons,
} from '../src/game/data.js'
import { Session, padMask } from '../src/game/session.js'
import { hash, replayAt, Rollback, WINDOW } from '../src/game/timeline.js'
function close(ids = [0, 1]) {
  const g = createMatch({ ids, lab: true })
  g.players[0].x = 275
  g.players[1].x = 337
  return g
}
function advance(g, n, a = 0, b = 0) {
  for (let i = 0; i < n; i++) step(g, [a, b])
}
test('light, block, low guard, whiff, simultaneous strikes and counters', () => {
  const g = close()
  advance(g, 4, LIGHT)
  assert.equal(g.freeze, 4)
  assert.equal(g.players[1].life, 954)
  const b = close()
  advance(b, 4, LIGHT, RIGHT)
  assert.equal(b.players[1].action, 'block')
  const l = close()
  advance(l, 5, DOWN | LIGHT, RIGHT)
  assert.equal(l.players[1].action, 'hit')
  const low = close()
  advance(low, 5, DOWN | LIGHT, RIGHT | DOWN)
  assert.equal(low.players[1].action, 'block')
  const c = close()
  advance(c, 4, LIGHT, HEAVY)
  assert.equal(c.freeze, 14)
  assert.equal(c.events[0].type, 'counter')
  const w = createMatch({ lab: true })
  advance(w, 30, HEAVY)
  assert.equal(w.players[1].life, 1000)
  const t = close([0, 0])
  advance(t, 4, LIGHT, LIGHT)
  assert.equal(t.players[0].life, 954)
  assert.equal(t.players[1].life, 954)
})
test('parry lasts four frames, throws beat it, missed parries recover for 20', () => {
  const p = close()
  advance(p, 4, LIGHT, PULSE)
  assert.equal(p.events.at(-1).type, 'parry')
  assert.equal(p.players[0].stun, 23)
  const late = close()
  advance(late, 1, 0, PULSE)
  advance(late, 4, LIGHT)
  assert.equal(late.players[1].life, 954)
  const t = close()
  advance(t, 3, LIGHT | HEAVY)
  advance(t, 2, 0, PULSE)
  assert.equal(t.players[1].action, 'fall')
  const m = close()
  advance(m, 24, PULSE)
  assert.equal(m.players[0].action, 'parry')
  advance(m, 1)
  assert.equal(m.players[0].action, 'idle')
})
test('cancel costs one bar and super costs all three', () => {
  const g = close()
  advance(g, 4, LIGHT)
  advance(g, 5, PULSE)
  assert.equal(g.players[0].meter, 200)
  assert.equal(g.players[0].action, 'idle')
  const alt = close()
  advance(alt, 1, SPECIAL | PULSE)
  assert.equal(alt.players[0].meter, 0)
  assert.ok(alt.cinema)
  advance(alt, 70)
  assert.ok(alt.players[1].life <= 675)
})
test('unique specials, armor, trap, stance and projectile reflection', () => {
  const g = createMatch({ lab: true, ids: [2, 3] })
  advance(g, 11, SPECIAL, SPECIAL)
  assert.equal(g.shots.length, 1)
  assert.ok(g.players[1].stance)
  const trap = close([2, 0])
  advance(trap, 10, SPECIAL | DOWN)
  assert.ok(trap.shots[0].delay > 0)
  const armor = close([1, 0])
  advance(armor, 4, RIGHT | SPECIAL, LIGHT)
  assert.ok(armor.players[0].armor)
  const reflect = createMatch({ lab: true, ids: [2, 2] })
  advance(reflect, 19, SPECIAL)
  advance(reflect, 10, 0, LEFT | SPECIAL)
  assert.equal(reflect.shots[0].owner, 1)
})
for (let i = 0; i < lessons.length; i++)
  test('playable lesson ' + lessons[i][0], () => {
    const id = Math.max(0, i - 8)
    const s = new Session({
      mode: 'school',
      config: { ids: [id, (id + 1) % 4], lab: true },
      lesson: i,
      settings: defaults,
      sound: { cue() {} },
      notify() {},
    })
    let next = 0
    for (let t = 0; t < 105 && !s.passed; t++) {
      let a =
        t === [0, 0, 32, 37, 46, 0, 0, 0][i]
          ? [RIGHT | UP, LEFT, HEAVY, DOWN | SPECIAL, PULSE, LIGHT, HEAVY, SPECIAL | PULSE][i]
          : 0
      if (i >= 8 && t === 0) a = LIGHT
      if (i === 1) a = LEFT
      if (next) {
        a = next
        next = 0
      }
      s.input = (p) => (p ? 0 : a)
      s.tick()
      for (const e of s.g.events)
        if (e.type === 'hit')
          next =
            i >= 8
              ? e.combo === 1
                ? HEAVY
                : [72, 66, 64, 66][id]
              : i === 5
                ? e.combo === 1
                  ? HEAVY
                  : SPECIAL
                : i === 6
                  ? PULSE
                  : 0
    }
    assert.ok(s.passed)
  })
test('controller mapping and frame advance work with recorded input', () => {
  const pad = {
    axes: [-0.6, -0.8],
    buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: i === 2 })),
  }
  assert.equal(padMask(pad), LEFT | UP | LIGHT)
  const s = new Session({
    mode: 'training',
    config: { lab: true },
    settings: defaults,
    sound: { cue() {} },
    notify() {},
  })
  s.setDummy('Record')
  s.keys.add('KeyF')
  s.frameStep()
  assert.deepEqual(s.record, [LIGHT])
  assert.equal(s.g.frame, 1)
  s.keys.clear()
  s.reset()
  s.setDummy('Playback')
  s.frameStep()
  assert.equal(s.g.players[1].action, 'light')
})
test('all ten matchups replay identically from checkpoints, independent takeover', () => {
  for (let a = 0; a < 4; a++)
    for (let b = a; b < 4; b++) {
      const config = { ids: [a, b], stage: b, seed: 63 }
      const g = createMatch(config),
        frames = [],
        brain = { seed: 63, wait: 0 }
      for (let i = 0; i < 60 * 99 * 4 && g.phase !== 'done'; i++) {
        const input = [i % 21 === 0 ? SPECIAL | RIGHT : i % 13 === 1 ? HEAVY : RIGHT, cpu(g, 2, brain)]
        frames.push(input)
        step(g, input)
        for (const p of g.players) {
          assert.ok(p.x >= 36 && p.x <= 604)
          assert.ok(p.meter >= 0 && p.meter <= 300)
        }
      }
      const cache = new Map()
      assert.equal(hash(replayAt(config, frames, g.frame, cache)), hash(g))
      const branch = replayAt(config, frames, 650, cache)
      advance(branch, 45, UP)
      assert.equal(hash(replayAt(config, frames, g.frame, cache)), hash(g))
      assert.equal(g.phase, 'done', 'the match should reach the results screen')
      assert.ok(g.wins.includes(2), 'a complete match should finish')
    }
})
test('rollback reverses a predicted KO and caps prediction at eight frames', () => {
  const r = new Rollback({}, 0, () => {})
  const g = r.game
  g.phase = 'fight'
  g.players[1].life = 10
  g.players[1].x = 280
  r.tick(LIGHT)
  for (let i = 0; i < 5; i++) r.tick(0)
  assert.equal(r.game.phase, 'ko')
  r.receive(2, PULSE)
  assert.equal(r.game.phase, 'fight')
  assert.equal(r.game.players[1].life, 10)
  while (!r.blocked) r.tick(0)
  assert.equal(r.game.frame - r.confirmed, WINDOW)
  assert.equal(r.tick(0), false)
})
test('two peers under 150ms round trip latency and jitter match offline state and hashes', () => {
  const queue = [[], []],
    checks = [[], []],
    config = { ids: [2, 0], seed: 9123 }
  const peers = [0, 1].map(
    (i) =>
      new Rollback(config, i, (m) => {
        if (m.type === 'input')
          queue[1 - i].push({ ...m, arrival: m.n - 2 + [3, 5, 4, 6][(m.n + i) % 4] })
        else checks[i].push(m)
      }),
  )
  const truth = createMatch(config)
  for (let n = 0; n < 2400; n++) {
    for (const i of [0, 1]) {
      while (queue[i][0]?.arrival <= n) {
        const m = queue[i].shift()
        peers[i].receive(m.n, m.mask)
      }
      assert.ok(
        peers[i].tick(
          i ? (n % 27 === 0 ? HEAVY : LEFT) : n % 34 === 1 ? SPECIAL : n % 43 === 3 ? PULSE : RIGHT,
        ),
      )
    }
    step(
      truth,
      peers.map((p) => p.local[n]),
    )
    if (truth.phase === 'done') break
  }
  for (const i of [0, 1]) {
    for (const m of queue[i]) peers[i].receive(m.n, m.mask)
    assert.ok(peers[i].corrections > 0)
    assert.equal(hash(peers[i].game), hash(truth))
  }
  assert.deepEqual(checks[0], checks[1])
  assert.deepEqual(peers[0].frames, peers[1].frames)
})

