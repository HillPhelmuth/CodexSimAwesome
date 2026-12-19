import { createGame, dispatch, step, getSnapshot } from '../src/game/sim.js'
import { profit } from '../src/game/catalog.js'
export function career(verbose) {
  const g = createGame()
  const act = (type, cmd) => {
    const e = dispatch(g, { type, ...cmd })
    if (e) throw Error(g.time + ': ' + e + ' for ' + JSON.stringify(cmd))
  }
  const hire = (role) => act('hire', { role, i: 0 })
  function place(tool, x, z, props = {}) {
    act('build', { tool, x, z, ...props })
  }
  function expand(d) {
    place('land', d * 20, 0)
    place('path', d * 27, 0, { from: { x: d * 10, z: 0 } })
    place('path', d * 27, 1, { from: { x: d * 10, z: 1 } })
    for (let i = 12; i < 27; i += 4) {
      place('flowers', d * i, 2)
      place('bin', d * (i + 1), 2)
    }
  }
  function ride(t, x, z) {
    place(t, x, z)
    hire('Operator')
  }
  function run(t) {
    while (g.time < t) {
      step(g, 10)
      if (verbose && g.time % 60 === 0)
        console.log(
          g.time,
          g.cash,
          g.visits,
          Math.round(g.satisfaction),
          g.guests.length,
          profit(g.history.at(-1) || g.ledger),
          getSnapshot(g).goals[0][1],
        )
    }
  }
  run(60)
  expand(1)
  ride('cups', 14, -2)
  hire('Janitor')
  act('research', { key: 'express' })
  run(120)
  act('theme', { plot: 5, value: 1 })
  act('research', { key: 'supply' })
  ride('tower', 18, -2)
  run(240)
  ride('swing', 23, -3)
  hire('Entertainer')
  run(360)
  expand(-1)
  ride('cups', -14, -2)
  run(480)
  act('theme', { plot: 3, value: 2 })
  ride('carousel', -19, -3)
  run(600)
  act('research', { key: 'service' })
  run(780)
  if (g.cash < 2600) act('loan')
  ride('train', -25, -3)
  run(900)
  for (const role of ['Operator', 'Operator', 'Entertainer', 'Entertainer', 'Janitor']) hire(role)
  while (g.time < 1500 && getSnapshot(g).goals.some(([, n, min]) => n < min)) run(g.time + 10)
  if (verbose) console.log(getSnapshot(g))
  return g
}
