const ids = [
  '3515',
  '0021',
  '1926',
  '1103',
  '0236',
  '0747',
  '3447',
  '0938',
  '2468',
  '2460',
  '2465',
  '2463',
  '2459',
]
export class Sound {
  constructor() {
    this.ctx = new AudioContext()
    this.gain = this.ctx.createGain()
    this.crowd = this.ctx.createGain()
    this.crowd.connect(this.gain)
    const limiter = this.ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    limiter.knee.value = 9
    limiter.ratio.value = 5
    limiter.attack.value = 0.002
    limiter.release.value = 0.128
    this.gain.connect(limiter)
    limiter.connect(this.ctx.destination)
    this.buffers = {}
    this.ready = Promise.all(
      ids.map(async (id) => {
        const res = await fetch('/media/' + id + '.mp3')
        this.buffers[id] = await this.ctx.decodeAudioData(await res.arrayBuffer())
      }),
    ).then(() => {
      this.hum = this.play('3515', 0, 0.86, 0, true)
      this.cheers = this.play('0021', 0, 0.91, 0, true)
      this.air = this.play('1103', 0, 1, 0, true)
    })
  }
  play(id, volume = 1, rate = 1, pan = 0, loop = false, offset = 0, duration) {
    const c = this.ctx,
      b = c.createBufferSource(),
      g = c.createGain(),
      p = c.createStereoPanner()
    b.buffer = this.buffers[id]
    if (!b.buffer) return
    b.loop = loop
    b.playbackRate.value = rate
    g.gain.value = volume
    p.pan.value = pan
    b.connect(p)
    p.connect(g)
    g.connect(['3515', '0021', '0236'].includes(id) ? this.crowd : this.gain)
    if (duration) {
      g.gain.setTargetAtTime(0, c.currentTime + duration * 0.72, 0.04)
      b.start(0, offset, duration)
    } else b.start()
    return g.gain
  }
  // Keep the transient clear, then let the crowd bloom into the tail.
  duck(depth, duration) {
    const gain = this.crowd.gain,
      t = this.ctx.currentTime
    gain.cancelScheduledValues(t)
    gain.setValueAtTime(gain.value, t)
    gain.linearRampToValueAtTime(depth, t + 0.006)
    gain.setTargetAtTime(1, t + duration, 0.087)
  }
  thump(start, end, volume, length) {
    const c = this.ctx,
      o = c.createOscillator(),
      envelope = c.createGain(),
      t = c.currentTime
    o.frequency.setValueAtTime(start, t)
    o.frequency.exponentialRampToValueAtTime(end, t + length * 0.79)
    envelope.gain.setValueAtTime(0, t)
    envelope.gain.linearRampToValueAtTime(volume, t + 0.004)
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + length)
    o.connect(envelope)
    envelope.connect(this.gain)
    o.start(t)
    o.stop(t + length + 0.01)
  }
  emit(e) {
    const side = e.id ? 0.37 : -0.37
    if (e.type === 'canvas') {
      this.duck(0.35, 0.145)
      this.play('2460', 0.93, 0.45, side)
      this.thump(102, 34, 0.49, 0.32)
      this.play('0236', 0.19, 0.84)
      return
    }
    if (e.type === 'box') this.play('0747', 0.26, 1.28, side, false, 0.014, 0.42)
    if (e.type === 'bell') this.play('1926', 0.44, 1, 0, false, 0, 1.84)
    if (e.type === 'step' && Math.random() < 0.22)
      this.play(
        Math.random() > 0.5 ? '3447' : '0938',
        0.071,
        1 + Math.random() * 0.28,
        side,
        false,
        0,
        0.32,
      )
    if (e.type === 'swing') {
      const jab = e.kind % 4 === 0
      this.play(
        '0747',
        jab ? 0.26 : 0.36,
        (jab ? 1.95 : 1.49) + Math.random() * 0.32,
        side,
        false,
        0.01,
        jab ? 0.18 : 0.27,
      )
    }
    if (e.type !== 'impact') return
    const style = e.kind % 4
    const level = Math.min(1.21, 0.55 + e.weight * 0.052)
    const variance = 0.96 + Math.random() * 0.08
    this.duck(e.blocked ? 0.55 : 0.22, e.blocked ? 0.057 : 0.107)
    if (e.blocked) {
      this.play('2465', level * 0.83, variance * 1.07, -side)
      this.thump(198, 79, 0.12 * level, 0.085)
      return
    }
    // Short sharp leather for jabs, a layered crack for rear straights
    // and hooks, and a lower, longer resonant body thud.
    const sample = e.body ? '2460' : ['2459', '2463', '2460', '2463'][style]
    const rate = e.body ? 0.71 : [1.21, 0.96, 0.85, 0.79][style]
    this.play(sample, level * 0.98, variance * rate, -side)
    this.play(
      '2468',
      level * (style === 0 ? 0.41 : 0.63),
      variance * (e.body ? 0.5 : style === 0 ? 0.92 : 0.63),
      -side,
    )
    const attack = e.body ? 112 : [213, 177, 151, 138][style]
    const length = e.body ? 0.215 : [0.098, 0.145, 0.178, 0.185][style]
    this.thump(attack * variance, e.body ? 43 : 58, (style === 0 ? 0.29 : 0.46) * level, length)
  }
  update(game, settings) {
    const t = this.ctx.currentTime
    this.gain.gain.setTargetAtTime(settings.muted ? 0 : settings.volume, t, 0.04)
    if (!this.hum) return
    const level = game?.energy || 0
    this.hum.setTargetAtTime(game ? 0.175 : 0.046, t, 0.24)
    const roar = game?.phase === 'count' ? 0.145 * Math.exp(-game.elapsed * 0.35) : 0.134 * level ** 1.32
    this.cheers.setTargetAtTime(roar, t, roar > this.cheers.value ? 0.152 : 0.49)
    this.air.setTargetAtTime(game ? game.f[game.player].fatigue ** 2 * 0.36 : 0, t, 0.34)
  }
}
