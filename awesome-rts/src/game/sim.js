import { buildSeconds, rangeOf } from './intel.js'
import {
  W,
  H,
  CAP,
  HZ,
  BUDGET,
  buildings,
  types,
  trains,
  costs,
  times,
  unitTier,
  factions,
  weather,
  label,
} from './catalog.js'
import {
  key,
  dist,
  near,
  clamp,
  inside,
  spawn,
  home,
  landscape,
  cells,
  grid,
  path,
  openSpot,
} from './world.js'

const troop = (e) => e.kind === 'troop',
  building = (e) => e.kind === 'building'
const find = (s, id) => s.entities.find((e) => e.id === id)
const team = (s, p) => s.players[p]?.team ?? -1
const hostile = (s, a, b) => b.p >= 0 && b.hp > 0 && team(s, a.p) !== team(s, b.p)
const dt = 1 / HZ
export const level = (p) => Math.min(5, 1 + Math.floor(p.xp / 100))
export const playerUnits = (s, p) => s.entities.filter((e) => e.p === p && troop(e))
const ready = (e) => e && building(e) && !e.work && !e.offline
const buildingOf = (s, p, type) => s.entities.find((e) => e.p === p && e.type === type)
function notify(s, p, text, a) {
  s.events.push({ p, text, t: s.t, x: a?.x, z: a?.z })
  if (s.events.length > 24) s.events.shift()
}
function structure(s, p, type, x, z, work = 0) {
  const m = buildings[type]
  s.revision++
  return spawn(s, 'building', x, z, {
    p,
    type,
    f: s.players[p].f,
    max: m.hp,
    hp: work ? m.hp * 0.25 : m.hp,
    work,
    total: work,
    queue: [],
    auto: false,
    cool: 0,
  })
}
export function recruit(s, p, type, x, z) {
  const f = s.players[p].f
  const [max, speed, dmg, range] = type === 8 ? [370, 2.8, 26, 3.4] : factions[f].stats[type]
  const fuel =
    f === 0 && [4, 5, 7].includes(type) && !['raid', 'editor'].includes(s.mode) && p !== 2
      ? 35
      : undefined
  return spawn(s, 'troop', x, z, {
    p,
    f,
    type,
    max,
    fuel,
    hp: max,
    speed,
    dmg,
    range,
    cool: 0,
    exposure: 0,
    orders: [],
    auto: type === 0,
    face: p === 1 ? -1.57 : 1.57,
    route: [],
    cargo: 0,
  })
}
function player(f, team, bot) {
  return {
    f,
    team,
    bot,
    stock: 420,
    earned: 0,
    kills: 0,
    losses: 0,
    tier: 1,
    xp: 0,
    branch: 0,
    reset: false,
    cd: 0,
    revive: 0,
    control: 0,
    hold: 0,
    seen: Array(W * H).fill(0),
    fog: [],
    reveal: [],
    nextAI: 0,
    attackAt: 140,
  }
}
export function createGame({
  mode = 'skirmish',
  map = 0,
  f = 0,
  other = (f + 1) % 3,
  difficulty = 1,
  online = false,
  layout,
  army,
} = {}) {
  const coop = mode === 'survival',
    raid = mode === 'raid',
    edit = mode === 'editor'
  const s = {
    version: 1,
    mode,
    map: raid || edit ? 0 : map,
    difficulty,
    tick: 0,
    t: 0,
    serial: 1,
    revision: 0,
    entities: [],
    events: [],
    effects: [],
    weather: weather(0, mode),
    players: [player(f, 0, false), player(layout?.f ?? other, coop ? 0 : 1, !online && !raid && !edit)],
    wave: 0,
    nextWave: 75,
    online,
  }
  if (coop) s.players.push(player(0, 1, false))
  landscape(s)
  if (edit || raid) {
    const p = edit ? 0 : 1
    structure(s, p, 'hq', 47, 24)
    s.players[p].stock = BUDGET
    s.players[p].tier = 3
    if (raid) {
      for (const { type, x, z } of layout.items) structure(s, 1, type, x, z)
      const blocked = grid(s, 1)
      for (let i = 0; i < 6; i++) {
        const point = openSpot(s, 1, 44 - (i % 3), 22 + Math.floor(i / 3) * 4, blocked)
        recruit(s, 1, 1 + (i % 3), point.x, point.z)
      }
      recruit(s, 0, 8, 14, 24)
      const troops = army ?? [1, 1, 1, 2, 2, 3, 4, 5, 6, 7]
      troops.forEach((k, i) => recruit(s, 0, k, 11 + Math.floor(i / 6), 21 + (i % 6)))
      s.players[0].tier = 3
      s.players[0].stock = 0
      s.total = s.entities.filter((e) => building(e) && e.p === 1).length
    }
  } else {
    for (let p = 0; p < 2; p++) {
      const b = home(p, mode),
        d = b.x < 32 ? 1 : -1
      structure(s, p, 'hq', b.x, b.z)
      structure(s, p, 'camp', b.x + 3 * d, b.z - 3)
      structure(s, p, 'depot', b.x - 4 * d, b.z - 3)
      structure(s, p, 'heater', b.x + 3 * d, b.z + 3)
      for (let i = 0; i < 4; i++) recruit(s, p, 0, b.x - 2 + i, b.z - 2)
      for (let i = 0; i < 5; i++) recruit(s, p, 1 + (i % 3), b.x + 5 * d, b.z - 1 + i)
      recruit(s, p, 8, b.x + 2 * d, b.z + 1)
    }
    if (mode === 'tutorial') s.players[1].bot = false
  }
  refresh(s)
  return s
}
export const examples = [
  {
    name: 'The East Watch',
    f: 0,
    items: [
      ...[18, 21, 27, 30].map((z) => ({ type: 'tower', x: 44, z })),
      ...Array.from({ length: 15 }, (_, i) => ({ type: i === 7 ? 'gate' : 'wall', x: 42, z: i + 17 })),
      { type: 'trap', x: 38, z: 24 },
      { type: 'heater', x: 46, z: 20 },
    ],
  },
  {
    name: 'Cinder Road',
    f: 1,
    items: [
      ...[17, 20, 24, 28, 31].map((z) => ({ type: 'tower', x: 43, z })),
      ...[19, 22, 25, 28].map((z) => ({ type: 'trap', x: 42, z })),
      { type: 'depot', x: 46, z: 18 },
      { type: 'camp', x: 49, z: 28 },
    ],
  },
  {
    name: 'Briar Crown',
    f: 2,
    items: [
      ...Array.from({ length: 13 }, (_, i) => ({ type: 'wall', x: 42, z: i + 18 })),
      ...[19, 23, 26, 30].map((z) => ({ type: 'tower', x: 44, z })),
      { type: 'depot', x: 49, z: 22 },
      { type: 'depot', x: 49, z: 26 },
      { type: 'trap', x: 42, z: 17 },
    ],
  },
]
export const layoutOf = (s, name) => ({
  name,
  f: s.players[0].f,
  items: s.entities
    .filter((e) => building(e) && e.type !== 'hq')
    .map(({ type, x, z }) => ({ type, x, z })),
})
export function validateLayout(l) {
  if (
    !l ||
    ![0, 1, 2].includes(l.f) ||
    typeof l.name !== 'string' ||
    !l.name.trim() ||
    !Array.isArray(l.items) ||
    !l.items.length ||
    l.items.length > 100
  )
    return false
  const s = createGame({ mode: 'editor', f: l.f })
  for (const a of l.items)
    if (!a || command(s, 0, { kind: 'build', type: a.type, x: a.x, z: a.z })) return false
  return true
}
function refresh(s) {
  for (const [i, p] of s.players.entries()) {
    const own = s.entities.filter((e) => e.p === i && building(e))
    const chain = own.filter((e) => e.type === 'hq')
    if (p.f !== 1 && s.mode !== 'raid' && s.mode !== 'editor')
      for (const a of chain) {
        for (const b of own)
          if (!b.work && b.type === 'depot' && !chain.includes(b) && dist(a, b) <= (p.f === 2 ? 9 : 12))
            chain.push(b)
      }
    for (const b of own)
      b.offline =
        p.f !== 1 &&
        !['editor', 'raid'].includes(s.mode) &&
        !chain.some((a) => dist(a, b) <= (p.f === 2 ? 9 : 12)) &&
        !['wall', 'gate', 'trap'].includes(b.type)
    const fog = new Uint8Array(W * H),
      reveal = new Uint8Array(W * H)
    if (s.mode === 'editor' || i === 2) {
      fog.fill(1)
      reveal.fill(1)
    } else
      for (const e of s.entities) {
        if (team(s, e.p) !== p.team || e.type === 'trap') continue
        const detect = e.type === 3 || e.type === 'tower'
        const r =
          (detect ? 11 : e.kind === 'building' ? 9 : 7) +
          (s.land[key(e.x, e.z)] || 0) -
          (s.weather.snow ? 2 : 0)
        for (let x = Math.max(0, Math.ceil(e.x - r)); x <= Math.min(W - 1, e.x + r); x++)
          for (let z = Math.max(0, Math.ceil(e.z - r)); z <= Math.min(H - 1, e.z + r); z++) {
            const d = (e.x - x) ** 2 + (e.z - z) ** 2
            if (d > r * r) continue
            const k = z * W + x
            fog[k] = 1
            p.seen[k] = 1
            if (d < 5 || (detect && d < 64)) reveal[k] = detect && d < 64 ? 2 : Math.max(1, reveal[k])
          }
      }
    p.fog = Array.from(fog)
    p.reveal = Array.from(reveal)
  }
}
export function visible(s, i, e) {
  if (
    e.p < 0 ||
    team(s, e.p) === team(s, i) ||
    e.kind === 'relay' ||
    (s.mode === 'raid' && e.type === 'hq')
  )
    return true
  const p = s.players[i],
    k = key(e.x, e.z)
  return !!p.fog[k] && (e.type !== 'trap' || p.reveal[k] === 2) && (!e.hidden || p.reveal[k] > 0)
}
export function localEffects(s, i) {
  if (!s.effects.length) return []
  const actors = new Map(s.entities.filter((e) => e.p >= 0).map((e) => [e.id, e]))
  const known = (id, x, z, p) =>
    team(s, p) === team(s, i) ||
    (actors.has(id) ? visible(s, i, actors.get(id)) : !!s.players[i].fog[key(x, z)])
  const result = []
  for (const e of s.effects) {
    const source = known(e.source, e.x, e.z, e.p)
    if (e.x2 == null) {
      if (source) result.push(e)
      continue
    }
    if (!known(e.target, e.x2, e.z2, e.to)) continue
    if (source) result.push(e)
    // The player may see an ally take damage without spotting the attacker.
    else
      result.push({
        kind: 'impact',
        x: e.x2,
        z: e.z2,
        x2: e.x2,
        z2: e.z2,
        t: e.t,
        target: e.target,
        to: e.to,
        amount: e.amount,
        fatal: e.fatal,
      })
  }
  return result
}
export function snapshot(s, i) {
  const entities = s.entities
    .filter((e) => visible(s, i, e))
    .map((e) => {
      if (e.p < 0 || (!troop(e) && !building(e))) return e
      const copy = { ...e, route: undefined }
      if (e.p !== i)
        Object.assign(copy, {
          queue: [],
          orders: [],
          rally: undefined,
          goal: undefined,
          job: undefined,
          focus: undefined,
          dest: undefined,
        })
      return copy
    })
  return {
    ...s,
    entities,
    events: s.events.filter((e) => e.p === -1 || e.p === i),
    effects: localEffects(s, i),
    players: s.players.map((p, j) =>
      i === j ? p : { team: p.team, f: p.f, control: p.control, hold: p.hold },
    ),
  }
}
export function canBuild(s, i, type, x, z, ignore) {
  const p = s.players[i],
    edit = s.mode === 'editor'
  if (
    !types.includes(type) ||
    type === 'hq' ||
    s.mode === 'raid' ||
    !Number.isInteger(x) ||
    !Number.isInteger(z)
  )
    return 'Invalid site'
  const b = buildings[type]
  if (p.tier < b.tier) return 'Advance to tier ' + b.tier
  if (!ignore && p.stock < b.cost) return 'Insufficient ' + factions[p.f].resource
  if (edit && Math.hypot(x - 47, z - 24) > 10) return 'Stay within 10 tiles of the keep'
  if (
    !edit &&
    p.f === 2 &&
    !s.entities.some(
      (e) => e.p === i && ['hq', 'depot'].includes(e.type) && ready(e) && dist(e, { x, z }) <= 9,
    )
  )
    return 'Extend your roots with a grove'
  const spots = cells(type, x, z)
  for (const c of spots) {
    if (!inside(c.x, c.z) || s.land[key(c.x, c.z)] < 0 || (!edit && !p.fog[key(c.x, c.z)]))
      return 'Choose visible land'
    if (
      s.entities.some(
        (e) =>
          e.id !== ignore &&
          ((building(e) && cells(e.type, e.x, e.z).some((a) => a.x === c.x && a.z === c.z)) ||
            (['relay', 'ore', 'bridge'].includes(e.kind) && dist(e, c) < 1.25)),
      )
    )
      return 'Site occupied'
  }
  return ''
}
function order(e, o, append = false) {
  if (!append) {
    e.orders = []
    e.route = []
    e.hold = false
    e.focus = null
    e.job = null
    e.retry = 0
  }
  if (o && e.orders.length < 16) e.orders.push(o)
}
export function command(s, i, c) {
  const p = s.players[i],
    edit = s.mode === 'editor'
  if (!p || !c || s.result) return 'Match finished'
  const { kind, type, x, z } = c,
    at = { x, z }
  const sel = Array.isArray(c.ids)
    ? s.entities.filter((e) => e.p === i && (building(e) || troop(e)) && c.ids.includes(e.id))
    : []
  const a = sel[0],
    units = sel.filter(troop),
    target = find(s, c.target)
  if (edit && !['build', 'remove'].includes(kind)) return 'Fortress editor'
  if (kind === 'build' || kind === 'pack') {
    const move =
      kind === 'pack' &&
      p.f === 1 &&
      a &&
      ['camp', 'works', 'depot', 'heater', 'lab'].includes(a.type) &&
      a.type === type &&
      !a.work
    if (kind === 'pack' && !move) return 'Cannot relocate'
    const error = canBuild(s, i, type, x, z, move ? a.id : 0)
    if (error) return error
    const worker =
      near(at, s.entities, (e) => e.p === i && e.type === 0 && !e.orders.length) ??
      near(at, s.entities, (e) => e.p === i && e.type === 0)
    if (!edit && !move && p.f === 0 && !worker) return 'Recruit an engineer first'
    s.entities = s.entities.filter(
      (e) => e.kind !== 'tree' || !cells(type, x, z).some((b) => dist(e, b) < 0.8),
    )
    const work = buildSeconds(type, p.f, edit)
    if (move) {
      a.x = x
      a.z = z
      s.revision++
    } else {
      p.stock -= buildings[type].cost
      const b = structure(s, i, type, x, z, work)
      if (work && p.f === 0) order(worker, { kind: 'repair', target: b.id }, !!worker.orders.length)
    }
    const blocked = grid(s, i)
    for (const u of s.entities)
      if (troop(u) && blocked[key(u.x, u.z)] > 1) Object.assign(u, openSpot(s, i, u.x, u.z, blocked))
    refresh(s)
    return ''
  }
  if (kind === 'gift' && s.mode === 'survival' && p.stock >= 100) {
    p.stock -= 100
    s.players[1 - i].stock += 100
    notify(s, 1 - i, 'Ally sent 100 supplies')
    notify(s, i, 'Sent 100 supplies to your ally')
    return ''
  }
  if (kind === 'doctrine' && level(p) >= 2 && [1, 2].includes(type) && p.branch !== type) {
    if (p.branch && p.reset) return 'Retraining already used'
    if (p.branch) {
      p.reset = true
      p.power = 0
    }
    p.branch = type
    return ''
  }
  if (kind === 'power') {
    const hero = buildingOf(s, i, 8)
    if (!hero || p.cd > 0) return 'Commander unavailable'
    const n = p.branch
    p.cd = 42 - level(p) * 3
    if (!n || (n === 1 && p.f === 0)) {
      for (const u of s.entities)
        if (troop(u) && team(s, u.p) === p.team && dist(u, hero) < 8) {
          if (p.f === 2) {
            heal(s, hero, u, 90)
            u.exposure = 0
          } else if (n) u.shield = s.t + 15
          else u.boost = s.t + 10
        }
    } else
      p.power =
        s.t +
        [
          [0, 15, 16],
          [0, 25, 14],
          [0, 18, 15],
        ][p.f][n]
    s.effects.push({
      x: hero.x,
      z: hero.z,
      ring: true,
      source: hero.id,
      p: i,
      kind: 'power',
      name: factions[p.f].skills[n],
      t: s.t,
    })
    notify(s, i, factions[p.f].skills[n], hero)
    return ''
  }
  if (!a) return 'Select a unit or structure'
  if (kind === 'remove' && building(a) && a.type !== 'hq' && s.mode !== 'raid') {
    p.stock += Math.floor(buildings[a.type].cost * (edit ? 1 : 0.5))
    s.entities.splice(s.entities.indexOf(a), 1)
    s.revision++
    refresh(s)
    return ''
  }
  if (kind === 'train' && ready(a) && trains[a.type]?.includes(type)) {
    if (type === 8 && (buildingOf(s, i, 8) || a.queue.some((b) => b.type === 8) || p.revive > 0))
      return 'Commander unavailable'
    if (
      a.queue.length >= 6 ||
      p.tier < unitTier(type) ||
      p.stock < costs[type] ||
      playerUnits(s, i).length >= CAP
    )
      return 'Check cost, queue, population or tier'
    a.queue.push({ type, time: times[type] })
    p.stock -= costs[type]
    return ''
  }
  if (kind === 'cancel' && building(a) && a.queue.length) {
    p.stock += costs[a.queue.pop().type]
    return ''
  }
  if (kind === 'rally' && building(a) && inside(x, z)) {
    a.rally = at
    return ''
  }
  if (kind === 'auto' && (a.type === 'hq' || a.type === 0)) {
    for (const b of sel) if (b.type === a.type) b.auto = !a.auto
    return ''
  }
  if (kind === 'research' && ready(a) && a.type === 'lab') {
    const cost = type === 'perk' ? 200 : p.tier * 240
    if (p.stock < cost || (type === 'perk' ? p.perk : p.tier >= 3)) return 'Research unavailable'
    p.stock -= cost
    if (type === 'perk') p.perk = true
    else p.tier++
    return ''
  }
  if (
    kind === 'upgrade' &&
    ready(a) &&
    ['wall', 'tower', 'gate'].includes(a.type) &&
    !a.up &&
    p.stock >= 50
  ) {
    p.stock -= 50
    a.up = true
    a.max += 180
    a.hp += 180
    return ''
  }
  if (!units.length) return 'Select troops'
  if (kind === 'skill') {
    for (const u of units)
      if (!(u.skill > s.t) && u.type >= 1 && u.type <= 7) {
        u.skill = s.t + 30
        u.boost = s.t + 7
        if ([1, 4, 7].includes(u.type)) u.shield = s.t + 7
      }
    return ''
  }
  if (['hold', 'stop'].includes(kind)) {
    for (const u of units) {
      order(u)
      u.hold = kind === 'hold'
      if (!u.type) u.auto = false
    }
    return ''
  }
  if (['move', 'march'].includes(kind) && inside(x, z)) {
    const cols = Math.ceil(Math.sqrt(units.length))
    units.forEach((u, j) => {
      const dx = ((j % cols) - (cols - 1) / 2) * 0.94,
        dz = (Math.floor(j / cols) - (Math.ceil(units.length / cols) - 1) / 2) * 0.94
      order(u, { kind, x: clamp(x + dx, 0, W - 1), z: clamp(z + dz, 0, H - 1) }, c.append)
    })
    return ''
  }
  if (!target || !visible(s, i, target)) return 'Target out of sight'
  for (const u of units) {
    let action
    if (hostile(s, u, target) && target.kind !== 'relay') action = 'attack'
    else if (target.kind === 'tree' && kind === 'burn') action = 'burn'
    else if (target.kind === 'bridge' && kind === 'break') action = 'break'
    else if (!u.type) {
      if (
        ['ore', 'scrap', 'tree'].includes(target.kind) ||
        (target.type === 'depot' && u.f === 1 && target.p === i)
      )
        action = 'gather'
      if (
        target.kind === 'bridge' ||
        (building(target) && team(s, u.p) === team(s, target.p) && target.hp < target.max)
      )
        action = 'repair'
    }
    if (action) order(u, { kind: action, target: target.id }, c.append)
  }
  return ''
}

function earn(p, n) {
  p.stock += n
  p.earned += n
}
function finishOrder(u) {
  u.orders.shift()
  u.route = []
  u.retry = 0
  u.job = null
  u.wait = 0
}
function impact(s, a, b, kind, amount, bonus) {
  const [x, z] = center(a),
    [x2, z2] = center(b)
  s.effects.push({
    kind,
    x,
    z,
    x2,
    z2,
    t: s.t,
    source: a.id,
    target: b.id,
    p: a.p,
    to: b.p,
    launch: a.type,
    hit: b.type,
    amount: Math.round(amount),
    bonus,
    fatal: b.hp <= 0,
  })
}
function center(e) {
  const off = building(e) && buildings[e.type].size === 2 ? 0.5 : 0
  return [e.x + off, e.z + off]
}
function heal(s, a, b, value) {
  const amount = Math.min(b.max - b.hp, value)
  if (amount <= 0) return
  b.hp += amount
  impact(s, a, b, 'heal', amount)
}
function hazard(s, b, amount, kind) {
  if (b.hp <= 0) return
  const loss = Math.min(b.hp, amount)
  b.hp -= amount
  impact(s, b, b, kind, loss)
}
function damage(s, a, b, dmg, bonus) {
  if (b.hp <= 0) return
  const p = s.players[a.p],
    q = s.players[b.p]
  if (b.shield > s.t || (b.f === 1 && b.boost > s.t)) dmg *= 0.55
  if (b.f === 0 && b.hold && b.type === 1) dmg *= 0.65
  if (q?.perk && b.f === 0 && [4, 7].includes(b.type)) dmg *= 0.75
  const flank = troop(b) && Math.sin(b.face) * (a.x - b.x) + Math.cos(b.face) * (a.z - b.z) < -0.45
  if (flank) dmg *= p.f === 2 && p.branch === 2 && p.power > s.t ? 2.7 : 1.35
  const loss = Math.min(b.hp, dmg)
  b.hp -= dmg
  const kind =
    a.type === 'trap'
      ? 'snare'
      : a.type === 5
        ? 'siege'
        : a.range <= 2
          ? 'melee'
          : a.type === 8
            ? 'arcane'
            : 'bolt'
  impact(s, a, b, kind, loss, bonus || (flank ? 'Flank' : ''))
  b.hit = s.t
  b.hidden = false
  if (q && (!q.alert || s.t - q.alert > 10)) {
    q.alert = s.t
    notify(s, b.p, label(b) + ' under attack', b)
  }
  if (b.hp <= 0) {
    p.kills++
    p.xp += building(b) ? 35 : 12
    if (b.kind === 'bridge') {
      s.revision++
      notify(s, -1, 'Bridge lost', b)
    }
  }
}
// The inspector uses the same calculation, without target-specific modifiers.
export function attackProfile(s, u, b) {
  const p = s.players[u.p],
    high = b && s.land[key(u.x, u.z)] > s.land[key(b.x, b.z)]
  const boost = u.boost > s.t || (p.f === 1 && p.power > s.t && p.branch === 2)
  const interval = (u.type === 5 ? 2 : u.type === 'tower' ? 1.3 : 1) * (boost ? 0.65 : 1)
  const bonus = u.type === 5 && p.f === 0 && p.branch === 2 && p.power > s.t ? 2 : 1
  // A running start favors Caravan riders. A hidden Covenant unit can ambush once.
  const charge = u.f === 1 && [1, 4, 7].includes(u.type) && u.walk > s.t - 0.4 && !(u.fired > s.t - 4)
  const ambush = u.f === 2 && u.hidden
  const terrainBonus = (charge ? 1.85 : 1) * (ambush ? 1.65 : 1) * (u.fuel === 0 ? 0.68 : 1)
  const strength =
    terrainBonus *
    (u.dmg || (u.type === 'hq' ? 22 : u.up ? 34 : 24)) *
    (high ? 1.2 : 1) *
    bonus *
    (u.type === 5 && b && building(b) ? 3 : 1) *
    (1 + (p.tier - 1) * 0.12) *
    (u.type === 8 ? 1 + level(p) * 0.15 : 1)
  return { strength, interval, bonus: ambush ? 'Ambush' : charge ? 'Charge' : high ? 'High ground' : '' }
}
function fire(s, u, b) {
  if (u.cool > 0) return
  const { strength, interval, bonus } = attackProfile(s, u, b)
  u.cool = interval
  damage(s, u, b, strength, bonus)
  u.fired = s.t
  u.hidden = false
}
export function movementSpeed(s, u) {
  if (u.frozen > s.t) return 0
  const p = s.players[u.p]
  return (
    u.speed *
    (u.fuel === 0 ? 0.6 : 1) *
    (u.boost > s.t || (p.f === 2 && p.branch === 2 && p.power > s.t) ? 1.5 : 1) *
    (p.perk && u.f === 1 ? 1.25 : 1) *
    (s.weather.snow ? 0.82 : 1) *
    (u.exposure > 6 ? 0.65 : 1)
  )
}
function advance(s, u, a, r, ctx, breach = false) {
  const blocks = ctx.grids[u.p],
    k = key(a.x, a.z)
  if (dist(u, a) <= r) {
    u.route = []
    return true
  }
  if (u.retry > s.t && u.revision === s.revision && u.dest === k) return false
  if (!u.route.length || (u.dest !== k && s.t - u.plan > 0.45) || u.revision !== s.revision) {
    const goal = openSpot(s, u.p, a.x, a.z, blocks, u)
    u.route = path(blocks, u, goal, breach)
    u.dest = k
    u.revision = s.revision
    u.plan = s.t
    if (!u.route.length) {
      u.retry = s.t + 1.6
      return false
    }
  }
  const next = u.route[0],
    id = blocks[key(next.x, next.z)]
  if (id) {
    const b = ctx.ids.get(id - 1)
    if (b && hostile(s, u, b)) fire(s, u, b)
    else {
      u.route = []
      u.retry = s.t + 1
    }
    return false
  }
  const d = dist(u, next)
  const speed = movementSpeed(s, u) * dt
  const step = Math.min(1, speed / Math.max(0.0001, d))
  u.face = Math.atan2(next.x - u.x, next.z - u.z)
  u.x += (next.x - u.x) * step
  u.z += (next.z - u.z) * step
  u.walk = s.t
  if (d <= speed) {
    u.route.shift()
    if (!u.route.length) return true
  }
  return false
}
function labor(s, u, o, ctx) {
  const p = s.players[u.p]
  if (u.cargo) {
    const home = near(
      u,
      ctx.builds,
      (e) => e.p === u.p && ready(e) && (e.type === 'hq' || (u.f === 0 && e.type === 'depot')),
    )
    if (!home || !advance(s, u, home, 2.15, ctx) || dist(u, home) > 2.55) return
    earn(p, u.cargo)
    u.cargo = 0
    if (o?.kind === 'gather' && !ctx.ids.has(o.target)) finishOrder(u)
    return
  }
  let a = ctx.ids.get(o?.target ?? u.job)
  if (!a || a.dead || a.offline || a.burning || (!o && a.work === 0 && a.type !== 'depot')) {
    if (o) {
      finishOrder(u)
      return
    }
    if (u.search > s.t) return
    u.search = s.t + 1
    a =
      near(u, s.entities, (e) => e.kind === 'scrap' && !e.dead, 7) ??
      near(
        u,
        s.entities,
        (e) =>
          !e.dead &&
          !e.burning &&
          [e.kind === 'ore', e.type === 'depot' && ready(e) && e.p === u.p, e.kind === 'tree'][u.f],
      )
    if (!a) {
      u.job = null
      return
    }
    u.job = a.id
  }
  if (!advance(s, u, a, a.type === 'depot' ? 1.8 : 1, ctx) || dist(u, a) > 2.4) return
  u.wait = (u.wait || 0) + dt
  if (u.wait < (a.kind === 'scrap' ? 1 : 4)) return
  u.wait = 0
  if (a.kind === 'scrap') {
    a.dead = true
    u.cargo = u.f === 1 ? 60 : 30
  } else if (a.type === 'depot') {
    const b = buildingOf(s, u.p, 'hq')
    u.cargo = Math.floor(9 + (b ? dist(a, b) * 1.5 : 0)) * (p.power > s.t && p.branch === 1 ? 2 : 1)
  } else u.cargo = a.kind === ['ore', '', 'tree'][u.f] ? 18 : 6
  u.job = null
}
function act(s, u, ctx) {
  const p = s.players[u.p],
    o = u.orders[0],
    target = o?.target && (ctx.ids.get(o.target) || find(s, o.target))
  if (u.frozen > s.t || u.hp <= 0) return
  u.cool -= dt
  if (o?.target && (!target || target.dead || (target.hp <= 0 && target.kind !== 'bridge'))) {
    finishOrder(u)
    return
  }
  if (o?.kind === 'move') {
    if (advance(s, u, o, 0.24, ctx)) finishOrder(u)
    return
  }
  if (o?.kind === 'repair') {
    if (target.hp >= target.max && !target.work) {
      finishOrder(u)
      return
    }
    const reach = target.kind === 'bridge' ? 4 : target.type === 'hq' ? 2.4 : 1.9
    if (advance(s, u, target, reach, ctx) && dist(u, target) < reach + 0.2) {
      if (target.work) construct(target, dt * (u.p === target.p ? 1 : 0.7))
      else {
        if (target.kind === 'bridge' && target.hp <= 0) {
          s.revision++
          target.hp = 0
        }
        target.hp = Math.min(target.max, target.hp + dt * 18)
      }
    }
    return
  }
  if (o?.kind === 'burn' || o?.kind === 'break') {
    if (o.kind === 'break' && target.hp <= 0) {
      finishOrder(u)
      return
    }
    if (advance(s, u, target, 4, ctx) && dist(u, target) < 4.4) {
      if (o.kind === 'burn') {
        target.burning = s.t + 8
        finishOrder(u)
      } else fire(s, u, target)
    }
    return
  }
  if (o?.kind === 'gather' || (!o && u.type === 0 && u.auto)) {
    labor(s, u, o, ctx)
    return
  }
  const reach = rangeOf(s, u)
  if (u.type === 6 && u.cool <= 0) {
    const hurt = near(u, ctx.units, (b) => b.hp > 0 && team(s, b.p) === p.team && b.hp < b.max - 5, 5)
    if (hurt) {
      heal(s, u, hurt, 19)
      u.cool = 1
      return
    }
  }
  let b = target || ctx.ids.get(u.focus)
  if (b && (!hostile(s, u, b) || !visible(s, u.p, b) || (!target && dist(u, b) > 10))) {
    b = null
    u.focus = null
    if (target) {
      finishOrder(u)
      return
    }
  }
  if (!b && (s.tick + u.id) % 6 === 0) {
    const radius = u.hold ? reach : Math.max(reach, 6.5)
    b = near(u, ctx.targets, (e) => hostile(s, u, e) && visible(s, u.p, e) && e.type !== 'trap', radius)
    u.focus = b?.id
  }
  if (b) {
    const range = reach + (building(b) ? buildings[b.type].size * 0.54 : 0)
    if (dist(u, b) <= range) {
      u.face = Math.atan2(b.x - u.x, b.z - u.z)
      fire(s, u, b)
    } else if (!u.hold) advance(s, u, b, range, ctx, true)
  } else if (o?.kind === 'march' && advance(s, u, o, 0.4, ctx, true)) finishOrder(u)
}
function construct(b, amount) {
  const progress = Math.min(b.work, amount)
  b.work -= progress
  b.hp = Math.min(b.max, b.hp + (b.max * 0.75 * progress) / b.total)
}
function factory(s, b, ctx) {
  if (b.hp <= 0) return
  if (b.work) {
    if (b.f === 2 && !b.offline) construct(b, dt)
    return
  }
  if (b.offline) return
  if (b.type === 'tower' || b.type === 'hq' || b.type === 'trap') {
    b.cool -= dt
    if (b.cool <= 0 && (s.tick + b.id) % 5 === 0) {
      const a = near(b, ctx.units, (e) => hostile(s, b, e) && visible(s, b.p, e), rangeOf(s, b))
      if (a) {
        if (b.type === 'trap') {
          a.frozen = s.t + 4
          damage(s, b, a, 45)
          b.hp = 0
        } else fire(s, b, a)
      }
    }
  }
  if (
    b.auto &&
    !b.queue.length &&
    s.tick % 20 === 0 &&
    ctx.units.filter((e) => e.p === b.p && e.type === 0).length < 10
  )
    command(s, b.p, { kind: 'train', type: 0, ids: [b.id] })
  const q = b.queue[0]
  if (q && (q.time -= dt) <= 0 && ctx.units.filter((e) => e.p === b.p).length < CAP) {
    const pos = openSpot(s, b.p, b.x + (b.x > 32 ? -2 : 2), b.z + 1, ctx.grids[b.p])
    const u = recruit(s, b.p, q.type, pos.x, pos.z)
    ctx.units.push(u)
    ctx.ids.set(u.id, u)
    if (b.rally) order(u, { kind: 'march', ...b.rally })
    b.queue.shift()
  }
}
function environment(s, ctx) {
  const heat = ctx.builds.filter((e) => ready(e) && ['hq', 'heater'].includes(e.type)).concat(ctx.relays)
  for (const u of ctx.units) {
    const p = s.players[u.p]
    if (u.fuel != null) {
      const linked = ctx.builds.some(
        (e) => e.p === u.p && ready(e) && ['hq', 'depot'].includes(e.type) && dist(u, e) <= 12,
      )
      if (!linked && u.fuel === 1) notify(s, u.p, 'Low fuel • return to a depot', u)
      u.fuel = linked ? 35 : Math.max(0, u.fuel - 1)
    }
    const forest = near(u, ctx.trees, (b) => !b.burning, 1.4)
    u.hidden = !!(
      (forest || (u.f === 1 && p.branch === 2 && p.power > s.t)) &&
      !(u.fired > s.t - 3) &&
      !(u.hit > s.t - 3)
    )
    if (u.shield > s.t || (u.f === 2 && (forest || (p.perk && !(u.hit > s.t - 4)))))
      u.hp = Math.min(u.max, u.hp + 4)
    if (
      s.weather.cold &&
      !heat.some((a) => team(s, a.p) === p.team && dist(u, a) <= (a.type === 'hq' ? 9 : 6))
    ) {
      if (++u.exposure > 8) hazard(s, u, u.type === 8 ? 5 : 3, 'frost')
    } else u.exposure = Math.max(0, u.exposure - 4)
    if (near(u, ctx.trees, (b) => b.burning, 1.4)) hazard(s, u, 9, 'burn')
  }
  for (const b of ctx.builds) {
    const p = s.players[b.p]
    if (b.f === 2 && p.branch === 1 && p.power > s.t) b.hp = Math.min(b.max, b.hp + 20)
    if (b.f === 2 && b.type === 'depot' && ready(b) && near(b, ctx.trees, (e) => !e.burning, 6))
      earn(p, 3)
    if (b.type === 'hq' && s.mode !== 'raid') earn(p, 1)
  }
  for (const a of ctx.trees)
    if (a.burning) {
      if (s.t >= a.burning) {
        a.dead = true
        continue
      }
      if (s.tick % 60 === 0) {
        const next = near(a, ctx.trees, (b) => !b.burning, 1.65)
        if (next) next.burning = s.t + 8
      }
    }
  for (const a of ctx.relays) {
    const troops = ctx.units.filter((u) => dist(u, a) < 3 && u.p !== 2)
    const sides = new Set(troops.map((u) => team(s, u.p)))
    if (sides.size === 1 && team(s, a.p) !== team(s, troops[0].p)) {
      if (a.claim !== troops[0].p) {
        a.claim = troops[0].p
        a.capture = 0
      }
      if (++a.capture >= 6) {
        a.p = a.claim
        a.capture = 0
        notify(s, -1, 'Heat relay captured', a)
        s.players[a.p].xp += 40
      }
    } else a.capture = 0
    if (a.p >= 0) earn(s.players[a.p], 2)
  }
}
function cpu(s, i, ctx) {
  const p = s.players[i],
    base = buildingOf(s, i, 'hq')
  if (!base || s.t < p.nextAI) return
  p.nextAI = s.t + [7, 4, 2.5][s.difficulty]
  const army = ctx.units.filter((e) => e.p === i && e.type !== 0),
    coop = s.mode === 'survival'
  base.auto = ctx.units.filter((e) => e.p === i && !e.type).length < 5 + s.difficulty
  const count = (k) => ctx.builds.filter((e) => e.p === i && e.type === k).length
  // Rally the main force on relay ground until the late assault. Fast scouts can raid ahead.
  if (!coop && s.t < [900, 840, 735][s.difficulty]) {
    for (const u of army)
      if (u.type !== 3 && (i === 0 ? u.x > 45 : u.x < 18)) {
        const back = near(u, ctx.relays, () => true)
        order(u, { kind: 'move', x: back.x, z: back.z })
      }
  }
  const enemy = ctx.targets.filter((e) => hostile(s, base, e) && visible(s, i, e))
  const goal = !count('lab')
    ? 'lab'
    : !count('tower')
      ? 'tower'
      : p.tier >= 2 && !count('works')
        ? 'works'
        : count('depot') < 2
          ? 'depot'
          : count('camp') < 2
            ? 'camp'
            : count('tower') < 3
              ? 'tower'
              : null
  if (goal && p.stock >= buildings[goal].cost) {
    for (let j = 0; j < 45; j++) {
      const x = base.x + Math.round(Math.cos(j * 2.4) * (5 + (j % 4))),
        z = base.z + Math.round(Math.sin(j * 2.4) * (5 + (j % 4)))
      if (!command(s, i, { kind: 'build', type: goal, x, z })) break
    }
  }
  const lab = buildingOf(s, i, 'lab')
  if (lab && p.stock >= p.tier * 240)
    command(s, i, { kind: 'research', type: p.tier === 3 ? 'perk' : 'tier', ids: [lab.id] })
  if (!buildingOf(s, i, 8)) command(s, i, { kind: 'train', type: 8, ids: [base.id] })
  for (const b of ctx.builds)
    if (
      b.p === i &&
      ['camp', 'works'].includes(b.type) &&
      b.queue.length < 2 &&
      !(ready(lab) && p.tier < 3 && army.length > 10 && p.stock < 550)
    ) {
      const list = b.type === 'camp' ? [1, 2, 3, 2, 1] : [4, 5, 6, p.tier === 3 ? 7 : 5]
      const k = list[(Math.floor(s.t / 6) + b.id) % list.length]
      command(s, i, { kind: 'train', type: k, ids: [b.id] })
    }
  if (level(p) > 1 && !p.branch) p.branch = i === 1 ? 2 : 1
  const hero = buildingOf(s, i, 8)
  if (hero && near(hero, enemy, () => true, 7)) command(s, i, { kind: 'power' })
  const invader = near(base, enemy, (e) => troop(e), 12)
  if (invader || (s.weather.cold && s.t < 900)) {
    for (const u of army) order(u, { kind: 'march', x: invader?.x ?? base.x, z: invader?.z ?? base.z })
    return
  }
  if (coop) {
    const threat = near(base, enemy, () => true, 40)
    for (const u of army)
      if (!u.orders.length || threat) order(u, { kind: 'march', x: threat?.x ?? 18, z: threat?.z ?? 26 })
    return
  }
  if (s.t > 45 && army.length >= 5 && s.t < p.attackAt) {
    const scout = army.find((a) => a.type === 3 && !a.orders.length)
    const point = ctx.relays.find((e) => e.p !== i)
    if (scout && point) order(scout, { kind: 'march', x: point.x, z: point.z })
  }
  if (s.t >= p.attackAt || s.t >= 900) {
    const points = ctx.relays.filter((a) => a.p !== i),
      depot = enemy.find((e) => e.type === 'depot' || e.type === 0)
    const push = s.t >= [900, 840, 735][s.difficulty] && s.t < 900
    army.forEach((u, j) => {
      const dest =
        depot && u.type === 3
          ? depot
          : push
            ? home(1 - i, s.mode)
            : points.length
              ? points[j % Math.min(2, points.length)]
              : ctx.relays[j % 3]
      if (u.orders[0]?.kind !== 'move' && (!u.orders.length || s.t < 900))
        order(u, { kind: 'march', x: dest.x, z: dest.z })
    })
    p.attackAt = s.t + [142, 102, 75][s.difficulty]
  }
}
function rules(s, ctx) {
  const [a, b] = s.players,
    h0 = buildingOf(s, 0, 'hq'),
    h1 = buildingOf(s, 1, 'hq')
  function win(winner, reason) {
    s.result = { winner, reason }
  }
  if (s.mode === 'raid') {
    const left = ctx.builds.filter((e) => e.p === 1 && e.hp > 0).length
    const alive = ctx.units.filter((e) => e.p === 0 && e.hp > 0).length
    s.score = Math.round((1 - left / s.total) * 600) + alive * 10 + (!h1 ? 400 : 0)
    if (!h1 || s.t >= 240 || !alive)
      win(!h1 ? 0 : 1, !h1 ? 'Fortress breached' : !alive ? 'Expedition lost' : 'Time expired')
  } else if (s.mode === 'survival') {
    if (!h0 && !h1) win(1, 'Both strongholds fell')
    if (s.t >= s.nextWave) {
      s.wave++
      const boss = s.wave % 5 === 0
      const n = Math.min(65, 6 + s.wave * 3)
      for (let j = 0; j < n; j++) {
        const u = recruit(
          s,
          2,
          boss && j < 4 ? 7 : 1 + ((j + s.wave) % Math.min(6, 2 + s.wave)),
          57 + (j % 4),
          7 + ((j * 7 + s.wave * 5) % 34),
        )
        u.hp = u.max = Math.floor(u.max * (1 + s.wave * 0.085))
        const dest = (j % 2 ? h0 : h1) ?? h0 ?? h1
        if (dest) order(u, { kind: 'march', x: dest.x, z: dest.z })
      }
      s.nextWave += 110
      notify(s, -1, (boss ? 'Elite wave ' : 'Wave ') + s.wave + ' approaches', { x: 57, z: 24 })
    }
  } else if (!h0 || !h1) win(!h0 && !h1 ? -1 : h0 ? 0 : 1, 'Headquarters destroyed')
  else if (s.t >= 900 && s.mode === 'skirmish') {
    for (const i of [0, 1]) {
      const p = s.players[i],
        n = ctx.relays.filter((a) => a.p === i).length
      p.control += n
      p.hold = n >= 2 ? p.hold + 1 : 0
      if (p.hold >= 90 * HZ) win(i, 'Held the majority for 90 seconds')
    }
    if (!s.result && s.t >= 1200) {
      const diff = a.control - b.control || h0.hp / h0.max - h1.hp / h1.max
      win(diff === 0 ? -1 : diff > 0 ? 0 : 1, 'Final storm judgment')
    }
  }
}
const cache = new WeakMap()
export function step(s) {
  if (s.result || s.mode === 'editor') return
  s.t = ++s.tick / HZ
  const old = s.weather
  s.weather = weather(s.t, s.mode)
  if (old.ice !== s.weather.ice) s.revision++
  if (old.name !== s.weather.name) notify(s, -1, s.weather.name + ' • ' + s.weather.info)
  let grids = cache.get(s)
  if (grids?.rev !== s.revision) {
    grids = s.players.map((_, i) => grid(s, i))
    grids.rev = s.revision
    cache.set(s, grids)
    for (const u of s.entities)
      if (troop(u) && grids[u.p][key(u.x, u.z)] === 1) {
        Object.assign(u, openSpot(s, u.p, u.x, u.z, grids[u.p]))
        hazard(s, u, u.max * 0.3, 'ice')
      }
  }
  const ctx = { grids, ids: new Map(), units: [], builds: [], trees: [], relays: [], targets: [] }
  for (const e of s.entities) {
    ctx.ids.set(e.id, e)
    if (troop(e)) ctx.units.push(e)
    if (building(e)) ctx.builds.push(e)
    if (troop(e) || building(e)) ctx.targets.push(e)
    if (e.kind === 'tree') ctx.trees.push(e)
    if (e.kind === 'relay') ctx.relays.push(e)
  }
  if (s.tick % 6 === 0) refresh(s)
  if (s.tick % HZ === 0) environment(s, ctx)
  for (const [i, p] of s.players.entries()) {
    p.cd = Math.max(0, p.cd - dt)
    p.revive = Math.max(0, p.revive - dt)
    if (p.bot) cpu(s, i, ctx)
  }
  for (const b of ctx.builds) factory(s, b, ctx)
  const space = new Map()
  for (const u of ctx.units) {
    act(s, u, ctx)
    const k = key(u.x, u.z),
      other = space.get(k)
    if (other && dist(u, other) < 0.65) {
      const angle = dist(u, other) < 0.02 ? u.id * 1.5 : Math.atan2(u.z - other.z, u.x - other.x)
      const x = u.x + 0.06 * Math.cos(angle),
        z = u.z + 0.06 * Math.sin(angle)
      if (inside(x, z) && !grids[u.p][key(x, z)]) {
        u.x = x
        u.z = z
      }
    }
    space.set(k, u)
  }
  for (const e of ctx.targets)
    if (e.hp <= 0) {
      e.dead = true
      if (e.type === 8) s.players[e.p].revive = 30
      if (building(e)) s.revision++
      s.players[e.p].losses++
      spawn(s, 'scrap', e.x, e.z, { expires: s.t + 95 })
    }
  s.entities = s.entities.filter((e) => !e.dead && !(e.expires < s.t))
  s.effects = s.effects.filter((e) => s.t - e.t < 1.12)
  rules(s, ctx)
}
