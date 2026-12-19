import { clamp } from './world'
const pi = Math.PI
export const duration = (e) =>
  ({ siege: 0.38, arcane: 0.21, bolt: 0.16, melee: 0.07, heal: 0.14 })[e.kind] ?? 0
const special = { heal: '#27ffc1', frost: '#45cfff', ice: '#45cfff', snare: '#8ae0ff', burn: '#ffaa48' }
const cause = { frost: 'Cold', ice: 'Thaw', snare: 'Snared', burn: 'Fire' }
export function battleEffects({ ctx, unit, at, effects, t, allied, low, width, height, labels }) {
  const occupied = [],
    numbers = new Map()
  function trail(points, color, lineWidth, alpha = 1) {
    ctx.globalAlpha = alpha
    ctx.beginPath()
    for (const point of points) ctx.lineTo(point.x, point.y)
    ctx.strokeStyle = color
    ctx.lineWidth = lineWidth
    ctx.stroke()
  }
  function arc(x, y, r, c, w, alpha, b = 0, end = 2 * pi, ratio = 1) {
    ctx.globalAlpha = alpha
    ctx.strokeStyle = c
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.ellipse(x, y, r, r * ratio, 0, b, end)
    ctx.stroke()
  }
  function flare(x, y, r, c, alpha) {
    ctx.globalAlpha = alpha
    const halo = ctx.createRadialGradient(x, y, 0, x, y, r)
    halo.addColorStop(0, '#ffffef')
    halo.addColorStop(0.22, c)
    halo.addColorStop(1, c + '00')
    ctx.fillStyle = halo
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function sparks(x, y, r, v, color, n) {
    for (let j = 0; j < n; j++) {
      const angle = j * 2.398
      const a = Math.cos(angle) * r * (0.48 + (j % 4) * 0.22),
        b = Math.sin(angle) * r
      const point = (f) => ({ x: x + f * a, y: y + f * (b - r * 0.9) + f * f * r })
      trail([point(v), point(v * 0.78)], j % 2 ? color : '#ffefbb', j % 3 ? 2 : 3, 1 - v)
    }
  }
  function text(x, y, line, color, alpha, big = false) {
    ctx.font = '600 ' + (big ? 16 : 14) + 'px "IBM Plex Sans"'
    ctx.textAlign = 'center'
    ctx.lineWidth = 3.5
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#081523'
    ctx.fillStyle = color
    ctx.globalAlpha = alpha
    ctx.strokeText(line, x, y)
    ctx.fillText(line, x, y)
  }
  ctx.save()
  ctx.lineCap = 'round'
  for (const e of effects) {
    const age = t - e.t,
      kind = e.kind
    const src = at(
      e.x,
      e.z,
      e.launch === 'tower' || e.launch === 'hq' ? 2 : e.launch === 5 ? 1.16 : 0.85,
    )
    if (e.ring) {
      const v = clamp(age, 0, 1)
      arc(src.x, src.y, unit * 8 * v, '#fff6bb', 4, 1 - v, 0, pi * 2, 0.74)
      arc(src.x, src.y, unit * 7.65 * v, '#e69f37', 1.7, 1 - v, 0, pi * 2, 0.74)
      if (e.name) text(src.x, src.y - unit * 1.7 - 18 * v, e.name, '#ffdf93', 1 - v * v, true)
      continue
    }
    if (!Number.isFinite(e.x2)) continue
    const dst = at(e.x2, e.z2, typeof e.hit === 'string' ? 1.06 : 0.67)
    if (
      Math.max(dst.x, src.x) < -100 ||
      Math.min(dst.x, src.x) > width + 100 ||
      Math.max(dst.y, src.y) < -100 ||
      Math.min(dst.y, src.y) > height + 100
    )
      continue
    const friendly = allied(e.p),
      c = special[kind] || (friendly ? '#32dcff' : '#ff6338')
    const dx = dst.x - src.x,
      dy = dst.y - src.y,
      angle = Math.atan2(dy, dx)
    const siege = kind === 'siege',
      heal = kind === 'heal',
      after = age - duration(e)
    if (kind === 'melee' && age < 0.31) {
      const x = src.x + dx * 0.65,
        y = src.y + dy * 0.65
      const start = angle - 1.48 + age * 4
      arc(x, y, unit * 0.456, '#193044', 6, 1 - age * 3, start, start + 1.9)
      arc(x, y, unit * 0.456, c, 4, 1 - age * 3, start, start + 1.9)
      arc(x, y, unit * 0.456, '#fffdeb', 1.7, 1 - age * 3, start, start + 1.9)
    } else if (duration(e) && after < 0.19) {
      const progress = clamp(age / duration(e), 0, 1)
      const peak = unit * (siege ? 1.75 : kind === 'arcane' ? 0.74 : heal ? 0.37 : 0.1)
      const point = (v) => ({ x: src.x + dx * v, y: src.y + dy * v - 4 * v * (1 - v) * peak })
      const steps = Array.from({ length: 10 }, (_, j) => point((progress * j) / 9))
      const tip = point(progress),
        fade = clamp(1 - after / 0.19, 0, 1)
      trail(steps, '#0c2239', siege ? 7 : 3.8, 0.58 * fade)
      trail(steps, c, siege ? 4.4 : 2.4, 0.9 * fade)
      trail(steps.slice(-4), '#fffee9', 1.6, fade)
      if (!low) flare(src.x, src.y, 13, c, fade * 0.72)
      if (after <= 0) {
        flare(tip.x, tip.y, siege ? 19 : 11, c, 1)
        if (siege) arc(tip.x, tip.y, 6, '#323440', 2, 1)
      }
    }
    if (after < 0) continue
    const burst = siege || e.fatal
    const size = unit * (burst ? 0.98 : heal ? 0.5 : 0.43)
    if (after < (burst ? 0.62 : 0.32)) {
      const v = after / (burst ? 0.62 : 0.32)
      const tint = burst ? '#ff9929' : c
      flare(dst.x, dst.y, size * (1.08 + v), tint, 0.92 * (1 - v))
      arc(dst.x, dst.y, size * (v + 0.18), tint, 2.7, 1 - v, 0, 2 * pi, 0.8)
      if (!low && !heal) sparks(dst.x, dst.y, size * 1.51, v, tint, burst ? 15 : 6)
      if (heal) {
        const x = dst.x,
          y = dst.y - 12 * v
        trail(
          [
            { x: x - 7, y },
            { x: x + 7, y },
          ],
          c,
          4,
          1 - v,
        )
        trail(
          [
            { x, y: y - 7 },
            { x, y: y + 7 },
          ],
          c,
          4,
          1 - v,
        )
      }
    }
    if (e.fatal && after < 0.71 && !low) {
      for (let j = 0; j < 5; j++) {
        ctx.globalAlpha = 0.47 * (1 - after / 0.71)
        ctx.fillStyle = j % 2 ? '#453a37' : '#58606a'
        ctx.beginPath()
        ctx.arc(
          dst.x + (j - 2) * size * 0.36,
          dst.y - size * after * (1 + (j % 3)),
          size * (0.17 + after * 0.4),
          0,
          2 * pi,
        )
        ctx.fill()
      }
    }
    if (e.amount && after < 0.73) {
      const k = e.target + ':' + heal
      const old = numbers.get(k),
        bonus = e.bonus || cause[kind] || old?.bonus
      numbers.set(k, { ...e, bonus, dst, after, heal, amount: e.amount + (old?.amount || 0) })
    }
  }
  // Sum rapid hits on one target and reserve a separate lane for each visible number.
  for (const n of [...numbers.values()].sort(
    (a, b) => Number(b.fatal) - Number(a.fatal) || b.amount - a.amount,
  )) {
    const { dst, amount, bonus, heal, after } = n
    let y = dst.y - unit * 0.96 - 7 - after * 30
    const x = dst.x + ((n.target % 3) - 1) * 8
    const large = n.fatal || amount >= 65
    const suffix = bonus && (!low || large) ? ' ' + bonus : ''
    const span = 18 + suffix.length * 4.2
    const base = y
    const overlaps = () =>
      occupied.some((a) => Math.abs(a.x - x) < a.span + span && Math.abs(a.y - y) < 20) ||
      labels.some((a) => Math.abs(a.x - x) < a.w / 2 + span && Math.abs(a.y - y) < a.h + 10)
    let tries = 0
    while (overlaps() && tries++ < 6) y -= 14
    if (tries > 6 || occupied.length >= (low ? 9 : 21)) continue
    occupied.push({ x, y, span })
    const fill = heal ? '#79ffd4' : allied(n.to) ? '#ff937d' : bonus ? '#ffcf6b' : '#fff3cd'
    const alpha = clamp((0.73 - after) * 6, 0, 1)
    if (base - y > 32)
      trail(
        [
          { x, y: y + 10 },
          { x: dst.x, y: dst.y - 6 },
        ],
        '#0b1c33',
        1,
        alpha * 0.38,
      )
    text(x, y, (heal ? '+' : '−') + amount + suffix, fill, alpha, large)
  }
  ctx.restore()
}
