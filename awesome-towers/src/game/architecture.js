import { v } from './arena.js'
import { part, rod, gold, brass, ivory, sculpt } from './models.js'

// Arched stone courses, cut from radial wedges with a recessed mortar line.
function arch(parent, s, h, z, k, d, pal) {
  const center = s - 4.68
  for (let i = 0; i < 10; i++) {
    const a = ((i + 0.018) * Math.PI) / 20,
      b = ((i + 0.982) * Math.PI) / 20
    const depth = z + d * 2.11
    const block = (r, R, offset, width, c) => {
      const points = []
      for (const t of [0, width])
        for (const [angle, radius] of [
          [a, r],
          [a, R],
          [b, R],
          [b, r],
        ]) {
          points.push(
            k * (center + Math.cos(angle) * radius),
            h - 4.15 + Math.sin(angle) * radius,
            depth + (offset + t) * d,
          )
        }
      const faces = [
        4, 5, 6, 4, 6, 7, 3, 2, 1, 3, 1, 0, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3,
        0, 4, 3, 4, 7,
      ]
      const m = sculpt(parent, points, d * k > 0 ? faces : faces.reverse(), c)
      m.geometry = m.geometry.toNonIndexed()
      m.geometry.computeVertexNormals()
    }
    block(
      2.94,
      3.94,
      -0.44,
      0.68 + 0.04 * Math.cos(i * 3),
      [pal.stone, 0xd59a71, pal.ground, pal.stone][i % 4],
    )
    block(3.73, 3.91, 0.16, 0.17, pal.trim)
    block(2.98, 3.13, 0.16, 0.146, pal.stone)
  }
  part(parent, 'box', pal.stone, k * (s - 1.25), (h - 4.13) / 2, z + 2.09 * d, 1.02, h - 4.11, 0.79)
  for (const [y, width] of [
    [0.18, 1.26],
    [0.426, 1.16],
    [h - 4.25, 1.13],
  ])
    part(parent, 'box', pal.trim, k * (s - 1.25), y, z + 2.09 * d, width, 0.23, 1)
}
function standard(o, x, h, z, pal, w = 1) {
  const y = h - 1.74
  rod(o, brass, v(x - 1.14 * w, h - 0.17, z), v(x + 1.14 * w, h - 0.17, z), 0.112)
  for (const k of [-1, 1]) {
    part(o, 'gem', gold, x + k * 1.19 * w, h - 0.17, z, 0.241, 0.322, 0.261)
    part(o, 'box', gold, x + 0.847 * w * k, y, z + 0.013, 0.13, 3.13, 0.09)
    part(o, 'box', gold, x + 0.43 * w * k, y - 1.77, z, 0.12, 1.15 * w, 0.078, k * 0.941)
  }
  // A tapered blue tabard with a raised gold tree device.
  part(o, 'box', pal.flag, x, y, z, 0.797 * w * 2, 3.11, 0.116)
  part(o, 'gem', pal.flag, x, y - 1.51, z, w * 1.758, 1.342, 0.112)
  part(o, 'gem', gold, x, y, z + 0.081, 0.119, 1.92, 0.064)
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const a = v(x, y - 0.416 + i * 0.389, z + 0.083),
        b = v(x + k * w * (0.492 - i * 0.107), y - 0.011 + i * 0.361, z + 0.083)
      rod(o, gold, a, b, 0.064)
      part(o, 'gem', gold, b.x, b.y + 0.073, b.z, 0.113, 0.301, 0.063, -k * 0.791)
      part(
        o,
        'gem',
        gold,
        (a.x + b.x) * 0.5,
        (a.y + b.y) * 0.5 + 0.103,
        b.z,
        0.082,
        0.231,
        0.063,
        -k * 0.18,
      )
    }
  part(o, 'gem', ivory, x, y + 0.882, z + 0.103, 0.155, 0.297, 0.073)
}

function ivy(o, x, y, z, length, random) {
  const colors = [0x79a21a, 0xa7bf1a, 0x5c861d, 0x366126, 0xcfce30]
  for (let j = 0; j < length; j++) {
    x += 0.14 * (random() - 0.5)
    const dx = 0.09 * Math.sin(j * 2),
      depth = z + random() * 0.137
    rod(o, 0x567037, v(x, y + 0.229, z), v(x + dx, y - 0.06, depth), 0.038)
    for (const sign of [-1, 1]) {
      const l = 0.15 + 0.123 * random() + 0.064 * (1 - j / length),
        w = l * 0.74
      const m = sculpt(
        o,
        [
          0,
          l * 0.66,
          0,
          -w * 0.68,
          l * 0.82,
          0,
          -w,
          l * 0.19,
          0,
          0,
          -l,
          0.055,
          w,
          l * 0.19,
          0,
          w * 0.68,
          l * 0.82,
          0,
          0,
          0.018,
          0.132,
        ],
        [0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5, 6, 5, 0, 6],
        colors[Math.floor(random() * colors.length)],
        [
          0.75, 0.72, 0.85, 1, 1, 1, 0.9, 0.9, 0.94, 0.76, 0.67, 0.71, 0.68, 0.79, 0.71, 0.75, 0.74,
          0.81, 1.26, 1.17, 1.12,
        ],
      )
      m.position.set(x + sign * w * 0.83, y, depth)
      m.rotation.set(-random() * 0.68, sign * 0.43, sign * (0.27 + random() * 0.62))
    }
    y -= 0.216
  }
}
export function embellish(high, a, pal) {
  let seed = 8781
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const { h, cross: z, side: s } = a
  for (const k of [-1, 1]) {
    for (const l of [-10, z, 10]) standard(high, k * s, h, l + 1.64, pal)
    for (const d of [-1, 1]) arch(high, s, h, z, k, d, pal)
    for (let i = 0; i < 5; i++) {
      const x = k * (i + 0.5)
      part(high, 'box', pal.stone, x, h - 0.473, z + 2.111, 0.984, 0.781, 0.392)
      part(high, 'box', pal.ground, x, h - 0.078, z + 2.114, 0.997, 0.157, 0.493)
      part(high, 'box', pal.trim, x, h - 0.81, z + 2.112, 0.998, 0.115, 0.445)
    }
    if (a.map === 0) {
      for (const [x, count] of [
        [2.95, 4],
        [4.13, 9],
        [4.55, 5],
        [6.01, 6],
        [7.52, 13],
        [8.1, 6],
        [9.18, 3],
      ])
        ivy(high, k * x, h + 0.06, z + 2.53, count, random)
      for (const p of [-10, 10])
        for (let i = 0; i < 4; i++)
          ivy(high, k * (s - 2.28 + random() * 1.27), h + 0.08, p + 1.802, 3 + random() * 7, random)
    }
  }
}
