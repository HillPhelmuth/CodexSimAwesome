import { soundSpeed, ground, blocked, inShadow, sunDirection, exitX, drone } from './field.js'
const clip = (v, l, h) => Math.max(l, Math.min(v, h))
export function makeSearch() {
  return {
    patrols: [-1, 1].map((side) => ({ side, estimate: side * 18, focus: 0, confidence: 0 })),
    signals: [],
    smoke: [],
    fire: [],
    nextBurst: 0,
    nextSweep: 0,
    spotted: false,
    confirmedAt: 0,
  }
}
export function evidence(s, type, x, d, volume, from) {
  const a = s.search
  const delay = type === 'echo' ? Math.hypot(x, 195 - d) / soundSpeed(s.weather) : 0.07
  // The AI hears a broad sector or infers a direction from an impact.
  // No listener gets the player's coordinates in an event.
  const n = Math.sin(s.seed * 8.7 + s.shots * 34.16 + d * 0.3)
  const sector = type === 'echo' ? Math.round(x / 18) * 18 : Math.round(from / 14) * 14
  a.signals.push({ type, volume, at: s.t + delay, center: sector + n * (type === 'echo' ? 13 : 8) })
}
export function objective(s, person) {
  s.cleared = true
  s.exfilAt = s.t
  s.events.push({ type: 'extract' })
  s.search.smoke.push({ x: person.x + 1.7, d: person.d - 2, at: s.t + 1.1 })
  if (s.tool === 'drone') drone(s)
}
function patrolSight(s, patrol, guard) {
  const p = s.player,
    w = s.weather
  if (!guard || guard.dead || blocked(p.x, p.d, p.y, guard.x, guard.d, 1.56)) return 0
  const trainX = p.x + ((guard.x - p.x) * (174 - p.d)) / (guard.d - p.d)
  const head = ((s.t + 19) % 42) * 11 - 65
  if (trainX > head - 53 && trainX < head) return 0
  const screen = s.search.smoke.some((a) => s.t > a.at + 0.8 && Math.abs(a.x - guard.x) < 5)
  const shade = (p.shade ? 0.47 : 1) * (p.brush ? 0.39 : 1)
  const outfit = s.kit.ghillie ? 0.55 : 1
  const posture = p.stance === 'prone' ? 0.31 : p.stance === 'crouch' ? 0.67 : 1
  const cone = clip(1 - Math.abs(patrol.estimate - p.x) / 24, 0.06, 1)
  return (
    cone *
    (screen ? 0.2 : 1) *
    shade *
    (0.61 + 0.39 * w.sun) *
    (1 - w.wet * 0.33) *
    (posture * (0.32 * patrol.confidence + p.speed * 0.38) * outfit + s.glint * 0.53)
  )
}
export function updateSearch(s, dt, raise, end) {
  const p = s.player,
    a = s.search
  p.shade = inShadow(p.x, p.d, p.y, sunDirection(s.t))
  a.smoke = a.smoke.filter((m) => s.t < m.at + 14)
  for (const e of a.signals)
    if (e.at <= s.t) {
      for (const q of a.patrols) {
        q.estimate = clip(e.center + q.side * (e.type === 'echo' ? 8 : 4), -31, 31)
        q.confidence = clip(q.confidence + e.volume, 0, 1)
      }
      raise(s, e.volume)
      if (e.type === 'impact' && !a.smoke.length && s.suspicion > 0.48)
        a.smoke.push({ x: e.center * 0.4, d: 191, at: s.t + 0.73 })
    }
  a.signals = a.signals.filter((e) => e.at > s.t)
  for (const q of a.patrols) {
    const guard = s.people.find((g) => g.id === (q.side < 0 ? 10 : 6))
    if (!guard) continue
    const sight = patrolSight(s, q, guard)
    if (s.glint > 0.45 && sight > 0.05) raise(s, 0.095 * dt * s.glint)
    if (s.tool === 'drone' && Math.hypot(guard.x - s.drone.x, guard.d - s.drone.d, s.drone.y) < 13) {
      // A near flyby disturbs the sentry without identifying a launch point.
      raise(s, 0.083 * dt)
      q.confidence = clip(q.confidence + dt * 0.15, 0, 1)
    }
    q.focus = clip(q.focus + (sight - 0.062) * dt, 0, 1)
    q.confidence = Math.max(0, q.confidence - dt * 0.019)
    if (q.focus > 0.48) raise(s, dt * 0.32)
    if (q.focus >= 0.992) {
      if (!a.spotted) s.events.push({ type: 'contact' })
      a.spotted = true
      q.estimate = p.x
      q.confidence = 1
      if (!a.confirmedAt) a.confirmedAt = s.t
      raise(s, 1)
    } else if (q.confidence < 0.05) q.estimate = q.side * 13 + Math.sin(s.t * 0.43 + q.side) * 16
    guard.searchX = q.estimate
  }
  if (s.cleared && s.t - s.exfilAt > 1.7 && !s.alarm) raise(s, 1)
  if (s.alarm) {
    const elapsed = s.t - s.alarmTime
    if (!a.smoke.length && elapsed < 4) a.smoke.push({ at: s.t, x: -3, d: 191 })
    if (elapsed > 1.75 && s.t > a.nextBurst) {
      const q = a.patrols[Math.floor(s.t) % 2]
      const x = q.estimate + Math.sin(s.t * 8.1) * 7
      a.fire.push({ x, d: 3 * Math.sin(s.t * 0.92), at: s.t + 0.29, kind: 'burst', from: q.side * 11 })
      s.events.push({ type: 'incoming', pan: q.side * 0.68 })
      a.nextBurst = s.t + (a.spotted ? 1.25 : 2.3)
    }
    if (elapsed > 8 && s.t > a.nextSweep) {
      const q = a.patrols[Math.floor(s.t) % 2]
      for (let j = -1; j <= 1; j++)
        a.fire.push({ x: q.estimate + j * 5, d: -1, at: s.t + 2.6 + j * 0.54, kind: 'sweep' })
      s.events.push({ type: 'whistle' })
      a.nextSweep = s.t + 9.4
    }
    if (elapsed > 5) {
      for (const unit of s.people.filter((g) => g.flanker)) {
        const sign = unit.sign
        unit.active = true
        const q = a.patrols[sign > 0 ? 1 : 0]
        const prev = unit.x
        unit.x += clip(q.estimate - unit.x, -dt * 2.2, dt * 2.2)
        unit.speed = dt ? (unit.x - prev) / dt : 0
        unit.stride += Math.abs(unit.x - prev) * 4.5
        unit.dir = Math.sign(unit.speed) * 1.54
        unit.d = -1.4
        unit.base = ground(unit.x, unit.d)
        if (Math.hypot(p.x - unit.x, p.d - unit.d) < 3.2) {
          p.health -= dt * 0.55
          p.flash = 0.53
          a.spotted = true
        }
      }
    }
  }
  for (const f of a.fire)
    if (!f.hit && s.t >= f.at) {
      f.hit = true
      const dist = Math.hypot(f.x - p.x, f.d - p.d),
        heavy = f.kind === 'sweep'
      s.effects.push({
        x: f.x,
        d: f.d,
        y: ground(f.x, f.d),
        kind: heavy ? 'blast' : 'earth',
        life: 0,
        trail: [],
      })
      if (heavy) s.events.push({ type: 'artillery' })
      const sheltered = !heavy && blocked(p.x, p.d, p.y, f.from, 196, 1.36)
      if (!sheltered && dist < (heavy ? 6 : 3.8)) {
        p.flash = 0.88
        s.shock = 0.72
        p.health -= (heavy ? 0.85 : 0.38) * (1 - dist / (heavy ? 7 : 5))
      }
    }
  a.fire = a.fire.filter((f) => s.t - f.at < 0.3)
  if (p.health <= 0) end(s, 'lost')
  if (s.cleared && Math.abs(p.x) >= exitX && s.t > s.exfilAt + 1) end(s, 'success')
}
