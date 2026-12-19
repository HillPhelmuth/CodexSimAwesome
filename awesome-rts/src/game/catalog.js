export const W = 64,
  H = 48,
  HZ = 20,
  CAP = 80,
  BUDGET = 1200
export const maps = [
  { name: 'Frostgate Pass', detail: 'Narrow bridges and commanding ridges', seed: 3301 },
  { name: 'The Shattered Delta', detail: 'Split channels and island crossings', seed: 833 },
  { name: 'Blackpine Basin', detail: 'Deep cover and hidden approaches', seed: 1912 },
]
export const factions = [
  {
    name: 'Iron Dominion',
    hero: 'Marshal Voss',
    resource: 'Iron',
    style: 'Fortify & hold',
    color: '#87c7ff',
    lore: 'Engineers haul ore to foundries. Build depots near distant seams. A chain of powered depots fuels production. Sentinels take less damage on Hold. Armor carries 35 seconds of fuel beyond the grid.',
    build:
      'An engineer must reach the site. Extend power within 12 tiles of the keep or a linked depot.',
    perk: 'Plated armor',
    effect: 'Armored units absorb 25% more damage.',
    skills: ['Overdrive', 'Bulwark', 'Breakthrough'],
    powers: [
      'Nearby troops move and strike faster for 10 s.',
      'Garrison • Nearby allies gain armor and regenerate for 15 s.',
      'Vanguard • Siege gains range and deals double damage for 16 s.',
    ],
    buildings:
      'Citadel|Barracks|Forge|Fuel depot|Boiler|Watchtower|Rampart|Portcullis|Frost snare|Academy',
    units: [
      'Engineer',
      'Sentinel',
      'Marksman',
      'Ranger',
      'Ironclad',
      'Siege crawler',
      'Field medic',
      'Colossus',
    ],
    stats: [
      [72, 2.4, 5, 1.1],
      [165, 2.15, 17, 1.25],
      [82, 2.1, 16, 5],
      [73, 3.4, 9, 3],
      [330, 1.55, 28, 1.55],
      [152, 1.4, 22, 7],
      [87, 2.25, 6, 3],
      [490, 1.6, 44, 3.5],
    ],
  },
  {
    name: 'Ember Caravan',
    hero: 'Captain Sable',
    resource: 'Crowns',
    style: 'Trade & outmaneuver',
    color: '#ffb25b',
    lore: 'Traders earn crowns by completing round trips between a market and home. Longer journeys pay more. Raid wrecks for double salvage. Riders hit harder when charging.',
    build:
      'Deploy tents immediately anywhere in sight. Pack and relocate camps and markets. Protect traders on the roads.',
    perk: 'Tailwind',
    effect: 'All units travel 25% faster.',
    skills: ['Slipstream', 'Golden road', 'Night raid'],
    powers: [
      'Nearby troops sprint and evade for 10 s.',
      'Merchant • Double caravan profits for 25 s.',
      'Outrider • Your army vanishes at distance and gains attack speed for 14 s.',
    ],
    buildings:
      'Grand caravan|Rider camp|Wainwright|Market|Fire pit|Lookout|Palisade|Trade gate|Dust snare|Guild hall',
    units: [
      'Trader',
      'Outrider',
      'Slinger',
      'Pathfinder',
      'Lancer',
      'Storm cart',
      'Mender',
      'Sun rider',
    ],
    stats: [
      [68, 3.4, 4, 1],
      [102, 3.5, 18, 1.3],
      [66, 3.1, 14, 4.6],
      [68, 4.6, 12, 3],
      [190, 3.35, 30, 1.5],
      [132, 2.1, 20, 6],
      [75, 3.1, 5, 3],
      [295, 3.8, 38, 4],
    ],
  },
  {
    name: 'Verdant Covenant',
    hero: 'Elder Thorn',
    resource: 'Sap',
    style: 'Grow & ambush',
    color: '#84dca8',
    lore: 'Living groves grow sap automatically near intact forest. Tenders collect extra sap from trees. Troops regenerate in cover and strike harder from concealment.',
    build:
      'Grow structures within 9 tiles of the heart or a connected grove. Fire destroys hiding places and cuts income.',
    perk: 'Renewal',
    effect: 'Troops regenerate outside combat.',
    skills: ['Spring rain', 'Ancient roots', 'Wild hunt'],
    powers: [
      'Heal nearby allies and clear exposure.',
      'Keeper • All living structures recover for 18 s.',
      'Hunter • Troops surge forward with double flanking damage for 15 s.',
    ],
    buildings:
      'Great heart|Nursery|Elder hollow|Root grove|Sun bloom|Spire|Briar wall|Vine arch|Root snare|Seed vault',
    units: ['Tender', 'Thornkin', 'Seedweaver', 'Wisp', 'Barkhide', 'Stoneback', 'Bloomseer', 'Ancient'],
    stats: [
      [81, 2.65, 5, 1],
      [119, 2.65, 16, 1.3],
      [75, 2.6, 13, 5.2],
      [56, 4, 8, 3.6],
      [264, 1.9, 25, 1.6],
      [140, 1.8, 21, 6.5],
      [88, 2.5, 6, 3],
      [420, 1.85, 41, 2.5],
    ],
  },
]
export const types = ['hq', 'camp', 'works', 'depot', 'heater', 'tower', 'wall', 'gate', 'trap', 'lab']
export const buildings = Object.fromEntries(
  types.map((k, i) => [
    k,
    {
      cost: [0, 135, 210, 85, 45, 115, 12, 30, 35, 165][i],
      hp: [1900, 680, 750, 360, 230, 430, 260, 330, 50, 570][i],
      size: [3, 2, 2, 2, 1, 1, 1, 1, 1, 2][i],
      tier: [1, 1, 2, 1, 1, 1, 1, 1, 1, 1][i],
      desc: [
        'Home, heat and worker production',
        'Train frontline troops, ranged units and scouts',
        'Recruit heavy, siege, support and elite units',
        'Expand your economy and supply network',
        'Warm troops within six tiles',
        'Defend the area and spot concealed enemies',
        'Drag to draw • blocks passage',
        'Allies can pass through',
        'Hidden • freezes intruders for 4 s',
        'Advance technology and research faction upgrades',
      ][i],
    },
  ]),
)
export const costs = [45, 65, 80, 60, 135, 160, 100, 245, 180]
export const times = [8, 10, 12, 9, 18, 23, 14, 32, 45]
export const unitDesc = [
  'Gather and salvage • repair and restore crossings',
  'Close combat specialist',
  'Ranged support • use high ground',
  'Reveals traps and hidden units',
  'Armored frontline',
  'Long range • triple damage to buildings',
  'Heals nearby allies',
  'Tier III elite',
  'Commander • lead from the front',
]
export const unitTier = (i) => (i === 7 ? 3 : i >= 4 && i < 7 ? 2 : 1)
export const trains = { hq: [0, 8], camp: [1, 2, 3], works: [4, 5, 6, 7] }
export function label(e) {
  if (!e) return ''
  const f = factions[e.f]
  return e.kind === 'troop'
    ? e.type === 8
      ? f.hero
      : f.units[e.type]
    : e.kind === 'building'
      ? f.buildings.split('|')[types.indexOf(e.type)]
      : {
          ore: 'Iron seam',
          scrap: 'Salvage',
          relay: 'Heat relay',
          bridge: 'River bridge',
          tree: 'Pine forest',
        }[e.kind]
}
export const weathers = [
  ['Clear', 135, 'Normal conditions'],
  ['Snowfall', 45, 'Reduced sight and speed'],
  ['Deep freeze', 50, 'Rivers are passable'],
  ['Blizzard', 45, 'Seek heat • rivers frozen'],
  ['Thaw', 25, 'Get off the ice before it breaks'],
]
export function weather(t, mode) {
  const final = mode === 'skirmish' && t >= 900
  let n = t % 300,
    i = 0
  while (n >= weathers[i][1]) n -= weathers[i++][1]
  if (final)
    return {
      name: 'Final storm',
      left: 1200 - t,
      next: 'Judgment',
      info: 'Hold two relays for 90 s',
      cold: true,
      ice: true,
      snow: true,
    }
  return {
    name: weathers[i][0],
    left: weathers[i][1] - n,
    next: weathers[(i + 1) % 5][0],
    info: weathers[i][2],
    cold: i === 3,
    ice: i >= 2,
    snow: i === 1 || i === 3,
  }
}
export const clock = (t) =>
  Math.floor(Math.max(t, 0) / 60) + ':' + String(Math.floor(Math.max(t, 0) % 60)).padStart(2, '0')
