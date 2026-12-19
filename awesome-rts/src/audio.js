let ac,
  master,
  music,
  timer,
  beat = 0
export function audio(vol) {
  if (!ac) {
    ac = new AudioContext()
    master = ac.createGain()
    music = ac.createGain()
    master.connect(ac.destination)
    music.connect(ac.destination)
  }
  master.gain.value = vol.sound / 100
  music.gain.value = vol.music / 100
  ac.resume()
  function note(hz, duration, amplitude, output, shape = 'sine', end = hz) {
    const src = ac.createOscillator(),
      a = ac.createGain(),
      t = ac.currentTime
    src.type = shape
    src.frequency.setValueAtTime(hz, t)
    src.frequency.exponentialRampToValueAtTime(end, t + duration)
    a.gain.setValueAtTime(0.00001, t)
    a.gain.exponentialRampToValueAtTime(amplitude, t + duration * 0.08)
    a.gain.exponentialRampToValueAtTime(0.00001, t + duration)
    src.connect(a)
    a.connect(output)
    src.start()
    src.stop(t + duration)
  }
  if (!timer)
    timer = setInterval(() => {
      if (document.hidden) return
      const tone = [146.83, 130.81, 98, 110][Math.floor(beat / 8) % 4]
      if (beat % 4 === 0) note(tone / 2, 5, 0.085, music, 'triangle')
      if (beat % 3 !== 2) note(tone * [2, 3, 4, 3, 2, 1.5, 2, 3][beat % 8], 2.6, 0.034, music)
      beat++
    }, 660)
  return (kind) => {
    if (kind === 'heal') {
      note(620, 0.28, 0.027, master, 'sine', 930)
      note(930, 0.35, 0.013, master, 'sine', 1240)
    } else if (kind === 'heavy') {
      note(160, 0.57, 0.22, master, 'triangle', 30)
      note(64, 0.65, 0.14, master, 'sine', 35)
      note(740, 0.14, 0.026, master, 'sawtooth', 48)
    } else if (kind === 'clash') {
      note(103, 0.29, 0.14, master, 'triangle', 27)
      note(870, 0.2, 0.024, master, 'square', 59)
    } else if (kind === 'power') {
      for (const n of [220, 330, 440, 550]) note(n, 1.45, 0.043, master)
    } else if (kind === 'build') note(145, 0.18, 0.12, master, 'triangle', 60)
    else
      note(kind === 'select' ? 530 : 360, 0.185, 0.052, master, 'triangle', kind === 'order' ? 650 : 240)
  }
}
