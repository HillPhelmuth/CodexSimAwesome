import assert from 'node:assert/strict'
import { maps, factions, clock, HZ } from '../src/game/catalog.js'
import { createGame, step } from '../src/game/sim.js'
for (const [map, area] of maps.entries()) {
  const s = createGame({ f: map, map })
  s.players[0].bot = true
  while (!s.result && s.tick < 1200 * HZ) step(s)
  assert.ok(s.result)
  console.log(
    area.name,
    clock(s.t),
    s.result.winner === -1 ? 'Draw' : factions[s.players[s.result.winner].f].name,
    s.result.reason,
  )
}
