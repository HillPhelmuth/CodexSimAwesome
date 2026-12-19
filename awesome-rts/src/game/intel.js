import { factions, types, buildings, unitDesc, trains, unitTier, costs, times } from './catalog.js'
import { key } from './world.js'

export const roles = [
  'Worker',
  'Frontline',
  'Ranged',
  'Scout',
  'Heavy',
  'Siege',
  'Support',
  'Elite',
  'Commander',
]
export const categories = [
  'Headquarters',
  'Training',
  'Advanced troops',
  'Supply',
  'Heat',
  'Defense',
  'Fortification',
  'Passage',
  'Ambush',
  'Research',
]
export const progress = ['I', 'II', 'III']
export function buildSeconds(type, f, edit = false) {
  return edit || f === 1 ? 0 : Math.max(2, buildings[type].cost / 14)
}
export function rangeOf(s, u) {
  const elevation = Math.max(0, s.land[key(u.x, u.z)])
  const p = s.players[u.p]
  if (u.type === 'tower') return 7 + elevation
  if (u.type === 'hq') return 5
  if (u.type === 'trap') return 1.1
  if (u.type === 'heater') return 6
  if (u.kind === 'relay') return 3
  if (u.type === 'depot') return [12, 0, 9][u.f]
  return (
    (u.range || 0) +
    (u.range > 2 ? elevation * 0.65 : 0) +
    (u.type === 5 && p?.branch === 2 && p.f === 0 && p.power > s.t ? 2 : 0)
  )
}
export function unitInfo(f, n) {
  const faction = factions[f],
    [hp, speed, dmg, range] = n === 8 ? [370, 2.8, 26, 3.4] : faction.stats[n]
  const facility = Object.keys(trains).find((t) => trains[t].includes(n))
  const text = [
    [
      'Hauls ore, builds structures and repairs damaged crossings.',
      'Runs market routes. Earns double salvage from wrecks.',
      'Gathers sap in the forest and repairs friendly structures.',
    ],
    [
      'Use Hold to absorb 35% less damage. Protect ranged troops.',
      'Strike after moving to gain a charge bonus.',
      'Hide in trees to regenerate and ambush advancing troops.',
    ],
    [
      'Fires from behind the frontline. High ground adds reach.',
      'Keep moving between volleys and strike exposed flanks.',
      'Attack from the treeline for an ambush bonus.',
    ],
    'Spots hidden enemies and snares within 8 tiles. Scout before advancing.',
    [
      'Durable armor. Refuel within 12 tiles of home or a connected depot.',
      'Heavy rider. Charge into combat after four seconds between attacks.',
      'Hold the forest edge to regenerate between clashes.',
    ],
    'Deals triple damage to structures. Keep behind your frontline.',
    'Restores up to 19 HP per second to an ally within 5 tiles.',
    [
      'Armored elite. Keep the fuel network close to maintain full speed.',
      'Fast elite rider. Charge after four seconds between attacks.',
      'Regenerates in trees and strikes harder from concealment.',
    ],
    'Level up through victories and relay captures. Specialize at level 2.',
  ][n]
  return {
    type: n,
    f,
    name: n === 8 ? faction.hero : faction.units[n],
    category: roles[n],
    tier: unitTier(n),
    time: times[n],
    cost: costs[n],
    hp,
    dmg,
    range,
    speed,
    desc: Array.isArray(text) ? text[f] : text || unitDesc[n],
    via: faction.buildings.split('|')[types.indexOf(facility)],
  }
}
export function structureInfo(f, type, edit = false) {
  const faction = factions[f],
    idx = types.indexOf(type),
    b = buildings[type],
    time = buildSeconds(type, f, edit)
  const recruits = trains[type]
    ?.filter((k) => k !== 8)
    .map((n) => faction.units[n])
    .join(', ')
  const desc = {
    hq: 'Trains workers and revives your commander. Heats 9 tiles and defends within 5.',
    camp: 'Trains ' + recruits + '.',
    works: 'Trains ' + recruits + '.',
    lab: 'Unlock tiers II and III. Research ' + faction.perk + ' for your faction.',
    depot: [
      'Ore drop-off and refueling point. Extends power by 12 tiles.',
      'Traders return home from this market. Longer routes pay more.',
      'Extends roots by 9 tiles. Generates 3 sap/s within 6 tiles of trees.',
    ][f],
    heater: 'Warms allies within 6 tiles during blizzards. Place along exposed routes.',
    tower: 'Attacks within 7 tiles. Spots ambushes and snares. Elevation adds reach.',
    gate: 'Allows allies through while blocking enemies. Upgrade for +180 HP.',
    wall: 'Drag to place a line. Blocks movement on both sides. Upgrade for +180 HP.',
    trap: 'Hidden until detected. Deals 45 base damage and freezes one enemy for 4s.',
  }[type]
  return {
    type,
    f,
    ...b,
    category: categories[idx],
    name: faction.buildings.split('|')[idx],
    time,
    desc,
  }
}
export function unitState(s, e) {
  const u = e.orders?.[0]
  if (e.frozen > s.t) return 'Frozen'
  if (e.exposure > 8) return 'Freezing'
  if (e.fuel === 0) return 'Low fuel'
  if (e.fired > s.t - 1.2) return 'Attacking'
  if (e.boost > s.t) return 'Surging'
  if (e.shield > s.t) return 'Protected'
  if (e.cargo) return 'Hauling ' + e.cargo
  if (e.hold) return 'Holding'
  if (e.hidden) return 'Concealed'
  if (u)
    return {
      attack: 'Engaging',
      move: 'Moving',
      march: 'Advancing',
      gather: 'Gathering',
      repair: 'Working',
      burn: 'Igniting',
      break: 'Breaking bridge',
    }[u.kind]
  if (e.type === 0 && e.job) return 'Gathering'
  return e.walk > s.t - 0.2 ? 'Moving' : 'Ready'
}
