import { createGame, dispatch, step } from '../src/game/sim.js'
import { catalog } from '../src/game/catalog.js'
export function festival() {
  const g = createGame({ sandbox: true, free: true, unlocked: true, land: true, demand: 2, events: 0 })
  function doIt(cmd) {
    const error = dispatch(g, cmd)
    if (error) throw Error(error)
  }
  const place = (tool, x, z, extra) => doIt({ type: 'build', tool, x, z, ...extra })
  const rides = Object.keys(catalog).filter((k) => catalog[k].cap)
  for (const direction of [1, -1]) {
    place('path', direction * 34, 0, { from: { x: direction * 9, z: 0 } })
    place('path', direction * 34, 1, { from: { x: direction * 9, z: 1 } })
    for (let i = 0; i < 6; i++) {
      const type = rides[i + (direction === 1 ? 0 : 6)]
      const x = direction * (15 + 8 * (i % 3)),
        side = (catalog[type].size + 1) / 2
      place(type, x, i < 3 ? -side : side + 1)
    }
  }
  while (g.staff.length < 50) {
    const role =
      g.staff.length < 23
        ? 'Operator'
        : ['Vendor', 'Entertainer', 'Janitor', 'Mechanic'][g.staff.length % 4]
    doIt({ type: 'hire', role, i: 0 })
  }
  step(g, 135)
  return g
}
