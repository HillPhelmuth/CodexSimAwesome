import { weapons, formatTime } from './game.js'
import { TILE, shades, at } from './maps.js'

const white = '#fff0d6',
  red = '#ff5238',
  blue = '#5dbffc',
  gold = '#ffcd6a'
const rad = Math.PI * 2
function text(c, str, x, y, size, fill = white, align = 'left', small = false) {
  c.font = small ? '700 ' + size + 'px Rajdhani' : '600 ' + size + 'px Teko'
  c.textAlign = align
  c.fillStyle = fill
  c.fillText(str.toUpperCase(), x, y)
}
function line(c, x, y, u, v, color, width = 2) {
  c.lineWidth = width
  c.strokeStyle = color
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(u, v)
  c.stroke()
}
function ring(c, x, y, r, color, fraction = 1) {
  c.lineWidth = 2
  c.strokeStyle = color
  c.beginPath()
  c.arc(x, y, r, -rad / 4, rad * (fraction - 0.25))
  c.stroke()
}
function bar(c, x, y, width, ratio, color) {
  c.fillStyle = '#181419dd'
  c.fillRect(x, y, width, 7)
  c.fillStyle = color
  c.fillRect(x, y, width * ratio, 7)
  for (let i = 1; i < 10; i++) line(c, x + (i * width) / 10, y, x + (i * width) / 10, y + 7, '#21161a')
}
function automap(c, g, w, h) {
  const { map, s, p } = g
  c.fillStyle = '#0e0e13f2'
  c.fillRect(0, 0, w, h)
  text(c, map.name, w / 2, 57, 40, white, 'center')
  const tiles = [...map.tiles.values()]
  const bounds = (axis) => [Math.min(...tiles.map((t) => t[axis])), Math.max(...tiles.map((t) => t[axis]))]
  const [l, r] = bounds('x'),
    [u, v] = bounds('z')
  const unit = Math.min((w - 86) / (r - l + TILE), (h - 178) / (v - u + TILE))
  const x = (t) => w / 2 + (t.x - (l + r) / 2) * unit,
    y = (t) => h / 2 + (t.z - (u + v) / 2) * unit
  const size = TILE * unit
  for (const t of tiles) {
    if ((t.secret === 1 && !s.broken) || t.secret === 2 || (t.crack && !s.broken) || t.pillar) continue
    c.fillStyle = g.blocked(t)
      ? red
      : t.hot
        ? '#ae4c23'
        : t.pad
          ? '#52e4ec'
          : s.rooms[t.room]?.cleared
            ? '#66514a'
            : '#38363c'
    c.fillRect(x(t) - size / 2, y(t) - size / 2, size + 0.34, size + 0.34)
  }
  for (const room of map.rooms) {
    const k = shades[room.role]
    text(c, room.name, x(room), y(room) - 8, 15, k || white, 'center', true)
    const item = s.loot.find((l) => l.type === 'key' && l.room === room.id)
    if (item) ring(c, x(item), y(item) + 6, 6, k)
  }
  if (!s.open) text(c, 'Gate', x(map.gate) + 16, y(map.gate) + 5, 16, red, 'left', true)
  for (const e of s.enemies) {
    c.fillStyle = red
    c.fillRect(x(e) - 3, y(e) - 3, 6, 6)
  }
  c.save()
  c.translate(x(p), y(p))
  c.rotate(p.yaw)
  c.fillStyle = '#ffffce'
  c.beginPath()
  c.moveTo(0, -13)
  c.lineTo(-8, 9)
  c.lineTo(0, 5)
  c.lineTo(8, 9)
  c.fill()
  c.restore()
  text(
    c,
    'Kills  ' + s.kills + '      /      Secrets  ' + s.found + ' of 2      /      ' + formatTime(s.time),
    w / 2,
    h - 48,
    23,
    gold,
    'center',
    true,
  )
  text(c, 'Release TAB to return', w / 2, h - 20, 16, white, 'center', true)
}
function status(c, game, w, h) {
  const { p, s, map } = game
  const x = w / 2,
    y = h / 2
  const shadow = c.createLinearGradient(0, 0, 0, h)
  shadow.addColorStop(0, '#080407a6')
  shadow.addColorStop(0.16, '#08040700')
  shadow.addColorStop(0.77, '#08040700')
  shadow.addColorStop(1, '#080407ba')
  c.fillStyle = shadow
  c.fillRect(0, 0, w, h)
  if (p.hurt) {
    const hurt = c.createRadialGradient(x, y, h * 0.22, x, y, w * 0.57)
    hurt.addColorStop(0, '#f4000000')
    hurt.addColorStop(1, 'rgba(255,0,0,' + p.hurt * 2 + ')')
    c.fillStyle = hurt
    c.fillRect(0, 0, w, h)
    c.save()
    c.translate(x, y)
    c.rotate(p.angle - p.yaw)
    line(c, -17, -71, 0, -79, red, 5)
    line(c, 17, -71, 0, -79, red, 5)
    c.restore()
  }
  c.shadowColor = '#050408'
  c.shadowBlur = 5
  c.shadowOffsetY = 2
  const aim = game.grappleTarget(),
    color = p.hit ? red : aim ? gold : white
  for (let i = 0; i < 4; i++) {
    const a = (i * rad) / 4 + (p.hit ? rad / 8 : 0),
      r = 6 + p.flash * 65
    line(
      c,
      x + Math.cos(a) * r,
      y + Math.sin(a) * r,
      x + Math.cos(a) * (r + 7),
      y + Math.sin(a) * (r + 7),
      color,
      2.5,
    )
  }
  c.fillStyle = color
  c.fillRect(x - 1.6, y - 1.6, 3.2, 3.2)
  if (p.charge || aim) ring(c, x, y, 19, gold, p.charge ? p.charge / 0.55 : 1)
  if (aim && !p.hook) text(c, 'E', x, y + 41, 17, gold, 'center', true)
  if (s.prompt) text(c, s.prompt, x, y + 79, 23, white, 'center', true)
  if (s.time < s.until) text(c, s.message, x, h - 128, 21, gold, 'center', true)
  const room = map.rooms[at(map, p.x, p.z)?.room]
  const { target, text: objective, color: tint } = game.objective()
  text(c, '0' + (s.index + 1) + '   /   ' + (room?.name || map.name), 32, 39, 25, white)
  text(c, objective, 32, 62, 17, tint, 'left', true)
  const delta = Math.atan2(target.x - p.x, p.z - target.z) - p.yaw
  const ux = x + Math.max(-1, Math.min(1, Math.atan2(Math.sin(delta), Math.cos(delta)) / 0.93)) * w * 0.27
  c.save()
  c.translate(ux, 36)
  c.rotate(delta)
  line(c, -7, 5, 0, -6, tint, 3)
  line(c, 0, -6, 7, 5, tint, 3)
  c.restore()
  text(c, Math.round(Math.hypot(target.x - p.x, target.z - p.z)) + ' m', ux, 64, 15, white, 'center', true)
  text(c, '[ TAB ]   Map', w - 32, 37, 17, white, 'right', true)
  map.keys.forEach((k, i) => {
    const cx = w - 41 - i * 34
    ring(c, cx, 59, 9, shades[k])
    if (s.keys.includes(k)) {
      c.fillStyle = shades[k]
      c.fillRect(cx - 5, 54, 10, 10)
    }
  })
  const boss = s.enemies.find((e) => e.kind === 'c')
  if (boss) {
    text(c, 'The Grand Cantor', x, 94, 26, white, 'center')
    bar(c, x - 177, 101, 354, boss.hp / boss.max, boss.protected ? blue : red)
  }
  line(c, 34, h - 65, 58, h - 65, red, 9)
  line(c, 46, h - 77, 46, h - 53, red, 9)
  text(c, String(p.hp), 70, h - 44, 62, p.hp < 30 ? red : white)
  const offset = 173
  line(c, offset, h - 77, offset + 19, h - 77, blue, 4)
  for (const d of [0, 19]) {
    line(c, offset + d, h - 77, offset + d, h - 64, blue, 4)
    line(c, offset + d, h - 64, offset + 9, h - 55, blue, 4)
  }
  text(c, String(p.armor), offset + 30, h - 48, 41, blue)
  bar(c, 32, h - 37, 123, p.hp / p.maxHp, red)
  bar(c, offset, h - 37, 98, p.armor / p.maxArmor, blue)
  const weapon = weapons[p.weapon]
  text(c, weapon.name, w - 32, h - 86, 25, weapon.color, 'right')
  text(c, p.weapon ? String(p.ammo[p.weapon]) : '∞', w - 30, h - 33, 61, white, 'right')
  const slots = p.owned.filter(Boolean).length
  let slot = 0
  for (let i = 0; i < 5; i++)
    if (p.owned[i]) {
      const sx = w - 116 - (slots - slot++) * 27
      text(c, String(i + 1), sx, h - 41, 19, i === p.weapon ? gold : white, 'center', true)
      line(c, sx - 9, h - 34, sx + 9, h - 34, i === p.weapon ? gold : '#82736c', 3)
    }
  for (const [d, label, val] of [
    [-1, 'SHIFT   DASH', p.dash / 0.72],
    [1, 'E   HOOK', p.hook / 0.95],
  ]) {
    const cx = x + d * 63
    text(c, label, cx, h - 38, 15, val ? '#b7a69a' : white, 'center', true)
    line(c, cx - 48, h - 29, cx + 48 - 96 * val, h - 29, val ? gold : white, 3)
  }
  c.shadowBlur = 0
  c.shadowOffsetY = 0
}

export function hud(canvas, game, showMap) {
  const width = window.innerWidth,
    height = window.innerHeight
  const dpr = Math.min(devicePixelRatio, 1.5),
    factor = Math.min(height / 760, width / 1000)
  if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
    canvas.width = Math.round(width * dpr)
    canvas.height = Math.round(height * dpr)
  }
  const c = canvas.getContext('2d'),
    w = width / factor,
    h = height / factor
  c.setTransform(factor * dpr, 0, 0, factor * dpr, 0, 0)
  c.clearRect(0, 0, w, h)
  if (showMap) automap(c, game, w, h)
  else status(c, game, w, h)
}
