// Room coordinates are in tiles. Adjacent room centres are connected by sloped causeways.
export const TILE = 6
export const shades = { ruby: '#ff4254', azure: '#39cfff', amber: '#ffbd38' }
export const maps = [
  {
    name: 'The Slaughterworks',
    sky: 0xcc3018,
    light: 0xff7130,
    stone: 0x655351,
    hazard: 0xff4005,
    weapon: 1,
    next: 2,
    upgrade: 'vitality',
    rooms: [
      ['Intake', 0, 10, 0, 'entry', 'ggaga / gagag'],
      ['Smelter', 0, 0, 2, 'hub', 'ggagaag / aggbag'],
      ['Furnace', -10, 0, 6, 'ruby', 'agagga / bbggag'],
      ['Chains', 10, 0, -2, 'azure', 'gggbag / agggabb'],
      ['The Press', 0, -10, 4, 'exit', 'agbigga / bbaggai'],
    ],
    links: ['01', '12', '13', '14'],
    bypasses: [
      [0, 2, -10, 10],
      [0, 3, 10, 10],
    ],
    secrets: [0, 2],
    motifs: ['cross', 'forge', 'lanes', 'basin', 'cross'],
  },
  {
    name: 'Cathedral of Rust',
    sky: 0xae2749,
    light: 0xffb146,
    stone: 0x645058,
    hazard: 0xff4610,
    weapon: 2,
    next: 3,
    upgrade: 'armor',
    rooms: [
      ['West Narthex', -10, 10, 0, 'entry', 'gaagag / ggsbag'],
      ['Transept', 0, 10, 4, 'hub', 'sggaaag / iggsbbg'],
      ['Reliquary', 10, 10, 8, 'azure', 'ggaasbi / sgaibg'],
      ['Organ Loft', -10, 0, 9, 'ruby', 'sagigbg / ssgaabi'],
      ['The Nave', 0, 0, 1, 'hub', 'sggibga / aggssib'],
      ['Rose Choir', 0, -10, 7, 'exit', 'bbigags / sgiagii'],
    ],
    links: ['01', '12', '03', '34', '14', '45'],
    bypasses: [[2, 4, 10, 0]],
    secrets: [3, 1],
    motifs: ['lanes', 'cross', 'choir', 'choir', 'forge', 'lanes'],
  },
  {
    name: 'The Bile Reservoir',
    sky: 0x467966,
    light: 0xdaff52,
    stone: 0x445659,
    hazard: 0x8cff06,
    weapon: 3,
    next: 4,
    upgrade: 'reserve',
    rooms: [
      ['Sluice', 0, 10, 3, 'entry', 'bbgaag / gggwabg'],
      ['Cistern', 0, 0, -2, 'hub', 'waggbib / gabwabs'],
      ['Outflow', 10, 0, 3, 'amber', 'wagsbiw / bbigsaw'],
      ['Pump Station', -10, 0, 1, 'ruby', 'bwgbbwg / iigawbs'],
      ['Drainage', -10, -10, -4, 'azure', 'aswggib / bbswiag'],
      ['The Spillway', 0, -10, 6, 'exit', 'gwiawbgs / iwbgiswg'],
    ],
    links: ['01', '12', '13', '34', '15'],
    bypasses: [
      [0, 2, 10, 10],
      [0, 3, -10, 10],
    ],
    secrets: [4, 2],
    motifs: ['basin', 'forge', 'lanes', 'basin', 'cross', 'choir'],
  },
  {
    name: 'The Black Belfry',
    sky: 0x673da0,
    light: 0xff833e,
    stone: 0x514d65,
    hazard: 0xd82aff,
    weapon: 4,
    next: null,
    upgrade: 'vitality',
    rooms: [
      ['Ascent', 0, 10, 0, 'entry', 'waggasw / ggbiwais'],
      ['Campanile', 10, 10, 7, 'azure', 'waigsaw / bawisigs'],
      ['Suspension', 10, 0, 14, 'hub', 'iwwgbsg / iswigabs'],
      ['Clock Tower', 0, 0, 8, 'hub', 'wsgawbis / iagwwgis'],
      ['Knell', -10, 0, 15, 'amber', 'swggbawi / iiwgbwass'],
      ['Chimes', -10, -10, 21, 'ruby', 'wagwiigs / biwssigw'],
      ['The Toll', 0, -10, 17, 'exit', 'iwigsabw / iwigsawi'],
    ],
    links: ['01', '12', '23', '03', '34', '45', '36'],
    bypasses: [[0, 4, -10, 10]],
    secrets: [2, 5],
    motifs: ['choir', 'lanes', 'cross', 'choir', 'forge', 'lanes', 'basin'],
  },
  {
    name: 'The Heart Engine',
    sky: 0xad1131,
    light: 0xff4a22,
    stone: 0x67404c,
    hazard: 0xff1e19,
    weapon: null,
    next: null,
    upgrade: 'armor',
    rooms: [
      ['Introit', 0, 10, 0, 'entry', 'wibggas / aggsiibw'],
      ['Ventricle', 0, 0, 5, 'hub', 'iwaasigb / iswgigwb'],
      ['Seal of Bone', -10, 0, 10, 'ruby', 'wibgiags / ibbiswwg'],
      ['Seal of Ash', 10, 0, -1, 'amber', 'bgbiswaa / iwawisgi'],
      ['Seal of Iron', 10, 10, 6, 'azure', 'awsigibg / iisagwbw'],
      ['Heart Engine', 0, -11, 8, 'exit', 'c'],
    ],
    links: ['01', '12', '13', '34', '04', '15'],
    bypasses: [[0, 2, -10, 10]],
    secrets: [3, 4],
    motifs: ['lanes', 'cross', 'choir', 'forge', 'basin', 'heart'],
  },
]

export const key = (x, z) => x + ',' + z
export const at = (map, x, z) => map.tiles.get(key(Math.round(x / TILE), Math.round(z / TILE)))
export const dirs = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
export function ground(t, x, z) {
  if (!t) return -100
  return t.y + (x - t.x) * t.sx + (z - t.z) * t.sz
}

export function buildMap(index) {
  const def = maps[index],
    tiles = new Map(),
    anchors = [],
    items = [],
    pads = [],
    walls = []
  const rooms = def.rooms.map(([name, i, j, h, role, waves], id) => ({
    name,
    id,
    i,
    j,
    x: i * TILE,
    z: j * TILE,
    h,
    role,
    motif: def.motifs[id],
    waves: waves.split(' / '),
    r: role === 'entry' ? 2 : role === 'exit' && index === 4 ? 4 : 3,
  }))
  function put(i, j, y, props = {}) {
    const t = { i, j, x: i * TILE, z: j * TILE, y, sx: 0, sz: 0, ...props }
    tiles.set(key(i, j), t)
    return t
  }
  const item = (t, type, value, extra = {}) =>
    items.push({ x: t.x, z: t.z, y: t.y + 1, type, value, ...extra })
  for (const room of rooms) {
    const { i, j, h, r, id, motif, role } = room
    for (let u = -r; u <= r; u++)
      for (let v = -r; v <= r; v++) {
        const a = Math.abs(u),
          b = Math.abs(v)
        if (a === r && b === r && motif !== 'choir') continue
        const t = put(i + u, j + v, h, { room: id })
        // Elevated galleries around moving lanes, with a clear central axis for every entrance.
        if (a && b && r > 2) {
          const ledge =
            motif === 'lanes'
              ? a === r
              : motif === 'cross'
                ? a + b === r + 2
                : motif === 'choir'
                  ? b === r
                  : motif === 'heart'
                    ? a === 3 && b === 2
                    : a === r && b === 2
          if (ledge) t.y += motif === 'choir' ? 6 : 3.6
          else if (
            (motif === 'basin' && b === 1) ||
            (motif === 'forge' && a === 1 && b === 1) ||
            (motif === 'lanes' && a === 2 && b === 2) ||
            (motif === 'heart' && b === 3)
          )
            t.hot = true
          if (a === 1 && b === 1 && motif !== 'forge' && motif !== 'basin' && u * v < 0) t.pillar = true
        }
        if (a === r - 1 && v === 1) {
          t.pad = true
          t.hot = false
          t.pillar = false
          pads.push(t)
        }
        if (a === r && v === -1) anchors.push({ x: t.x, y: h + 9, z: t.z })
        if (v === 1 && u === 0 && role === 'entry' && def.weapon) item(t, 'weapon', def.weapon)
        if (u === -r + 1 && v === -r + 1 && !t.pillar) item(t, 'health', 30)
        if (u === r - 1 && v === -r + 1 && !t.pillar) item(t, 'ammo', 12)
      }
    if (shades[role]) {
      const gallery = (index === 1 && id === 3) || (index === 3 && id === 5) || (index === 4 && id === 2)
      const tile = gallery ? tiles.get(key(i + 2, j - r)) : tiles.get(key(i, j))
      if (gallery) anchors.push({ x: tile.x, y: tile.y + 4.2, z: tile.z })
      item(tile, 'key', role, { room: id, gallery })
    }
    if (role === 'exit') item(tiles.get(key(i, j - r + 1)), 'exit', null, { room: id })
  }
  function link(a, b, width, gate = false, secret = false) {
    const di = Math.sign(b.i - a.i),
      dj = Math.sign(b.j - a.j)
    const n = Math.abs(a.i - b.i) + Math.abs(a.j - b.j) - a.r - b.r - 1
    const dy = (b.h - a.h) / n
    for (let s = 0; s < n; s++)
      for (let side = -width; side <= width; side++) {
        const i = a.i + di * (a.r + s + 1) + dj * side,
          j = a.j + dj * (a.r + s + 1) + di * side
        const t = put(i, j, a.h + dy * (s + 0.5), {
          sx: (di * dy) / TILE,
          sz: (dj * dy) / TILE,
          bridge: index === 3,
        })
        if (gate && s === 1) t.gate = true
        if (secret) {
          t.secret = 1
          if (s === 0) t.crack = true
        }
      }
  }
  for (const pair of def.links) {
    const a = rooms[pair[0]],
      b = rooms[pair[1]]
    link(a, b, b.role === 'exit' || index === 3 ? 0 : 1, b.role === 'exit')
  }
  for (const [a, b, i, j] of def.bypasses) {
    const bend = { i, j, r: 0, h: (rooms[a].h + rooms[b].h) / 2 }
    put(i, j, bend.h, { bridge: true })
    link(rooms[a], bend, 0)
    link(bend, rooms[b], 0)
  }
  const drains = []
  if (index === 2) {
    const west = { i: -5, j: -10, h: -1, r: 0 },
      east = { i: -5, j: -5, h: 1, r: 0 }
    put(west.i, west.j, west.h)
    put(east.i, east.j, east.h)
    link(rooms[4], west, 0)
    link(west, east, 0)
    link(east, { i: 0, j: -5, h: 2, r: 0 }, 0)
    drains.push(tiles.get(key(-6, -10)), tiles.get(key(-1, -5)))
    for (const tile of drains) tile.drain = true
  }
  // A fractured wall and a high side shrine on a separate route.
  for (const [slot, roomId] of def.secrets.entries()) {
    const room = rooms[roomId]
    const [di, dj] = dirs
      .slice()
      .reverse()
      .find(([x, z]) =>
        [1, 2, 3].every((d) => !tiles.has(key(room.i + x * (room.r + d), room.j + z * (room.r + d)))),
      )
    const end = {
      i: room.i + di * (room.r + 3),
      j: room.j + dj * (room.r + 3),
      r: 0,
      h: room.h + (slot ? 8 : 0),
    }
    const shrine = put(end.i, end.j, end.h, { secret: slot + 1 })
    if (slot) {
      for (let d = 1; d <= 2; d++) put(end.i - di * d, end.j - dj * d, end.h, { secret: 2 })
      anchors.push({ x: (end.i - di) * TILE, z: (end.j - dj) * TILE, y: end.h + 5 })
    } else link(room, end, 0, false, true)
    item(shrine, 'secret', slot ? def.upgrade : (def.next ?? 'reserve'))
  }
  for (const t of tiles.values()) {
    t.neighbors = []
    for (const [di, dj] of dirs) {
      const near = tiles.get(key(t.i + di, t.j + dj))
      if (near) t.neighbors.push(near)
      else walls.push({ t, di, dj })
    }
  }
  const gate = Array.from(tiles.values()).find((t) => t.gate)
  const crack = Array.from(tiles.values()).find((t) => t.crack)
  return {
    ...def,
    index,
    tiles,
    rooms,
    items,
    anchors,
    pads,
    walls,
    gate,
    crack,
    drains,
    keys: rooms.map((r) => r.role).filter((role) => shades[role]),
  }
}
