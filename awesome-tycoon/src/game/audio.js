export function sound(ui) {
  let ctx,
    master,
    ambience,
    filter,
    lastSale = -1,
    lastDay = 0,
    lastShow = 0,
    lastScream = 0
  function unlock() {
    if (!ui.prefs.sound) return
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume()
      return
    }
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0.34
    master.connect(ctx.destination)
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() - 0.5) * 2
    const src = ctx.createBufferSource()
    src.buffer = buffer
    src.loop = true
    filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 630
    filter.Q.value = 1.7
    ambience = ctx.createGain()
    ambience.gain.value = 0.012
    src.connect(filter).connect(ambience).connect(master)
    src.start()
  }
  function tone(f, l = 0.1, delay = 0, volume = 0.1, type = 'sine', pan = 0, end = f) {
    if (!ctx || !ui.prefs.sound) return
    const gain = ctx.createGain(),
      osc = ctx.createOscillator(),
      stereo = ctx.createStereoPanner(),
      t = ctx.currentTime + delay
    osc.type = type
    osc.frequency.setValueAtTime(f, t)
    osc.frequency.exponentialRampToValueAtTime(end, t + l)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(Math.max(volume * ui.prefs.effects, 0.0001), t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + l)
    stereo.pan.value = pan
    osc.connect(gain).connect(stereo).connect(master)
    osc.start(t)
    osc.stop(t + l + 0.02)
  }
  function cue(kind) {
    if (kind === 'build') {
      tone(220, 0.16, 0, 0.22, 'triangle', 0, 80)
      tone(750, 0.1, 0.04)
    } else if (kind === 'error') tone(235, 0.19, 0, 0.11, 'triangle', 0, 110)
    else if (kind === 'win')
      [523, 659, 784, 1046, 1318, 1568].forEach((v, i) => tone(v, 0.54, i * 0.11, 0.17, 'triangle'))
    else tone(650, 0.066, 0, 0.07, 'sine', 0, 935)
  }
  function update(g) {
    if (!ctx) return
    master.gain.setTargetAtTime(ui.prefs.sound ? 0.45 : 0, ctx.currentTime, 0.06)
    ambience.gain.setTargetAtTime(
      g.speed ? Math.min(0.106, g.guests.length * 0.00076) * ui.prefs.crowd : 0,
      ctx.currentTime,
      0.12,
    )
    filter.frequency.value = 570 + Math.sin(g.time * 2) * 95
    const f = g.fx.at(-1)
    if (f && f.t > lastSale + 0.8) {
      lastSale = f.t
      const pan = Math.tanh(f.x / 9)
      tone(1190, 0.15, 0, 0.062, 'sine', pan)
      tone(1650, 0.32, 0.068, 0.063, 'sine', pan)
    }
    if (g.time > lastScream + 9 && g.speed) {
      lastScream = g.time
      const ride = g.items.find((b) => b.riders.length && b.type !== 'wc')
      if (ride) tone(520, 0.9, 0, 0.027 * ui.prefs.crowd, 'triangle', Math.tanh(ride.x / 9), 1070)
    }
    if (g.show > lastShow || g.lastTier > lastDay) cue('win')
    lastDay = g.lastTier
    lastShow = g.show
  }
  return {
    unlock,
    update,
    cue,
    close() {
      ctx?.close()
    },
  }
}
