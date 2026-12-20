import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { v, up } from './arena.js'
import { towers } from './content.js'

export const gold = 0xf6b654,
  ink = 0x253359,
  brass = 0xb05b2a,
  ivory = 0xffe8ac,
  blue = 0x1eeafa
const geometry = new Map(),
  paints = new Map()
export function shape(kind) {
  if (!geometry.has(kind)) {
    const makers = {
      box: () => new T.BoxGeometry(1, 1, 1),
      round: () => new T.SphereGeometry(0.5, 12, 9),
      rock: () => new T.DodecahedronGeometry(0.5),
      orb: () => new T.IcosahedronGeometry(0.5, 1),
      gem: () => new T.OctahedronGeometry(0.5),
      cyl: () => new T.CylinderGeometry(0.5, 0.5, 1, 12),
      cup: () => new T.CylinderGeometry(0.5, 0.32, 1, 10),
      cap: () => new T.CylinderGeometry(0.31, 0.5, 1, 10),
      cone: () => new T.ConeGeometry(0.5, 1, 9),
      ring: () => new T.TorusGeometry(0.46, 0.047, 6, 24),
      disc: () => new T.CircleGeometry(0.5, 36),
    }
    geometry.set(kind, makers[kind]())
  }
  return geometry.get(kind)
}
export function paint(c) {
  if (!paints.has(c))
    paints.set(
      c,
      new T.MeshStandardMaterial({
        color: c,
        roughness: 0.79,
        metalness: c === gold ? 0.28 : 0.03,
      }),
    )
  return paints.get(c)
}
export function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  parent?.add(o)
  o.position.set(x, y, z)
  return o
}
export function part(parent, kind, c, x, y, z, w, h = w, d = w, rz = 0, rx = 0, ry = 0) {
  const o = new T.Mesh(shape(kind), c.isMaterial ? c : paint(c))
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  o.rotation.set(rx, ry, rz)
  parent.add(o)
  return o
}
export function rod(parent, c, a, b, w = 0.06, kind = 'cyl') {
  const p = a.clone().lerp(b, 0.5)
  const o = part(parent, kind, c, p.x, p.y, p.z, w, a.distanceTo(b), w)
  o.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
  return o
}
export function band(parent, c, y, d, h = 0.09) {
  return part(parent, 'cyl', c, 0, y, 0, d, h, d)
}
export function halo(parent, c, y, d) {
  return part(parent, 'ring', c, 0, y, 0, d, d, d, 0, Math.PI / 2)
}
// Keep the variation in the sculpted surfaces after batching.
const vertexMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 })
// A warm grazing highlight makes armor and cloth readable against backlit skies.
vertexMat.onBeforeCompile = (shader) => {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <opaque_fragment>',
    `
    vec3 towardEye=normalize(vViewPosition);
    float rim=pow(max(0.,1.-dot(normal,towardEye)),3.6);
    float key=smoothstep(-.1,.9,dot(normal,normalize(vec3(.63,.73,-.12))));
    outgoingLight+=vec3(1.,.72,.35)*rim*key*.47;
    #include <opaque_fragment>
  `,
  )
}
export function brushwork(tex) {
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  vertexMat.map = tex
  vertexMat.color.setScalar(1.62)
  vertexMat.needsUpdate = true
}
export function fabric() {
  return new T.MeshStandardMaterial({
    map: vertexMat.map,
    color: vertexMat.color,
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.91,
  })
}
export function sculpt(parent, coords, indices, color, shades) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  if (shades) geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  const m = new T.Mesh(geo, paint(color))
  parent.add(m)
  return m
}
// Turn a profile of [height, radii, offset] rows into a shell. Eccentric
// sections and pinched ridges let the same tool model folds, armor and metalwork.
export function loft(parent, c, rows, n = 12, folds = 0) {
  const coords = [],
    indices = [],
    shades = []
  for (let j = 0; j < rows.length; j++) {
    const [y, w, d = w, x = 0, z = 0] = rows[j]
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n,
        crease = Math.sin(a * 5 + j * 0.41) * folds,
        r = 1 + crease
      coords.push(x + Math.sin(a) * w * r, y, z + Math.cos(a) * d * r)
      const f = 0.83 + (0.17 * j) / (rows.length - 1) + crease * 1.35
      shades.push(f, f, f + 0.02)
      const b = j * n + i,
        next = j * n + ((i + 1) % n)
      if (j) indices.push(b - n, next - n, b, next - n, next, b)
    }
  }
  const l = (rows.length - 1) * n
  for (let i = 1; i < n - 1; i++) indices.push(0, i + 1, i, l, l + i, l + i + 1)
  return sculpt(parent, coords, indices, c, shades)
}
// Bake rigid pieces together once. Animated joints remain separate draw calls.
export function bake(root) {
  const geos = []
  for (const m of [...root.children]) {
    if (
      !m.isMesh ||
      !m.material.isMeshStandardMaterial ||
      m.material.map ||
      m.material.vertexColors
    )
      continue
    m.updateMatrix()
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    g.applyMatrix4(m.matrix)
    const n = g.attributes.position.count,
      c = m.material.color,
      colors = new Float32Array(n * 3)
    const shade = g.attributes.color?.array
    for (let i = 0; i < n; i++) {
      c.toArray(colors, i * 3)
      for (let j = i * 3; j < i * 3 + 3; j++) colors[j] *= shade?.[j] ?? 1
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    // Project the paint after joining each piece to its rigid parent so it
    // follows animation, without stretching the same brush across a whole limb.
    const uv = new Float32Array(n * 2),
      pos = g.attributes.position
    const scale = root.parent?.isScene ? 0.34 : 1.46
    for (let i = 0; i < n; i++) {
      uv[2 * i] = scale * (pos.getX(i) + 0.71 * pos.getZ(i))
      uv[2 * i + 1] = scale * (pos.getY(i) - 0.52 * pos.getZ(i))
    }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2))
    geos.push(g)
    root.remove(m)
  }
  if (geos.length) {
    const mesh = new T.Mesh(mergeGeometries(geos), vertexMat)
    root.add(mesh)
    for (const g of geos) g.dispose()
    return mesh
  }
}
// Cut gems retain a bright facet on the shaded side of the structure.
const glass = new T.MeshBasicMaterial({ vertexColors: true })
export function jewel(parent, c, x, y, z, w, h, d = w) {
  const geo = shape('gem').clone(),
    p = geo.attributes.position
  const color = new T.Color(c),
    rgb = []
  for (let i = 0; i < p.count; i++) {
    const facet = Math.floor(i / 3) % 4
    const mix = p.getY(i) > 0.1 ? 0.84 : p.getY(i) < -0.1 ? 0.09 : facet === 0 ? 0.34 : 0.05
    const col = color
      .clone()
      .multiplyScalar([1, 0.36, 0.76, 0.52][facet])
      .lerp(new T.Color(0xffffff), mix)
    rgb.push(col.r, col.g, col.b)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  const gem = new T.Mesh(geo, glass)
  gem.name = 'focus'
  gem.position.set(x, y, z)
  gem.scale.set(w, h, d)
  parent.add(gem)
  return gem
}

function pedestal(o, h, c, spire) {
  const n = 8,
    bronze = 0x9b5123
  for (const [y, lo, hi, r, col] of [
    [0, 0.835, 0.81, 0.13, 0x3a2733],
    [0.126, 0.804, 0.761, 0.112, gold],
    [0.221, 0.767, 0.653, 0.102, bronze],
    [h - 0.11, 0.573, 0.649, 0.123, bronze],
    [h + 0.01, 0.665, 0.648, 0.073, gold],
    [h + 0.093, 0.572, 0.485, 0.094, ink],
  ])
    loft(
      o,
      col,
      [
        [y, lo],
        [y + r, hi],
      ],
      n,
    )
  loft(
    o,
    ink,
    [
      [0.27, 0.701],
      [h - 0.074, 0.582],
    ],
    n,
  )
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI) / 4
    const at = (radius, y, angle = a) => v(Math.sin(angle) * radius, y, Math.cos(angle) * radius)
    const mid = a + Math.PI / 8
    rod(o, bronze, at(0.667, 0.23), at(0.578, h), 0.151, 'cap')
    rod(o, gold, at(0.744, 0.254), at(0.61, h), 0.052)
    const ins = at(0.579, (h + 0.206) / 2, mid),
      length = h - 0.26
    part(o, 'gem', gold, ins.x, ins.y, ins.z, 0.355, length, 0.172, 0, -0.12, mid)
    const stone = at(0.636, ins.y, mid)
    part(o, 'gem', c, stone.x, stone.y, stone.z, 0.234, length * 0.71, 0.133, 0, -0.12, mid)
    for (const y of [0.17, h + 0.041]) {
      const p = at(y < 0.2 ? 0.731 : 0.627, y, mid)
      part(o, 'orb', ivory, p.x, y, p.z, 0.065)
    }
    if (spire && i % 2 === 0) {
      part(
        o,
        'gem',
        gold,
        Math.sin(a) * 0.571,
        h * 0.65,
        Math.cos(a) * 0.571,
        0.215,
        h * 0.91,
        0.233,
      )
    }
  }
  if (spire) for (const f of [0.21, 0.76]) band(o, gold, h * f, f < 0.3 ? 1.49 : 1.34, 0.063)
}
function turret(head, id, c) {
  const bow = id === 8 || id === 17
  const dir = Math.PI / 2
  part(head, 'orb', ink, 0, 0.064, 0, 0.973, 0.743, 0.91)
  for (const k of [-1, 1]) {
    for (const [x, d, col] of [
      [0.425, 0.59, brass],
      [0.48, 0.483, gold],
      [0.529, 0.355, ink],
    ])
      part(head, 'cyl', col, k * x, 0.07, 0, d, 0.092, d, dir)
    part(head, 'gem', c, k * 0.584, 0.07, 0, 0.146, 0.294, 0.295)
  }
  if (bow || id === 10) {
    for (const k of [-1, 1]) {
      const points = [
        v(0, 0.114, 0.653),
        v(k * 0.447, 0.114, 0.62),
        v(k * 0.757, 0.114, 0.491),
        v(k * 0.973, 0.114, 0.139),
        v(k * 1.031, 0.114, -0.167),
      ]
      for (let i = 1; i < points.length; i++) {
        rod(head, i % 2 ? brass : gold, points[i - 1], points[i], 0.214 - i * 0.027, 'cap')
        part(head, 'gem', i === 3 ? c : gold, points[i].x, 0.114, points[i].z, 0.181, 0.345, 0.18)
      }
      rod(head, ivory, points.at(-1), v(0, 0.222, -0.563), 0.022)
    }
    part(head, 'box', brass, 0, 0.244, 0.168, 0.235, 0.222, 1.746)
    part(head, 'cyl', gold, 0, 0.411, 0.172, 0.085, 1.834, 0.085, 0, dir)
    jewel(head, c, 0, 0.411, 1.062, 0.247, 0.221, 0.541)
    if (id === 10)
      for (let i = -1; i <= 1; i++)
        part(head, 'ring', c, 0, 0.172, 0.809 + i * 0.079, 0.92, 0.92, 0.92)
    if (id === 17) halo(head, c, 0.061, 1.492)
  } else if (id === 6) {
    // Vent ribs around a flared burner.
    part(head, 'cup', brass, 0, 0.094, 0.517, 0.81, 0.811, 0.81, 0, dir)
    part(head, 'ring', gold, 0, 0.094, 0.902, 0.836)
    part(head, 'cyl', 0x602031, 0, 0.094, 0.929, 0.69, 0.054, 0.69, 0, dir)
    part(head, 'ring', c, 0, 0.094, 0.966, 0.526)
    jewel(head, 0xff4600, 0, 0.094, 1.014, 0.377, 0.374, 0.473)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      part(
        head,
        'gem',
        i % 2 ? gold : c,
        0.339 * Math.sin(a),
        0.094 + 0.339 * Math.cos(a),
        0.647,
        0.107,
        0.118,
        0.785,
        0,
        -0.206,
        a,
      )
    }
    for (const k of [-1, 1]) {
      part(head, 'cyl', 0x962a1b, 0.354 * k, 0.302, -0.17, 0.26, 0.597, 0.26, 0, 0.17)
      part(head, 'cyl', gold, 0.354 * k, 0.61, -0.119, 0.301, 0.092, 0.301, 0, 0.17)
    }
  } else if (id === 11) {
    // Open launcher with a floating disc between the two guide rails.
    for (const k of [-1, 1]) {
      part(head, 'box', brass, k * 0.342, 0.167, 0.514, 0.127, 0.163, 0.981, 0, 0, k * 0.17)
      part(head, 'gem', gold, k * 0.428, 0.17, 0.961, 0.151, 0.31, 0.32)
    }
    halo(head, c, 0.227, 1.24).position.z = 0.632
    halo(head, gold, 0.224, 0.941).position.z = 0.632
    jewel(head, c, 0, 0.222, 0.634, 0.461, 0.636, 0.466)
  } else {
    for (const [z, r, l, col] of [
      [0.427, 0.514, 0.99, ink],
      [0.239, 0.578, 0.089, gold],
      [0.652, 0.575, 0.085, brass],
      [0.89, 0.601, 0.215, gold],
      [1, 0.474, 0.032, 0x281b31],
    ])
      part(head, 'cyl', col, 0, 0.101, z, r, l, r, 0, dir)
    jewel(head, c, 0, 0.1, 1.018, 0.341, 0.345, 0.219)
    if (id === 12)
      for (const k of [-1, 1]) {
        part(head, 'cyl', brass, k * 0.323, 0.137, 0.55, 0.226, 0.842, 0.226, 0, dir)
        part(head, 'cyl', c, k * 0.323, 0.137, 0.982, 0.161, 0.084, 0.161, 0, dir)
        part(head, 'ring', gold, k * 0.323, 0.137, 0.951, 0.243, 0.243, 0.243)
      }
    if (id === 12) part(head, 'gem', c, 0, 0.48, 0.16, 0.39, 0.63, 0.396)
  }
}

export function towerModel(id) {
  const root = group(),
    head = group(root)
  head.name = 'head'
  const { height: h, color: c } = towers[id]
  if (id === 0 || id === 13) {
    for (let i = -2; i <= 2; i++) {
      const x = 0.302 * i,
        height = h * (1 - 0.055 * Math.abs(i))
      part(root, 'box', i % 2 ? ink : 0x79402b, x, height * 0.421, 0, 0.295, height * 0.842, 0.496)
      part(root, 'gem', id === 13 ? c : gold, x, height * 0.86, 0, 0.408, height * 0.496, 0.633)
      for (const z of [-0.284, 0.284])
        part(root, 'box', brass, x, height * 0.411, z, 0.073, height * 0.834, 0.096)
    }
    for (const y of [0.18, h * 0.691]) part(root, 'box', gold, 0, y, 0, 1.625, 0.11, 0.681)
    part(root, 'gem', gold, 0, h * 0.457, 0.348, 0.844, 0.97, 0.292)
    jewel(root, c, 0, h * 0.457, 0.462, 0.544, 0.703, 0.211)
    if (id === 13)
      for (const k of [-1, 1]) part(root, 'gem', c, 0.627 * k, h * 0.521, 0, 0.632, 2, 0.729)
  } else if ([3, 9, 15, 16].includes(id)) {
    part(root, 'box', ink, 0, 0.062, 0, 1.496, 0.126, 1.496)
    for (const k of [-1, 1]) {
      part(root, 'box', gold, 0.705 * k, 0.123, 0, 0.062, 0.078, 1.44)
      part(root, 'box', gold, 0, 0.123, 0.705 * k, 1.44, 0.078, 0.062)
    }
    part(root, 'box', id === 9 ? 0x42253a : c, 0, 0.134, 0, 1.305, 0.033, 1.305)
    if (id === 9) {
      for (const d of [1.241, 0.91, 0.382]) halo(root, d === 0.91 ? brass : gold, 0.169, d)
      part(root, 'gem', gold, 0, 0.194, 0, 0.224, 0.182, 0.521)
    } else if (id === 16) {
      part(root, 'box', 0x672332, 0, 0.164, 0, 1.159, 0.038, 1.27)
      for (let i = -2; i <= 2; i++) {
        part(root, 'box', ink, i * 0.245, 0.204, 0, 0.097, 0.107, 1.259)
        if (i !== 2) {
          part(root, 'box', 0xff6511, i * 0.245 + 0.124, 0.182, 0, 0.112, 0.072, 1.14)
          for (let j = -1; j <= 1; j++)
            part(root, 'gem', 0xffbf39, i * 0.245 + 0.124, 0.233, j * 0.339, 0.113, 0.328, 0.295)
        }
      }
      jewel(root, 0xff7412, 0, 0.39, 0, 0.391, 0.451, 0.374)
    } else if (id === 15) {
      band(root, ink, 0.206, 1.164, 0.126)
      halo(root, gold, 0.265, 0.994)
      for (const k of [-1, 1]) {
        rod(root, brass, v(-0.539, 0.288, 0.539 * k), v(0.539, 0.288, -0.539 * k), 0.104)
        for (const x of [-1, 1])
          part(
            root,
            'gem',
            ivory,
            0.47 * x,
            0.31,
            k * x * 0.472,
            0.195,
            0.26,
            0.53,
            0,
            0,
            k * 0.785,
          )
      }
      jewel(root, c, 0, 0.298, 0, 0.403, 0.509, 0.402)
    } else
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          part(root, 'cyl', brass, i * 0.43, 0.175, j * 0.43, 0.325, 0.076, 0.325)
          part(root, 'cone', ivory, i * 0.43, 0.201 + h * 0.41, j * 0.43, 0.199, h, 0.205)
        }
  } else {
    const spire = id === 8 || id === 17,
      magical = [1, 4, 5, 7, 14].includes(id)
    const neck = h * (spire ? 0.777 : magical ? 0.455 : 0.515)
    pedestal(root, neck, c, spire)
    head.position.y = neck + 0.191
    if (magical) {
      const prism = id === 4,
        z = neck * 0.41
      jewel(head, prism ? 0x00bcff : c, 0, z, 0, 0.748, h * 0.556, 0.748)
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2
        part(
          head,
          'gem',
          gold,
          0.365 * Math.sin(a),
          z * 0.51,
          0.365 * Math.cos(a),
          0.137,
          z * 1.54,
          0.137,
        )
        if (id === 5)
          part(
            head,
            'gem',
            c,
            0.437 * Math.sin(a),
            z * 0.71,
            0.437 * Math.cos(a),
            0.268,
            0.915,
            0.268,
            0,
            0.325,
            a,
          )
      }
      halo(head, gold, 0.041, 1.056)
      if (prism) {
        part(head, 'ring', gold, 0, z, 0, 1.135, 1.243, 1, 0.271, 0, 0.32)
        part(head, 'ring', brass, 0, z, 0, 1.128, 1.234, 1, -0.271, 0, -0.32)
      }
      if (id === 7)
        for (let i = 0; i < 4; i++) halo(head, i % 2 ? gold : c, 0.188 * i, 1.09 - i * 0.092)
      if (id === 1 || id === 14) {
        band(head, brass, 0.194, 1.051, 0.373)
        for (const y of [0.03, 0.381]) band(head, gold, y, 1.15, 0.083)
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          part(
            head,
            'gem',
            ivory,
            0.531 * Math.sin(a),
            0.201,
            0.531 * Math.cos(a),
            0.215,
            0.355,
            0.156,
            0,
            0,
            a,
          )
        }
      }
    } else turret(head, id, c)
  }
  if (id >= 12) {
    halo(root, c, 0.243, 1.969)
    for (const k of [-1, 1]) part(root, 'gem', c, 0.794 * k, h * 0.473, 0, 0.349, h * 0.729, 0.349)
  }
  for (const g of [head, root]) {
    const m = bake(g)
    if (m) {
      m.receiveShadow = true
      m.castShadow = true
    }
  }
  return root
}
