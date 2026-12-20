import * as T from 'three'
import { v } from './arena.js'
import { group, part, jewel, rod, fabric, loft, bake, gold, ivory, brass, ink } from './models.js'

const leather = 0x60352d,
  edge = 0xffcf63
const sides = [-1, 1]
function inlay(parent, x, y, z, size, metal = gold) {
  const leaf = group(parent, x, y, z)
  leaf.scale.setScalar(size)
  part(leaf, 'gem', metal, 0, 0.035, 0, 0.29, 0.94, 0.16)
  for (const k of sides) {
    part(leaf, 'gem', metal, k * 0.24, -0.085, 0, 0.2, 0.7, 0.13, -k * 0.83)
    part(leaf, 'gem', edge, k * 0.215, 0.21, 0, 0.086, 0.32, 0.1, -k * 0.65)
  }
  bake(leaf)
  return leaf
}

// The cloth is a continuous mesh pinned to the shoulders. Waves propagate out
// from the attachment so the hem trails turns, strides and jumps.
function drape(parent, x, y, z, color, tail = 0) {
  const w = tail ? 8 : 26,
    h = tail ? 28 : 18
  const geo = new T.BufferGeometry(),
    idx = [],
    rgb = [],
    uv = []
  const attr = new T.BufferAttribute(new Float32Array((w + 1) * (h + 1) * 3), 3)
  attr.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', attr)
  for (let j = 0; j <= h; j++)
    for (let i = 0; i <= w; i++) {
      uv.push(i / w, j / h)
      const at = j * (w + 1) + i
      if (i < w && j < h) idx.push(at, at + w + 1, at + 1, at + 1, at + w + 1, at + w + 2)
      const seam = i === 0 || i === w || j === h - 2,
        shade = 0.76 + 0.18 * Math.cos(i * 1.22) + (0.2 * j) / h
      const c = new T.Color(seam ? (tail ? 0xffd440 : gold) : color).multiplyScalar(shade)
      rgb.push(c.r, c.g, c.b)
    }
  geo.setIndex(idx)
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const mesh = new T.Mesh(geo, fabric())
  mesh.position.set(x, y, z)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  parent.add(mesh)
  return (t, move) => {
    for (let j = 0; j <= h; j++) {
      const u = j / h,
        phase = 7 * u - 4 * t + tail,
        wave = Math.sin(phase)
      for (let i = 0; i <= w; i++) {
        const s = (i / w) * 2 - 1
        const ripple = Math.cos(s * 15 + 0.5 * wave + u)
        const id = j * (w + 1) + i
        if (tail) {
          const l = tail === 1 ? 1.19 : 0.94
          const twist = wave * 0.85 + 0.16
          attr.setXYZ(
            id,
            -l * u + 0.06 * s * u,
            -0.12 * u -
              (tail - 1) * u * 0.32 +
              (0.16 + 0.08 * move) * Math.sqrt(u) * wave +
              s * 0.092 * Math.cos(twist) * (1 + 0.26 * u),
            0.18 * Math.sin(u * 2.2) +
              u * (0.22 + move * 0.27) +
              s * 0.093 * Math.sin(twist) +
              0.016 * ripple,
          )
        } else {
          attr.setXYZ(
            id,
            s * (0.21 + 0.29 * Math.sqrt(u)) - 0.23 * u + 0.1 * u * wave,
            -u * (1.07 + 0.09 * Math.cos(4 * s) + 0.032 * ripple) + 0.07 * move * u,
            0.1 +
              0.13 * Math.sin(u * 2) +
              0.085 * ripple * (0.3 + 0.7 * u) +
              u * (0.12 + move * 0.46 + 0.09 * wave) -
              s * s * 0.15,
          )
        }
      }
    }
    attr.needsUpdate = true
    geo.computeVertexNormals()
  }
}

function hood(head) {
  // The hood widens into a turned-back collar, with a swept off-centre peak.
  const hoodMesh = loft(
    head,
    0x006d6e,
    [
      [-0.23, 0.305, 0.24, 0, 0.03],
      [-0.157, 0.369, 0.335, 0, 0.032],
      [-0.09, 0.307, 0.31, 0.01, 0.032],
      [0.028, 0.34, 0.321, 0, 0.016],
      [0.189, 0.302, 0.308, -0.018, 0.019],
      [0.285, 0.224, 0.247, -0.042, 0.052],
      [0.424, 0.006, 0.011, -0.105, 0.111],
    ],
    18,
    0.107,
  )
  hoodMesh.geometry = hoodMesh.geometry.toNonIndexed()
  hoodMesh.geometry.computeVertexNormals()
  for (const k of sides) {
    const face = group(head, k * 0.25, 0.045, -0.146)
    face.rotation.y = k * 1.93
    inlay(face, 0, 0, 0.035, 0.177)
    rod(head, gold, v(k * 0.294, -0.142, -0.143), v(k * 0.22, 0.176, -0.206), 0.018)
    rod(head, edge, v(k * 0.22, 0.176, -0.206), v(0, 0.304, -0.213), 0.016)
  }
  rod(head, 0x21948b, v(-0.09, 0.409, 0.119), v(-0.026, 0.133, 0.354), 0.016)
  inlay(head, 0, -0.043, 0.382, 0.168, edge)
  for (const k of sides) rod(head, 0x26a397, v(0, -0.138, 0.38), v(0.188 * k, 0.037, 0.297), 0.016)
}
function crown(head, id, hair) {
  if (id === 0) {
    // Copper mane beneath a winged helmet.
    for (let i = -4; i <= 4; i++) {
      part(
        head,
        'gem',
        i % 2 ? hair : 0xd76631,
        i * 0.055,
        -0.137,
        -0.18 + Math.abs(i) * 0.023,
        0.145,
        0.42,
        0.26,
        i * 0.08,
        0.32,
      )
      part(head, 'gem', hair, i * 0.05, -0.11, 0.146, 0.127, 0.345, 0.22, i * 0.12, -0.33)
    }
    loft(head, 0x506683, [
      [-0.046, 0.274, 0.276],
      [0.12, 0.289, 0.279],
      [0.245, 0.206, 0.221],
      [0.3, 0.04, 0.06],
    ])
    loft(head, gold, [
      [-0.05, 0.284, 0.283],
      [-0.01, 0.302, 0.295],
      [0.027, 0.287, 0.282],
    ])
    for (const k of sides) {
      part(head, 'gem', gold, k * 0.243, -0.06, 0, 0.109, 0.348, 0.4)
      for (let i = 0; i < 3; i++)
        part(
          head,
          'gem',
          i === 0 ? edge : ivory,
          k * (0.278 + i * 0.027),
          0.165 - i * 0.059,
          0.018 + i * 0.071,
          0.075,
          0.373,
          0.125,
          -k * 0.46,
          0.58,
        )
    }
    for (let i = 0; i < 8; i++) {
      const a = i * 0.315
      part(
        head,
        'gem',
        i % 2 ? 0xe33823 : 0xad1328,
        0,
        0.115 + 0.241 * Math.cos(a),
        0.277 * Math.sin(a),
        0.127,
        0.397,
        0.236,
        0,
        a,
      )
      part(
        head,
        'gem',
        edge,
        0,
        0.115 + 0.175 * Math.cos(a),
        0.26 * Math.sin(a),
        0.152,
        0.147,
        0.166,
        0,
        a,
      )
    }
    inlay(head, 0, 0.103, 0.266, 0.211)
  } else {
    for (let i = -4; i <= 4; i++) {
      const k = i / 4
      loft(
        head,
        i % 2 ? hair : 0xe4d7ed,
        [
          [-0.65 + 0.26 * k * k, 0.003, 0.007, k * 0.33 - 0.05, 0.44 - 0.18 * k * k],
          [-0.45 + 0.14 * k * k, 0.076, 0.091, k * 0.25 - 0.075, 0.363 - 0.134 * k * k],
          [-0.21, 0.086, 0.104, k * 0.259, 0.357 - 0.142 * k * k],
          [0.083, 0.118, 0.12, k * 0.214, 0.156 - 0.13 * k * k],
          [0.24, 0.05, 0.064, k * 0.151, 0.071 - 0.103 * k * k],
        ],
        8,
      )
    }
    for (const k of sides) {
      part(head, 'gem', gold, k * 0.277, 0.18, -0.012, 0.089, 0.41, 0.138, -k * 0.29, 0.4)
      part(head, 'gem', 0xda73ff, k * 0.286, -0.086, -0.043, 0.075, 0.163, 0.085)
    }
    loft(head, gold, [
      [0.083, 0.292, 0.281],
      [0.119, 0.301, 0.297],
      [0.144, 0.288, 0.279],
    ])
    part(head, 'gem', 0xe479ff, 0, 0.105, 0.299, 0.118, 0.206, 0.082)
    inlay(head, 0, 0.199, 0.26, 0.23)
  }
}
function weapon(arm, id) {
  const w = group(arm, 0.09, -0.425, -0.428)
  if (id === 2) {
    // A dark recurve silhouette, backed by a gold spine and horn tips.
    for (const k of sides) {
      const path = [
        [0, 0],
        [0.17, -0.026],
        [0.26, -0.122],
        [0.46, -0.14],
        [0.67, -0.071],
        [0.87, 0.091],
        [0.99, 0.087],
        [1.04, 0.052],
      ]
      let prev = v()
      for (const [j, [y, z]] of path.entries()) {
        const point = v(0.055 * y, y * k, z)
        if (j) {
          rod(
            w,
            j === 1 ? leather : j === 2 || j > 5 ? gold : 0x422535,
            prev,
            point,
            0.087 - j * 0.006,
            'cap',
          )
          rod(
            w,
            edge,
            prev.clone().add(v(0.02, 0, -0.02)),
            point.clone().add(v(0.02, 0, -0.02)),
            0.015,
          )
        }
        if (j === 2 || j === 4 || j === 6)
          part(w, 'gem', gold, point.x, point.y, z, 0.102, 0.139, 0.112, 0, k * 0.44)
        prev = point
      }
      rod(w, 0x51342f, v(0.02, 0, 0.209), prev, 0.008)
    }
    jewel(w, 0x23fabb, 0.044, 0.26, -0.105, 0.055, 0.119, 0.094)
    rod(w, brass, v(0, 0.088, 0.21), v(0, 0.088, -0.61), 0.013)
    part(w, 'gem', ivory, 0, 0.088, -0.66, 0.06, 0.159, 0.075, 0, 1.57)
    w.rotation.z = -0.32
    w.rotation.y = -0.865
  } else {
    for (const [y, h, r, c] of [
      [0.14, 1.88, 0.047, leather],
      [0.43, 0.44, 0.054, brass],
      [0.6, 0.12, 0.086, gold],
      [-0.68, 0.098, 0.073, gold],
    ])
      part(w, 'cyl', c, 0, y, 0, r * 2, h, r * 2)
    for (let i = 0; i < 7; i++)
      part(w, 'cyl', gold, 0, -0.568 + 0.072 * i, 0, 0.102, 0.022, 0.102, 0.19)
    part(w, 'gem', 0x95eeff, 0, -0.813, 0, 0.124, 0.201, 0.151)
    if (id === 0) {
      part(w, 'box', ink, 0, 0.813, 0, 0.79, 0.41, 0.422)
      for (const k of sides) {
        for (const [x, r, c] of [
          [0.257, 0.465, brass],
          [0.322, 0.49, gold],
          [0.391, 0.427, ink],
          [0.44, 0.39, 0x93aaca],
        ])
          part(w, 'cyl', c, k * x, 0.813, 0, r, 0.089, r, 1.571)
        part(w, 'gem', gold, 0, 0.813, k * 0.207, 0.401, 0.495, 0.125)
        jewel(w, 0x00d2f7, 0, 0.813, k * 0.248, 0.249, 0.31, 0.106)
      }
      w.rotation.z = -0.24
    } else {
      part(w, 'ring', gold, 0, 0.957, 0, 0.575, 0.612, 0.52)
      part(w, 'ring', ivory, 0, 0.957, 0, 0.382, 0.522, 0.3, 0, 0.27, 0.54)
      jewel(w, 0xaa43ff, 0, 0.973, 0, 0.272, 0.549, 0.281)
      for (const k of sides) {
        part(w, 'gem', edge, k * 0.18, 0.843, 0, 0.099, 0.499, 0.102, -k * 0.78)
        part(w, 'gem', ivory, k * 0.28, 1.142, 0, 0.067, 0.201, 0.055, k * 0.34)
      }
      w.rotation.z = -0.118
    }
  }
  bake(w)
  return w
}

export function heroModel(id) {
  const root = group(),
    chest = group(root, 0, 0.88),
    legs = [],
    arms = [],
    cloth = []
  const knight = id === 0,
    mage = id === 1,
    ranger = id === 2
  const color = [0xa31622, 0x6832ae, 0x006761][id],
    dark = [0x45223b, 0x301863, 0x073643][id]
  const metal = [0x526783, 0x472a7c, 0x75402e][id],
    skin = [0xfabb89, 0xa45841, 0xffbb83][id],
    hair = [0xb23a15, 0xfff2de, 0xd58a32][id]
  for (const k of sides) {
    const leg = group(root, k * 0.159, 0.86)
    legs.push(leg)
    loft(leg, ink, [
      [-0.62, 0.099, 0.112],
      [-0.356, 0.132, 0.136, 0, -0.041],
      [-0.026, 0.146, 0.17],
    ])
    loft(leg, leather, [
      [-0.789, 0.114, 0.144],
      [-0.661, 0.109, 0.138],
      [-0.476, 0.14, 0.149],
      [-0.406, 0.159, 0.164, 0, -0.021],
    ])
    part(leg, 'rock', 0x3e2631, 0, -0.757, -0.057, 0.286, 0.232, 0.453)
    for (const y of [-0.427, -0.641])
      part(leg, 'cyl', gold, 0, y, 0, y < -0.5 ? 0.26 : 0.321, 0.034, y < -0.5 ? 0.31 : 0.341)
    part(leg, 'gem', metal, 0, -0.43, -0.145, 0.243, 0.306, 0.12)
    bake(leg)
    const arm = group(chest, k * (knight ? 0.381 : 0.315), 0.487, 0)
    arms.push(arm)
    const shoulder = group(arm)
    shoulder.scale.setScalar(knight ? 1.21 : mage ? 0.89 : 1)
    loft(shoulder, metal, [
      [-0.098, 0.224, 0.233],
      [-0.071, 0.24, 0.244],
      [0.031, 0.212, 0.236],
      [0.128, 0.161, 0.162],
      [0.17, 0.062, 0.079],
    ])
    loft(shoulder, gold, [
      [-0.115, 0.233, 0.24],
      [-0.089, 0.254, 0.254],
      [-0.061, 0.235, 0.246],
    ])
    loft(shoulder, brass, [
      [0.078, 0.201, 0.213],
      [0.098, 0.19, 0.209],
      [0.105, 0.177, 0.196],
    ])
    inlay(shoulder, 0, 0.016, 0.235, 0.187)
    for (const a of [-1, 1]) part(shoulder, 'orb', edge, a * 0.134, -0.021, 0.188, 0.032)
    part(shoulder, 'gem', gold, k * 0.211, 0.024, 0, 0.113, 0.187, 0.246)
    part(
      shoulder,
      'gem',
      mage ? 0xee90ef : knight ? 0x35e8ff : 0x30d3a1,
      k * 0.251,
      0.024,
      0,
      0.064,
      0.117,
      0.154,
    )
    bake(shoulder)
    loft(
      arm,
      ranger ? ivory : color,
      [
        [-0.271, 0.112, 0.124],
        [-0.234, 0.151, 0.142],
        [-0.097, 0.126, 0.142],
        [0.01, 0.109, 0.113],
      ],
      11,
      0.068,
    )
    part(arm, 'orb', skin, 0, -0.313, -0.028, 0.224, 0.235, 0.198)
    rod(arm, skin, v(0, -0.32, -0.02), v(0.084 * k, -0.425, -0.394), 0.173)
    rod(arm, leather, v(k * 0.03, -0.36, -0.135), v(k * 0.083, -0.424, -0.374), 0.215, 'cap')
    for (let i = 0; i < 4; i++)
      part(
        arm,
        'cyl',
        i % 3 ? brass : gold,
        k * (0.031 + i * 0.016),
        -0.36 - 0.02 * i,
        -0.142 - 0.076 * i,
        0.211 - i * 0.013,
        0.032,
        0.211 - i * 0.013,
        0,
        1.3,
      )
    part(arm, 'orb', skin, 0.09 * k, -0.425, -0.424, 0.183, 0.211, 0.198)
    for (let j = 0; j < 3; j++)
      part(arm, 'round', skin, 0.1 * k, -0.476 + 0.052 * j, -0.487, 0.139, 0.063, 0.084)
  }
  loft(
    chest,
    dark,
    [
      [-0.255, 0.336, 0.264],
      [0, 0.229, 0.167],
      [0.242, 0.285, 0.189],
      [0.453, knight ? 0.434 : 0.345, 0.216],
      [0.55, 0.191, 0.148],
    ],
    16,
    0.058,
  )
  if (mage)
    loft(
      chest,
      color,
      [
        [-0.742, 0.407, 0.369, 0, 0.053],
        [-0.406, 0.366, 0.307],
        [-0.037, 0.237, 0.191],
      ],
      20,
      0.094,
    )
  loft(chest, leather, [
    [-0.081, 0.291, 0.23],
    [0.045, 0.262, 0.216],
  ])
  for (const y of [-0.068, 0.042]) part(chest, 'cyl', brass, 0, y, 0, 0.57, 0.018, 0.474)
  for (const k of sides) {
    part(chest, 'box', leather, k * 0.129, 0.257, 0.186, 0.109, 0.612, 0.067, k * 0.702)
    part(chest, 'box', gold, k * 0.129, 0.257, 0.222, 0.069, 0.081, 0.012, k * 0.702)
    part(chest, 'rock', leather, k * 0.264, -0.052, 0.091, 0.191, 0.217, 0.179)
    part(chest, 'gem', gold, k * 0.264, -0.032, 0.187, 0.061, 0.078, 0.032)
  }
  part(chest, 'cyl', skin, 0, 0.575, 0, 0.212, 0.191, 0.22)
  const head = group(chest, 0, 0.813, -0.018)
  part(head, 'round', skin, 0, 0.001, -0.051, 0.458, 0.505, 0.436)
  for (const k of sides) {
    part(head, 'round', ink, k * 0.085, 0.012, -0.249, 0.047, 0.061, 0.024)
    part(head, 'box', hair, k * 0.087, 0.062, -0.25, 0.108, 0.025, 0.025, k * 0.22)
    part(head, 'gem', skin, k * 0.212, -0.005, 0, 0.12, 0.241, 0.116, k * -0.51)
  }
  part(
    head,
    'orb',
    hair,
    0,
    0.125,
    0.016,
    knight ? 0.416 : 0.525,
    knight ? 0.26 : 0.372,
    knight ? 0.378 : 0.5,
  )
  if (ranger) hood(head)
  else crown(head, id, hair)
  const scarf = ranger ? 0xff9c0b : mage ? 0x883dd1 : 0xa81d22
  for (let i = 0; i < 3; i++) {
    const c = group(chest, 0, 0.5 + i * 0.054, 0.013)
    c.rotation.z = i % 2 ? -0.14 : 0.154
    loft(
      c,
      scarf,
      [
        [-0.052, 0.347, 0.287],
        [0.008, 0.391, 0.327],
        [0.073, 0.316, 0.245],
      ],
      16,
      0.087,
    )
    bake(c)
  }
  cloth.push(drape(chest, -0.033, 0.48, 0.178, color))
  if (ranger) {
    for (let i = 1; i <= 2; i++) cloth.push(drape(chest, -0.15, 0.582, 0.272, scarf, i))
    const q = group(chest, 0.051, -0.012, 0.467)
    q.rotation.z = -0.318
    loft(q, leather, [
      [-0.29, 0.098],
      [0.161, 0.112],
      [0.242, 0.146],
    ])
    for (const y of [-0.25, 0.135, 0.234])
      part(q, 'cyl', gold, 0, y, 0, y > 0 ? 0.302 : 0.222, 0.027, y > 0 ? 0.302 : 0.222)
    part(q, 'cyl', 0x2e1825, 0, 0.25, 0, 0.261, 0.018, 0.261)
    inlay(q, 0, 0.026, 0.11, 0.135)
    for (let i = -2; i <= 2; i++) {
      const f = group(q, i * 0.039, 0.208, (i % 2) * 0.044)
      f.rotation.z = -i * 0.097
      const y = 0.285 + (i % 2) * 0.051
      part(f, 'cyl', brass, 0, y / 2, 0, 0.021, y, 0.021)
      part(f, 'gem', ivory, 0, y, 0, 0.064, 0.199, 0.068)
      bake(f)
    }
    bake(q)
  } else if (knight) {
    const shield = group(chest, -0.036, 0.218, 0.404)
    for (const [z, d, c] of [
      [0, 0.555, brass],
      [0.033, 0.51, gold],
      [0.064, 0.431, ink],
    ])
      part(shield, 'cyl', c, 0, 0, z, d, 0.047, d, 0, Math.PI / 2)
    inlay(shield, 0, 0, 0.103, 0.377)
    bake(shield)
  }
  const w = weapon(arms[1], id)
  for (const o of [chest, head, ...arms]) bake(o)
  root.traverse((m) => {
    if (m.isMesh) m.receiveShadow = true
  })
  return {
    root,
    animate(p, t) {
      const walk = p.moving ? Math.sin(p.walk) : 0,
        move = p.moving || p.dash ? 1 : 0,
        swing = Math.sin(Math.min(1, p.swing / 0.32) * Math.PI)
      legs[0].rotation.x = walk * 0.67 + 0.32 * Math.sign(p.vy)
      legs[1].rotation.x = -walk * 0.67
      chest.position.y = 0.88 + Math.abs(walk) * 0.058 + Math.sin(t * 3) * 0.014
      chest.rotation.set(-move * 0.105, walk * 0.087 + swing * 0.32 + 0.074, 0)
      head.rotation.y = -chest.rotation.y * 0.85 - 0.077
      arms[1].rotation.set(-0.18 + walk * 0.129 + swing * (knight ? 1.21 : 0.62), -0.12, 0.328)
      arms[0].rotation.set(-0.62 - walk * 0.46 + swing * 0.71, 0.08, -0.17)
      w.rotation.x = 0.22 + walk * 0.07 - (ranger ? 0.14 : 0)
      for (const update of cloth) update(t, move)
      root.rotation.x = p.dash ? -0.28 : 0
    },
  }
}
