import { Box3, Sphere } from 'three'
import { towers, fusion } from './content.js'
import { v, raised, near, core } from './arena.js'

export const levelCosts = [2, 3, 4, 5]
export const maxLevel = levelCosts.length + 1
export const upgradeCost = (t) => levelCosts[t.level - 1] ?? null
export const invested = (t) => levelCosts.slice(0, t.level - 1).reduce((sum, x) => sum + x, 0)
export const power = (t) => 1 + (t.level - 1) * 0.08
export const reach = (t) => 1 + (t.level - 1) * 0.05
export const range = (t) => towers[t.type].range * reach(t)
export const center = (t) => t.p.clone().addScaledVector(t.n, towers[t.type].height * 0.55)
export const mount = (type, p, n, id) => ({
  type,
  id,
  p: p.clone(),
  n: n.clone(),
  level: 1,
  hp: towers[type].hp,
  disabled: 0,
  cd: 0,
  charge: 0,
  angle: 0,
})
export const encode = (t) => ({ ...t, p: t.p.toArray(), n: t.n.toArray() })
export const decode = (t) => ({ ...t, level: t.level ?? 1, p: v(...t.p), n: v(...t.n) })
const radius = (type) => (type >= 12 ? 1.02 : 0.79)
const bounds = (t) => {
  const size = v(),
    r = radius(t.type)
  for (const axis of ['x', 'y', 'z']) size[axis] = t.n[axis] ? towers[t.type].height - 0.06 : 2 * r
  return new Box3().setFromCenterAndSize(
    t.p.clone().addScaledVector(t.n, towers[t.type].height / 2),
    size,
  )
}
export function pick(game, ray, layer = 'all') {
  let closest = game.arena.surface(ray, layer)?.d ?? Infinity,
    target
  for (const t of game.towers) {
    if ((layer === 'lower' && t.p.y > 4) || (layer === 'ceiling' && t.n.y >= 0)) continue
    const point =
      ray.intersectBox(bounds(t), v()) || ray.intersectSphere(new Sphere(center(t), 0.72), v())
    if (!point) continue
    const distance = point.distanceTo(ray.origin)
    if (distance < closest + 0.06 || (layer === 'ceiling' && distance < closest + 2)) {
      target = t
      closest = distance
    }
  }
  return target
}

const stable = (b) => !['bridge', 'steps', 'gate', 'snow'].includes(b.kind)
function support(game, t) {
  // A tower's four corners must lie on the same permanent plane.
  const r = radius(t.type)
  const axes = ['x', 'y', 'z'].filter((a) => !t.n[a])
  for (const i of [-r, r])
    for (const j of [-r, r]) {
      const p = t.p.clone().addScaledVector(t.n, -0.04)
      p[axes[0]] += i
      p[axes[1]] += j
      if (!game.arena.blocks.some((b) => stable(b) && b.box.containsPoint(p))) return false
    }
  return true
}
function invalid(game, t, skip) {
  if (towers[t.type].floor && t.n.y !== 1) return 'Needs a level floor'
  if (near(t.p, core, 2.8) || Math.abs(t.p.x) > 22.3 || Math.abs(t.p.z) > 24)
    return 'Outside build zone'
  if (!support(game, t)) return 'Base needs solid support'
  const box = bounds(t)
  if (game.arena.snowbank?.box.intersectsBox(box)) return 'Snowbank path'
  if (game.arena.blocks.some((b) => box.intersectsBox(b.box))) return 'Blocked by terrain'
  if (game.towers.some((o) => !skip.includes(o) && box.intersectsBox(bounds(o))))
    return 'Towers overlap'
  return ''
}
export function proposal(game, t) {
  if (!t || t.type >= 12) return null
  let best = null,
    dist = 2.75
  for (const other of game.towers) {
    const index = fusion(t.type, other.type),
      d = t.p.distanceTo(other.p)
    if (
      index < 0 ||
      d > dist ||
      other.n.dot(t.n) < 0.99 ||
      Math.abs(t.p.clone().sub(other.p).dot(t.n)) > 0.05
    )
      continue
    const result = mount(index + 12, t.p.clone().lerp(other.p, 0.5), t.n, 0)
    result.level = Math.max(t.level, other.level)
    const reason = invalid(game, result, [t, other])
    if (reason) continue
    best = { other, result }
    dist = d
  }
  return best
}
export function preview(game, hit, type, moving = null) {
  if (!hit || type < 0) return null
  const { p, n, b } = hit
  const t = mount(type, p, n, 0)
  if (moving) t.level = moving.level
  let snap = false,
    range = 2.65
  for (const o of game.towers) {
    if (o === moving || fusion(o.type, type) < 0 || n.dot(o.n) < 0.99) continue
    const delta = p.clone().sub(o.p)
    if (delta.length() > range || Math.abs(delta.dot(n)) > 0.06) continue
    const axis = ['x', 'y', 'z'].sort((a, b) => Math.abs(delta[b]) - Math.abs(delta[a]))[0]
    if (!delta[axis]) continue
    const candidate = o.p.clone()
    candidate[axis] += Math.sign(delta[axis]) * 2
    if (invalid(game, { ...t, p: candidate }, [moving])) continue
    t.p.copy(candidate)
    snap = true
    range = delta.length()
  }
  const reason =
    (!stable(b) ? 'Unstable surface' : invalid(game, t, [moving])) ||
    (!moving && game.cash < towers[type].cost ? 'Not enough shards' : '')
  return { t, reason, snap, pair: !reason && !moving ? proposal(game, t) : null }
}
export function hitPoint(t) {
  return t.n.y === 1 ? raised(t.p, Math.max(0.48, towers[t.type].height * 0.77)) : center(t)
}
