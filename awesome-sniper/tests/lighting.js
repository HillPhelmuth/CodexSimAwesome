// Browser-only fixture served by Vite during the benchmark. Never loaded by the game.
import { WebGLRenderer } from 'three'
import { mission, step, STEP } from '../src/game/sim.js'
import { world } from '../src/game/world.js'
import { gear } from '../src/game/gear.js'
import { overlay } from '../src/game/optics.js'

export async function fixture() {
  const renderer = new WebGLRenderer({
    canvas: document.querySelector('canvas'),
    antialias: true,
    preserveDrawingBuffer: true,
  })
  const s = mission(42)
  const [view, rig] = await Promise.all([world(renderer, s), gear(s)])
  const instrument = overlay(document.querySelector('.overlay'), s)
  const draw = (quality) => {
    view.render(innerWidth, innerHeight, innerHeight * 0.786, quality)
    rig.draw(renderer, innerWidth, innerHeight)
    instrument(innerWidth, innerHeight, innerHeight * 0.786, quality)
  }
  const next = () => new Promise((resolve) => requestAnimationFrame(resolve))
  return {
    photo(tool, quality) {
      Object.assign(s, mission(42))
      for (let i = 0; i < 298; i++) step(s, STEP)
      const subject = s.people.find((a) => a.target)
      Object.assign(s, {
        tool,
        shade: true,
        ax: Math.atan2(subject.x + 0.45, subject.d),
        ay: Math.atan2(-12.94, subject.d),
        spotZoom: 14,
        zoom: 11,
      })
      if (tool === 'drone')
        Object.assign(s.drone, { x: -8, d: 169, y: 18, yaw: 0.22, pitch: -0.4, battery: 64 })
      draw(quality)
    },
    async travel(quality) {
      // Always advance two ticks, independent of host refresh or render quality.
      Object.assign(s, mission(42))
      s.input.east = 1
      s.input.run = true
      const samples = []
      let previous
      for (let i = 0; i < 175; i++) {
        await next()
        const time = performance.now()
        if (i >= 25) samples.push(time - previous)
        previous = time
        step(s, STEP)
        step(s, STEP)
        draw(quality)
      }
      samples.sort((a, b) => a - b)
      const { t, search, player } = s
      return {
        record: { t, search, player },
        stats: {
          mode: s.lightMode,
          fps: 150000 / samples.reduce((a, b) => a + b, 0),
          median: samples[75],
          p95: samples[142],
        },
      }
    },
  }
}
