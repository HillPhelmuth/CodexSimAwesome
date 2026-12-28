import { cover, exitX } from './field.js'
import { randomStream } from './sim.js'

function ink(c, x, y, label, px, color = '#2a3935', align = 'left') {
  c.fillStyle = color
  c.font = 'bold ' + px + 'px monospace'
  c.textAlign = align
  c.fillText(label, x, y)
}
function plate(c, x, y, w, h, r, color) {
  c.fillStyle = color
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fill()
}
function line(c, pts, color, width = 1) {
  c.beginPath()
  for (const [x, y] of pts) c.lineTo(x, y)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function printMap() {
  const paper = document.createElement('canvas')
  paper.width = 1800
  paper.height = 1200
  const c = paper.getContext('2d'),
    rand = randomStream(974)
  c.scale(2, 2)
  c.fillStyle = '#d2cdb2'
  c.fillRect(0, 0, 900, 600)
  for (let i = 0; i < 63000; i++) {
    c.fillStyle = rand() < 0.5 ? '#453b280e' : '#fffbee14'
    c.fillRect(rand() * 900, rand() * 600, rand() * 2.6, rand() * 2)
  }
  c.save()
  c.beginPath()
  c.rect(28, 83, 844, 380)
  c.clip()
  for (let i = 0; i < 1900; i++) {
    const x = rand() * 910,
      y = rand() * 480
    if (y > 295 || Math.abs(x - 446) > 202) plate(c, x, y, 19 + rand() * 38, 14, 10, '#6775431c')
  }
  for (let i = -5; i < 36; i++) {
    const y = i * 15
    const pts = []
    for (let x = 0; x < 914; x += 6)
      pts.push([
        x,
        y +
          24 * Math.cos(x * 0.014 + y * 0.012) +
          6 * Math.sin(x * 0.024 + y * 0.051) +
          13 * Math.sin(x * 0.013),
      ])
    line(c, pts, i % 4 ? '#805d3b63' : '#805d3bc9', i % 4 ? 0.7 : 1.35)
  }
  for (let i = 0; i < 18; i++) {
    line(
      c,
      [
        [i * 54, 0],
        [i * 54, 500],
      ],
      '#32586155',
    )
    line(
      c,
      [
        [0, i * 54],
        [900, i * 54],
      ],
      '#32586155',
    )
  }
  for (let j = 0; j < 42; j++) {
    const x = 211 + rand() * 448,
      y = 94 + rand() * 39
    plate(c, x, y, 6 + rand() * 13, 7 + rand() * 9, 0, '#57584caa')
  }
  plate(c, 341, 137, 218, 22, 0, '#3b4740')
  ink(c, 450, 153, 'VALDEN STATION', 15, '#e4ddc9', 'center')
  for (let i = 0; i < 3; i++)
    ink(c, 310 + i * 140, 180, ['W. ARCADE', 'CLOCK', 'E. CAFÉ'][i], 13, '#453226', 'center')
  line(
    c,
    [
      [0, 182],
      [284, 201],
      [604, 201],
      [900, 180],
    ],
    '#43453d',
    4,
  )
  for (let x = 80; x < 840; x += 9)
    line(
      c,
      [
        [x, 196 - 0.073 * Math.max(0, Math.abs(x - 440) - 152)],
        [x, 206 - 0.073 * Math.max(0, Math.abs(x - 440) - 152)],
      ],
      '#43453d',
      1.5,
    )
  line(
    c,
    [
      [0, 309],
      [269, 295],
      [712, 304],
      [900, 295],
    ],
    '#3b4934',
    1,
  )
  ink(c, 450, 284, 'N O R T H   F A C E', 15, '#364d3e', 'center')
  for (const b of cover) {
    const x = 450 + b.x * 11,
      y = 379 - 8 * b.d
    if (b.type === 'pine') {
      for (let k = 0; k < 4; k++)
        line(
          c,
          [
            [x - 6, y + k * 3],
            [x, y - 9 + k * 3],
            [x + 6, y + k * 3],
          ],
          '#384831',
          3,
        )
    } else plate(c, x - b.r * 8, y - 3, b.r * 16, 8, 3, '#54564d')
  }
  line(
    c,
    [
      [83, 385],
      [310, 390],
      [594, 385],
      [841, 390],
    ],
    '#f4e8c7',
    10,
  )
  c.setLineDash([10, 5])
  line(
    c,
    [
      [83, 385],
      [310, 390],
      [594, 385],
      [841, 390],
    ],
    '#a3452b',
    2.2,
  )
  c.setLineDash([])
  for (const j of [-1, 1]) {
    const x = 450 + exitX * 11 * j
    c.beginPath()
    c.ellipse(x, 386, 24, 45, 0.16, 0, Math.PI * 2)
    c.lineWidth = 3
    c.strokeStyle = '#aa331e'
    c.stroke()
    plate(c, x - 44, 321, 88, 23, 2, '#863222')
    ink(c, x, 338, j < 0 ? 'WEST EXIT' : 'EAST EXIT', 14, '#fff2cb', 'center')
  }
  line(
    c,
    [
      [809, 146],
      [819, 107],
      [829, 146],
      [819, 138],
      [809, 146],
    ],
    '#273730',
    3,
  )
  ink(c, 819, 100, 'N', 15, '#283a32', 'center')
  c.restore()
  c.strokeStyle = '#464c41'
  c.lineWidth = 1.6
  c.strokeRect(28, 83, 844, 380)
  for (const x of [301, 604]) {
    const g = c.createLinearGradient(x - 13, 0, x + 17, 0)
    g.addColorStop(0, '#402d1700')
    g.addColorStop(0.4, '#523b2428')
    g.addColorStop(0.5, '#fff9e243')
    g.addColorStop(1, '#fff9e200')
    c.fillStyle = g
    c.fillRect(x - 13, 0, 32, 600)
  }
  ink(c, 29, 44, 'VALDEN   /   RIDGE 07', 26)
  ink(c, 30, 64, 'FIELD SKETCH    •    NOT TO SCALE', 12)
  return paper
}
let paper
export function fieldMap(c, s, w, h) {
  if (!paper) paper = printMap()
  c.save()
  const k = Math.min(w / 1000, h / 704)
  c.scale(k, k)
  c.rotate(-0.021)
  c.translate(-450, -300)
  c.shadowBlur = 25
  c.shadowColor = '#000'
  plate(c, -17, -18, 934, 643, 14, '#242a26')
  c.shadowBlur = 0
  c.drawImage(paper, 0, 0, 900, 600)
  const p = s.player
  const x = 450 + p.x * 11,
    y = 379 - 8 * p.d
  c.save()
  c.translate(x, y)
  c.rotate(s.x)
  line(
    c,
    [
      [-9, 11],
      [0, -14],
      [9, 11],
      [0, 6],
      [-9, 11],
    ],
    '#edebd6',
    6,
  )
  line(
    c,
    [
      [-9, 11],
      [0, -14],
      [9, 11],
      [0, 6],
      [-9, 11],
    ],
    '#005978',
    3,
  )
  c.restore()
  const exit = Math.round(exitX - Math.abs(p.x))
  ink(
    c,
    869,
    43,
    s.cleared
      ? 'EXTRACT  /  ' + Math.max(0, exit) + ' M ' + (p.x < 0 ? 'WEST' : 'EAST')
      : 'OBSERVE  /  ' + s.brief.sector.toUpperCase(),
    20,
    '#8c3620',
    'right',
  )
  ink(
    c,
    870,
    66,
    s.search.spotted
      ? 'PURSUIT'
      : s.alarm
        ? 'SEARCH IN PROGRESS'
        : 'FILE ' + String(s.seed).padStart(5, '0'),
    13,
    '#333b33',
    'right',
  )
  ink(
    c,
    28,
    494,
    s.cleared
      ? 'Reach either ridge exit on foot.'
      : s.brief.role + '   /   ' + s.brief.identifier.name + '   /   ' + s.brief.action.name,
    19,
  )
  ink(
    c,
    28,
    522,
    s.cleared ? 'A or D along the trail after facing the station.' : s.brief.action.detail,
    15,
  )
  ink(
    c,
    28,
    560,
    'MR–7   ' +
      s.kit.ammo.toUpperCase() +
      '    •    ' +
      s.weight +
      ' KG    •    ' +
      (s.player.support || s.player.stance).toUpperCase() +
      '    •    ' +
      (s.kit.drone ? Math.ceil(s.drone.battery) + ' S UAV' : 'NO UAV'),
    15,
  )
  ink(c, 872, 563, 'TAB   /   STOW', 14, '#8c3620', 'right')
  c.restore()
}
export function controller(c, s, w, h) {
  c.save()
  const u = s.drone,
    col = '#e3f2d7',
    k = Math.min(w / 945, h / 635)
  c.scale(k, k)
  const X = w / (2 * k),
    Y = h / (2 * k)
  c.strokeStyle = '#090e10'
  c.lineWidth = 47
  c.beginPath()
  c.roundRect(-X, -Y, X * 2, Y * 2, 51)
  c.stroke()
  c.strokeStyle = '#484841'
  c.lineWidth = 2
  c.beginPath()
  c.roundRect(-X + 21, -Y + 21, X * 2 - 42, Y * 2 - 42, 31)
  c.stroke()
  for (let j = -1; j <= 1; j += 2) {
    line(
      c,
      [
        [j * 18, -6],
        [j * 18, 6],
      ],
      '#152219',
      2.2,
    )
    line(
      c,
      [
        [j * 18, 0],
        [j * 51, 0],
      ],
      col,
      1.5,
    )
  }
  plate(c, -X + 44, -Y + 43, 300, 39, 3, '#101b19cb')
  ink(c, -X + 59, -Y + 18 + 51, '◉  LIVE    /    KESTREL  03', 17, col)
  plate(c, X - 251, -Y + 43, 205, 39, 3, '#101b19cb')
  ink(
    c,
    X - 62,
    -Y + 69,
    'BAT  ' + Math.ceil(u.battery) + 's   ' + u.zoom.toFixed(1) + '×',
    17,
    u.battery < 15 ? '#ffc561' : col,
    'right',
  )
  plate(c, -351, Y - 80, 702, 36, 4, '#121c1ccb')
  ink(
    c,
    0,
    Y - 56,
    'WASD FLY   Q/E ALT   SPACE ' +
      (u.bearing == null ? 'LOCK COURSE' : 'FREE COURSE') +
      '   WHEEL ZOOM   G RETURN',
    16,
    col,
    'center',
  )
  for (let j = -5; j <= 5; j++) {
    const x = j * 28,
      deg = (Math.round((u.yaw * 180) / Math.PI) + j * 5) % 360
    line(
      c,
      [
        [x, -Y + 45],
        [x, -Y + (j ? 51 : 60)],
      ],
      col,
      1.5,
    )
    if (j === 0) ink(c, x, -Y + 80, String((deg + 360) % 360).padStart(3, '0') + '°', 16, col, 'center')
  }
  c.restore()
}
