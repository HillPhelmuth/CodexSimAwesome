import {
  GATE,
  key,
  pos,
  dist,
  rotate,
  plot,
  catalog as C,
  isPath,
  tier,
  money,
  center,
  landCost,
} from './catalog.js'
const caches = new WeakMap()
const steps = [1, -1, 100, -100]
export function footprint(item) {
  const r = (C[item.type].size - 1) / 2,
    list = []
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) list.push(key(item.x + i, item.z + j))
  return list
}
function flood(paths, start) {
  const cost = { [start]: 0 },
    cells = [start]
  for (let i = 0; i < cells.length; i++) {
    const u = cells[i]
    for (const d of steps) {
      const k = u + d
      if (paths[k] && cost[k] === undefined) {
        cost[k] = cost[u] + 1
        cells.push(k)
      }
    }
  }
  return cost
}
export function layout(g) {
  const old = caches.get(g)
  if (old?.rev === g.rev) return old
  const network = flood(g.paths, GATE),
    all = Object.keys(network).map(Number)
  const map = {
    rev: g.rev,
    network,
    all,
    occ: {},
    doors: {},
    fields: new Map(),
    appeal: {},
    bins: {},
    buildings: {},
    rides: [],
    shops: [],
  }
  for (const b of g.items) {
    map.buildings[b.id] = b
    for (const k of footprint(b)) map.occ[k] = b
    const c = C[b.type]
    if (c.appeal || b.type === 'bin') {
      const radius = c.size + 2
      const theme = g.land[plot(b.x, b.z)],
        matching = [['flowers', 'arch'], ['planet'], ['palm']][theme]?.includes(b.type)
      for (let x = -radius; x <= radius; x++)
        for (let z = -radius; z <= radius; z++) {
          const k = key(b.x + x, b.z + z)
          if (Math.hypot(x, z) > radius) continue
          if (b.type === 'bin') map.bins[k] = true
          else
            map.appeal[k] =
              (map.appeal[k] || 0) +
              c.appeal * (matching ? 1.5 : 1) * (1 - Math.hypot(x, z) / (radius + 1))
        }
    }
    if (!c.cap && !c.need) continue
    if (c.cap) map.rides.push(b)
    else map.shops.push(b)
    const s = (c.size + 1) / 2,
      edge = []
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2 * s - 1; j++) {
        const p = rotate({ x: Math.ceil(j / 2) * (j % 2 ? -1 : 1), z: s }, b.rot + i)
        edge.push(key(b.x + p.x, b.z + p.z))
      }
    const available = edge.filter((k) => k in network)
    const enter = b.inlet ?? available[0],
      exit = b.outlet ?? available.find((k) => k !== enter) ?? enter
    const slots = [enter]
    if (c.cap && enter in network) {
      for (let i = 0; i < slots.length; i++)
        for (const d of steps) {
          const k = slots[i] + d
          if (g.paths[k] === 'queue' && !slots.includes(k) && k !== exit) slots.push(k)
        }
    }
    // Two people fit across a tile. Long queues spill onto the approach path.
    const line = slots.slice()
    if (enter in network)
      while (line.length < 20) {
        const tail = line.at(-1)
        const next = steps
          .map((d) => tail + d)
          .find((k) => network[k] < network[tail] && !line.includes(k) && k !== exit)
        if (next === undefined) break
        line.push(next)
      }
    map.doors[b.id] = { enter, exit, slots, line, edge, ok: enter in network && exit in network }
  }
  caches.set(g, map)
  return map
}
export function walk(g, a, target, speed, dt) {
  const m = layout(g)
  if (!(target in m.network)) return false
  if (!(a.cell in m.network) || (a.next && !(a.next in m.network))) {
    const nearest = m.all.reduce((p, k) => (dist(a, pos(k)) < dist(a, pos(p)) ? k : p), GATE)
    Object.assign(a, pos(nearest), { cell: nearest, next: null })
  }
  if (!a.next && a.cell === target) return true
  if (!a.next) {
    let field = m.fields.get(target)
    if (!field) {
      if (m.fields.size > 160) m.fields.delete(m.fields.keys().next().value)
      field = flood(g.paths, target)
      m.fields.set(target, field)
    }
    let best = Infinity
    for (const d of steps) {
      const n = a.cell + d
      if (field[n] < field[a.cell]) {
        const cost = (g.crowd[n] || 0) + (g.paths[n] === 'queue' ? 5 : 0)
        if (cost < best) {
          a.next = n
          best = cost
        }
      }
    }
    if (!a.next) return false
  }
  const p = pos(a.next),
    dx = p.x - a.x,
    dz = p.z - a.z,
    len = Math.hypot(dx, dz)
  const t = Math.min(1, (speed * dt) / (1 + 0.09 * (g.crowd[a.next] || 0)) / (len || 0.0001))
  a.face = Math.atan2(dx, dz)
  a.x += dx * t
  a.z += dz * t
  if (t >= 1) {
    a.cell = a.next
    a.next = null
  }
  return a.cell === target
}
export function makeBuilding(g, t, x, z, rot = 0) {
  const c = C[t]
  return {
    type: t,
    id: ++g.id,
    x,
    z,
    rot,
    price: c.price ?? 0,
    open: true,
    queue: [],
    riders: [],
    stock: 50,
    up: {},
    phase: 0,
    condition: 100,
    served: 0,
    takings: 0,
    expense: 0,
    daily: 0,
    wait: 0,
  }
}
export function transact(g, kind, amount, object) {
  amount = Math.round(amount)
  g.cash += amount
  g.ledger[kind] += amount
  if (object) {
    if (amount > 0) object.takings += amount
    else object.expense -= amount
    object.daily += amount
  }
}
export function note(g, message, object, kind = 'info') {
  g.news.unshift({ message, id: ++g.id, time: g.time, kind, target: object?.id })
  g.news.length = Math.min(g.news.length, 35)
}
export function copyArea(g, a, b) {
  const inside = (p) =>
    p.x >= Math.min(a.x, b.x) &&
    p.x <= Math.max(a.x, b.x) &&
    p.z >= Math.min(a.z, b.z) &&
    p.z <= Math.max(a.z, b.z)
  const entries = g.items.filter(inside).map(({ x, z, type, rot }) => ({ x, z, type, rot }))
  for (const k in g.paths)
    if (+k !== GATE && inside(pos(+k))) entries.push({ ...pos(+k), type: g.paths[k], rot: 0 })
  return entries.map((e) => ({ ...e, x: e.x - a.x, z: e.z - a.z }))
}
export function line(a, b) {
  const result = [a],
    p = { ...a }
  for (const axis of Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? ['x', 'z'] : ['z', 'x']) {
    while (p[axis] !== b[axis]) {
      p[axis] += Math.sign(b[axis] - p[axis])
      result.push({ ...p })
    }
  }
  return result
}
export function preview(g, c) {
  const { tool, x, z, rot = 0, from, items, id } = c
  const map = layout(g),
    k = key(x, z),
    existing = map.occ[k],
    target = map.buildings[id]
  const result = { cost: 0, add: [], remove: [], paths: {}, cells: [] }
  const fail = (error) => ({ ...result, error })
  if (tool === 'land') {
    const p = plot(x, z)
    result.cells = [key(center(p).x, center(p).z)]
    result.cost = landCost(g)
    if (p in g.land) return fail('Already owned')
    if (!Object.keys(g.land).some((v) => dist(center(+v), center(p)) === 24))
      return fail('Buy a neighboring plot first')
    result.land = p
  } else if (tool === 'inlet' || tool === 'outlet') {
    result.cells = [k]
    if (!target || !map.doors[id]?.edge.includes(k) || !(k in map.network))
      return fail('Choose a connected path along the ride edge')
    result.edit = { id, field: tool, value: k }
  } else if (tool === 'erase') {
    result.cells = existing ? footprint(existing) : [k]
    if (k === GATE) return fail('Keep the park entrance')
    if (existing) result.remove.push(existing)
    else if (g.paths[k]) result.paths[k] = null
    else return fail('Select a building or path')
    result.cost = -Math.floor(C[existing?.type || g.paths[k]].cost * 0.6)
  } else {
    let entries
    if (tool === 'paste')
      entries = items.map((e) => {
        const p = rotate(e, rot)
        return { type: e.type, x: x + p.x, z: z + p.z, rot: (rot + e.rot) % 4 }
      })
    else if (tool === 'move') {
      if (!target) return fail('Choose a building')
      entries = [{ x, z, type: target.type, rot, id }]
      result.remove.push(target)
    } else if (isPath(tool))
      entries = line(from || { x, z }, { x, z }).map((p) => ({ ...p, type: tool }))
    else entries = [{ x, z, type: tool, rot }]
    for (const e of entries) result.cells.push(...footprint(e))
    for (const e of entries) {
      const spec = C[e.type]
      if (spec.tier > tier(g)) return fail('Reach the next stage to unlock')
      for (const tile of footprint(e)) {
        const p = pos(tile)
        if (p.x < -36 || p.x > 35 || p.z < -36 || p.z > 35 || !(plot(p.x, p.z) in g.land))
          return fail('Purchase this plot in Expand')
        if (tile === GATE && isPath(e.type)) continue
        if (map.occ[tile] && !(tool === 'move' && map.occ[tile].id === id)) return fail('Space occupied')
        if (isPath(e.type)) {
          if (g.paths[tile] !== e.type) {
            result.paths[tile] = e.type
            result.cost += spec.cost
          }
        } else if (g.paths[tile]) return fail('Clear the path first')
      }
      if (!isPath(e.type)) {
        result.add.push(e)
        result.cost += tool === 'move' ? 0 : spec.cost
      }
    }
  }
  if (g.options.free) result.cost = 0
  if (result.cost > 0 && result.cost > g.cash) return fail('Need ' + money(result.cost))
  return result
}
function apply(g, change, undo = false) {
  const patch = undo ? change.before : change.after
  const m = layout(g)
  if (patch.edit) {
    m.buildings[patch.edit.id][patch.edit.field] = patch.edit.value
  }
  if (change.land != null) {
    if (undo) delete g.land[change.land]
    else g.land[change.land] = g.theme
  }
  for (const [k, v] of Object.entries(patch.paths)) {
    if (v) g.paths[k] = v
    else delete g.paths[k]
  }
  const old = undo ? change.after : change.before
  for (const b of old.buildings) {
    const item = m.buildings[b.id]
    if (!item) continue
    for (const a of g.guests.concat(g.staff))
      if (a.target === item.id || a.job === item.id) {
        Object.assign(a, { target: null, job: null, task: null, state: 'Looking', next: null })
      }
    g.items.splice(g.items.indexOf(item), 1)
  }
  for (const b of patch.buildings) {
    const current = m.buildings[b.id] || b
    g.items.push({
      ...current,
      x: b.x,
      z: b.z,
      rot: b.rot,
      inlet: b.inlet,
      outlet: b.outlet,
      riders: [],
      queue: [],
      phase: 0,
    })
  }
  g.rev++
  transact(g, 'Construction', change.cost * (undo ? 1 : -1))
}
export function construct(g, c) {
  if (c.type === 'undo' || c.type === 'redo') {
    const undo = c.type === 'undo',
      a = undo ? g.undo : g.redo,
      b = undo ? g.redo : g.undo
    const v = a.at(-1)
    if (!v) return 'Nothing to ' + c.type
    if (v.cost * (undo ? -1 : 1) > Math.max(0, g.cash)) return 'Insufficient funds'
    apply(g, v, undo)
    b.push(a.pop())
    return
  }
  const r = preview(g, c)
  if (r.error) return r.error
  if (!r.add.length && !Object.keys(r.paths).length && !r.edit && r.land == null && !r.remove.length)
    return
  const before = { buildings: r.remove, paths: {} },
    after = { buildings: [], paths: r.paths, edit: r.edit }
  if (r.edit) before.edit = { ...r.edit, value: layout(g).buildings[r.edit.id][r.edit.field] }
  for (const k of Object.keys(r.paths)) before.paths[k] = g.paths[k]
  for (const e of r.add)
    after.buildings.push(
      e.id
        ? { ...r.remove[0], ...e, inlet: null, outlet: null }
        : makeBuilding(g, e.type, e.x, e.z, e.rot),
    )
  const change = { before, after, cost: r.cost, land: r.land }
  apply(g, change)
  g.undo.push(structuredClone(change))
  if (g.undo.length > 60) g.undo.shift()
  g.redo = []
  g.lastBuild = after.buildings[0]?.id
}
