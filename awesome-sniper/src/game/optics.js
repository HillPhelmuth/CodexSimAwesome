import { controller, fieldMap } from './instruments.js'
import { optic, graduation, zoomOf, tau, unitStep, clamp } from './sim'
const black = '#101413'
function disc(c, x, y, r, fill) {
  c.fillStyle = fill
  c.beginPath()
  c.arc(x, y, r, 0, tau)
  c.fill()
}
function frame(c, x, y, w, h, r, fill) {
  c.fillStyle = fill
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function gradient(c, x, y, X, Y, colors) {
  const g = c.createLinearGradient(x, y, X, Y)
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
  return g
}
function line(c, x, y, X, Y, color, width = 1) {
  c.lineWidth = width
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(X, Y)
  c.stroke()
}
function print(c, label, x, y, px, color = '#dad9ca') {
  c.fillStyle = color
  c.font = 'bold ' + px + 'px monospace'
  c.textAlign = 'center'
  c.fillText(label, x, y)
}
const ridges = ['#060708', '#353a39', '#79796f', '#393e3e', '#232829', '#121719', '#080a0b']
function turret(c, offset, position, unit) {
  c.save()
  c.translate(0, -offset)
  frame(c, -95, -51, 190, 81, 12, gradient(c, -95, 0, 95, 0, ridges))
  frame(
    c,
    -90,
    -31,
    180,
    44,
    3,
    gradient(c, -90, 0, 90, 0, ['#0a0b0a', '#222522', '#2e3432', '#181c1b', '#090a0b']),
  )
  for (let i = -22; i <= 22; i++) {
    const x = Math.sin(i * 0.065) * 88
    line(c, x, -31, x, -31 + ((i + position) % 5 === 0 ? 15 : 7), '#d3d2c6', 1.1)
    if ((i + position) % 5 === 0 && Math.abs(i) < 13)
      print(c, ((i + position) * unitStep(unit)).toFixed(unit === 'MIL' ? 1 : 2), x, -6, 10)
  }
  line(c, 0, 0, 0, 10, '#f1b25e', 2)
  for (let k = -92; k <= 92; k += 4) line(c, k, -49, k, -33, '#000a', 1.9)
  c.restore()
}
function level(c, angle) {
  c.save()
  c.translate(-231, 259)
  c.rotate(0.015)

  c.shadowColor = '#000c'
  c.shadowBlur = 12
  c.shadowOffsetY = 6
  frame(c, -79, -23, 158, 46, 8, '#030605')
  c.shadowBlur = 0
  c.shadowOffsetY = 0
  frame(
    c,
    -78,
    -22,
    156,
    42,
    7,
    gradient(c, 0, -23, 0, 22, [
      '#82817a',
      '#474844',
      '#242826',
      '#171c1d',
      '#0f1110',
      '#383b38',
      '#0a0c0c',
    ]),
  )
  frame(c, -59, -14, 118, 28, 7, '#050705')
  frame(
    c,
    -55,
    -11,
    110,
    22,
    6,
    gradient(c, 0, -11, 0, 11, ['#333a0e', '#7d9323', '#c2d05d', '#97b438', '#647822', '#383b0c']),
  )
  for (const j of [-1, 1]) {
    const k = 67 * j
    disc(c, k, 0, 6.2, '#07090a')
    disc(c, k, 0, 5.2, gradient(c, k - 3, -4, k + 3, 4, ['#9a9b8d', '#222423', '#565653']))
    disc(c, k, 0, 3.2, '#121718')
    line(c, k - 2, -1, k + 2, 1, '#030305', 1.6)
    line(c, 51 * j, -11, 51 * j, 10, '#23271066', 4)
    line(c, 16 * j, -11, 16 * j, 11, '#111305', 1.8)
    line(c, 19 * j, -11, 19 * j, 11, '#11130599', 0.8)
  }
  const x = clamp(angle * 540, -38, 38)
  frame(c, x - 12, -9, 24, 18, 9, '#43501f')
  frame(c, x - 11, -8, 22, 15, 9, gradient(c, 0, -8, 0, 7, ['#718036', '#d9eb87', '#f0ffa6', '#abba52']))
  line(c, -49, -5, 49, -5, '#fcffdf70', 1.8)
  line(c, -43, 6, 41, 6, '#fcffdf29', 0.8)
  line(c, x - 6, -4, x + 4, -4, '#fffafaac', 1.6)
  c.restore()
}
const eyepiece = new Image()
eyepiece.src = './art/bezel.png'
function bezel(s) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1600
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  c.translate(400, 400)
  const spot = s.tool === 'spot'
  if (!spot) {
    turret(c, 354, s.up, s.unit)
    c.save()
    c.rotate(Math.PI / 2)
    turret(c, 354, s.right, s.unit)
    c.restore()
  }

  disc(c, 0, 0, 359, '#060808')
  if (eyepiece.naturalWidth) {
    // Register the machined inner lip and the outside grip independently.
    for (const [radius, scale] of [
      [358, 361],
      [335, 385],
      [305, 423],
    ]) {
      c.save()
      c.beginPath()
      c.arc(0, 0, radius, 0, tau)
      c.clip()
      c.drawImage(eyepiece, -scale, -scale, scale * 2, scale * 2)
      c.restore()
    }
    for (const angle of [0, Math.PI]) {
      c.save()
      c.rotate(angle)
      c.beginPath()
      c.arc(0, 0, 320, -2.27, -0.871)
      c.strokeStyle = '#080a0bac'
      c.lineWidth = 19
      c.stroke()
      c.restore()
    }
  }
  for (let j = 0; j < 2; j++) {
    const text = j
      ? spot
        ? 'OBSERVATION    •    ED  80'
        : 'W  ' +
          (s.right * unitStep(s.unit)).toFixed(2) +
          '     /     E  ' +
          (s.up * unitStep(s.unit)).toFixed(2) +
          '   ' +
          s.unit
      : (s.shade ? 'SHADE   •   ' : '') +
        (spot ? 'FELD' : 'MR–7') +
        '     /     ' +
        zoomOf(s) +
        '×     •     ' +
        (spot ? 'ED 80' : 'FFP   56')
    for (let i = 0; i < text.length; i++) {
      c.save()
      c.rotate((i - (text.length - 1) / 2) * 0.026 * (j ? -1 : 1))
      print(c, text[i], 0, j ? 324 : -316, 12, '#d1cdbe')
      c.restore()
    }
  }
  if (s.player.support) {
    c.save()
    c.rotate(-Math.PI * 0.5)
    frame(c, -55, 311, 110, 18, 3, '#131a19')
    print(c, s.player.support.toUpperCase(), 0, 324, 11, '#ffcf86')
    c.restore()
  }
  c.globalCompositeOperation = 'destination-out'
  disc(c, 0, 0, 300, 'black')
  return canvas
}
function reticle(c, s, r) {
  c.save()
  c.scale(r / 300, r / 300)
  c.rotate(-s.cant)
  const spot = s.tool === 'spot',
    { units: step, pixels: mil } = graduation(s, 600)
  c.beginPath()
  c.arc(0, 0, 299, 0, tau)
  c.clip()
  if (spot) {
    for (const j of [-1, 1]) {
      line(c, j * 12, 0, j * 56, 0, '#161817', 1.5)
      line(c, j * 12, -5, j * 12, 5, '#161817', 1.5)
    }
    const gap = mil * 0.5,
      count = Math.floor(133 / gap)
    line(c, -count * gap, 132, count * gap, 132, '#151716')
    for (let i = -count; i <= count; i++) {
      const x = i * gap
      line(c, x, 132, x, 132 - (i % 2 ? 5 : 11), black)
      if (i % 4 === 0) print(c, Math.abs((i * step) / 2), x, 148, 10, black)
    }
    print(c, s.unit, 0, 168, 11, black)
  } else {
    for (let i = 0; i < 4; i++) {
      c.save()
      c.rotate((i * Math.PI) / 2)
      line(c, 4, 0, 300, 0, black, 1.02)
      if (i !== 3) line(c, 210, 0, 300, 0, black, 3.7)
      for (let j = 1; j * mil * 0.5 < 212; j++) {
        const x = j * mil * 0.5,
          h = j % 2 ? 2.8 : j % 4 ? 5 : 8
        line(c, x, -h, x, h, black, 1)
        if (j % 4 === 0 && i === 0) print(c, (j * step) / 2, x, 20, 10, black)
      }
      c.restore()
    }
    for (let y = 2; y * mil < 214; y += 2) {
      print(c, y * step, -y * mil * 0.5 - 18, y * mil + 3, 10, black)
      for (let x = -y; x <= y; x++) if (x) disc(c, x * mil * 0.5, y * mil, x % 2 ? 0.71 : 1.17, black)
    }
    disc(c, 0, 0, 2.2, '#5c210c')
    disc(c, 0, 0, 1.45, '#ff672c')
  }
  c.restore()
  if (!spot) {
    c.save()
    c.scale(r / 300, r / 300)
    level(c, s.cant)
    c.restore()
  }
}
export function overlay(canvas, s) {
  const c = canvas.getContext('2d')
  let key = '',
    ring
  return (w, h, size, quality) => {
    const scale = Math.min(1, 1920 / w)
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
    }
    c.setTransform(scale, 0, 0, scale, (w / 2) * scale, (h / 2) * scale)
    c.clearRect(-w / 2, -h / 2, w, h)
    const scope = optic(s.tool),
      r = size / 2
    const shade = c.createRadialGradient(
      0,
      0,
      scope ? r * 0.8 : h * 0.26,
      0,
      0,
      scope ? r * 1.94 : Math.hypot(w, h) * 0.56,
    )
    shade.addColorStop(0, '#0000')
    shade.addColorStop(0.54, scope ? '#080b0f95' : '#04111911')
    shade.addColorStop(1, scope ? '#03070aed' : '#061114b0')
    c.fillStyle = shade
    c.fillRect(-w / 2, -h / 2, w, h)
    const rain = s.weather.wet
    if (rain > 0.08) {
      c.beginPath()
      c.lineWidth = 0.92
      c.strokeStyle = 'rgba(225,237,243,' + rain * 0.36 + ')'
      for (let i = 1; i < rain * 380 * quality; i++) {
        const x = (((i * 0.7549 + s.t * 0.067 * s.weather.winds[0] + 100) % 1) - 0.5) * w,
          y = (((i * 0.13861 + s.t * (1.31 + (i % 7) * 0.08)) % 1) - 0.5) * h
        if (scope && Math.hypot(x, y) < r) continue
        c.moveTo(x, y)
        c.lineTo(x + s.weather.winds[0] * 0.86, y + 8 + (i % 10))
      }
      c.stroke()
    }
    if (s.player.flash > 0) {
      const shade = c.createRadialGradient(0, 0, h * 0.16, 0, 0, w * 0.52)
      shade.addColorStop(0, '#76161200')
      shade.addColorStop(1, 'rgba(130,29,13,' + s.player.flash + ')')
      c.fillStyle = shade
      c.fillRect(-w / 2, -h / 2, w, h)
    }
    if (s.tool === 'drone') controller(c, s, w, h)
    if (s.tool === 'map') fieldMap(c, s, w, h)
    if (s.tool === 'meter') {
      line(c, -8, 0, 8, 0, '#eb6f37', 2)
      line(c, 0, -8, 0, 8, '#eb6f37', 2)
    }
    if (scope) {
      c.save()
      c.rotate(-s.cant)
      c.fillStyle = 'rgba(0,0,0,' + s.transition * s.transition * 0.75 + ')'
      c.fillRect(-w, -h, w * 2, h * 2)
      c.restore()
      const id = [
        s.player.support,
        eyepiece.naturalWidth,
        s.tool,
        s.up,
        s.right,
        s.unit,
        s.shade,
        zoomOf(s),
      ].join()
      if (key !== id) {
        ring = bezel(s)
        key = id
      }
      c.save()
      c.rotate(-s.cant)
      c.drawImage(ring, (-r * 4) / 3, (-r * 4) / 3, (r * 8) / 3, (r * 8) / 3)
      c.restore()
      reticle(c, s, r)
      if (s.glint > 0.4) {
        const gx = -r * 0.62,
          gy = -r * 0.57,
          g = c.createRadialGradient(gx, gy, 0, gx, gy, r * 0.34)
        g.addColorStop(0, 'rgba(255,246,195,' + s.glint * 0.92 + ')')
        g.addColorStop(0.07, '#ffc37083')
        g.addColorStop(1, '#ff9c4600')
        disc(c, gx, gy, r * 0.34, g)
      }
    }
  }
}
