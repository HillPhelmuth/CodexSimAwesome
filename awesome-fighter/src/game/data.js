export const VERSION = 'ltr-1'
export const [LEFT, RIGHT, UP, DOWN, LIGHT, HEAVY, SPECIAL, PULSE] = [1, 2, 4, 8, 16, 32, 64, 128]
export const controls = ['Left', 'Right', 'Jump', 'Crouch', 'Light', 'Heavy', 'Special', 'Pulse']
export const defaults = {
  keys: [
    ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'KeyT'],
    ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyJ', 'KeyK', 'KeyL', 'KeyI'],
  ],
  music: 42,
  fx: 70,
  voice: 70,
  mute: false,
  shake: true,
  flashes: true,
  motion: true,
  difficulty: 1,
}
export const labels = ['Rookie', 'Fighter', 'Veteran', 'Legend']
export const stages = ['Skyline Heights', 'Cargo Pier', 'Neon Row', 'Last Train']
export const fighters = [
  {
    name: 'Kite',
    role: 'Rushdown',
    color: '#ff5632',
    height: 134,
    width: 22,
    speed: 3.6,
    rival: 3,
    super: 'Thunder Express',
    tip: 'Close the gap and keep them guessing.',
    intro: 'One last delivery. The power key goes back to the people.',
    rivalLine: 'You can outrun me, Switch. But can you outrun the blackout?',
    ending:
      'Kite races the dawn from roof to roof. Every block he passes lights up. For once, the city gets its delivery early.',
  },
  {
    name: 'Ballast',
    role: 'Grappler',
    color: '#ffa923',
    height: 151,
    width: 29,
    speed: 2.3,
    rival: 2,
    super: 'Seismic Freight',
    tip: 'Armor through pressure and grab up close.',
    intro: 'Lights go out, the cranes stop. My crew needs this train.',
    rivalLine: 'Sorry, Lux. The docks need that current more than your dance floor.',
    ending:
      'The cranes rise. A ship sounds its horn. Ballast splits the power between the port and the night market, and his crew gets a paid night off.',
  },
  {
    name: 'Lux',
    role: 'Zoner',
    color: '#ff4cba',
    height: 138,
    width: 20,
    speed: 2.8,
    rival: 1,
    super: 'Prism Eclipse',
    tip: 'Control space with crystals and timed traps.',
    intro: 'They want a city of shadows. Let’s put on a show.',
    rivalLine: 'Hear that crowd, big guy? They came to see the lights come back.',
    ending:
      'Lux breaks the power key into a thousand prisms. For the first time in years, every neighborhood glitters as brightly as Neon Row.',
  },
  {
    name: 'Switch',
    role: 'Stance shift',
    color: '#31e7e1',
    height: 129,
    width: 20,
    speed: 3.4,
    rival: 0,
    super: 'Track Reversal',
    tip: 'Shift between fast steps and heavy sweeps.',
    intro: 'I know a shortcut through the grid. Just need one clean ride.',
    rivalLine: 'You brought the key, Kite. Now let me show you where it fits.',
    ending:
      'Switch rewires the track as the train reaches the terminus. A second line springs to life on every map. Nobody has to walk home tonight.',
  },
]
function move(name, pose, start, active, recover, damage, reach, opts = {}) {
  return {
    name,
    pose,
    start,
    active,
    recover,
    damage,
    reach,
    low: 50,
    high: 108,
    stun: 16,
    stop: 6,
    push: 10,
    ...opts,
  }
}
const specials = [
  [
    move('Slipstream', 5, 6, 6, 15, 103, 87, { drive: 6 }),
    move('Redline kick', 6, 10, 6, 18, 134, 107, { drive: 5, launch: 6 }),
    move('Sky rocket', 7, 6, 8, 21, 115, 69, { high: 180, rise: 8, launch: 10 }),
  ],
  [
    move('Dock crusher', 5, 6, 3, 27, 194, 52, { grab: true, launch: 10, stop: 12 }),
    move('Iron haul', 5, 15, 7, 20, 151, 94, { drive: 3.5, armor: true, stop: 10 }),
    move('Quake stomp', 9, 14, 5, 21, 119, 152, { low: 0, high: 30, level: 'low', launch: 6 }),
  ],
  [
    move('Prism shot', 5, 10, 2, 18, 93, 0, { shot: 6 }),
    move('Mirror ray', 5, 15, 4, 21, 125, 236, { reflect: true }),
    move('Afterglow', 8, 9, 3, 17, 120, 0, { trap: true }),
  ],
  [
    move('Change tracks', 12, 3, 1, 6, 0, 0, { shift: true }),
    move('Rail slide', 9, 8, 6, 16, 101, 105, { level: 'low', low: 0, high: 39, drive: 5 }),
    move('Backbeat', 6, 9, 5, 17, 114, 110, { drive: -4, launch: 5 }),
  ],
]
export const moves = fighters.map((f, i) => {
  const big = i === 1
  return {
    light: move('Jab', 5, big ? 5 : 3, 3, 7, big ? 58 : 46, big ? 83 : 73, {
      stun: 15,
      stop: 4,
      push: 5,
      chain: 1,
    }),
    heavy: move('High kick', 6, big ? 10 : 8, 5, 14, big ? 111 : 88, big ? 110 : 103, {
      low: 62,
      high: 144,
      stun: 21,
      stop: 9,
      push: 11,
      chain: 2,
    }),
    low: move('Low check', 9, 4, 3, 9, 48, 83, { level: 'low', low: 0, high: 38, stop: 4, chain: 1 }),
    sweep: move('Sweep', 9, 9, 4, 17, 90, 114, {
      level: 'low',
      low: 0,
      high: 39,
      launch: 5,
      stop: 9,
      chain: 2,
    }),
    air: move('Jump strike', 11, 4, 10, 9, 65, 84, { low: -16, high: 78, level: 'high', chain: 1 }),
    dive: move('Dive kick', 11, 7, 10, 14, 95, 100, {
      low: -26,
      high: 80,
      level: 'high',
      stop: 9,
      chain: 2,
    }),
    grab: move('Throw', 5, 4, 3, 21, big ? 145 : 114, 45, { grab: true, launch: 7, stop: 10 }),
    neutral: specials[i][0],
    forward: specials[i][1],
    down: specials[i][2],
    super: move(f.super, [5, 7, 5, 6][i], 13, 9, 28, 325, [132, 75, 525, 160][i], {
      ultimate: true,
      launch: 12,
      low: 0,
      high: 155,
      stop: 14,
      drive: [9, 6, 0, 7][i],
      grab: big,
    }),
  }
})
export function getMove(p, key = p.action) {
  const m = moves[p.id][key]
  if (!m || !p.stance || m.shift || m.ultimate || m.grab) return m
  return {
    ...m,
    damage: Math.floor(m.damage * 1.35),
    reach: m.reach + 20,
    start: m.start + 3,
    recover: m.recover + 3,
  }
}
export const routes = ['down', 'forward', 'neutral', 'forward']
export const lessons = [
  [
    'First steps',
    'Walk toward Ballast, then jump. Hold away to guard when you land.',
    'Jump toward your rival.',
  ],
  [
    'Hold the line',
    'Hold away before the punch lands. Hold down and away to stop a low sweep.',
    'Block a standing punch.',
  ],
  [
    'Whiff punish',
    'Stay just outside jab range. Start a heavy as he winds up to catch his recovery.',
    'Score a punish.',
  ],
  ['Anti-air', 'Use down + Special as he jumps in. Hit before he lands.', 'Catch him in the air.'],
  [
    'Pulse timing',
    'Tap Pulse at the end of his windup. A parry lasts four frames.',
    'Deflect a strike.',
  ],
  [
    'Chain reaction',
    'Press Light, then Heavy on impact. Follow with Special as the kick connects.',
    'Land a three-hit combo.',
  ],
  [
    'Spend a bar',
    'Hit with Heavy and tap Pulse during the impact freeze to cancel recovery.',
    'Perform a Pulse cancel.',
  ],
  [
    'Last train',
    'Stand close. Press Special and Pulse together with three bars to unleash your super.',
    'Connect a super.',
  ],
  [
    'Kite / Lift off',
    'Jab into Heavy, then down + Special. Catch them with Sky Rocket before they recover.',
    'Launch with Sky Rocket.',
  ],
  [
    'Ballast / Full steam',
    'Jab into Heavy, then forward + Special. Iron Haul keeps the pressure on.',
    'Finish with Iron Haul.',
  ],
  [
    'Lux / Crossfade',
    'Cancel the kick into a neutral Special. Let the prism cover the gap.',
    'Finish with Prism Shot.',
  ],
  [
    'Switch / Low line',
    'Chain into forward + Special. Rail Slide forces your rival to guard low.',
    'Finish with Rail Slide.',
  ],
]
export function keyName(key) {
  return key
    .replace(/^Key|^Digit/, '')
    .replace('ArrowLeft', '←')
    .replace('ArrowUp', '↑')
    .replace('ArrowDown', '↓')
    .replace('ArrowRight', '→')
}
export const inputName = (mask) =>
  ['←', '→', '↑', '↓', 'L', 'H', 'S', 'P'].filter((_, i) => mask & (1 << i)).join('') || '·'
