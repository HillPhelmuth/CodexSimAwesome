const themes = [
  [154, 'sawtooth', [0, 0, 3, 5, 7, 10, 7, 5, 12, 7, 3, 5, 0, 3, 7, 10]],
  [113, 'square', [0, 3, 0, 0, 7, 0, 6, 3, 0, 0, 12, 10, 7, 6, 3, 0]],
  [132, 'triangle', [12, 7, 15, 10, 19, 15, 12, 10, 17, 12, 10, 7, 15, 7, 10, 3]],
  [172, 'square', [0, 12, 7, 3, 12, 5, 15, 12, 7, 19, 12, 7, 10, 5, 3, 10]],
  [126, 'sawtooth', [7, 12, 7, 10, 5, 10, 5, 7, 3, 7, 3, 5, 0, 3, 5, 10]],
]
export class Sound {
  constructor(settings) {
    this.cfg = settings
    this.track = 4
    this.voices = {}
  }
  configure(next) {
    this.cfg = next
    this.volume()
  }
  theme(id) {
    this.track = id
    this.beat = 0
  }
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const c = (this.ctx = new AudioContext())
    const compressor = c.createDynamicsCompressor()
    compressor.connect(c.destination)
    for (const bus of ['fx', 'music', 'voice']) {
      this[bus] = c.createGain()
      this[bus].connect(compressor)
    }
    this.volume()
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate)
    const data = this.noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    for (const name of 'round1 round2 round3 fight ko time win lost perfect pulse counter super select kite ballast lux switch'.split(
      ' ',
    )) {
      fetch('/voice/' + name + '.wav')
        .then((r) => r.arrayBuffer())
        .then((a) => c.decodeAudioData(a))
        .then((buf) => (this.voices[name] = buf))
        .catch(() => {})
    }
    this.next = 0
    this.beat = 0
    this.timer = setInterval(() => this.schedule(), 35)
    c.resume()
  }
  volume() {
    if (this.ctx)
      for (const k of ['music', 'voice', 'fx'])
        this[k].gain.value = this.cfg.mute ? 0 : this.cfg[k] / 100
  }
  say(name) {
    const c = this.ctx,
      buffer = this.voices[name]
    if (!buffer) return
    for (const [delay, volume, rate] of [
      [0, 2, 0.88],
      [0.025, 0.55, 0.74],
      [0.12, 0.35, 0.88],
    ]) {
      const node = c.createBufferSource(),
        amp = c.createGain()
      node.buffer = buffer
      node.playbackRate.value = rate
      amp.gain.value = volume
      node.connect(amp)
      amp.connect(this.voice)
      node.start(c.currentTime + delay, 0.05)
    }
  }
  tone(a, b, d, w = 'sine', vol = 0.2, delay = 0, pan = 0, bus = 'fx') {
    const c = this.ctx
    if (!c || this.cfg.mute) return
    const time = c.currentTime + delay,
      env = c.createGain(),
      stereo = c.createStereoPanner()
    const noise = w === 'noise',
      src = noise ? c.createBufferSource() : c.createOscillator()
    const filter = c.createBiquadFilter()
    if (noise) {
      src.buffer = this.noise
      src.connect(filter)
      filter.type = 'bandpass'
      filter.Q.value = 0.65
      filter.connect(env)
    } else {
      src.type = w
      src.connect(env)
    }
    const freq = noise ? filter.frequency : src.frequency
    freq.setValueAtTime(a, time)
    freq.exponentialRampToValueAtTime(b, time + d)
    env.gain.setValueAtTime(0.0001, time)
    env.gain.linearRampToValueAtTime(vol, time + 0.004)
    env.gain.exponentialRampToValueAtTime(0.0001, time + d)
    stereo.pan.value = pan
    env.connect(stereo)
    stereo.connect(this[bus])
    src.start(time)
    src.stop(time + d + 0.01)
  }
  schedule() {
    const now = this.ctx.currentTime
    if (this.next < now) this.next = now
    const [bpm, wave, melody] = themes[this.track]
    while (this.next < now + 0.13) {
      const t = this.next - now,
        i = this.beat++,
        s = 15 / bpm,
        j = i % 16,
        bar = Math.floor(i / 16) % 8
      const root = 55 * 2 ** ([0, 0, -2, -2, -4, -4, -5, -2][bar] / 12)
      const note = (a, b, d, w, v, p = 0) => this.tone(a, b, d, w, v, t, p, 'music')
      if (j % 4 === 0 || j === 11) note(170, 40, 0.23, 'sine', 0.62)
      if (j % 8 === 4) {
        note(3500, 700, 0.19, 'noise', 0.24)
        note(220, 115, 0.1, 'triangle', 0.28)
      }
      if (i % 2 || this.track === 3) note(10500, 6200, j % 4 === 3 ? 0.11 : 0.047, 'noise', 0.095, 0.3)
      if (j % 2 === 0 || j === 7) {
        const bass = root * (j === 6 || j === 14 ? 2 : 1)
        note(bass, bass, 0.29, 'triangle', 0.45)
        note(bass * 2, bass * 2, 0.14, 'sawtooth', 0.073)
      }
      if (i % 2 === 0 || bar % 2) {
        const f = root * 4 * 2 ** (melody[(j + bar * 3) % 16] / 12)
        note(f, f, s * 3, wave, wave === 'triangle' ? 0.26 : 0.075, -0.18)
        this.tone(f * 1.5, f * 1.5, s * 2, 'triangle', 0.085, t + s * 1.5, 0.36, 'music')
      }
      if (!j)
        for (const n of [0, 3, 7])
          note(root * 2 * 2 ** (n / 12), root * 2 * 2 ** (n / 12), s * 15, 'sawtooth', 0.037, 0.2)
      this.next += s
    }
  }
  cue(type, x = 320) {
    const p = x / 480 - 0.65
    const play = (a, b, d, w, v, t) => this.tone(a, b, d, w, v, t, p)
    if (type === 'nav') play(680, 1080, 0.08, 'square', 0.09)
    else if (type === 'ok') {
      play(360, 720, 0.12, 'square', 0.13)
      play(850, 1280, 0.18, 'triangle', 0.25, 0.065)
    } else if (type === 'swing' || type === 'jump') play(650, 3100, 0.13, 'noise', 0.18)
    else if (type === 'block' || type === 'armor') {
      play(1400, 120, 0.13, 'noise', 0.48)
      play(470, 205, 0.14, 'triangle', 0.52)
    } else if (['parry', 'cancel', 'shift'].includes(type)) {
      for (const n of [750, 1125, 1500, 2250]) play(n, n * 0.95, 0.4, 'sine', 0.22)
      if (type === 'parry') this.say('pulse')
    } else if (type === 'super') {
      this.say('super')
      play(80, 1400, 0.74, 'sawtooth', 0.27)
      play(5200, 110, 0.8, 'noise', 0.45)
    } else if (['hit', 'counter', 'punish', 'land', 'ko'].includes(type)) {
      play(260, 37, 0.26, 'sine', 0.98)
      play(3300, 140, 0.24, 'noise', 0.9)
      play(610, 65, 0.15, 'square', 0.23, 0.015)
      if (type !== 'hit') {
        play(130, 30, 0.5, 'triangle', 0.85, 0.05)
        play(6800, 360, 0.35, 'noise', 0.6, 0.08)
      }
      if (type === 'counter' || type === 'ko') this.say(type)
    } else this.say(type)
  }
  destroy() {
    clearInterval(this.timer)
    this.ctx?.close()
  }
}
