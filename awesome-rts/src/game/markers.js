import { label } from './catalog'
import { roles } from './intel'
import { clamp } from './world'
export const troopScale = (e) =>
  e.type === 8
    ? 1.16
    : e.f === 1 && [1, 4, 7].includes(e.type)
      ? 0.87
      : e.type === 3
        ? 0.93
        : e.type === 7
          ? 1.13
          : 1
export const top = (e) => {
  if (e.kind === 'building') {
    const h = {
      hq: 4.45,
      camp: 2.77,
      depot: 2.62,
      heater: 1.7,
      wall: 1.49,
      gate: 1.62,
      tower: 3.25,
      trap: 0.46,
      lab: 3.19,
      works: 3,
    }[e.type]
    return h * (e.work ? 1 - (0.77 * e.work) / e.total : 1)
  }
  if (e.kind !== 'troop') return 0.9
  return (
    troopScale(e) *
    (e.f === 1 && [1, 4, 7, 8].includes(e.type)
      ? 2.1
      : [1.26, 1.31, 1.3, 1.35, 1.59, 1.65, 1.59, 2.09, 1.78][e.type])
  )
}
export function drawMarkers(ctx, s, i, items, unit, game, hovered) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const reserved = []
  function tag(x, y, text, color, highlight, priority) {
    ctx.font = '600 ' + (highlight ? 13 : 12) + 'px "IBM Plex Sans"'
    const w = ctx.measureText(text).width + 17
    const overlap = () =>
      reserved.some((r) => Math.abs(x - r.x) < (r.w + w) * 0.5 + 3 && Math.abs(y - r.y) < r.h + 12)
    if (overlap() && !priority) return
    reserved.push({ x, y, w, h: 10 })
    ctx.fillStyle = highlight ? '#172334fa' : '#0b192bdc'
    ctx.strokeStyle = highlight ? '#ffd591' : '#bddaf34d'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y - 10, w, 20, 3)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = color
    ctx.fillRect(x - w / 2, y - 8, 3, 16)
    ctx.fillStyle = highlight ? '#ffdb9a' : '#e7f5ff'
    ctx.fillText(text, x + 1, y + 0.3)
  }
  const tags = []
  for (const m of items) {
    const { e, sel, col, point } = m
    const friendly = e.p === i,
      troop = e.kind === 'troop',
      building = e.kind === 'building'
    const x = Math.round(point.x),
      y = Math.round(point.y) - 5
    const hover = e.id === hovered?.id && !game.tool && !game.drag
    const hero = e.type === 8,
      combat = e.hit > s.t - 2 || e.fired > s.t - 2
    const main = building && ['hq', 'camp', 'works', 'depot', 'lab'].includes(e.type)
    const status = e.offline
      ? 'Supply cut'
      : e.frozen > s.t
        ? 'Frozen'
        : e.exposure > 4
          ? 'Exposed'
          : e.fuel === 0
            ? 'Low fuel'
            : e.shield > s.t
              ? 'Guarded'
              : e.boost > s.t
                ? 'Surge'
                : e.hidden
                  ? 'Hidden'
                  : null
    const queue = e.queue?.[0]
    const bar =
      e.hp > 0 &&
      (hover || sel || combat || e.hp < e.max || hero || status || e.work || game.labels || queue)
    if (bar) {
      const w = Math.round(clamp(unit * (building ? 1.3 : hero ? 0.91 : 0.7), 18, building ? 84 : 44)),
        l = x - (w >> 1)
      reserved.push({ x, y: y + 2, w: w + 2, h: 4 })
      const pct = clamp(e.hp / e.max, 0, 1)
      ctx.fillStyle = '#081522'
      ctx.fillRect(l - 1, y - 1, w + 2, 7)
      ctx.fillStyle = '#294253'
      ctx.fillRect(l, y, w, 5)
      ctx.fillStyle = friendly ? (pct < 0.27 ? '#ffba58' : '#55e3c2') : col
      ctx.fillRect(l, y, w * pct, 5)
      if (m.loss > 0) {
        ctx.fillStyle = '#ffe3ac'
        ctx.fillRect(l + w * pct, y, w * Math.min(1 - pct, m.loss / e.max), 5)
      }
      if (queue || e.work) {
        ctx.fillStyle = '#091823'
        ctx.fillRect(l - 1, y + 6, w + 2, 4)
        ctx.fillStyle = '#ffcc69'
        ctx.fillRect(l, y + 6, w * (e.work ? 1 - e.work / e.total : m.training), 3)
      }
      if (hero) {
        ctx.fillStyle = '#312011'
        ctx.fillRect(l - 12, y - 4, 12, 13)
        ctx.fillStyle = '#ffd67e'
        ctx.beginPath()
        ctx.moveTo(l - 11, y - 1)
        ctx.lineTo(l - 8, y + 2)
        ctx.lineTo(l - 6, y - 2)
        ctx.lineTo(l - 4, y + 2)
        ctx.lineTo(l - 1, y - 1)
        ctx.lineTo(l - 2, y + 5)
        ctx.lineTo(l - 10, y + 5)
        ctx.fill()
        ctx.fillRect(l - 10, y + 6, 8, 1)
      }
    }
    let text = ''
    if (hover || game.labels || (sel && game.ids.length === 1)) text = label(e)
    else if (main && !combat && unit >= 30 && !game.tool) text = label(e)
    if (troop && hover && unit >= 25) text += ' · ' + roles[e.type]
    if (e.work) text = (text ? text + ' · ' : '') + Math.floor(100 - (100 * e.work) / e.total) + '%'
    else if (text && queue && main && unit >= 30)
      text += ' · ' + Math.ceil(Math.max(0, queue.time)) + 's'
    else if (status && (hover || (!combat && (sel || unit >= 28)) || e.frozen > s.t || e.fuel === 0))
      text = text ? text + ' · ' + status : status
    if (text)
      tags.push({
        x,
        y: y - (bar ? 15 : 4),
        text,
        c: col,
        highlight: sel || hover,
        priority: hover ? 4 : sel ? 3 : building ? 2 : 1,
      })
  }
  for (const t of tags.sort((a, b) => b.priority - a.priority))
    tag(t.x, t.y, t.text, t.c, t.highlight, t.priority === 4)
  ctx.restore()
  return reserved
}
