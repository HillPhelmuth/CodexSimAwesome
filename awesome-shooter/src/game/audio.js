const cries = {
  g: [280, 62, 0.22, 'sawtooth'],
  a: [140, 365, 0.34, 'square'],
  s: [530, 1520, 1.08, 'sine'],
  b: [72, 146, 0.5, 'triangle'],
  w: [1200, 415, 0.4, 'sawtooth'],
  i: [55, 36, 0.8, 'square'],
  c: [38, 127, 0.75, 'sawtooth'],
  snap: [1470, 85, 0.22, 'sawtooth'],
  jump: [80, 210, 0.12],
  pad: [83, 622, 0.37],
  dash: [230, 53, 0.14],
  grapple: [712, 164, 0.26, 'sawtooth'],
  swap: [170, 85, 0.08, 'square'],
  pickup: [463, 640, 0.09],
  hurt: [91, 35, 0.27, 'sawtooth'],
  break: [374, 71, 0.14, 'square'],
  gib: [180, 32, 0.24],
  slam: [84, 21, 0.52],
  blast: [115, 24, 0.57],
  gate: [48, 24, 0.96, 'sawtooth'],
  clear: [164, 328, 0.6],
  key: [330, 660, 0.45],
  menu: [330, 240, 0.065],
  start: [164, 41, 0.7, 'sawtooth'],
}
export class AudioEngine {
  constructor() {
    this.notes = 0
    this.next = 0
  }
  start(settings) {
    if (!window.AudioContext) return
    if (!this.ctx) {
      const ac = (this.ctx = new AudioContext())
      const compressor = ac.createDynamicsCompressor()
      this.master = ac.createGain()
      this.master.connect(compressor)
      compressor.connect(ac.destination)
      this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
      const data = this.noise.getChannelData(0)
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    }
    this.settings = settings
    this.volume()
    this.ctx.resume().catch(() => {})
  }
  volume() {
    if (this.ctx)
      this.master.gain.setTargetAtTime(
        this.settings.mute ? 0 : this.settings.volume,
        this.ctx.currentTime,
        0.015,
      )
  }
  tone(from, to, duration, wave = 'triangle', gain = 0.3, pan = 0, delay = 0) {
    if (!this.ctx || this.settings.mute || gain < 0.002) return
    const ac = this.ctx,
      t = ac.currentTime + delay
    const env = ac.createGain(),
      node = wave === 'noise' ? ac.createBufferSource() : ac.createOscillator()
    if (wave === 'noise') {
      node.buffer = this.noise
      const low = ac.createBiquadFilter()
      low.type = 'lowpass'
      low.frequency.setValueAtTime(from, t)
      low.frequency.exponentialRampToValueAtTime(to, t + duration)
      node.connect(low)
      low.connect(env)
    } else {
      node.type = wave
      node.frequency.setValueAtTime(from, t)
      node.frequency.exponentialRampToValueAtTime(to, t + duration)
      node.connect(env)
    }
    env.gain.setValueAtTime(0, t)
    env.gain.linearRampToValueAtTime(gain, t + 0.006)
    env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    const panner = ac.createStereoPanner()
    panner.pan.value = pan
    env.connect(panner)
    panner.connect(this.master)
    node.start(t)
    node.stop(t + duration + 0.01)
  }
  play(name, src, player) {
    if (!this.ctx) return
    let pan = 0,
      vol = 0.34
    if (src && player) {
      const dx = src.x - player.x,
        dz = src.z - player.z,
        d = Math.hypot(dx, dz)
      pan = (dx * Math.cos(player.yaw) + dz * Math.sin(player.yaw)) / (d + 1)
      vol = Math.min(0.38, 5 / (d + 2))
    }
    if (name.startsWith('fire')) {
      const i = +name[4],
        alt = name.endsWith('alt')
      const bass = [202, 113, 143, 83, 536][i] * (alt ? 0.75 : 1)
      const d = [0.21, 0.55, 0.12, 0.43, 0.13][i]
      this.tone(bass, 32, d, 'sawtooth', 0.44)
      this.tone(bass * 0.74, 23, d * 1.24, 'sine', 0.8)
      this.tone(6500, 120, d, 'noise', i === 1 ? 1.4 : 0.46)
      if (i === 1 || alt) this.tone(2900, 87, d * 0.86, 'noise', 0.66, 0.23, 0.058)
      return
    }
    const sound = cries[name]
    if (!sound) return
    const [a, b, d, wave] = sound
    this.tone(a, b, d, wave, vol, pan)
    if (['gib', 'blast', 'hurt', 'dash', 'break', 'slam', 'gate', 'swap', 'b', 'g'].includes(name))
      this.tone(3600, 72, d, 'noise', vol * 1.7, pan)
    if (['key', 'clear', 'start'].includes(name))
      for (const n of [1.5, 2, 3]) this.tone(a * n, a * n, d * 1.5, 'triangle', 0.23, pan, n * 0.11)
  }
  score(active, index) {
    if (!this.ctx || !this.settings.music || this.ctx.currentTime < this.next) return
    const beat = this.notes++ % 32
    this.next = this.ctx.currentTime + (active ? 0.123 : 0.192)
    const root = [41.2, 43.65, 36.71, 48.99, 32.7][index]
    const freq = root * [1, 1, 0.94387, 0.75][Math.floor(beat / 8)]
    if (beat % 8 === 0) {
      this.tone(freq, freq * 0.99, 1.85, 'sawtooth', 0.093)
      this.tone(freq * 3, freq * 3, 1.9, 'sine', 0.16)
    }
    if (active) {
      if ([0, 3, 6].includes(beat % 8)) {
        this.tone(freq * 2, freq * 1.93, 0.21, 'square', 0.07)
        this.tone(145, 32, 0.23, 'sine', 0.42)
      }
      if (beat % 8 === 4) this.tone(1800, 72, 0.21, 'noise', 0.21)
      if (beat % 2 === 0) this.tone(7600, 1600, 0.055, 'noise', 0.06)
    }
    if (beat % 16 === 0) this.tone(freq * 8, freq * 8, 1.8, 'triangle', 0.088, 0.42)
  }
  close() {
    this.ctx?.close()
  }
}
