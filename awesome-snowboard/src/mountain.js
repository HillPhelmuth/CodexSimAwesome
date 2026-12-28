// The simulation runs in metres. s is the distance down the mountain, rendered at -Z.
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const mix = (a, b, f) => a + (b - a) * f
export const rand = (n) => {
  const f = Math.sin(n * 21.371 + 0.03) * 43758.5453
  return f - Math.floor(f)
}
export const END = 4600,
  WIDTH = 540
export const drops = [
  {
    name: 'Crown Ridge',
    tag: 'HELI DROP',
    x: 0,
    s: 20,
    level: 'Expert',
    desc: 'Exposed cornices, deep powder and a long fall line.',
    heli: true,
  },
  {
    name: 'Pine Chute',
    tag: 'TREE RUN',
    x: 84,
    s: 1140,
    level: 'Advanced',
    desc: 'Cut through a dense glade to the frozen crossing.',
  },
  {
    name: 'The Spine',
    tag: 'BACKCOUNTRY',
    x: -156,
    s: 378,
    level: 'Expert',
    desc: 'Unstable snow and a blind rock drop. Escape to the right.',
    heli: true,
  },
  {
    name: 'Glacier Way',
    tag: 'GROOMER',
    x: 0,
    s: 1515,
    level: 'Easy',
    desc: 'Wide corduroy through the valley. Watch for blue ice.',
  },
  {
    name: 'Switchyard',
    tag: 'PARK',
    x: 0,
    s: 2840,
    level: 'Freestyle',
    desc: 'Shaped kickers, steel rails and a final tabletop.',
  },
  {
    name: 'Lower Works',
    tag: 'STREET',
    x: 0,
    s: 4020,
    level: 'Freestyle',
    desc: 'Winch onto a rail through the old alpine village.',
  },
]
export const boards = [
  {
    brand: 'SERRAC',
    model: 'Vector 158',
    type: 'All-mountain',
    color: '#ff5524',
    ink: '#151b24',
    edge: 1,
    float: 1,
    flex: 1,
  },
  {
    brand: 'OUTLINE',
    model: 'Double 152',
    type: 'Park twin',
    color: '#dafa44',
    ink: '#1f273b',
    edge: 0.92,
    float: 0.81,
    flex: 1.22,
  },
  {
    brand: 'HAKU',
    model: 'Drift 164',
    type: 'Powder',
    color: '#9dd3ff',
    ink: '#10273f',
    edge: 0.96,
    float: 1.38,
    flex: 0.88,
  },
]
export const weather = ['Bluebird', 'Alpenglow', 'Whiteout']
export const lifts = [
  { x: 24, top: 80, bottom: 1470 },
  { x: 24, top: 1470, bottom: 2800 },
  { x: 24, top: 2800, bottom: 3960 },
  { x: 24, top: 3960, bottom: 4570 },
]
export const rails = [
  [0, 3010, 23],
  [-11, 3100, 25],
  [0, 3390, 27],
  [11, 3620, 31],
  [0, 4072, 34],
  [-10, 4135, 26],
  [0, 4270, 43],
  [11, 4380, 31],
]
export const jumps = [
  [0, 795, 2.4],
  [0, 2120, 2],
  [0, 2920, 3.8],
  [0, 3210, 5.2],
  [-10, 3320, 3],
  [0, 3530, 4.6],
  [0, 3770, 6.2],
  [0, 4190, 2.2],
]
export const slabs = [
  [-156, 475],
  [-205, 1260],
  [173, 2300],
]
export const trail = (s) =>
  s < 1080
    ? 'Crown Ridge'
    : s < 1510
      ? 'Pine Chute'
      : s < 2780
        ? 'Glacier Way'
        : s < 3960
          ? 'Switchyard'
          : 'Lower Works'
export const piste = (x, s) => Math.abs(x) < (s < 1050 ? 10 : 18) || (x > 45 && x < 61 && s > 1000)
export function surface(x, s) {
  if (
    (s > 1725 && s < 1840 && x < 35) ||
    (s > 565 && s < 666 && x > -44) ||
    (x > 112 && x < 156 && s < 3000)
  )
    return 1
  if (s > 3820 || (s > 2430 && s < 2570 && x > -75)) return 2
  return s < 330 || !piste(x, s) ? 3 : 0
}
export const surfaces = ['Corduroy', 'Blue ice', 'Slush', 'Powder']
export function height(x, s) {
  const hill =
    -s * 0.343 + 3.6 * Math.sin(s * 0.019) + 1.3 * Math.sin(s * 0.041) + 0.46 * Math.sin(s * 0.081)
  const wild = clamp((Math.abs(x) - 25) / 95)
  let h =
    hill +
    wild *
      (13 * Math.sin(0.021 * x + 0.002 * s) +
        6 * Math.sin(0.043 * x - 0.016 * s) +
        2.3 * Math.sin(0.088 * x + 0.053 * s)) +
    0.35 * Math.cos(0.12 * x + 0.033 * s) +
    Math.min(100, Math.max(0, Math.abs(x) - 295) ** 2 * 0.0017)
  for (const [cx, end, rise] of jumps) {
    if (s < end - 12 || s > end + 9 || Math.abs(x - cx) > 8) continue
    h +=
      rise *
      clamp((8 - Math.abs(x - cx)) / 3) *
      (s <= end ? ((s - end + 12) / 12) ** 2 : 1 - (s - end) / 9)
  }
  // Exposed rock shelves with an abrupt lee side.
  for (const [cx, start] of slabs) {
    const d = s - start - 104
    if (d > -40 && d < 12)
      h += 6.2 * clamp((46 - Math.abs(x - cx)) / 14) * clamp((d + 40) / 40) * clamp((12 - d) / 9)
  }
  return h
}
export function normal(x, s) {
  const dx = (height(x + 0.32, s) - height(x - 0.32, s)) / 0.64
  const ds = (height(x, s + 0.32) - height(x, s - 0.32)) / 0.64
  return { dx, ds }
}
export const altitude = (x, s) => Math.round(3342 + height(x, s))
export const regions = new Map()
function add(o) {
  const bin = Math.floor(o.s / 40)
  if (!regions.has(bin)) regions.set(bin, [])
  regions.get(bin).push({ ...o, y: height(o.x, o.s) })
}
for (let i = 1; i <= 23000; i++) {
  const x = (rand(i * 4) - 0.5) * 1100,
    s = rand(i * 4 + 1) * END,
    n = rand(i * 4 + 2)
  if (
    Math.abs(x) < 30 ||
    Math.abs(x - 52) < 11 ||
    (Math.abs(x - 84) < 4 && s < 1500) ||
    (s > 3940 && Math.abs(x) < 100)
  )
    continue
  if (slabs.some(([sx, ss]) => Math.abs(x - sx) < 32 && Math.abs(s - ss - 60) < 185)) continue
  const tree =
    (s > 840 && (s < 2140 || n < 0.52)) ||
    (s < 780 && Math.abs(x) < 210 && n < 0.57 && Math.sin(x * 0.059 + s * 0.023) > 0.08)
  if (!tree && n < 0.9) continue
  add({
    kind: tree ? 'pine' : 'rock',
    x,
    s,
    size: tree ? 3.2 + rand(i * 4 + 3) * 8 : 1 + rand(i * 4 + 3) * 3.4,
    seed: i,
  })
}
for (let i = 0; i < 40; i++) {
  const s = 3990 + Math.floor(i / 2) * 30,
    x = i % 2 === 0 ? -25 - rand(i) * 20 : 39 + rand(i) * 25
  add({ kind: 'house', s, x, size: 6 + rand(i + 9) * 5, seed: i })
}
for (let i = 0; i < rails.length; i++) {
  const [x, s, len] = rails[i]
  add({ x, s, kind: 'rail', size: len, seed: i })
}
for (const [x, s] of jumps) add({ x, s, kind: 'jump', size: 1 })
for (const [x, s] of slabs) {
  for (const sign of [-1, 1]) add({ x: x + sign * 9, s: s - 22, kind: 'danger', size: 1 })
  for (let i = -3; i < 4; i++) add({ x: x + i * 5, s: s + 111, kind: 'rock', size: 2.6, seed: s + i })
}
for (let i = 0; i < 1250; i++) {
  const s = rand(i + 321) * END,
    x = (i % 2 ? 1 : -1) * (16 + rand(i + 448) * 19)
  if ((s > 3960 || s < 2450) && Math.abs(x - 24) > 7 && Math.abs(x) > 19)
    add({ kind: 'pine', x, s, size: 3 + rand(i) * 5, seed: i })
}
for (let i = 0; i < END; i += 35) {
  for (const x of [-18, 18]) add({ kind: 'pole', x, s: i, size: 1 })
}
for (const lift of lifts) {
  for (let s = lift.top; s < lift.bottom; s += 60) add({ kind: 'tower', x: lift.x, s, size: 1 })
  add({ kind: 'station', x: lift.x, s: lift.bottom, size: 1 })
}
export function nearby(s, back, ahead, cb) {
  for (let i = Math.floor((s - back) / 40); i <= Math.floor((s + ahead) / 40); i++) {
    for (const o of regions.get(i) || []) if (o.s >= s - back && o.s <= s + ahead) cb(o)
  }
}
export function chair(lift, time, seat) {
  const length = lift.bottom - lift.top
  const span = length / Math.ceil(length / 30)
  const s = lift.bottom - ((((seat * span + time * 9) % length) + length) % length)
  return { s, x: lift.x, y: height(lift.x, s) + 6 }
}
export function seatAt(lift, time, s) {
  const length = lift.bottom - lift.top
  return Math.round((lift.bottom - s - time * 9) / (length / Math.ceil(length / 30)))
}
