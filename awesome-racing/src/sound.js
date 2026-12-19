import { cars, clamp } from './race'
// Two independent engine voices share the acoustic space of the listener.
export function audio() {
  let ctx, master, cabin, echo, noise, road, rain, voices, prev
  const buffers = {}
  const smooth = (p, v, s = 0.045) => p.setTargetAtTime(v, ctx.currentTime, s)
  function gain(dest, volume = 0) {
    let n = ctx.createGain()
    n.gain.value = volume
    n.connect(dest)
    return n
  }
  function filter(dest, type, freq) {
    const n = ctx.createBiquadFilter()
    n.type = type
    n.frequency.value = freq
    n.connect(dest)
    return n
  }
  function loop(buffer, dest) {
    const g = gain(dest),
      source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(g)
    source.start()
    return { g, source }
  }
  function voice() {
    const pan = ctx.createStereoPanner()
    pan.connect(cabin)
    const bus = gain(pan),
      layers = {}
    const tone = filter(bus, 'lowpass', 850)
    const osc = [1, 2, 3.01, 5.02].map((mul, i) => {
      let node = ctx.createOscillator()
      node.type = i ? 'triangle' : 'sawtooth'
      node.connect(gain(tone, [0.14, 0.08, 0.064, 0.035][i]))
      node.start()
      return { node, mul }
    })
    function update(c, distance, offset) {
      const rpm = c.rpm,
        load = 0.37 + c.gas * 0.63
      smooth(bus.gain, (c.dead ? 0 : 1) / (1 + distance * 0.088))
      smooth(pan.pan, clamp(offset * 0.095, -0.8, 0.8))
      smooth(tone.frequency, 290 + rpm * 0.18 * load)
      for (let { node, mul } of osc) smooth(node.frequency, ((mul * rpm) / 60) * cars[c.id].pitch, 0.024)
      for (let [name, buffer] of Object.entries(buffers)) {
        const layer = (layers[name] ??= loop(buffer, bus))
        const idle = name === 'engine',
          chosen = name === cars[c.id].voice
        const amount = clamp((rpm - 980) / 2600)
        smooth(layer.g.gain, idle ? 0.88 * (1 - amount * 0.83) : chosen ? 0.62 * amount * load : 0)
        smooth(
          layer.source.playbackRate,
          idle ? clamp(rpm / 1120, 0.85, 2) : clamp(rpm / 4850, 0.42, 2),
          0.032,
        )
      }
    }
    return { update }
  }
  function burst(level, duration, hz, flutter = false) {
    const n = ctx.createBufferSource()
    n.buffer = noise
    const amp = gain(cabin, level)
    const f = filter(amp, 'bandpass', hz)
    n.connect(f)
    n.start()
    n.stop(ctx.currentTime + duration)
    if (flutter)
      for (let i = 0; i < 5; i++) {
        amp.gain.setValueAtTime(level / (1 + i * 0.47), ctx.currentTime + i * 0.056)
        amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.056 + 0.051)
      }
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
    f.frequency.exponentialRampToValueAtTime(hz * 0.33, ctx.currentTime + duration)
    n.onended = () => {
      n.disconnect()
      f.disconnect()
      amp.disconnect()
    }
  }
  function play() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      return
    }
    if (!window.AudioContext) return
    ctx = new AudioContext()
    const limiter = ctx.createDynamicsCompressor()
    limiter.connect(ctx.destination)
    master = gain(limiter)
    cabin = filter(master, 'lowpass', 12000)
    const delay = ctx.createDelay()
    delay.delayTime.value = 0.159
    echo = gain(delay)
    cabin.connect(echo)
    delay.connect(master)
    delay.connect(gain(delay, 0.36))
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    rain = loop(noise, filter(cabin, 'highpass', 4300))
    road = loop(noise, filter(cabin, 'lowpass', 760))
    voices = [voice(), voice()]
    for (const key of ['engine', 'v12', 'turbo', 'v6', 'v8'])
      fetch('/' + key + '.ogg')
        .then((r) => r.arrayBuffer())
        .then((a) => ctx.decodeAudioData(a))
        .then((b) => {
          if (key === 'engine') {
            const from = 3 * b.sampleRate,
              n = b.sampleRate * 5
            // Equal-power transition into the start of the recorded idle.
            const idle = ctx.createBuffer(1, n, b.sampleRate),
              out = idle.getChannelData(0),
              source = b.getChannelData(0)
            out.set(source.subarray(from, from + n))
            for (let i = 0; i < 2205; i++) {
              const theta = ((i / 2205) * Math.PI) / 2
              out[n - 2205 + i] =
                out[n - 2205 + i] * Math.cos(theta) + source[from - 2205 + i] * Math.sin(theta)
            }
            buffers[key] = idle
          } else buffers[key] = b
        })
        .catch(() => console.warn('Audio layer unavailable', key))
  }
  function update(frame, ui) {
    if (!ctx) return
    const playing = !ui.muted && (ui.mode === 'race' || (ui.mode === 'replay' && !ui.freeze))
    smooth(master.gain, playing ? 0.74 : 0, 0.03)
    if (!playing) {
      prev = null
      return
    }
    const {
      a,
      b,
      t,
      w,
      track: { tunnel },
    } = frame
    voices[0].update(a, 0, 0)
    voices[1].update(b, Math.abs(a.s - b.s) + 6, b.x - a.x)
    smooth(cabin.frequency, ui.cam === 'cockpit' ? 1660 : 14800, 0.14)
    smooth(echo.gain, tunnel(a.s) ? 0.55 : 0.018, 0.2)
    smooth(rain.g.gain, tunnel(a.s) ? 0 : 0.053 * w.rain)
    smooth(road.g.gain, (0.00165 * a.v + 0.096 * a.slip) * (1 + w.wet))
    if (prev && prev.t < t && t - prev.t < 0.25) {
      if (a.gear > prev.a.gear || (a.gas < 0.1 && prev.a.gas > 0.65 && a.rpm > 3600)) {
        burst(0.48, 0.126, 440)
        if (a.id === 1 || a.id === 3) burst(0.25, 0.36, 3650, true)
      }
      if (prev.a.spark !== a.spark) burst(0.97, 0.4, 980)
      if (Math.abs(a.x) > 5.5 && a.v > 8 && Math.floor(prev.t * 18) !== Math.floor(t * 18))
        burst(0.18, 0.05, 1700 + Math.random() * 2000)
    }
    prev = frame
  }
  return {
    play,
    update,
    stop() {
      ctx?.close()
    },
  }
}
