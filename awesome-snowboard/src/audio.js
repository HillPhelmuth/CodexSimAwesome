import { clamp } from './mountain.js'
import { slideAt } from './sim.js'
export function createAudio() {
  const ctx = new AudioContext(),
    bus = ctx.createGain(),
    out = ctx.createMediaStreamDestination()
  bus.connect(out)
  bus.connect(ctx.destination)
  const buffers = {},
    loops = {}
  function play(name, gain = 1, rate = 1, loop = false) {
    if (!buffers[name]) return
    const s = ctx.createBufferSource(),
      level = ctx.createGain()
    s.buffer = buffers[name]
    s.loop = loop
    s.connect(level)
    level.connect(bus)
    level.gain.value = gain
    s.playbackRate.value = rate
    s.start()
    if (loop) loops[name] = { s, level }
  }
  const ready = Promise.all(
    ['edge', 'snow', 'wind', 'slide', 'stomp', 'rail'].map(async (name) => {
      const response = await fetch(import.meta.env.BASE_URL + 'audio/' + name + '.mp3')
      buffers[name] = await ctx.decodeAudioData(await response.arrayBuffer())
      if (name !== 'stomp' && name !== 'rail') play(name, 0, 1, true)
    }),
  )
  function set(name, gain, rate) {
    const o = loops[name]
    if (!o) return
    o.s.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.14)
    o.level.gain.setTargetAtTime(gain, ctx.currentTime, 0.065)
  }
  let last = 0,
    rail = false
  function update(frame, active, enabled, speed = 1) {
    bus.gain.setTargetAtTime(enabled && active ? 0.94 : 0, ctx.currentTime, 0.03)
    if (!frame) return
    const { p, events, time, snow } = frame
    const v = clamp(p.speed / 25),
      moving = !p.air && !p.ride && !p.fall && !p.done
    const load = moving ? clamp(0.14 + Math.abs(p.edge) * 0.5 + p.brake * 0.64 + v * 0.3) : 0
    set(
      'wind',
      0.091 + 0.22 * v + (snow.sky === 2 ? 0.64 : 0) + 0.18 * (1 - p.s / 4600),
      0.76 + 0.34 * v,
    )
    set('edge', load * [0.23, 0.76, 0.094, 0.029][p.kind], (0.76 + v * 0.56) * speed)
    set('snow', load * [0.31, 0.09, 0.63, 0.21][p.kind], (0.68 + v * 0.59) * speed)
    const surge = Math.max(
      0,
      ...events.map((e) => {
        const a = slideAt(e, time)
        return a.active ? clamp(1 - Math.hypot(a.s - p.s, a.x - p.x) / 210) : 0
      }),
    )
    set('slide', surge * 0.88, 0.9)
    if (active && p.rail >= 0 && !rail) play('rail', 0.95, speed)
    else if (active && p.impact > 0.52 && last < 0.52) play('stomp', 0.95, (p.fall ? 0.74 : 1) * speed)
    last = p.impact
    rail = p.rail >= 0
  }
  return { update, stream: out.stream, ready, resume: () => ctx.resume() }
}
