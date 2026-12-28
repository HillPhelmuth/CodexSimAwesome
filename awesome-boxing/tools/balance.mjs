// Reproducible pressure drill. Run from the project root with node tools/balance.mjs.
// Each trial ends at 24 seconds or the first knockdown, whichever comes first.
import { Bout, dt } from '../src/game.js'
import { levels } from '../src/difficulty.js'
import { physicsReady } from '../src/fall.js'
await physicsReady

function trial(difficulty, index, style) {
  const game = new Bout({ difficulty, seed: 141 + index * 51 })
  game.skip()
  const [player, rival] = game.f
  let guardUntil = 0
  let cue = 0
  for (let n = 0; n < 24 / dt && game.phase === 'fight'; n++) {
    const cycle = n % 270
    const distance = player.pos.distanceTo(rival.pos)
    const punch = cycle === 0 ? 0 : cycle === 45 ? 1 : cycle === 110 ? 2 : null
    const body = style === 'Mixed' && (cycle === 45 || (cycle === 110 && index % 2 === 0))
    // This variant watches the visible shoulder load. Wait 150 ms and
    // cover the head, even if the next punch is actually aimed low.
    if (style === 'Read shoulder' && Math.abs(rival.load) > 0.16 && n > guardUntil) {
      cue = n + 18
      guardUntil = cue + 38
    }
    const cover = n >= cue && n < guardUntil
    game.step({
      punch: cover ? null : punch,
      body,
      forward: cover ? -0.72 : distance > 1.12 ? 0.61 : cycle > 140 && cycle < 180 ? -0.24 : 0.06,
      strafe: 0.3 * Math.sin(n * 0.013),
      guard: cover || (cycle > 150 && cycle < 225),
    })
  }
  game.dispose()
  return [player.stats, rival.stats]
}

const results = []
for (const [difficulty, { name }] of levels.entries()) {
  for (const style of ['Head only', 'Mixed', 'Read shoulder']) {
    const bouts = Array.from({ length: 6 }, (_, i) => trial(difficulty, i, style))
    const record = (side) => {
      const sum = (key) => bouts.reduce((n, bout) => n + bout[side][key], 0)
      const hits = sum('landed'),
        attempts = sum('thrown')
      return hits + ' / ' + attempts + ' (' + Math.round((100 * hits) / attempts) + '%)'
    }
    results.push({ difficulty: name, style, player: record(0), opponent: record(1) })
  }
}
console.table(results)
