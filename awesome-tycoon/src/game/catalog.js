export const DAY = 120,
  GATE = 5140
export const key = (x, z) => (z + 40) * 100 + x + 40
export const pos = (k) => ({ x: (k % 100) - 40, z: Math.floor(k / 100) - 40 })
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.z - b.z)
export const clamp = (n, max = 100, min = 0) => Math.min(max, Math.max(min, n))
export const money = (n) => (n < 0 ? '−' : '') + '$' + Math.abs(Math.round(n)).toLocaleString('en-US')
export const rotate = ({ x, z }, r) =>
  [
    { x, z },
    { x: -z, z: x },
    { x: -x, z: -z },
    { x: z, z: -x },
  ][r % 4]
export const plot = (x, z) =>
  x < -36 || x > 35 || z < -36 || z > 35 ? -1 : Math.floor((x + 36) / 24) + 3 * Math.floor((z + 36) / 24)
export const center = (id) => ({ x: ((id % 3) - 1) * 24, z: (Math.floor(id / 3) - 1) * 24 })
export const themes = ['Retro Boulevard', 'Cosmic Heights', 'Tropical Adventure']
export const palette = ['#ff4d7e', '#9268ff', '#1bcbb1']
export const tiers = ['Local Fairground', 'Popular Midway', 'Regional Attraction', 'Destination Park']
export const milestones = [0, 100, 300, 560]
export const tech = {
  express: ['Fast boarding', 650, 0, 'Cut the loading time of every ride in half.'],
  service: ['Preventive care', 1100, 1, 'Slow wear by 35% and dispatch early repairs.'],
  supply: ['Supply network', 1200, 1, 'Double stock capacity and automate deliveries.'],
  office: ['Operations office', 1600, 2, 'Unlock managers, flexible assignments and automatic pricing.'],
  neon: ['Show control', 2100, 2, 'Boost evening demand and unlock nightly fireworks.'],
}
const ride = (name, cost, size, price, cap, cycle, thrill, tier, color) => ({
  name,
  cost,
  size,
  price,
  cap,
  cycle,
  thrill,
  tier,
  color,
  group: 'Rides',
  role: 'Operator',
})
const shop = (name, cost, price, need, color) => ({
  name,
  cost,
  size: 3,
  price,
  need,
  group: 'Shops',
  color,
  role: price ? 'Vendor' : null,
})
const decor = (name, cost, appeal, size = 1, tier = 0) => ({
  name,
  cost,
  appeal,
  size,
  tier,
  group: 'Scenery',
})
export const catalog = {
  wheel: ride('Ferris wheel', 2100, 5, 6, 10, 14, 3, 0, '#ff4876'),
  carousel: ride('Carousel', 1500, 5, 5, 8, 10, 2, 0, '#ff7054'),
  cups: ride('Teacups', 1250, 3, 5, 6, 9, 4, 0, '#35c4e8'),
  train: ride('Miniature train', 2400, 5, 7, 10, 15, 2, 0, '#ec6350'),
  swing: ride('Swing carousel', 2350, 5, 8, 10, 11, 6, 1, '#a876ff'),
  tower: ride('Drop tower', 2200, 3, 9, 6, 10, 9, 1, '#fe604a'),
  ship: ride('Pirate ship', 2800, 5, 9, 10, 14, 7, 1, '#efa137'),
  pendulum: ride('Spinning pendulum', 3400, 5, 10, 12, 13, 8, 1, '#00cab7'),
  coaster: ride('Steel coaster', 4600, 7, 13, 14, 16, 9, 2, '#fd467d'),
  flume: ride('Log flume', 4300, 7, 12, 12, 15, 6, 2, '#15bde4'),
  sky: ride('Observation wheel', 6300, 7, 15, 18, 19, 4, 3, '#865cfd'),
  launch: ride('Launch coaster', 6900, 7, 17, 16, 14, 10, 3, '#ff603f'),
  burger: shop('Burger bar', 540, 5, 'hunger', '#f85449'),
  soda: shop('Soda pop', 480, 4, 'thirst', '#04b5c3'),
  gifts: shop('Souvenirs', 680, 8, 'souvenir', '#cc6bea'),
  wc: shop('Restrooms', 340, 0, 'bladder', '#4985ce'),
  lounge: shop('Staff lounge', 400, 0, 'staff', '#456494'),
  path: { name: 'Paved path', cost: 8, size: 1, group: 'Paths' },
  plaza: { name: 'Rose paving', cost: 10, size: 1, group: 'Paths' },
  queue: { name: 'Queue lane', cost: 14, size: 1, group: 'Paths' },
  bench: { ...decor('Bench', 42, 1), need: 'fatigue', price: 0, group: 'Paths' },
  bin: { ...decor('Litter bin', 35, 0), group: 'Paths' },
  lamp: decor('Light post', 55, 2),
  tree: decor('Maple tree', 68, 3),
  flowers: decor('Flower bed', 45, 3),
  hedge: decor('Hedge', 25, 1),
  fence: decor('Fence', 18, 1),
  sign: decor('Neon arrow', 80, 3),
  fountain: decor('Fountain', 450, 10, 3),
  arch: decor('Star arch', 240, 6, 1),
  planet: decor('Orbit sculpture', 200, 7, 1, 1),
  palm: decor('Palm tree', 105, 5, 1, 2),
}
export const isPath = (t) => ['path', 'queue', 'plaza'].includes(t)
export const roles = {
  Operator: 118,
  Janitor: 86,
  Mechanic: 135,
  Vendor: 94,
  Entertainer: 104,
  Manager: 220,
}
export const traits = ['Swift', 'Tireless', 'Friendly', 'Expert']
export const personalities = [
  'Thrill seeker',
  'Bargain hunter',
  'Food lover',
  'Impatient',
  'Sightseer',
  'Family fan',
]
export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter']
export const trends = ['Family outings', 'Thrill fever', 'Food festival', 'Scenic escapes']
export const layers = ['Traffic', 'Waiting', 'Happiness', 'Cleanliness', 'Appeal', 'Profit', 'Staff']
export const events = [
  ['Rival sale', 'Wonder Wharf cut gate prices. Lower admission to $6 or lose footfall.', 26],
  ['Heatwave', 'Guests need drinks twice as often. Check soda stock.', 28],
  ['Rainstorm', 'Arrivals slow and guests tire faster.', 20],
  ['Supply delay', 'Deliveries cost twice as much.', 28],
  ['Power outage', 'A ride lost power. Send a mechanic or wait for the grid.', 20],
  ['Festival crowd', 'A nearby concert ended. Expect a rush at the gate!', 25],
  ['Storm debris', 'Litter has blown onto your paths. Dispatch janitors.', 25],
]
export const defaults = {
  funds: 12000,
  free: false,
  unlocked: false,
  land: false,
  demand: 1,
  wear: 1,
  events: 1,
  light: 'Cycle',
}
export const nowDay = (g) => Math.floor(g.time / DAY) + 1
export const night = (g) =>
  g.options.light === 'Night' || (g.options.light === 'Cycle' && g.time % DAY >= 80)
export const clock = (g) => {
  const h = 10 + (g.time % DAY) / 10
  return (
    ((Math.floor(h) - 1) % 12) +
    1 +
    ':' +
    String(Math.floor(h * 60) % 60).padStart(2, '0') +
    (h >= 12 ? ' PM' : ' AM')
  )
}
export const tier = (g) => (g.options.unlocked ? 3 : milestones.filter((n) => g.visits >= n).length - 1)
export const newLedger = () => ({
  Admission: 0,
  Rides: 0,
  Shops: 0,
  Payroll: 0,
  Supplies: 0,
  Maintenance: 0,
  Utilities: 0,
  Interest: 0,
  Construction: 0,
  Research: 0,
  Financing: 0,
  visits: 0,
})
export const revenue = (l) => l.Admission + l.Rides + l.Shops
export const profit = (l) =>
  revenue(l) + l.Payroll + l.Supplies + l.Maintenance + l.Utilities + l.Interest
export const capacity = (b) => (catalog[b.type].cap || 1) + (b.up?.capacity || 0) * 2
export const price = (b) => b.autoPrice ?? b.price
export const landCost = (g) => 1400 + (Object.keys(g.land).length - 1) * 550
export const levelCost = (b, k) => Math.floor(catalog[b.type].cost * 0.2 * (1 + (b.up[k] || 0)))
export const maxStock = (g) => (g.tech.supply ? 100 : 50)
export const queueTime = (g, b) =>
  Math.ceil((b.queue.length / capacity(b)) * (catalog[b.type].cycle + (g.tech.express ? 2 : 4)))
export const clampTile = (v) => clamp(Math.round(v), 35, -36)
export function rand(g) {
  g.seed = (1664525 * g.seed + 1013904223) >>> 0
  return g.seed / 4294967296
}
export const pick = (g, list) => list[Math.floor(rand(g) * list.length)]
export const name = (g) =>
  pick(
    g,
    'Lola Jay Leo Finn Mina Ash Olive Noa Nina Jack Ben Sofi Ava Sam Lucy Ravi Nico Kai Suki Maya Atlas Lily Ezra Ron Kit Em Arlo Zoey Hugo Luca Alba Miles Mira Ellie Ren Dex Max Nora'.split(
      ' ',
    ),
  ) +
  ' ' +
  pick(
    g,
    'Banks Song Reyes Lin Day Dubois Rossi Fields Bell Hunt Park Ali Shah Ruiz Young Chen Jones Lake Ray Pike Mills Tran Luna King'.split(
      ' ',
    ),
  )
