import { W, H, maps, buildings } from './catalog.js'
export const clamp = (n, min, max) => Math.min(max, Math.max(min, n))
export const inside = (x, z) =>
  Number.isFinite(x) && Number.isFinite(z) && x >= 0 && z >= 0 && x <= W - 1 && z <= H - 1
export const key = (x, z) => Math.round(z) * W + Math.round(x)
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function near(a, list, filter, max = Infinity) {
  let best
  for (const b of list) {
    const dx = a.x - b.x,
      dz = a.z - b.z
    if (Math.abs(dx) > max || Math.abs(dz) > max || dx * dx + dz * dz > max * max || !filter(b)) continue
    max = Math.sqrt(dx * dx + dz * dz)
    best = b
  }
  return best
}
export function rand(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export const home = (p, mode) =>
  mode === 'survival' ? { x: 9, z: p ? 35 : 12 } : { x: p ? 54 : 9, z: 24 }
export function spawn(s, kind, x, z, fields = {}) {
  const e = { id: s.serial++, kind, x, z, p: -1, ...fields }
  s.entities.push(e)
  return e
}
export const cells = (type, x, z) => {
  const n = buildings[type].size,
    a = []
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      a.push({ x: x + i - Math.floor((n - 1) / 2), z: z + j - Math.floor((n - 1) / 2) })
  return a
}
export const mid = (e) =>
  e.kind === 'building' && buildings[e.type].size === 2 ? { x: e.x + 0.5, z: e.z + 0.5 } : e
export function landscape(s) {
  const rng = rand(maps[s.map].seed)
  const bases = [home(0, s.mode), home(1, s.mode)]
  const rows = [
    [9, 24, 39],
    [7, 17, 30, 40],
    [12, 25, 36],
  ][s.map]
  const river = (z) => 32 + Math.round(Math.sin(z * 0.27) * [2, 4, 3][s.map])
  s.land = []
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      const n = river(z),
        island = s.map === 1 && z > 10 && z < 37
      const width = island ? 5 : 2
      const water = Math.abs(x - n) <= width && !(island && Math.abs(x - n) < 2)
      const ridge = Math.sin(x * 0.31 + z * 0.12) + Math.cos(z * 0.44 - s.map)
      const h = water
        ? -1
        : Math.abs(x - n) <= width + 2 || bases.some((b) => dist({ x, z }, b) < 9)
          ? 0
          : ridge > 1.6
            ? 2
            : ridge > 0.78
              ? 1
              : 0
      s.land.push(h)
    }
  for (const z of rows) {
    const x = river(z),
      span = []
    for (let j = z - 1; j <= z + 1; j++)
      for (let i = x - 7; i <= x + 7; i++) if (s.land[key(i, j)] === -1) span.push(key(i, j))
    spawn(s, 'bridge', x, z, { hp: 350, max: 350, span })
  }
  for (const [i, z] of [9, 24, 39].entries()) {
    const x = river(z) + (i === 1 ? 8 : -8)
    spawn(s, 'relay', x, z, { capture: 0, claim: -1 })
  }
  for (const b of bases) {
    const dir = b.x < 32 ? 1 : -1
    spawn(s, 'ore', b.x + dir * 5, b.z - 5)
    spawn(s, 'ore', b.x - dir * 5, b.z + 4)
    for (let j = 0; j < 10; j++) spawn(s, 'tree', b.x - dir * (4 + rng() * 3), b.z - 3 - rng() * 4)
  }
  for (const x of [17, 45]) for (const z of [5, 17, 31, 43]) spawn(s, 'ore', x, z)
  for (let i = 0; i < (s.map === 2 ? 76 : 43); i++) {
    const cx = rng() * W,
      cz = rng() * H
    for (let j = 0; j < 10; j++) {
      const x = cx + rng() * 6 - 3,
        z = cz + rng() * 5 - 2,
        a = { x, z }
      if (
        !inside(x, z) ||
        s.land[key(x, z)] < 0 ||
        bases.some((b) => dist(b, a) < 7) ||
        near(a, s.entities, (b) => (b.kind === 'tree' && dist(a, b) < 0.68) || b.kind !== 'tree', 1.6)
      )
        continue
      spawn(s, 'tree', x, z)
    }
  }
}
export function grid(s, p) {
  const blocked = Uint16Array.from(s.land, (h) => (h < 0 && !s.weather.ice ? 1 : 0))
  for (const e of s.entities) {
    if (e.kind === 'bridge' && e.hp > 0) for (const k of e.span) blocked[k] = 0
    if (
      e.kind === 'building' &&
      e.type !== 'trap' &&
      !(e.type === 'gate' && s.players[e.p].team === s.players[p].team)
    ) {
      for (const c of cells(e.type, e.x, e.z)) blocked[key(c.x, c.z)] = e.id + 1
    }
  }
  return blocked
}
export function openSpot(s, p, x, z, blocks = grid(s, p), from = { x, z }) {
  for (let r = 0; r < 12; r++) {
    let best,
      score = Infinity
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue
        const a = Math.round(x) + i,
          b = Math.round(z) + j
        const cost = i * i + j * j + Math.hypot(a - from.x, b - from.z) * 0.6
        if (inside(a, b) && !blocks[key(a, b)] && cost < score) {
          best = { x: a, z: b }
          score = cost
        }
      }
    if (best) return best
  }
  return { x, z }
}
// A* with an octile heuristic. The same grid is used by previews, units and AI.
export function path(blocks, start, goal, breach = false) {
  const first = key(start.x, start.z),
    end = key(goal.x, goal.z)
  if (first === end) return [goal]
  const parent = new Int32Array(W * H),
    cost = new Float32Array(W * H),
    closed = new Uint8Array(W * H),
    heap = [[0, first]]
  cost.fill(Infinity)
  cost[first] = 0
  while (heap.length) {
    const [, u] = heap[0],
      tail = heap.pop()
    if (heap.length) {
      let i = 0
      while (2 * i + 1 < heap.length) {
        let j = 2 * i + 1
        if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++
        if (heap[j][0] >= tail[0]) break
        heap[i] = heap[j]
        i = j
      }
      heap[i] = tail
    }
    if (closed[u]) continue
    if (u === end) {
      const arr = []
      for (let v = u; v !== first; v = parent[v]) arr.push({ x: v % W, z: Math.floor(v / W) })
      return arr.reverse()
    }
    closed[u] = 1
    const x = u % W,
      z = Math.floor(u / W)
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        const nx = x + dx,
          nz = z + dz,
          v = nz * W + nx
        if (!inside(nx, nz) || closed[v] || (blocks[v] && (!breach || blocks[v] === 1))) continue
        if (dx && dz && (blocks[u + dx] || blocks[u + dz * W])) continue
        const c = cost[u] + (dx && dz ? 1.415 : 1) + (blocks[v] ? 14 : 0)
        if (c >= cost[v]) continue
        cost[v] = c
        parent[v] = u
        const ax = Math.abs(nx - goal.x),
          az = Math.abs(nz - goal.z)
        const score = c + Math.max(ax, az) + 0.414 * Math.min(ax, az)
        let k = heap.length
        while (k > 0 && heap[(k - 1) >> 1][0] > score) {
          heap[k] = heap[(k - 1) >> 1]
          k = (k - 1) >> 1
        }
        heap[k] = [score, v]
      }
  }
  return []
}
