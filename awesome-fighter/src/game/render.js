import { fighters, getMove, inputName } from './data.js'
import { hitbox, hurtbox, shotBox, active } from './engine.js'
const floor = 302
const imgs = {}
export function preload() {
  return Promise.all(
    ['faces', 'stages', 'fighter0', 'fighter1', 'fighter2', 'fighter3'].map((name) => {
      const im = imgs[name] || new Image()
      if (!imgs[name]) im.src = '/' + name + '.png'
      imgs[name] = im
      return im.decode()
    }),
  )
}
function tile(ctx, image, index, x, y, w, h) {
  const sw = image.width / 2,
    sh = image.height / 2
  ctx.drawImage(image, (index % 2) * sw + 2, Math.floor(index / 2) * sh + 2, sw - 4, sh - 4, x, y, w, h)
}
const palettes = new Map()
// The atlases use one full-body drawing per key pose. Anchor feet on the same baseline.
function sprite(id, pose, alt) {
  const key = [id, pose, alt].join('.')
  if (palettes.has(key)) return palettes.get(key)
  const c = document.createElement('canvas'),
    ctx = c.getContext('2d')
  const image = imgs['fighter' + id],
    size = image.width / 4
  c.width = 160
  c.height = 160
  const x = (pose % 4) * size,
    y = Math.floor(pose / 4) * size
  ctx.imageSmoothingQuality = 'high'
  if (alt) ctx.filter = 'hue-rotate(135deg)'
  ctx.drawImage(image, x + 2, y + 2, size - 4, size - 4, 0, 0, 160, 160)
  const pixels = ctx.getImageData(0, 0, 160, 160).data
  let bottom = 0
  for (let i = 0; i < 160; i++) {
    let count = 0
    for (let j = 0; j < 160; j++) if (pixels[4 * (i * 160 + j) + 3] > 170) count++
    if (count > 9) bottom = i
  }
  const result = { c, bottom }
  palettes.set(key, result)
  return result
}
function poseIndex(p, g) {
  if (g.phase === 'ko' && g.wait > 105 && p.i !== g.winner) return 13
  if (g.phase === 'ko' || g.phase === 'done') return g.winner === p.i ? 15 : 14
  const m = getMove(p)
  if (m) {
    if (p.age < m.start) return m.pose === 9 ? 8 : p.y ? 10 : 4
    if (active(p, m) || p.age < m.start + m.active + 4) return m.pose
    return p.y ? 10 : m.pose === 9 ? 8 : 1
  }
  switch (p.action) {
    case 'block':
    case 'parry':
      return 12
    case 'crouch':
      return 8
    case 'hit':
    case 'fall':
      return 13
    case 'jump':
      return 10
    case 'downed':
      return 14
    case 'walk':
      return [2, 0, 3, 0][Math.floor(p.age / 6) % 4]
    default:
      return p.stance ? 1 : 0
  }
}
function drawPlayer(ctx, p, g) {
  const f = fighters[p.id],
    pose = poseIndex(p, g)
  const same = g.ids[0] === g.ids[1] && g.palettes[0] === g.palettes[1]
  const alt = Boolean(g.palettes[p.i]) !== (p.i === 1 && same)
  const { c, bottom } = sprite(p.id, pose, alt)
  const w = Math.round(f.height * 1.065),
    anchor = { 5: 0.4, 6: 0.28, 9: 0.27, 11: 0.32, 13: 0.59 }[pose] || 0.5
  const bob = p.action === 'idle' && pose === 0 ? [0, 1, 2, 3, 2, 1][Math.floor(g.frame / 6) % 6] : 0
  const y = floor - p.y + bob
  ctx.save()
  ctx.translate(Math.round(p.x), Math.round(y))
  ctx.scale(p.face, 1)
  const draw = (dx = 0) =>
    ctx.drawImage(c, Math.round(-w * anchor + dx), -Math.round((bottom * w) / 160), w, w)
  if (p.action === 'super') {
    for (let i = 0; i < 14; i++) {
      const a = (i + g.frame * 0.07) * 2.4
      const len = (i * 17 + g.frame * 4) % 80
      rect(ctx, Math.cos(a) * len, -65 + Math.sin(a) * len, 3, 6, i % 2 ? '#fffad5' : f.color)
    }
  }
  if (getMove(p)?.drive || (p.action === 'parry' && p.age < 4)) {
    ctx.globalAlpha = 0.2
    draw(-26)
    ctx.globalAlpha = 0.38
    draw(-13)
    ctx.globalAlpha = 1
  }
  if (p.immune) ctx.globalAlpha = 0.72
  draw()
  const move = getMove(p)
  if (active(p) && !move.grab && move.reach > 0) {
    ctx.save()
    ctx.globalAlpha = 0.83
    if (move.ultimate) {
      const length = move.reach
      for (let i = 0; i < 17; i++) {
        const dy = (g.frame * 5 + i * 37) % 108
        rect(
          ctx,
          26,
          -133 + dy,
          length * (0.4 + ((i * 7) % 13) / 25),
          (i % 4) + 1,
          i % 3 ? f.color : '#fff',
        )
      }
    }
    if (move.pose === 6 || move.pose === 7 || move.pose === 9 || move.pose === 11) {
      const r = Math.min(105, move.reach),
        angle = move.pose === 7 ? -1.35 : move.pose === 9 ? 0.6 : move.pose === 11 ? 0.38 : -0.32
      for (const [offset, col] of [
        [0, f.color],
        [-4, '#fffad9'],
      ]) {
        ctx.beginPath()
        ctx.arc(0, -65, r + offset, angle - 0.08, angle + 1.04)
        ctx.quadraticCurveTo(r * 0.9, -20, r * Math.cos(angle), -65 + r * Math.sin(angle))
        ctx.fillStyle = col
        ctx.fill()
      }
    } else if (move.pose === 5 && p.id !== 2) {
      for (let i = 0; i < 5; i++)
        rect(ctx, 33 + i * 3, -102 + i * 5, 30 - i * 3, 1, i % 2 ? '#fffbd8' : f.color)
    }
    ctx.restore()
  }
  if ((p.action === 'parry' && p.age < 4) || p.stance) {
    ctx.strokeStyle = p.stance ? '#ffb221' : '#5cffff'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(0, -4, 55, 8, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  if (p.id === 2 && active(p) && getMove(p).reach > 160) {
    const length = getMove(p).reach
    for (const [h, col] of [
      [20, '#e40095'],
      [10, '#ff73fb'],
      [4, 'white'],
    ]) {
      ctx.fillStyle = col
      ctx.fillRect(54, -84 - h / 2, length - 54, h)
    }
  }
  if (p.id === 1 && p.action === 'down' && active(p)) {
    ctx.fillStyle = '#ffb933'
    for (let i = 0; i < 16; i++) ctx.fillRect(10 * i, -4, 6, -5 - ((i * 7) % 19))
  }
  ctx.restore()
}
function label(ctx, s, x, y, size = 14, color = 'white', align = 'center', pixel = false) {
  ctx.font = pixel ? size + 'px "Press Start 2P"' : size + 'px Anton'
  ctx.textAlign = align
  ctx.fillStyle = '#100c21'
  ctx.fillText(s, x + 1, y + 2)
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}
function rect(ctx, x, y, w, h, c) {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}
function hud(ctx, g, session) {
  for (const p of g.players) {
    const f = fighters[p.id],
      right = p.i === 1
    ctx.save()
    if (right) {
      ctx.translate(640, 0)
      ctx.scale(-1, 1)
    }
    rect(ctx, 11, 10, 48, 48, '#100e20')
    tile(ctx, imgs.faces, p.id, 13, 12, 44, 44)
    rect(ctx, 57, 13, 232, 18, '#100e20')
    rect(ctx, 59, 15, 228, 14, '#8c253b')
    const bar = Math.ceil((228 * p.life) / 1000)
    rect(ctx, 287 - bar, 15, bar, 14, p.life > 250 ? '#ffb41c' : '#ff4e46')
    rect(ctx, 287 - bar, 15, bar, 6, p.life > 250 ? '#fff07a' : '#ff9b75')
    for (let i = 0; i < 2; i++) {
      rect(ctx, 276 - i * 13, 34, 10, 10, '#18102b')
      rect(ctx, 278 - i * 13, 36, 6, 6, g.wins[p.i] > i ? '#ffe031' : '#7f6883')
    }
    for (let i = 0; i < 3; i++) {
      const x = 36 + i * 65
      rect(ctx, x, 332, 65, 14, '#0a0b1c')
      rect(ctx, x + 2, 334, 61, 10, '#332a54')
      rect(
        ctx,
        x + 2,
        334,
        61 * Math.min(1, Math.max(0, (p.meter - i * 100) / 100)),
        10,
        p.meter === 300 ? '#ffb619' : '#26dae3',
      )
      rect(ctx, x + 2, 334, 61, 2, '#ffffff80')
    }
    ctx.restore()
    const x = right ? 578 : 62,
      align = right ? 'right' : 'left'
    label(ctx, f.name.toUpperCase() + (p.stance ? '   /   POWER' : ''), x, 48, 17, '#fff7e3', align)
    const owner = session.net
      ? p.i === session.net.seat
        ? 'YOU'
        : 'RIVAL'
      : session.replay
        ? session.take === p.i
          ? 'YOU'
          : 'P' + (p.i + 1)
        : p.i === 0
          ? 'P1'
          : session.mode === 'local'
            ? 'P2'
            : session.mode === 'training'
              ? 'DUMMY'
              : 'CPU'
    label(ctx, owner, x, 59, 7, p.i ? '#76efff' : '#ffdf6b', align, true)
    label(ctx, Math.floor(p.meter / 100), right ? 615 : 25, 346, 23, '#fff28b')
    label(
      ctx,
      p.meter === 300 ? 'SUPER READY' : 'PULSE',
      right ? 600 : 40,
      328,
      7,
      p.meter === 300 ? '#ffdf36' : '#8af9ff',
      align,
      true,
    )
    if (p.combo > 1 && g.players[1 - p.i].stun)
      label(ctx, p.combo + ' HITS', right ? 610 : 30, 111, 26, '#ffd532', align)
    const tag = session.effects.find(
      (e) =>
        e.side === p.i && ['counter', 'punish', 'parry', 'cancel', 'shift', 'armor'].includes(e.type),
    )
    if (tag) label(ctx, tag.type.toUpperCase() + '!', right ? 610 : 30, 83, 17, '#fff17f', align)
  }
  rect(ctx, 292, 8, 56, 42, '#100d25e6')
  label(ctx, g.lab ? '∞' : Math.ceil(g.time / 60), 320, 42, 31, '#fff2cb')
  if (session.net)
    label(
      ctx,
      session.ping +
        ' MS   /   ' +
        (session.net.blocked ? 'WAITING' : Math.max(0, g.frame - session.net.confirmed) + 'F'),
      320,
      351,
      10,
      session.net.blocked ? '#ff8540' : '#fff',
    )
}
function spark(ctx, e) {
  const t = e.age / 18
  if (
    t > 1 ||
    !['hit', 'counter', 'punish', 'armor', 'parry', 'block', 'cancel', 'shift', 'land', 'jump'].includes(
      e.type,
    )
  )
    return
  const cool = ['parry', 'block', 'cancel'].includes(e.type)
  const radius = (e.power || 6) * 5
  ctx.save()
  ctx.translate(e.x, e.type === 'jump' || e.type === 'land' ? floor : floor - e.y)
  ctx.globalAlpha = 1 - t
  for (let i = 0; i < 15; i++) {
    ctx.rotate(2.39)
    const r = radius * (0.4 + (i % 4) * 0.3)
    ctx.fillStyle = i % 3 === 0 ? 'white' : cool ? '#60feff' : i % 2 ? '#ff621c' : '#ffe533'
    ctx.beginPath()
    ctx.moveTo(r * t, -4)
    ctx.lineTo(r * (t + 0.68), 0)
    ctx.lineTo(r * t, 4)
    ctx.fill()
  }
  ctx.restore()
}
function arena(ctx, g, t) {
  const offset = Math.round((320 - (g.players[0].x + g.players[1].x) / 2) * 0.12)
  tile(ctx, imgs.stages, g.stage, -36 + offset, -20, 712, 400)
  rect(ctx, 0, 0, 640, 360, '#14102b24')
  if (g.round > 1) rect(ctx, 0, 0, 640, 360, g.round === 2 ? '#41158830' : '#f4460038')
  if (g.stage === 0) {
    for (let i = 0; i < 130; i++)
      rect(
        ctx,
        (i * 53 + 640 - (Math.floor(t * 2) % 640)) % 640,
        (i * 97 + Math.floor(t * 6)) % 360,
        1,
        5,
        '#c9e9ff4a',
      )
  } else if (g.stage === 1) {
    for (let i = 0; i < 42; i++)
      rect(
        ctx,
        234 + ((i * 43) % 160),
        221 + ((i * 31) % 49),
        5 + Math.sin(t / 8 + i) * 5,
        1,
        '#ccffff99',
      )
  } else if (g.stage === 2) {
    for (let i = 0; i < 50; i++)
      rect(ctx, (i * 23) % 640, 228 + Math.sin(t * 0.1 + i) * 5, 2, 6, i % 2 ? '#39fffa' : '#fb55da')
  } else {
    for (let i = 0; i < 20; i++)
      rect(ctx, 640 - ((t * 9 + i * 55) % 760), 40 + i * 11, 35 + i * 3, 1, '#fff5bf8a')
    rect(ctx, 700 - ((t * 12) % 1200), 0, 14, 235, '#10112ccc')
  }
  if (g.phase === 'intro' && g.round > 1 && g.wait > 62 && t) {
    const x = (96 - g.wait) * 49 - 920
    rect(ctx, x, 45, 912, 300, '#1a1931')
    rect(ctx, x, 250, 912, 23, '#e9312b')
    rect(ctx, x, 280, 912, 4, '#ffc534')
    for (let i = 0; i < 8; i++) {
      const wx = x + 13 + i * 113
      rect(ctx, wx, 78, 92, 136, '#37325a')
      rect(ctx, wx + 3, 81, 86, 130, '#ffb43f')
      rect(ctx, wx + 3, 81, 86, 25, '#fff8bf')
      rect(ctx, wx + 39, 81, 7, 130, '#141125')
    }
  }
}
function box(ctx, b, c) {
  if (!b) return
  ctx.fillStyle = c + '44'
  ctx.strokeStyle = c
  ctx.lineWidth = 1
  ctx.fillRect(b[0], floor - b[3], b[2] - b[0], b[3] - b[1])
  ctx.strokeRect(b[0], floor - b[3], b[2] - b[0], b[3] - b[1])
}
export function render(canvas, s) {
  const g = s.g,
    c = canvas.getContext('2d')
  c.setTransform(2, 0, 0, 2, 0, 0)
  c.imageSmoothingEnabled = false
  c.save()
  const shake = s.cfg.shake && g.freeze > 3 ? Math.floor(g.freeze * 0.35) : 0
  if (shake) c.translate(Math.sin(g.frame * 7) * shake, Math.cos(g.frame * 2) * shake)
  arena(c, g, s.cfg.motion ? g.frame : 0)
  for (const p of g.players) {
    c.fillStyle = '#0c062a99'
    c.beginPath()
    c.ellipse(p.x, floor, 54 - p.y * 0.1, 7, 0, 0, Math.PI * 2)
    c.fill()
  }
  for (const shot of g.shots) {
    c.save()
    c.translate(shot.x, floor - shot.y)
    c.rotate(Math.PI / 4)
    rect(c, -13, -13, 26, 26, shot.delay ? '#ff39bb92' : '#ff39bb')
    rect(c, -8, -8, 16, 16, '#66ffff')
    rect(c, -4, -4, 8, 8, 'white')
    c.restore()
  }
  for (const p of g.players) drawPlayer(c, p, g)
  for (const e of s.effects) spark(c, e)
  if (s.cfg.flashes && g.freeze > 11) rect(c, -6, -6, 652, 372, '#fff4ca42')
  if (s.boxes) {
    for (const p of g.players) {
      box(c, hurtbox(p), '#33eaff')
      box(c, hitbox(p, true), '#ff3033')
    }
    for (const shot of g.shots) box(c, shotBox(shot), '#ff5555')
  }
  c.restore()
  if (g.cinema) {
    const p = g.players[g.star],
      f = fighters[p.id]
    rect(c, 0, 0, 640, 360, '#08051ac9')
    rect(c, 0, 78, 640, 204, f.color)
    tile(c, imgs.faces, p.id, 0, 81, 198, 198)
    rect(c, 198, 81, 442, 198, '#17112f')
    for (let i = 0; i < 34; i++)
      rect(c, 200 + ((i * 37 + g.cinema * 13) % 440), 84 + i * 5.7, i * 4, 1, f.color + '80')
    label(c, f.super.toUpperCase(), 413, 202, 46, '#ffdc49')
  }
  hud(c, g, s)
  if (g.phase === 'intro' && g.round === 1 && g.wait > 48) {
    const slide = s.cfg.motion ? Math.max(0, g.wait - 83) * 18 : 0
    rect(c, 0, 0, 640, 360, '#09071cbb')
    for (const p of g.players) {
      const f = fighters[p.id]
      c.save()
      if (p.i) {
        c.translate(640, 0)
        c.scale(-1, 1)
      }
      c.translate(-slide, 0)
      rect(c, 0, 72, 300, 205, f.color)
      rect(c, 0, 76, 296, 197, '#17112d')
      tile(c, imgs.faces, p.id, 35, 76, 197, 197)
      c.restore()
      label(c, f.name.toUpperCase(), p.i ? 496 + slide : 144 - slide, 287, 37)
    }
    label(c, 'VS', 320, 206, 75, '#ffcd24')
  } else if (g.phase === 'intro') {
    label(c, 'ROUND ' + g.round, 320, 188, 48, '#ffdc30')
    if (s.net) {
      const me = g.players[s.net.seat]
      label(c, 'YOU', me.x, 126, 12, '#fff', 'center', true)
    }
  }
  if (g.phase === 'fight' && !g.lab && g.time > 5912) label(c, 'FIGHT!', 320, 188, 61, '#ffdc30')
  if (g.phase === 'ko') {
    label(c, g.winner === -1 ? 'DRAW' : g.time ? 'K.O.!' : 'TIME UP', 320, 165, 67, '#ffca24')
    if (g.winner >= 0) label(c, fighters[g.ids[g.winner]].name.toUpperCase() + ' WINS', 320, 205, 25)
  }
  if (s.mode === 'training' && !g.cinema) {
    rect(c, 166, 55, 308, 44, '#0a0825d9')
    const p = g.players[0],
      m = getMove(p, p.last)
    label(
      c,
      m
        ? m.name.toUpperCase() +
            '     ' +
            m.start +
            ' START  /  ' +
            m.active +
            ' ACTIVE  /  ' +
            m.recover +
            ' RECOVERY'
        : 'FRAME DATA   /   LAND AN ATTACK',
      320,
      69,
      11,
    )
    label(
      c,
      'ADV ' +
        (p.adv == null ? '—' : p.adv === 'KD' ? 'KD' : (p.adv > 0 ? '+' : '') + p.adv) +
        '     DMG ' +
        p.damage +
        '     COMBO ' +
        p.combo +
        '     ' +
        p.action.toUpperCase() +
        ' ' +
        p.age +
        'F',
      320,
      83,
      11,
      '#ffc942',
    )
    label(c, s.history.map(inputName).join('  '), 320, 96, 10, '#8bfaff')
  }
}
