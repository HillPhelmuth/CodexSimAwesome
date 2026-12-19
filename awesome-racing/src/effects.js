import { clamp, paints } from './race'
const { sin, cos, PI } = Math
function path(g, color, pts, width = 0) {
  g.beginPath()
  for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  if (width) {
    g.lineWidth = width
    g.strokeStyle = color
    g.stroke()
  } else {
    g.fillStyle = color
    g.fill()
  }
}
function dial(g, x, y, r, progress, main, sub, accent) {
  g.save()
  g.translate(x, y)
  g.textAlign = 'center'
  g.fillStyle = '#03070d'
  g.beginPath()
  g.arc(0, 0, r, 0, PI * 2)
  g.fill()
  const start = 0.77 * PI,
    total = 1.46 * PI
  for (let i = 0; i < 51; i++) {
    let a = start + (i * total) / 50,
      len = i % 5 ? 7 : 14
    path(
      g,
      i / 50 < progress ? (i >= 41 ? '#ff4e33' : accent) : '#374454',
      [cos(a) * (r - len), sin(a) * (r - len), cos(a) * r, sin(a) * r],
      i % 5 ? 2 : 4,
    )
  }
  g.fillStyle = 'white'
  g.font = 'italic 800 ' + r * 0.66 + 'px "Barlow Condensed"'
  g.fillText(main, 0, r * 0.2)
  g.fillStyle = accent
  g.font = '700 ' + r * 0.195 + 'px Barlow'
  g.fillText(sub, 0, r * 0.52)
  g.restore()
}
function cockpit(g, c, w, h, paint, bend) {
  g.save()
  const zoom = Math.min(w / 1280, h / 640)
  const top = h * 0.68
  const grad = g.createLinearGradient(0, top, 0, h)
  grad.addColorStop(0, '#363940')
  grad.addColorStop(0.14, '#121722')
  grad.addColorStop(0.65, '#05070c')
  grad.addColorStop(1, '#181e27')
  for (let side of [0, 1]) {
    g.save()
    if (side) {
      g.translate(w, 0)
      g.scale(-1, 1)
    }
    path(g, '#0b1019', [0, 0, w * 0.205, 0, 0, h * 0.715])
    path(g, '#242a31', [0, h * 0.39, w * 0.125, 0, w * 0.17, 0, 0, h * 0.63])
    path(g, '#495669', [0, h * 0.67, w * 0.185, 0], 2)
    g.restore()
  }
  path(g, '#080c13', [0, 0, w, 0, w, h * 0.09, w * 0.66, h * 0.039, w * 0.36, h * 0.039, 0, h * 0.089])
  const lift = c.bounce * 140
  path(g, paints[paint], [
    0,
    h,
    w * 0.077,
    top - 22 + lift,
    w * 0.26,
    top - 9,
    w * 0.4,
    top,
    w * 0.74,
    top - 9,
    w * 0.923,
    top - 22 + lift,
    w,
    h,
  ])
  path(g, grad, [
    0,
    h * 0.63,
    w * 0.16,
    top - 4,
    w * 0.58,
    top,
    w * 0.92,
    top - 9,
    w,
    h * 0.65,
    w,
    h,
    0,
    h,
  ])
  g.setLineDash([5, 4])
  path(g, '#8a8b92', [0, top + 26, w / 2, top + 42, w, top + 26], 1.5)
  g.setLineDash([])
  g.translate(w / 2 - c.roll * 80, h - 15 * zoom + lift)
  g.scale(zoom, zoom)
  const accent = ['#deff37', '#ff7142', '#ffaa35', '#23eddc'][c.id]
  path(g, '#12171e', [-312, 0, -230, -174, -168, -206, 168, -206, 232, -172, 312, 0])
  path(g, '#020409', [-272, 0, -213, -160, -163, -193, 163, -193, 213, -160, 272, 0])
  dial(g, 0, -100, 83, c.rpm / 9000, Math.round(c.v * 3.6), 'KM/H', accent)
  dial(g, -127, -93, 42, c.gear / 7, c.gear, 'GEAR', accent)
  dial(g, 127, -93, 47, c.rpm / 9000, Math.round(c.rpm / 100), '×100', accent)
  g.font = '700 14px Barlow'
  g.fillStyle = '#fff'
  g.fillText('TIRE  ' + Math.round(100 - c.wear * 100) + '%', 275, -63)
  g.fillStyle = c.damage > 0.45 ? '#ff663b' : accent
  g.fillText('DMG  ' + Math.round(100 * c.damage) + '%', 275, -39)
  g.translate(0, 25)
  g.rotate(c.steer * 0.73 + 0.09 * bend(c.s) * c.v)
  for (const [r, width, color] of [
    [211, 49, '#05070b'],
    [211, 39, '#191d22'],
    [202, 3, '#41424a'],
  ]) {
    g.strokeStyle = color
    g.lineWidth = width
    g.beginPath()
    g.arc(0, 0, r, 0, PI * 2)
    g.stroke()
  }
  path(g, accent, [-6, -233, 6, -233, 7, -191, -7, -191])
  for (let sign of [-1, 1]) {
    g.save()
    g.scale(sign, 1)
    path(g, '#10141d', [0, 0, 186, -42, 224, 5, 80, 65, 0, 48])
    path(g, '#777d84', [76, 12, 177, -22, 177, -13, 76, 23])
    // Driver's cuff, palm, thumb and knuckle padding
    path(g, '#090c11', [176, -9, 183, -83, 208, -109, 241, -85, 248, -37, 339, 56, 235, 103])
    path(g, '#2b3039', [186, -61, 209, -97, 231, -86, 239, -52, 217, -28, 201, -33])
    path(g, '#12161f', [195, -44, 169, -64, 155, -53, 155, -27, 195, 4])
    path(g, accent, [222, -22, 241, -55, 253, -39, 237, -7, 218, 0])
    path(g, '#7b7d87', [185, -56, 174, -43, 183, -18], 2)
    for (let k = 0; k < 4; k++)
      path(g, '#0e1117', [201 + k * 6, -87 + k * 4, 195 + k * 7, -67 + k * 4], 4)
    g.restore()
  }
  g.restore()
}
// Four animation cells share an atlas for rain mist and tire spray.
function mistSheet() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const g = c.getContext('2d')
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 24; i++) {
      let x = 64 + 128 * j + sin(i * 26 + j) * 29,
        y = 64 + cos(i * 3 + j) * 29
      let r = g.createRadialGradient(x, y, 0, x, y, 29)
      r.addColorStop(0, '#e2eefc71')
      r.addColorStop(1, '#c0d2ec00')
      g.fillStyle = r
      g.fillRect(x - 29, y - 29, 58, 58)
    }
  return c
}
export function overlays(host, { bend, tunnel }) {
  const canvas = document.createElement('canvas')
  host.append(canvas)
  canvas.style.pointerEvents = 'none'
  const g = canvas.getContext('2d'),
    mist = mistSheet()
  function draw(frame, ui, camera) {
    const { a, b, t, w } = frame
    const photo = ui.mode === 'photo',
      inside = ui.cam === 'cockpit' && !photo
    const width = host.clientWidth,
      height = host.clientHeight
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    g.clearRect(0, 0, width, height)
    if (ui.mode === 'garage') return
    const rain = tunnel(a.s) ? 0 : w.rain
    if (rain > 0) {
      g.strokeStyle = 'rgba(209,232,255,.37)'
      g.lineWidth = 1
      g.beginPath()
      for (let i = 0; i < rain * 385 * (photo ? 1 : ui.quality); i++) {
        const x = width * (0.5 + sin(i * 293.7) * 0.5),
          y = height * ((i * 0.18563 + t * (1.4 + cos(i) * 0.42) + 8) % 1)
        g.moveTo(x, y)
        g.lineTo(x + (x - width * 0.5) * a.v * 0.00035 - 3, y + 10 + a.v * 0.21)
      }
      g.stroke()
    }
    for (let c of [a, b]) {
      if (c === a && inside) continue
      const pos = camera.userData[c === a ? 'player' : 'enemy']
      if (!pos || pos.z > 1 || pos.z < 0) continue
      const x = ((pos.x + 1) * width) / 2,
        y = ((1 - pos.y) * height) / 2
      const scale = (height * 0.56) / Math.max(1, pos.distance)
      if (c.v > 10 && (w.wet > 0.05 || c.slip > 0.7) && !tunnel(c.s)) {
        g.globalAlpha = clamp(0.55 * w.wet + 0.36 * c.slip) * clamp(c.v / 33)
        for (let side of [-1, 1])
          g.drawImage(
            mist,
            (Math.floor(t * 12) % 4) * 128,
            0,
            128,
            128,
            x + scale * (side * 1.36 - 1.86),
            y - 1.05 * scale,
            3.8 * scale,
            2 * scale,
          )
        g.globalAlpha = 1
      }
      if (t - c.spark < 0.55) {
        g.strokeStyle = '#ffd67d'
        g.lineWidth = 2
        g.beginPath()
        for (let i = 0; i < 32; i++) {
          const k = t - c.spark,
            j = k * (0.3 + sin(i) * 0.22),
            sx = x + c.impact * scale * (1 + j * 6),
            sy = y + scale * (j * 4 - 2.3 * k + 4 * k * k)
          g.moveTo(sx, sy)
          g.lineTo(sx + scale * 0.16 * c.impact, sy + scale * (0.08 + 0.12 * cos(i)))
        }
        g.stroke()
      }
    }
    if (inside) {
      if (rain > 0.05)
        for (let i = 0; i < 175 * rain; i++) {
          const x = (0.5 + sin(i * 28) * 0.49) * width,
            y = height * ((i * 0.2723 + t * 0.073 + sin(i) * 0.04) % 1)
          g.strokeStyle = '#d0e7ff9f'
          g.beginPath()
          g.arc(x, y, 1.2 + sin(i) * 0.84, 0.5, 3)
          g.stroke()
          if (i % 4 === 0) path(g, '#adc6e860', [x, y, x - (x - width * 0.5) * 0.024, y + 15], 1)
        }
      for (const hit of a.hits)
        if (hit.strength > 6) {
          const x = width * (0.5 + hit.side * 0.32),
            y = height * (0.24 + hit.z * 0.054)
          for (let i = 0; i < 8; i++)
            path(
              g,
              '#e3eef68f',
              [
                x,
                y,
                x + cos(i) * 21,
                y + sin(i) * 20,
                x + cos(i + 0.22) * 35,
                y + sin(i + 0.22) * 35,
                x + cos(i) * 64,
                y + sin(i) * 67,
              ],
              1.25,
            )
        }
      cockpit(g, a, width, height, ui.prefs.paint, bend)
    }
    if (ui.mode === 'race' && t > 0) {
      const k = bend(a.s + Math.max(42, a.v * 1.72))
      if (Math.abs(k) > 0.008 && a.v > Math.sqrt(21 / Math.abs(k)) * (1 - w.wet * 0.11)) {
        g.textAlign = 'center'
        g.font = 'italic 800 23px "Barlow Condensed"'
        g.fillStyle = '#160c0bd9'
        g.fillRect(width / 2 - 75, height * 0.115, 150, 36)
        g.fillStyle = '#ffb144'
        g.fillText(k > 0 ? 'BRAKE   ››' : '‹‹   BRAKE', width / 2, height * 0.115 + 26)
      }
    }
  }
  return {
    draw,
    canvas,
    dispose() {
      canvas.remove()
    },
  }
}
