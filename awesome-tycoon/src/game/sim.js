import {
  DAY,
  GATE,
  key,
  pos,
  dist,
  plot,
  catalog as C,
  roles,
  traits,
  personalities,
  events,
  defaults,
  tech,
  tier,
  nowDay,
  night,
  newLedger,
  profit,
  levelCost,
  maxStock,
  rand,
  pick,
  name,
  clamp,
  capacity,
  price,
  queueTime,
  tiers,
  themes,
} from './catalog.js'
import { layout, walk, construct, makeBuilding, transact, note } from './layout.js'
const DT = 0.2
function candidate(g, role) {
  const trait = pick(g, traits)
  return {
    role,
    trait,
    name: name(g),
    wage: roles[role] + (trait === 'Expert' ? 24 : trait === 'Swift' ? 10 : 0),
    look: Math.floor(rand(g) * 120),
  }
}
function hire(g, person, p = GATE) {
  g.staff.push({
    ...person,
    ...pos(p),
    cell: p,
    id: ++g.id,
    face: 0,
    energy: 100 - ((g.staff.length * 7) % 33),
    level: 1,
    shift: 'All day',
    zone: -1,
    state: 'Ready',
    thought: 'Ready to help!',
  })
}
function spawn(g, p = GATE, initial = false) {
  const a = {
    ...pos(p),
    cell: p,
    id: ++g.id,
    face: 0,
    look: Math.floor(rand(g) * 120),
    name: name(g),
    kind: pick(g, personalities),
    state: 'Looking',
    age: initial ? rand(g) * 65 : 0,
    limit: 110 + rand(g) * 80,
    budget: Math.round(35 + rand(g) * 60) - g.admission,
    spent: g.admission,
    history: ['Gate $' + g.admission],
    happy: 78 + rand(g) * 14,
    hunger: rand(g) * 55,
    thirst: rand(g) * 54,
    fatigue: rand(g) * 32,
    bladder: rand(g) * 36,
    souvenir: rand(g) * 65,
    thought: 'What should I ride first?',
    rides: 0,
  }
  g.guests.push(a)
  if (!initial) {
    transact(g, 'Admission', g.admission)
    g.ledger.visits++
  }
  g.visits++
}
function startPark(g) {
  const build = (...args) => g.items.push(makeBuilding(g, ...args))
  const pave = (x, z, type = 'path') => (g.paths[key(x, z)] = type)
  for (let i = -9; i <= 9; i++) {
    for (const z of [-8, 0, 1, 8]) pave(i, z, z === 1 ? 'plaza' : 'path')
    if (i >= -8 && i <= 8) for (const x of [-9, 9]) pave(x, i)
  }
  for (let z = -8; z <= 0; z++) for (let x = -1; x <= 1; x++) pave(x, z, x === 0 ? 'path' : 'plaza')
  for (let z = 2; z <= 8; z++) for (const x of [-2, 2]) pave(x, z)
  for (let x = -2; x <= 2; x++) for (const z of [2, 6, 7, 8]) pave(x, z)
  for (let z = 9; z <= 11; z++) for (let x = -1; x <= 1; x++) pave(x, z, x === 0 ? 'path' : 'plaza')
  build('wheel', -5, -4)
  build('carousel', 5, -4)
  for (const s of [-1, 1]) {
    for (let i = 3; i <= 5; i++) pave(i * s, -1, 'queue')
    pave(6 * s, -1)
    for (let i = 3; i <= 6; i++) pave(i * s, 2)
    for (let i = 4; i <= 6; i++) pave(i * s, 6)
    build('lamp', 8 * s, 2)
    build('lamp', 3 * s, 7)
    build('lamp', 2 * s, -6)
    build('tree', 8 * s, -6)
    build('hedge', 8 * s, -5)
    build('tree', 4 * s, 5)
    build('flowers', 4 * s, 4)
    build('flowers', 3 * s, 3)
    build('hedge', 3 * s, 4)
    build('bin', 8 * s, 3)
    build('bin', 2 * s, -2)
    build('bench', 7 * s, 7)
    build('bench', 2 * s, -4, 1)
    build('tree', 10 * s, 5)
    build('tree', 11 * s, -2)
    build('tree', 10 * s, -7)
    build('lamp', 9 * s, 9)
    build('sign', 8 * s, -1, s === 1 ? 2 : 0)
    for (let i = 2; i <= 9; i++)
      build(i === 3 || i === 7 ? 'tree' : i % 2 ? 'hedge' : 'flowers', s * i, 10)
    for (const i of [3, 7, 9]) build(i % 3 ? 'tree' : 'flowers', s * i, -10)
  }
  build('burger', -6, 4, 2)
  build('soda', 6, 4, 2)
  build('wc', 0, -10)
  build('fountain', 0, 4)
}
export function createGame(options = {}, seed = 7293) {
  const o = { ...defaults, ...options }
  const g = {
    version: 1,
    mode: options.sandbox ? 'Sandbox' : 'Career',
    options: o,
    seed,
    time: 0,
    tick: 0,
    id: 0,
    rev: 0,
    speed: 1,
    cash: o.funds,
    admission: 8,
    visits: 0,
    items: [],
    staff: [],
    guests: [],
    paths: {},
    land: { 4: 0 },
    theme: 0,
    ledger: newLedger(),
    history: [],
    news: [],
    tech: {},
    policy: { dispatch: true, stock: true, pricing: false, cover: true, clean: 2, repair: 65 },
    satisfaction: 85,
    reputation: 82,
    crowd: {},
    traffic: {},
    litter: {},
    debt: 0,
    shortfall: 0,
    arrival: 0,
    nextEvent: 130,
    trend: 0,
    undo: [],
    redo: [],
    clipboard: [],
    candidates: {},
    show: 0,
    won: false,
    bankrupt: false,
    season: 0,
    fx: [],
    lastTier: 0,
  }
  if (o.land) for (let i = 0; i < 9; i++) g.land[i] = i % 3
  if (o.unlocked) for (const n in tech) g.tech[n] = true
  startPark(g)
  for (const [role, x, z] of [
    ['Operator', -5, -1],
    ['Operator', 5, -1],
    ['Vendor', -6, 2],
    ['Vendor', 6, 2],
    ['Janitor', 2, 7],
    ['Mechanic', 9, -1],
  ])
    hire(g, candidate(g, role), key(x, z))
  for (let i = 0; i < 42; i++) spawn(g, pick(g, layout(g).all), true)
  for (const role in roles)
    g.candidates[role] = [candidate(g, role), candidate(g, role), candidate(g, role)]
  adjustStaff(g)
  for (const a of g.guests) choose(g, a)
  return g
}
function fx(g, b, text, kind = 'sale') {
  if (g.fx.length >= 18) g.fx.shift()
  g.fx.push({ x: b.x, z: b.z, text, kind, t: g.time })
}
export const onDuty = (g, s) => s.shift === 'All day' || (s.shift === 'Early') === g.time % DAY < 60
export const hasManager = (g) => g.staff.some((s) => s.role === 'Manager' && onDuty(g, s) && !s.break)
function give(s, task, k, id) {
  s.task = task
  s.dest = k
  s.job = id
  s.state = task
}
function adjustStaff(g) {
  const m = layout(g),
    people = g.staff,
    managed = hasManager(g)
  const live = [...m.rides, ...m.shops].filter((b) => b.open && m.doors[b.id].ok)
  for (const b of g.items) {
    b.worker = null
    b.autoPrice =
      g.policy.pricing && managed && C[b.type].price
        ? Math.ceil(b.price * (b.queue.length > 3 ? 1.2 : g.event?.type === 0 ? 0.8 : 1))
        : null
  }
  for (const s of people) {
    if (!onDuty(g, s)) {
      give(s, 'Off shift')
      continue
    }
    if (s.break || s.energy < 6) {
      s.break = true
      const lounge = live.find((b) => b.type === 'lounge')
      give(s, 'Resting', lounge ? m.doors[lounge.id].enter : GATE, lounge?.id)
    } else if (s.task !== 'Manual' || !(s.dest in m.network)) give(s, null)
  }
  function assign(task, k, role, b, backup = false) {
    if (!(k in m.network)) return
    const p = pos(k)
    let best = Infinity,
      chosen
    for (const s of people) {
      if (s.task || (s.role !== role && !(backup && ['Vendor', 'Operator'].includes(s.role)))) continue
      if ((s.zone !== -1 && s.zone !== plot(p.x, p.z)) || (s.fixed && s.fixed !== b?.id)) continue
      if (!g.policy.dispatch && !s.fixed && ['Mechanic', 'Janitor'].includes(role)) continue
      const score = dist(s, p) + (s.fixed ? -200 : s.role !== role ? 100 : 0)
      if (score < best) {
        chosen = s
        best = score
      }
    }
    if (chosen) give(chosen, task, k, b?.id)
  }
  for (const b of [...live].sort((a, b) => a.condition - b.condition)) {
    if (
      C[b.type].cap &&
      (b.condition < 30 || b.outage || (g.tech.service && b.condition < g.policy.repair))
    )
      assign('Repairing', m.doors[b.id].enter, 'Mechanic', b)
  }
  for (const b of live
    .filter((b) => C[b.type].role)
    .sort((a, b) => (b.priority || 0) - (a.priority || 0))) {
    assign('Operating', m.doors[b.id].enter, C[b.type].role, b, managed && g.policy.cover)
    if (
      C[b.type].price &&
      C[b.type].need &&
      b.stock <= 10 &&
      g.tech.supply &&
      g.policy.stock &&
      (g.options.free || g.cash >= 200)
    )
      restock(g, b)
  }
  for (const [k, count] of Object.entries(g.litter).sort((a, b) => b[1] - a[1])) {
    if (count >= g.policy.clean || g.time % 10 < 1) assign('Cleaning', +k, 'Janitor')
  }
  for (const s of people) {
    if (!s.task) {
      const cells = s.zone === -1 ? m.all : m.all.filter((k) => plot(pos(k).x, pos(k).z) === s.zone)
      if (!s.patrol || s.cell === s.patrol || !cells.includes(s.patrol))
        s.patrol = pick(g, cells) || GATE
      give(
        s,
        s.role === 'Entertainer' ? 'Performing' : s.role === 'Manager' ? 'Managing' : 'Patrolling',
        s.patrol,
      )
    }
    if (s.task === 'Operating' && s.cell === s.dest && m.buildings[s.job])
      m.buildings[s.job].worker = s.id
  }
}
function work(g, s) {
  if (!onDuty(g, s)) {
    s.energy = clamp(s.energy + DT)
    s.thought = 'See you next shift!'
    return
  }
  const b = layout(g).buildings[s.job]
  s.energy = clamp(s.energy - DT * (s.trait === 'Tireless' ? 0.22 : 0.32) * (1 - (s.level - 1) * 0.12))
  if (!walk(g, s, s.dest, (s.trait === 'Swift' ? 3.4 : 2.45) + s.level * 0.12, DT)) {
    s.thought = 'On my way · ' + (s.task || 'ready')
    return
  }
  if (s.task === 'Resting') {
    s.thought = 'Taking a little break.'
    s.energy = clamp(s.energy + DT * (b ? 15 : 8))
    if (s.energy >= 95) {
      s.break = false
      give(s, null)
    }
  } else if (s.task === 'Repairing' || (s.task === 'Manual' && s.role === 'Mechanic' && b)) {
    if (!b) return give(s, null)
    s.thought = 'Almost good as new.'
    if (b.condition < 100 || b.outage) {
      b.condition = clamp(b.condition + DT * 14 * s.level * (s.trait === 'Expert' ? 1.5 : 1))
      if (b.outage || b.condition >= 100) {
        b.outage = false
        transact(g, 'Maintenance', -32, b)
        fx(g, b, 'Fixed!', 'repair')
        give(s, null)
      }
    } else give(s, null)
  } else if (s.task === 'Cleaning' || (s.task === 'Manual' && s.role === 'Janitor')) {
    delete g.litter[s.cell]
    s.thought = 'All clean!'
    give(s, null)
  } else if (s.task === 'Operating' && b) {
    b.worker = s.id
    s.thought = 'Welcome to ' + C[b.type].name + '!'
  } else if (s.task === 'Manual') give(s, null)
  else
    s.thought =
      s.role === 'Entertainer'
        ? 'Time for a dance!'
        : s.role === 'Manager'
          ? 'Reviewing the numbers.'
          : 'Keeping an eye on things.'
}
function restock(g, b) {
  const cost = (maxStock(g) - b.stock) * (g.event?.type === 3 ? 4 : 2)
  if (g.cash < cost && !g.options.free) return 'Need funds for delivery'
  transact(g, 'Supplies', -cost, b)
  b.stock = maxStock(g)
}
export function problem(g, b) {
  if (!b.open) return 'Closed'
  if (!layout(g).doors[b.id]?.ok) return 'No path to gate'
  if (b.outage) return 'Power outage'
  if (b.condition <= 0) return 'Broken down'
  if (!b.stock) return 'Out of stock'
  if (C[b.type].role && !b.worker) return 'Needs ' + C[b.type].role.toLowerCase()
  return ''
}
function choose(g, a) {
  const m = layout(g)
  let best = -Infinity,
    choice
  const thrill = a.kind === 'Thrill seeker',
    cheap = a.kind === 'Bargain hunter'
  if (a.age < a.limit && a.happy > 18 && a.budget >= 2) {
    for (const b of [...m.rides, ...m.shops]) {
      const c = C[b.type],
        cost = price(b)
      if (
        c.need === 'staff' ||
        problem(g, b) ||
        cost > a.budget ||
        cost > c.price * (cheap ? 1.25 : 2.1)
      )
        continue
      const wait = c.cap ? queueTime(g, b) : b.queue.length * 2
      if (wait > (a.kind === 'Impatient' ? 14 : 40)) continue
      const appeal = m.appeal[m.doors[b.id].enter] || 0
      let score = c.cap
        ? 38 +
          8 * (b.up.appeal || 0) -
          Math.abs(c.thrill - (thrill ? 9 : a.kind === 'Family fan' ? 2 : 5)) * 3
        : (a[c.need] - 40) * 1.65 + (a.kind === 'Food lover' && b.type === 'burger' ? 26 : 0)
      if (c.need && a[c.need] < 45) continue
      if (
        (g.trend === 0 && c.thrill < 5) ||
        (g.trend === 1 && c.thrill > 6) ||
        (g.trend === 2 && b.type === 'burger')
      )
        score += 9
      score +=
        rand(g) * 21 +
        appeal * (a.kind === 'Sightseer' || g.trend === 3 ? 2 : 0.6) -
        dist(a, b) * 0.55 -
        cost * (cheap ? 2 : 1) -
        wait * 0.68
      if (a.last === b.id) score -= 54
      if (score > best) {
        best = score
        choice = b
      }
    }
  }
  if (!choice || best < -12) {
    a.state = 'Leaving'
    a.target = null
    a.thought =
      a.budget < 4
        ? 'Out of spending money!'
        : a.age > a.limit
          ? 'Time to head home.'
          : 'Nothing for me here.'
    if (!a.rides) a.happy = clamp(a.happy - 12)
  } else {
    a.target = choice.id
    a.state = 'Walking'
    const c = C[choice.type]
    a.thought = c.cap
      ? pick(g, [
          'Let’s try the ' + c.name + '!',
          thrill ? 'Faster, please!' : 'Hope the line is short!',
          cheap ? 'Looks worth the price!' : 'This looks fun!',
        ])
      : {
          hunger: 'I could eat a whole pizza.',
          thirst: 'I need a cold drink!',
          fatigue: 'Time to sit down.',
          bladder: 'Where’s the restroom?',
          souvenir: 'I want a balloon!',
        }[c.need]
  }
}
function leaveQueue(a, b, message) {
  b.queue = b.queue.filter((id) => id !== a.id)
  a.last = a.target
  a.target = null
  a.state = 'Looking'
  a.thought = message
  a.pause = 2
  a.happy = clamp(a.happy - 6)
}
function guest(g, a) {
  const m = layout(g),
    b = m.buildings[a.target]
  a.age += DT
  if (a.state === 'Riding' || a.state === 'Resting') return
  a.hunger += 0.34 * DT
  a.thirst += 0.41 * DT * (g.event?.type === 1 ? 2 : 1)
  a.bladder += 0.38 * DT
  a.fatigue += DT * (g.event?.type === 2 ? 0.7 : 0.35)
  a.souvenir += DT * 0.34
  if (a.pause > 0) {
    a.pause -= DT
    return
  }
  if (a.state === 'Leaving') {
    if (walk(g, a, GATE, 2.3, DT)) {
      a.done = true
      g.reputation = g.reputation * 0.97 + a.happy * 0.03
    }
    return
  }
  if (!b || a.state === 'Looking') {
    choose(g, a)
    return
  }
  const d = m.doors[b.id]
  if (problem(g, b) || a.budget < price(b)) {
    leaveQueue(a, b, 'Oh, I can’t go there.')
    return
  }
  if (a.state === 'Walking') {
    if (walk(g, a, d.line[Math.min(Math.floor(b.queue.length / 2), d.line.length - 1)], 2.15, DT)) {
      a.state = 'Queuing'
      a.wait = 0
      b.queue.push(a.id)
      a.thought = 'Almost my turn!'
    }
  } else if (a.state === 'Queuing') {
    a.wait += DT
    const i = b.queue.indexOf(a.id)
    if (i < 0) {
      a.state = 'Looking'
      return
    }
    const slot = Math.min(Math.floor(i / 2), d.line.length - 1)
    const cell = d.line[slot]
    if (walk(g, a, cell, 3.1, DT)) {
      const front = slot ? pos(d.line[slot - 1]) : b
      a.face = Math.atan2(front.x - a.x, front.z - a.z)
    }
    a.lineSide = i % 2 === 0 ? -0.21 : 0.21
    if (a.wait > 10) a.thought = 'I’ve been waiting forever!'
    if (a.wait > (a.kind === 'Impatient' ? 14 : 30) + Math.min(d.slots.length, 10))
      leaveQueue(a, b, 'This line is too long!')
  }
}
function operate(g, b, index) {
  const c = C[b.type],
    d = layout(g).doors[b.id],
    worker = index.get(b.worker)
  const stopped = problem(g, b)
  if (b.phase > 0) {
    b.phase += DT
    if (
      b.phase >= (c.cycle || (b.type === 'bench' ? 5 : 1.8)) ||
      (stopped && stopped !== 'Needs operator' && stopped !== 'Out of stock')
    ) {
      for (const id of b.riders) {
        const a = index.get(id)
        if (!a) continue
        Object.assign(a, pos(d.ok ? d.exit : GATE), {
          cell: d.ok ? d.exit : GATE,
          target: null,
          state: 'Looking',
          next: null,
          last: b.id,
          pause: 1.2,
        })
        a.happy = clamp(
          a.happy +
            (c.cap ? 5 : 3) +
            (b.up.appeal || 0) +
            (worker?.trait === 'Friendly' ? 4 : 0) -
            Math.max(0, price(b) - c.price),
        )
        if (c.cap) {
          a.cheerUntil = g.time + 1.55
          a.rides++
          a.thought = 'That was amazing!'
          a.fatigue += 4
        } else {
          a[c.need] = 0
          if (b.type === 'burger' || b.type === 'soda') {
            a.carry = b.type
            a.bladder += 9
            a.trashAt = g.time + 9
          }
          if (b.type === 'gifts') a.balloon = true
          a.thought = 'Just what I needed!'
        }
      }
      b.riders = []
      b.phase = 0
      b.wait = c.cap ? (g.tech.express ? 2 : 4) / ((worker?.level || 1) * 0.2 + 0.8) : 0
      if (c.cap && g.options.wear)
        b.condition = clamp(
          b.condition -
            (g.options.wear * (g.tech.service ? 0.65 : 1) * 2.5) / (1 + (b.up.reliability || 0) * 0.55),
        )
    }
    return
  }
  if (stopped) return
  if (b.wait > 0) {
    b.wait -= DT
    return
  }
  if (!b.queue.length) return
  if (c.cap && b.queue.length < capacity(b) && index.get(b.queue[0])?.wait < 2) return
  let sales = 0
  while (b.queue.length && b.riders.length < capacity(b)) {
    const a = index.get(b.queue[0])
    if (a && a.cell !== d.enter && b.riders.length === 0) break
    b.queue.shift()
    if (!a) continue
    const cost = price(b)
    a.spent += cost
    a.budget -= cost
    a.history.push(c.name + ' $' + cost)
    sales += cost
    if (c.need && cost) b.stock--
    b.riders.push(a.id)
    b.served++
    a.state = c.cap ? 'Riding' : 'Resting'
    a.thought = c.cap ? 'Wheee!' : 'This is nice!'
  }
  if (b.riders.length) b.phase = DT
  if (sales) {
    transact(g, c.cap ? 'Rides' : 'Shops', sales, b)
    fx(g, b, '+$' + sales)
  }
}
export function goals(g) {
  const rides = layout(g).rides.filter((b) => !problem(g, b)),
    areas = new Set(rides.map((b) => g.land[plot(b.x, b.z)]))
  let days = 0
  for (const l of g.history.slice(-2).reverse()) {
    if (profit(l) <= 0) break
    days++
  }
  return [
    ['Operating rides', rides.length, 8],
    ['Themes with rides', areas.size, 3],
    ['Guests in park', g.guests.length, 150],
    ['Guest happiness', Math.round(g.satisfaction), 80],
    ['Profitable days in a row', days, 2],
  ]
}
export function alerts(g) {
  const m = layout(g),
    list = []
  for (const b of [...m.rides, ...m.shops]) {
    const c = C[b.type],
      why =
        problem(g, b) ||
        (c.cap && queueTime(g, b) > 22
          ? 'Long wait'
          : b.condition < 35
            ? 'Needs repair'
            : b.stock < 8
              ? 'Low stock'
              : '')
    if (why && b.open) list.push({ id: b.id, text: c.name + ' · ' + why })
  }
  if (Object.keys(g.litter).length > 5)
    list.push({ text: 'Paths need cleaning', cell: +Object.keys(g.litter)[0] })
  if (!g.options.free && g.cash < 500) list.push({ text: 'Cash running low' })
  return list
}
function nextDay(g) {
  const day = nowDay(g)
  g.history.push({
    ...g.ledger,
    day: day - 1,
    happy: Math.round(g.satisfaction),
    guests: g.guests.length,
  })
  if (g.history.length > 90) g.history.shift()
  g.ledger = newLedger()
  if (g.debt) transact(g, 'Interest', -Math.ceil(g.debt * 0.04))
  g.season = Math.floor((day - 1) / 3) % 4
  g.trend = (g.trend + 1 + Math.floor(rand(g) * 3)) % 4
  for (const b of g.items) b.daily = 0
  note(g, 'Day ' + day + ' · New market trend')
}
export function startEvent(g, type) {
  const [label, desc, duration] = events[type]
  g.event = { type, end: g.time + duration }
  g.nextEvent = g.time + duration + (36 + rand(g) * 36) / Math.max(0.1, g.options.events)
  if (type === 4) {
    const b = pick(g, layout(g).rides)
    if (b) b.outage = true
  }
  if (type === 6) for (let i = 0; i < 9; i++) g.litter[pick(g, layout(g).all)] = 2
  note(g, label + ' · ' + desc, null, 'event')
}
function second(g) {
  const m = layout(g)
  if (g.time && g.time % DAY === 0) nextDay(g)
  if (g.time % DAY === 90 && g.tech.neon && g.show <= 0) g.show = 15
  if (g.event && g.time >= g.event.end) {
    for (const b of m.rides) b.outage = false
    g.event = null
  }
  if (g.options.events && g.time >= g.nextEvent) startEvent(g, Math.floor(rand(g) * events.length))
  const event = g.event?.type
  const active = m.rides.filter((b) => !problem(g, b)).length
  const popularity = clamp((g.reputation + g.satisfaction) / 165, 1.18, 0.35)
  const appeal = Object.values(m.appeal).reduce((n, v) => n + v, 0) / Math.max(1, m.all.length)
  const demand =
    g.options.demand *
    popularity *
    (0.38 + active * 0.137 + Math.min(0.15, appeal * 0.025)) *
    (event === 0 && g.admission > 6 ? 0.55 : event === 2 ? 0.65 : event === 5 ? 1.7 : 1) *
    (night(g) && g.tech.neon ? 1.4 : 1) *
    [1, 1.26, 1.04, 0.9][g.season] *
    clamp(1 + (8 - g.admission) * 0.051, 1.3, 0.08)
  g.arrival += demand
  while (g.arrival >= 1) {
    g.arrival--
    if (g.guests.length < 480) spawn(g)
  }
  const level = tier(g)
  if (level > g.lastTier) {
    note(g, tiers[level] + ' unlocked!', null, 'unlock')
    g.lastTier = level
  }
  if (g.tick % 50 === 0) {
    for (const s of g.staff)
      if (onDuty(g, s)) transact(g, 'Payroll', -Math.round(s.wage / 12), m.buildings[s.job])
    for (const b of m.rides) if (b.open) transact(g, 'Utilities', -Math.ceil(C[b.type].cost / 400), b)
    transact(g, 'Utilities', -Object.keys(g.land).length * 6)
  }
  g.crowd = {}
  let happy = 0
  const artists = g.staff.filter((s) => s.task === 'Performing')
  for (const k in g.traffic) {
    g.traffic[k] *= 0.95
    if (g.traffic[k] < 0.05) delete g.traffic[k]
  }
  for (const a of g.guests) {
    const k = a.cell
    if (a.state !== 'Riding' && a.state !== 'Resting') {
      g.crowd[k] = (g.crowd[k] || 0) + 1
      g.traffic[k] = (g.traffic[k] || 0) + 1
      if (a.trashAt && a.trashAt <= g.time) {
        if (!m.bins[k]) g.litter[k] = (g.litter[k] || 0) + 1
        delete a.carry
        delete a.trashAt
      }
      const need = Math.max(a.hunger, a.thirst, a.bladder, a.fatigue)
      const beauty = Math.min(8, m.appeal[k] || 0)
      a.happy = clamp(
        a.happy -
          0.055 +
          beauty * (a.kind === 'Sightseer' ? 0.12 : 0.065) -
          (need > 85 ? 0.28 : 0) -
          Math.min(0.85, (g.litter[k] || 0) * 0.45) -
          Math.min(0.65, Math.max(0, g.crowd[k] - 3) * 0.11) -
          (a.state === 'Queuing' && a.wait > 9 ? 0.35 : 0) +
          (artists.some((s) => dist(a, s) < 4) ? 0.9 : 0) +
          (g.show ? 0.3 : 0),
      )
      if (g.litter[k]) a.thought = 'Someone should clean this up.'
      else if (beauty >= 5 && a.kind === 'Sightseer') a.thought = 'Love the scenery here!'
    }
    happy += a.happy
  }
  if (g.guests.length) g.satisfaction = happy / g.guests.length
  if (g.cash < 0 && !g.options.free) {
    g.shortfall++
    if (g.shortfall > 120) {
      g.bankrupt = true
      g.speed = 0
    }
  } else g.shortfall = 0
  adjustStaff(g)
}
function tick(g) {
  g.tick++
  g.time = g.tick / 5
  if (g.tick % 5 === 0) second(g)
  const m = layout(g),
    index = new Map()
  for (const s of g.staff) {
    work(g, s)
    index.set(s.id, s)
  }
  for (const a of g.guests) {
    guest(g, a)
    index.set(a.id, a)
  }
  for (const b of m.rides) operate(g, b, index)
  for (const b of m.shops) if (b.type !== 'lounge') operate(g, b, index)
  g.guests = g.guests.filter((a) => !a.done)
  g.fx = g.fx.filter((f) => g.time - f.t < 1.6)
  g.show = Math.max(0, g.show - DT)
}
export function step(g, seconds) {
  g.remainder = (g.remainder || 0) + seconds
  while (g.remainder >= DT - 1e-8 && !g.bankrupt) {
    g.remainder -= DT
    tick(g)
  }
  return g
}
export function find(g, id) {
  return layout(g).buildings[id] || g.staff.find((a) => a.id === id) || g.guests.find((a) => a.id === id)
}
export function dispatch(g, c) {
  const item = find(g, c.id)
  const pay = (amount, account = 'Research') => {
    if (g.options.free) return true
    if (g.cash < amount) return false
    transact(g, account, -amount)
    return true
  }
  if (g.bankrupt && c.type !== 'loan') return 'Park closed · load a save or start again'
  switch (c.type) {
    case 'build':
    case 'undo':
    case 'redo':
      return construct(g, c)
    case 'speed':
      g.speed = c.value
      break
    case 'admission':
      g.admission = clamp(c.value, 30)
      break
    case 'price':
      item.price = clamp(c.value, 40, 1)
      break
    case 'priority':
      item.priority = c.value
      adjustStaff(g)
      break
    case 'open':
      item.open = !item.open
      break
    case 'stock':
      return restock(g, item)
    case 'research': {
      const t = tech[c.key]
      if (tier(g) < t[2] || g.tech[c.key]) return 'Unavailable'
      if (!pay(t[1])) return 'Insufficient funds'
      g.tech[c.key] = true
      note(g, t[0] + ' unlocked', null, 'unlock')
      break
    }
    case 'upgrade':
      if ((item.up[c.key] || 0) >= 2) return 'Already at maximum'
      if (!pay(levelCost(item, c.key))) return 'Insufficient funds'
      item.up[c.key] = (item.up[c.key] || 0) + 1
      break
    case 'hire': {
      const list = g.candidates[c.role],
        person = list[c.i]
      if (person.role === 'Manager' && !g.tech.office) return 'Research Operations office'
      if (!pay(person.wage, 'Payroll')) return 'Need the first day’s wages'
      hire(g, person)
      list[c.i] = candidate(g, c.role)
      break
    }
    case 'fire':
      g.staff = g.staff.filter((s) => s.id !== c.id)
      adjustStaff(g)
      break
    case 'train':
      if (item.level >= 3) return 'Fully trained'
      if (!pay(item.level * 180, 'Payroll')) return 'Insufficient funds'
      item.level++
      break
    case 'assign':
      Object.assign(item, c.props)
      item.patrol = null
      adjustStaff(g)
      break
    case 'send': {
      const role = c.cell ? 'Janitor' : 'Mechanic'
      const s = g.staff.find((s) => s.role === role && onDuty(g, s) && !s.break)
      const tile = c.cell ?? layout(g).doors[c.id]?.enter
      if (!s || !(tile in layout(g).network)) return 'No available ' + role.toLowerCase() + ' or path'
      give(s, 'Manual', tile, c.id)
      break
    }
    case 'policy':
      g.policy[c.key] = c.value
      adjustStaff(g)
      break
    case 'theme':
      if (c.value > tier(g)) return 'Theme locked'
      if (g.land[c.plot] === undefined) return 'Buy this plot first'
      g.theme = c.value
      g.land[c.plot] = c.value
      g.rev++
      break
    case 'loan':
      if (c.repay) {
        if (g.cash < g.debt) return 'Not enough cash to repay'
        transact(g, 'Financing', -g.debt)
        g.debt = 0
      } else {
        if (g.debt) return 'Pay off the current loan first'
        g.debt = 5000
        transact(g, 'Financing', 5000)
        g.shortfall = 0
        g.bankrupt = false
      }
      break
    case 'opening':
      if (goals(g).some(([, n, max]) => n < max)) return 'Complete all opening goals first'
      g.won = true
      g.show = 26
      g.celebrationUntil = g.time + 26
      note(g, 'Grand opening! Welcome to endless play.', null, 'unlock')
      break
    default:
      return 'Unknown command'
  }
}
export const getSnapshot = (g) => ({
  day: nowDay(g),
  net: profit(g.ledger),
  tier: tier(g),
  alerts: alerts(g),
  goals: goals(g),
  theme: themes[g.theme],
})
export const serialize = (g) => JSON.stringify({ ...g, fx: [], undo: [], redo: [] })
export function restore(text) {
  const g = JSON.parse(text)
  if (
    g?.version !== 1 ||
    !Array.isArray(g.items) ||
    !g.paths?.[GATE] ||
    !Number.isFinite(g.cash) ||
    !g.staff ||
    !g.guests
  )
    throw Error('Invalid park save')
  layout(g)
  return g
}
