// All sound is generated locally except the two breathing takes.
import { clamp } from './sim'
export function sound() {
  if (!window.AudioContext) return null
  const ctx = new AudioContext(),
    out = ctx.createGain()
  out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination)
  let bus = null,
    wind,
    rain,
    breath = []
  const noise = ctx.createBuffer(1, ctx.sampleRate * 6, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  for (const id of ['1103', '0747'])
    fetch('./art/' + id + '.mp3')
      .then((r) => r.arrayBuffer())
      .then((a) => ctx.decodeAudioData(a))
      .then((b) => breath.push(b))
      .catch(() => {})
  function voice(kind, freq, level, life, delay = 0, endFreq = 0, pan = 0, dest = bus) {
    if (!dest) return
    const t = ctx.currentTime + delay,
      gain = ctx.createGain(),
      panner = ctx.createStereoPanner()
    panner.pan.value = clamp(pan, -1, 1)
    let src
    if (kind === 'sine' || kind === 'triangle') {
      src = ctx.createOscillator()
      src.type = kind
      src.frequency.setValueAtTime(freq, t)
      if (endFreq) src.frequency.exponentialRampToValueAtTime(endFreq, t + life)
      src.connect(gain)
    } else {
      src = ctx.createBufferSource()
      src.buffer = kind instanceof AudioBuffer ? kind : noise
      src.loop = true
      const f = ctx.createBiquadFilter()
      f.type = kind === 'band' ? 'bandpass' : 'lowpass'
      f.frequency.setValueAtTime(freq, t)
      if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, t + life)
      src.connect(f).connect(gain)
    }
    const a = gain.gain
    a.setValueAtTime(0.0001, t)
    a.linearRampToValueAtTime(level, t + Math.min(life * 0.1, 0.01))
    a.exponentialRampToValueAtTime(0.0001, t + life)
    gain.connect(panner).connect(dest)
    src.start(t)
    src.stop(t + life + 0.02)
  }
  function loop(hz) {
    const src = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain()
    src.buffer = noise
    src.loop = true
    f.frequency.value = hz
    g.gain.value = 0
    src.connect(f).connect(g).connect(bus)
    src.start()
    return { src, g: g.gain, f: f.frequency }
  }
  function stop() {
    if (!bus) return
    wind.src.stop()
    rain.src.stop()
    bus.disconnect()
    bus = null
  }
  function begin() {
    stop()
    bus = ctx.createGain()
    bus.connect(out)
    wind = loop(270)
    rain = loop(6700)
  }
  function event(e, s) {
    const v = voice
    switch (e.type) {
      case 'step':
        v('noise', e.brush ? 2800 : 540, e.gain, 0.27, 0, 110)
        v('band', 1510, e.gain * 0.7, 0.22, 0.038, 170)
        break
      case 'contact':
      case 'incoming':
        v('band', 4400, 0.43, 0.25, 0, 750, e.pan || 0)
        v('noise', 690, 0.3, 0.57, 0.19, 110, e.pan || 0)
        break
      case 'whistle':
        v('sine', 1620, 0.13, 2.07, 0, 440, -0.4)
        break
      case 'shot':
        if (s.kit.suppressor) {
          v('band', 2200, 0.49, 0.122, 0, 270)
          v('sine', 153, 0.36, 0.23, 0, 48)
          v('noise', 680, 0.12, 0.7, e.echoes[0], 94)
          break
        }
        v('noise', 10900, 0.96, 0.19, 0, 400)
        v('sine', 147, 0.85, 0.65, 0, 38)
        v('band', 413, 0.93, 0.77, 0.009, 80)
        for (const [dt, g, p] of [
          [e.echoes[0], 0.45, -0.64],
          [e.echoes[1], 0.33, 0.68],
          [e.echoes[2], 0.18, -0.44],
        ])
          v('noise', 1400, g, 2.65, dt, 130, p)
        break
      case 'impact': {
        const pan = Math.sin(Math.atan2(e.x - s.player.x, e.d - s.player.d) - s.ax) * 0.98,
          dt = e.delay
        if (e.fast) v('band', 6900, 0.45, 0.072, dt, 1820, pan)
        v('noise', e.fast ? 1630 : 480, 0.62, 0.42, dt + 0.032, 95, pan)
        v('sine', 132, 0.24, 0.29, dt, 63, pan)
        v('noise', 826, 0.27, 1.2, dt + 0.41, 240, -pan)
        if (e.kind === 'glass' || e.kind === 'steel')
          for (let i = 0; i < 7; i++)
            v('sine', 1090 + i * 437, 0.047, 0.49, dt + i * 0.027, 840 + i * 388, pan)
        break
      }
      case 'heart':
        v('sine', 72, 0.09, 0.21, 0, 36)
        v('sine', 64, 0.063, 0.26, 0.19, 35)
        break
      case 'breathe':
        v(
          breath.length ? breath[Math.floor(s.t) % breath.length] : 'band',
          2300,
          breath.length ? 0.34 : 0.05,
          3.22,
          0,
          820,
        )
        break
      case 'extract':
      case 'dial':
        v('band', 4100, 0.3, 0.063, 0, 1640)
        v('sine', 1730, 0.058, 0.049, 0, 1260)
        break
      case 'bolt':
        v('band', 1800, 0.4, 0.32, 0, 600)
        v('band', 5300, 0.52, 0.096, 0.22, 750)
        v('triangle', 355, 0.12, 0.15, 0.23, 55)
        break
      case 'equip':
        v('band', 1730, 0.14, 0.33, 0, 355)
        v('noise', 2800, 0.24, 0.06, 0.16)
        break
      case 'investigate':
        v('band', 1620, 0.118, 0.29, 0.2, 950, -0.32)
        v('sine', 690, 0.035, 0.14, 0.3, 530, -0.32)
        break
      case 'alarm':
        for (let i = 0; i < 4; i++) v('sine', 562, 0.059, 0.62, 0.74 * i, 812, -0.46)
        break
      case 'artillery':
      case 'thunder':
        for (let i = 0; i < 6; i++)
          v('noise', i ? 234 : 1600, 0.99 / (1 + i * 0.36), 3.5, i * 0.22, 58, Math.sin(i) * 0.68)
        v('sine', 86, 0.47, 2.3, 0, 26)
        break
      case 'aircraft':
      case 'train': {
        const train = e.type === 'train'
        for (let i = 0; i < 20; i++) {
          const f = i / 20
          v('band', train ? 448 : 827, 0.05 + 0.46 * Math.sin(f * Math.PI), 1, i * 0.25, 180, f * 2 - 1)
          v('sine', (train ? 224 : 155) - f * 61, 0.042, 0.71, i * 0.25, 102, f * 2 - 1)
          if (train) v('noise', 2420, 0.185, 0.22, i * 0.25, 360, f * 2 - 1)
        }
        break
      }
    }
  }
  return {
    begin,
    stop,
    close: () => ctx.close(),
    volume: (p) => out.gain.setTargetAtTime(p.muted ? 0 : p.volume, ctx.currentTime, 0.022),
    ui() {
      ctx.resume().catch(() => {})
      voice('band', 3400, 0.19, 0.095, 0, 1700, 0, out)
      voice('sine', 511, 0.058, 0.084, 0, 390, 0, out)
    },
    update(s) {
      if (!bus) return
      const t = ctx.currentTime
      wind.g.setTargetAtTime(
        (s.tool === 'drone' ? 0.18 : 0.09) + Math.abs(s.weather.winds[0]) * 0.029,
        t,
        0.12,
      )
      wind.f.setTargetAtTime(260 + Math.sin(s.t * 0.91) * 90, t, 0.21)
      rain.g.setTargetAtTime(0.068 * s.weather.wet, t, 0.1)
      for (const e of s.events) event(e, s)
    },
  }
}
