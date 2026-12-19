import { fighters, getMove, LEFT, RIGHT, UP, DOWN, LIGHT, HEAVY, SPECIAL, PULSE } from './data.js'
const clamp = (v, lo, hi) => Math.min(hi, Math.max(v, lo))
export const direction = (p) => (p.face === 1 ? RIGHT : LEFT)
export const back = (p) => (p.face === 1 ? LEFT : RIGHT)
const gain = (p, n) => {
  p.meter = Math.min(300, p.meter + n)
}
function player(id, i, lab) {
  return {
    id,
    i,
    x: i ? 428 : 212,
    y: 0,
    vx: 0,
    vy: 0,
    face: i ? -1 : 1,
    life: 1000,
    meter: lab ? 300 : 0,
    stance: false,
    action: 'idle',
    age: 0,
    stun: 0,
    immune: 0,
    contact: false,
    spent: false,
    armor: false,
    combo: 0,
    damage: 0,
    juggle: 0,
    mask: 0,
    buffer: 0,
    ttl: 0,
    adv: null,
    last: '',
    lowGuard: false,
  }
}
export function createMatch({ ids = [0, 1], stage = 0, lab = false, seed = 1, palettes = [0, 0] } = {}) {
  return {
    ids,
    stage,
    lab,
    seed,
    palettes,
    players: ids.map((id, i) => player(id, i, lab)),
    frame: 0,
    wins: [0, 0],
    round: 1,
    phase: lab ? 'fight' : 'intro',
    wait: lab ? 0 : 96,
    time: 5940,
    freeze: 0,
    cinema: 0,
    star: -1,
    shots: [],
    events: [],
    winner: -1,
  }
}
function set(p, action, stun = 0) {
  p.action = action
  p.age = 0
  p.stun = stun
  p.spent = false
  p.contact = false
  p.armor = false
}
function emit(g, type, p, more = {}) {
  g.events.push({ type, side: p.i, x: p.x, y: p.y + 75, ...more })
}
export function hurtbox(p) {
  const f = fighters[p.id]
  const low =
    ['crouch', 'sweep', 'low'].includes(p.action) ||
    (p.lowGuard && p.action === 'block') ||
    getMove(p)?.pose === 9
  return [
    p.x - f.width,
    p.y,
    p.x + f.width,
    p.y + (low ? f.height * 0.63 : p.y ? f.height * 0.81 : f.height * 0.93),
  ]
}
export const active = (p, m = getMove(p)) => !!m && p.age >= m.start && p.age < m.start + m.active
export function hitbox(p, viewer = false) {
  const m = getMove(p)
  if (!active(p, m) || (p.spent && !viewer) || !m.reach) return null
  const end = p.x + m.reach * p.face
  return [Math.min(p.x, end), Math.max(0, p.y + m.low), Math.max(p.x, end), p.y + m.high]
}
const intersects = ([l, b, r, t], [x, y, u, v]) => l <= u && r >= x && b <= v && t >= y
function input(p, mask) {
  const fresh = mask & ~p.mask
  if (fresh & 240) {
    p.buffer = mask
    p.ttl = 5
  }
  p.mask = mask
}
function choose(p) {
  const b = p.buffer
  if (b & SPECIAL && b & PULSE && p.meter >= 300) return 'super'
  if (b & PULSE) return 'parry'
  if (b & LIGHT && b & HEAVY && !p.y) return 'grab'
  if (b & SPECIAL) return b & DOWN ? 'down' : b & direction(p) ? 'forward' : 'neutral'
  if (b & HEAVY) return p.y ? 'dive' : b & DOWN ? 'sweep' : 'heavy'
  return p.y ? 'air' : b & DOWN ? 'low' : 'light'
}
function advance(g, p) {
  const mask = p.mask,
    dx = Number(!!(mask & RIGHT)) - Number(!!(mask & LEFT))
  if (p.immune) p.immune--
  p.age++
  if (p.stun && !--p.stun) {
    if (p.action === 'downed') {
      p.immune = 6
      p.juggle = 0
      p.vx = dx * 3
    }
    set(p, 'idle')
  }
  let m = getMove(p)
  if ((m && p.age >= m.start + m.active + m.recover) || (p.action === 'parry' && p.age >= 24)) {
    set(p, 'idle')
    m = null
  }
  if (p.ttl) {
    const key = choose(p),
      next = getMove(p, key)
    const chord =
      p.age <= 3 &&
      !p.contact &&
      ((key === 'super' && ['neutral', 'forward', 'down', 'parry'].includes(p.action)) ||
        (key === 'grab' && m?.chain))
    if (key === 'parry' && m && p.contact && !m.ultimate && !m.grab && p.meter >= 100) {
      p.meter -= 100
      set(p, 'idle')
      m = null
      emit(g, 'cancel', p)
      p.ttl = 0
    } else if (
      !p.stun &&
      (chord ||
        (p.action !== 'parry' &&
          (!m ||
            (p.contact && m.chain && (next?.chain > m.chain || (next && !next.chain && !next.grab))))))
    ) {
      set(p, key)
      m = next
      p.last = key
      p.ttl = 0
      p.adv = null
      if (m?.ultimate) {
        p.meter = 0
        g.star = p.i
        g.cinema = 53
        emit(g, 'super', p)
      } else if (m) emit(g, 'swing', p, { heavy: m.stop >= 8 })
      if (p.y && p.id === 0 && m && key !== 'down') {
        p.vx = p.face * 5
        p.vy = -2
      }
    }
    if (p.ttl) p.ttl--
  }
  if (!p.stun && !m && p.action !== 'parry') {
    if (!p.y) {
      p.vx = 0
      if (mask & UP) {
        p.vy = 11
        p.vx = dx * 4.25
        set(p, 'jump')
        emit(g, 'jump', p)
      } else {
        const state = mask & DOWN ? 'crouch' : dx ? 'walk' : 'idle'
        if (state !== p.action) set(p, state)
        if (state === 'walk')
          p.x += dx * (fighters[p.id].speed - (p.stance ? 0.8 : 0)) * (dx === p.face ? 1 : 0.78)
      }
    }
  } else if (m) {
    if (m.drive && p.age < m.start + m.active && !p.contact) p.x += p.face * m.drive
    if (p.age === m.start) {
      if (m.rise && !p.y) p.vy = m.rise
      if (m.shift) {
        p.stance = !p.stance
        emit(g, 'shift', p)
      }
      if (m.shot || m.trap) {
        g.shots.push({
          owner: p.i,
          x: clamp(p.x + p.face * (m.trap ? 135 : 30), 4, 636),
          y: p.y + (m.trap ? 22 : 67),
          vx: p.face * (m.shot || 0),
          delay: m.trap ? 28 : 0,
          life: 112,
          key: p.action,
        })
      }
    }
  }
  p.x += p.vx
  p.y += p.vy
  if (p.y > 0) p.vy -= 0.5
  else {
    p.y = p.vy = 0
    p.vx *= 0.64
    if (Math.abs(p.vx) < 0.1) p.vx = 0
    if (p.action === 'jump' || p.action === 'air' || p.action === 'dive') set(p, 'idle')
    if (p.action === 'fall') {
      set(p, 'downed', 20)
      emit(g, 'land', p)
    }
  }
}
function space([a, b]) {
  const sign = b.x >= a.x ? 1 : -1
  const gap = fighters[a.id].width + fighters[b.id].width
  if (Math.abs(a.y - b.y) < 89 && Math.abs(a.x - b.x) < gap) {
    const mid = clamp((a.x + b.x) / 2, 36 + gap / 2, 604 - gap / 2)
    a.x = mid - (sign * gap) / 2
    b.x = mid + (sign * gap) / 2
  }
  for (const p of [a, b]) {
    p.x = clamp(p.x, 36, 604)
    if (!getMove(p) && p.action !== 'parry') p.face = p === a ? sign : -sign
  }
}
function collision(g, p, d, m, box, shot) {
  if (
    !box ||
    !intersects(box, hurtbox(d)) ||
    d.immune ||
    d.action === 'downed' ||
    (d.action === 'fall' && d.juggle >= 3)
  )
    return
  if (m.grab && (d.y || d.stun)) return
  const dm = getMove(d)
  const parry = !m.grab && d.action === 'parry' && d.age < 4
  const low = !!(d.mask & DOWN)
  const block =
    !m.grab &&
    !d.y &&
    (!d.stun || d.action === 'block') &&
    !dm &&
    d.action !== 'parry' &&
    d.mask & back(d) &&
    (m.level === 'low' ? low : m.level === 'high' ? !low : true)
  const armor = dm?.armor && !d.armor && d.age < dm.start && !m.grab && !m.ultimate
  const counter = dm && d.age < dm.start
  const punish = (d.action === 'parry' && !parry) || (dm && d.age >= dm.start + dm.active)
  const side = shot ? Math.sign(shot.vx) || p.face : p.face
  const impact = {
    x: d.x - side * 12,
    y: Math.min(d.y + 95, (box[1] + box[3]) / 2),
    power: m.stop,
    move: shot?.key ?? p.action,
    air: d.y > 0,
    enemy: d.i,
  }
  // Capture both players' defenses before committing either strike so trades are symmetric.
  return () => {
    if (shot) shot.life = 0
    else p.spent = true
    if (parry) {
      if (!shot) {
        set(p, 'hit', 23)
        p.vx = -side * 2
      }
      set(d, 'idle')
      d.immune = 5
      gain(d, 55)
      g.freeze = 11
      emit(g, 'parry', d, { ...impact, enemy: p.i })
      return
    }
    if (!shot || shot.key === p.action) p.contact = true
    if (!m.ultimate) gain(p, block ? 15 : 30)
    gain(d, block ? 18 : 22)
    g.freeze = Math.max(g.freeze, counter ? 14 : m.stop)
    if (block) {
      d.lowGuard = low
      set(d, 'block', Math.max(6, m.stun - 6))
      d.vx = side * 4
      if (!m.chain) d.life = Math.max(1, d.life - 6)
      emit(g, 'block', p, impact)
    } else {
      if (!d.stun) {
        p.combo = 0
        p.damage = 0
      }
      p.combo++
      const dmg = Math.floor(
        m.damage * (counter ? 1.25 : 1) * Math.max(0.35, 1 - (p.combo - 1) * 0.13) * (armor ? 0.5 : 1),
      )
      p.damage += dmg
      d.life = Math.max(0, d.life - dmg)
      if (armor) d.armor = true
      else {
        d.vx = side * m.push * 0.38
        if (m.launch || d.y || d.life === 0) {
          set(d, 'fall', 90)
          d.vy = m.launch || 5
          d.juggle++
          d.vx = side * (m.ultimate ? 8 : 4)
        } else set(d, 'hit', m.stun + (counter ? 5 : 0))
      }
      emit(g, armor ? 'armor' : counter ? 'counter' : punish ? 'punish' : 'hit', p, {
        ...impact,
        dmg,
        combo: p.combo,
        super: !!m.ultimate,
      })
    }
    const current = getMove(p)
    p.adv =
      d.action === 'fall'
        ? 'KD'
        : d.stun - (current ? current.start + current.active + current.recover - p.age : 0)
  }
}
export function shotBox(s) {
  return [s.x - 13, s.y - 16, s.x + 13, s.y + 16]
}
export function step(g, masks) {
  g.events = []
  g.frame++
  const [a, b] = g.players
  if (g.phase === 'done') return
  if (g.phase === 'intro') {
    if (g.wait === 96) emit(g, 'round', a)
    if (!--g.wait) {
      g.phase = 'fight'
      emit(g, 'fight', a)
    }
    return
  }
  if (g.phase === 'ko') {
    if (!--g.wait) {
      if (g.wins.includes(2)) {
        g.phase = 'done'
        return
      }
      g.round++
      g.phase = 'intro'
      g.wait = 96
      g.time = 5940
      g.shots = []
      g.winner = -1
      g.players = g.players.map((p, i) => ({ ...player(p.id, i, false), meter: p.meter }))
    }
    return
  }
  g.players.forEach((p, i) => input(p, masks[i]))
  if (g.cinema) {
    g.cinema--
    return
  }
  if (g.freeze) {
    g.freeze--
    return
  }
  for (const p of g.players) advance(g, p)
  space(g.players)
  const contacts = g.players.map((p, i) => collision(g, p, g.players[1 - i], getMove(p), hitbox(p)))
  for (const s of g.shots) {
    s.life--
    if (s.delay) {
      s.delay--
      continue
    }
    s.x += s.vx
    const d = g.players[1 - s.owner],
      p = g.players[s.owner]
    if (getMove(d)?.reflect && s.vx && Math.abs(s.x - d.x) < 80) {
      s.owner = d.i
      s.vx *= -1
      emit(g, 'parry', d)
      continue
    }
    contacts.push(collision(g, p, d, getMove(p, s.key), shotBox(s), s))
  }
  for (const apply of contacts) apply?.()
  g.shots = g.shots.filter((s) => s.life > 0 && s.x > -10 && s.x < 650)
  if (g.lab) {
    for (const p of g.players) if (!p.stun && !p.life) p.life = 1000
    return
  }
  g.time--
  if (!a.life || !b.life || !g.time) {
    g.phase = 'ko'
    g.wait = 120
    g.freeze = 0
    g.cinema = 0
    g.winner = a.life === b.life ? -1 : a.life > b.life ? 0 : 1
    if (g.winner >= 0) g.wins[g.winner]++
    emit(g, g.time ? 'ko' : 'time', g.players[g.winner] || a)
  }
}
// The AI produces button masks only. Record them just like human input.
export function cpu(g, level, brain) {
  const [a, b] = g.players
  if (g.phase !== 'fight') return 0
  if (--brain.wait > 0) return brain.mask
  const roll = () => {
    brain.seed = (Math.imul(brain.seed, 1664525) + 1013904223) >>> 0
    return brain.seed / 4294967296
  }
  const gap = Math.abs(a.x - b.x),
    near = gap < 97,
    forward = direction(b),
    defend = back(b)
  brain.wait = [25, 17, 11, 7][level] + Math.floor(roll() * 6)
  const r = roll()
  let mask = forward
  if (getMove(a) && gap < 135 && roll() < 0.16 + level * 0.2)
    mask = level > 1 && roll() < 0.28 ? PULSE : defend | (getMove(a).level === 'low' ? DOWN : 0)
  else if (near && b.meter >= 300 && r < 0.55) mask = SPECIAL | PULSE
  else if (r < 0.25 - level * 0.055) mask = 0
  else if (near) {
    if (b.contact && level > 0) mask = b.action === 'light' ? HEAVY : SPECIAL
    else if (gap < 65 && r > 0.78) mask = b.id === 1 ? SPECIAL : LIGHT | HEAVY
    else
      mask = [LIGHT, HEAVY, DOWN | LIGHT, SPECIAL, DOWN | HEAVY, forward | SPECIAL][
        Math.floor(roll() * 6)
      ]
  } else if (b.id === 2 && r > 0.35) mask = SPECIAL | (r > 0.8 ? DOWN : 0)
  else if (gap < 196 && r > 0.62) mask = forward | SPECIAL
  else if (r > 0.86) mask = UP | forward
  brain.mask = mask
  return mask
}
