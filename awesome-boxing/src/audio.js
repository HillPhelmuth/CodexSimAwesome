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
    const limiter = this.ctx.createDynamicsCompressor()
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
    g.connect(this.gain)
    if (duration) {
      g.gain.setTargetAtTime(0, c.currentTime + duration * 0.72, 0.04)
      b.start(0, offset, duration)
    } else b.start()
    return g.gain
  }
  emit(e) {
    const side = e.id ? 0.37 : -0.37
    if (e.type === 'bell') this.play('1926', 0.44, 1, 0, false, 0, 1.84)
    if (e.type === 'step' && Math.random() < 0.4)
      this.play(
        Math.random() > 0.5 ? '3447' : '0938',
        0.12,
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
    if (e.type === 'phase' && e.phase === 'count') this.play('0236', 0.27, 0.73)
    if (e.type !== 'impact') return
    const jab = e.kind % 4 === 0
    const volume = Math.min(1.18, 0.31 + e.weight * 0.058)
    const hit = ['2468', '2460', '2465', '2463', '2459'][Math.floor(Math.random() * 5)]
    const pitch = e.blocked ? 0.82 : e.body ? 0.66 : jab ? 1.07 : 0.83
    this.play(hit, e.blocked ? 0.33 * volume : volume, pitch + Math.random() * 0.18, -side)
    if (e.blocked) return
    this.play('2468', volume * (jab ? 0.23 : 0.42), e.body ? 0.48 : jab ? 0.72 : 0.55, -side)
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      t = c.currentTime
    o.frequency.value = e.body ? 98 : jab ? 168 : 138
    o.frequency.exponentialRampToValueAtTime(38, t + 0.115)
    g.gain.value = (jab ? 0.24 : 0.39) * volume
    g.gain.exponentialRampToValueAtTime(0.0001, t + (jab ? 0.1 : 0.17))
    o.connect(g)
    g.connect(this.gain)
    o.start(t)
    o.stop(t + 0.18)
  }
  update(game, settings) {
    const t = this.ctx.currentTime
    this.gain.gain.setTargetAtTime(settings.muted ? 0 : settings.volume, t, 0.04)
    if (!this.hum) return
    const level = game?.energy || 0
    this.hum.setTargetAtTime(game ? 0.27 : 0.05, t, 0.24)
    this.cheers.setTargetAtTime(level * 0.57, t, 0.32)
    this.air.setTargetAtTime(game ? game.f[game.player].fatigue ** 2 * 0.36 : 0, t, 0.34)
  }
}
