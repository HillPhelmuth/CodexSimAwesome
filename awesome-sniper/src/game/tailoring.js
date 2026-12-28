import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp, tau } from './sim'

// Cross sections run from hem to collar, or distal to proximal joint. All dimensions
// are in model metres. The last two columns shift the centre and shade recesses.
export function loft(rows, segments = 16, sculpt) {
  const positions = [],
    colors = [],
    uv = [],
    indices = []
  for (let j = 0; j < rows.length; j++) {
    const [y, rx, rz = rx, cz = 0, shade = 1] = rows[j]
    for (let i = 0; i < segments; i++) {
      const a = (i * tau) / segments,
        sx = Math.sin(a),
        sz = Math.cos(a)
      const v = {
        x: sx * rx,
        y,
        z: cz + sz * rz,
        u: 0.5 + sx * 0.49,
        v: (y - rows[0][0]) / (rows.at(-1)[0] - rows[0][0]),
        shade,
      }
      sculpt?.(v, a, sz, sx, j)
      positions.push(v.x, v.y, v.z)
      uv.push(v.u, v.v)
      colors.push(v.shade, v.shade, v.shade)
      if (j) {
        const p = j * segments + i,
          q = j * segments + ((i + 1) % segments)
        indices.push(p - segments, q - segments, p, p, q - segments, q)
      }
    }
  }
  for (let i = 1; i < segments - 1; i++) {
    const b = (rows.length - 1) * segments
    indices.push(0, i + 1, i, b, b + i, b + i + 1)
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  mesh.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  mesh.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  mesh.setIndex(indices)
  mesh.computeVertexNormals()
  return mesh
}
function portrait(index) {
  // Variable jaw, cheek plane, orbital sockets, philtrum, lips and nasal bridge.
  const jaw = [1, 0.96, 0.88][index]
  return loft(
    [
      [0, 0.021, 0.025, 0.044, 0.5],
      [0.009, 0.034 * jaw, 0.042, 0.035, 0.84],
      [0.025, 0.052 * jaw, 0.057, 0.023],
      [0.04, 0.059 * jaw, 0.068, 0.014],
      [0.05, 0.064 * jaw, 0.074, 0.009],
      [0.063, 0.067, 0.079, 0.003],
      [0.07, 0.068, 0.083, 0],
      [0.082, 0.069, 0.089, -0.003],
      [0.095, 0.072, 0.092, -0.004],
      [0.109, 0.073, 0.093, -0.007],
      [0.12, 0.074, 0.092, -0.008],
      [0.131, 0.074, 0.095, -0.008],
      [0.143, 0.075, 0.096, -0.008],
      [0.163, 0.076, 0.097, -0.009],
      [0.189, 0.068, 0.09, -0.012],
      [0.211, 0.055, 0.068, -0.015],
      [0.226, 0.031, 0.043, -0.011],
      [0.23, 0.008, 0.01],
    ],
    40,
    (v, a, front) => {
      const x = Math.abs(v.x),
        y = v.y
      const bulge = (h, w) => Math.exp(-(((y - h) / w) ** 2))
      const mid = (w) => Math.exp(-((x / w) ** 2))
      if (front > 0.1) {
        v.z += mid(0.014) * (0.026 * bulge(0.081, 0.015) + 0.012 * bulge(0.108, 0.025))
        v.z += mid(0.029) * (0.005 * bulge(0.05, 0.006) - 0.003 * bulge(0.04, 0.005))
        v.z +=
          Math.exp(-(((x - 0.033) / 0.022) ** 2)) *
          (0.006 * bulge(0.098, 0.013) - 0.006 * bulge(0.12, 0.009) + 0.004 * bulge(0.137, 0.011))
        v.shade *= 1 - 0.22 * bulge(0.07, 0.006) * mid(0.019)
      }
      v.u = 0.5 + v.x / 0.142
      v.v = (y - 0.007) / 0.155
      if (front < 0) {
        v.u = 0.08
        v.v = 0.57
        v.shade *= 0.46
      }
    },
  )
}
function folds(v, a, z, x, j) {
  const ridges = Math.sin(j * 2.6 + 3 * a) + 0.5 * Math.sin(5 * a + j * 1.27)
  const pleat = Math.sin(a * 8 + 0.8 * Math.sin(j * 0.8))
  const ripple = 0.0015 * ridges + 0.0014 * pleat
  v.x += ripple * x
  v.z += ripple * z
  v.y += Math.sin(v.v * Math.PI) * (0.005 * ridges + 0.003 * Math.cos(a + j * 0.89))
  v.shade *= 1 + 0.062 * ridges + 0.049 * pleat
}
function safetyVest() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')
  c.fillStyle = '#d8ef35'
  c.fillRect(0, 0, 256, 256)
  for (const y of [167, 207]) {
    c.fillStyle = '#63751d'
    c.fillRect(0, y, 256, 24)
    c.fillStyle = '#dddcd1'
    c.fillRect(0, y + 2, 256, 20)
  }
  for (const x of [53, 181]) {
    c.fillStyle = '#d5d9cd'
    c.fillRect(x, 0, 22, 167)
    c.fillStyle = '#9ba199'
    c.fillRect(x + 1, 0, 2, 167)
  }
  c.fillStyle = '#3e4428'
  c.fillRect(125, 0, 6, 256)
  c.beginPath()
  c.moveTo(72, 0)
  c.lineTo(128, 112)
  c.lineTo(184, 0)
  c.fill()
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const shape = loft(
    [
      [0.947, 0.21, 0.163, 0, 0.56],
      [0.955, 0.211, 0.165],
      [1.02, 0.208, 0.159],
      [1.105, 0.202, 0.154],
      [1.15, 0.205, 0.156],
      [1.216, 0.216, 0.16],
      [1.309, 0.224, 0.165],
      [1.388, 0.229, 0.152],
      [1.436, 0.205, 0.135],
      [1.468, 0.166, 0.121],
      [1.494, 0.107, 0.106, 0, 0.67],
    ],
    24,
    folds,
  )
  return [shape, 16, new T.MeshStandardMaterial({ map, vertexColors: true })]
}
function jacket(cut) {
  const length = [0.83, 0.855, 0.876, 0.678, 0.87, 0.805][cut]
  const down = cut === 2 ? 1.085 : 1
  return loft(
    [
      [length, 0.192, 0.142, 0, 0.47],
      [length + 0.012, 0.203, 0.154, 0, 0.95],
      [length + 0.04, 0.204, 0.153],
      [0.939, 0.201, 0.148],
      [0.977, 0.194, 0.146, 0, 0.81],
      [1.012, 0.19, 0.143],
      [1.04, 0.186, 0.133, 0, 0.8],
      [1.061, 0.186, 0.135],
      [1.103, 0.179, 0.131],
      [1.153, 0.181, 0.132],
      [1.2, 0.191, 0.134],
      [1.25, 0.198, 0.14],
      [1.302, 0.206, 0.146],
      [1.365, 0.213, 0.139],
      [1.405, 0.216, 0.127],
      [1.444, 0.202, 0.115],
      [1.47, 0.167, 0.104, 0, 0.9],
      [1.495, 0.104, 0.091, 0, 0.64],
      [1.508, 0.073, 0.075, 0, 0.41],
    ],
    24,
    (v, a, z, x, j) => {
      folds(v, a, z, x, j)
      const hem = clamp((1.015 - v.y) / 0.179, 0, 1)
      v.x *= down * (1 + 0.078 * hem)
      v.z *= down * (1 + 0.079 * hem)
      if (cut === 3 || cut === 5) {
        v.z *= 1 + hem * 0.34
        v.x *= 1 + hem * 0.08
      }
      v.shade *= 0.53 + 0.47 * Math.abs(z)
      if (z > 0.65 && v.y > 1.385) v.shade *= 0.64 + 0.36 * Math.min(1, Math.abs(v.x) * 6)
      if (z < 0) v.u = 0.08 + 0.32 * v.u
    },
  )
}
const upper = [
  [-0.026, 0.045],
  [0.006, 0.071],
  [0.028, 0.074],
  [0.065, 0.072],
  [0.108, 0.076],
  [0.135, 0.07, 0.069, 0, 0.76],
  [0.16, 0.079],
  [0.212, 0.078],
  [0.265, 0.083],
  [0.322, 0.082],
  [0.35, 0.072],
  [0.375, 0.048],
  [0.383, 0.014],
]
const lower = [
  [-0.016, 0.048],
  [0.012, 0.054],
  [0.018, 0.061],
  [0.039, 0.07],
  [0.061, 0.064, 0.07, 0, 0.81],
  [0.078, 0.071],
  [0.137, 0.071],
  [0.185, 0.068],
  [0.211, 0.07],
  [0.229, 0.066, 0.068, 0, 0.72],
  [0.251, 0.073],
  [0.284, 0.071],
  [0.312, 0.058],
  [0.333, 0.028],
]
const thigh = [
  [-0.031, 0.052, 0.07],
  [0, 0.081, 0.086],
  [0.044, 0.079, 0.089],
  [0.08, 0.078, 0.092],
  [0.137, 0.085, 0.102],
  [0.232, 0.094, 0.112],
  [0.312, 0.099, 0.113],
  [0.387, 0.1, 0.114, 0, 0.74],
  [0.433, 0.095, 0.119, 0, 0.52],
  [0.469, 0.066, 0.099, 0, 0.49],
]
const shin = [
  [-0.044, 0.065, 0.071, 0, 0.68],
  [-0.024, 0.07, 0.074],
  [0.014, 0.075, 0.081],
  [0.039, 0.065, 0.07, 0, 0.63],
  [0.062, 0.071, 0.08],
  [0.088, 0.065, 0.071],
  [0.156, 0.066, 0.073],
  [0.227, 0.071, 0.084, -0.011],
  [0.296, 0.075, 0.088, -0.011],
  [0.337, 0.072, 0.078],
  [0.375, 0.076, 0.074, 0, 0.82],
  [0.4, 0.073, 0.077],
  [0.432, 0.08, 0.089],
  [0.462, 0.06, 0.064],
]

export function tailoring(batch, atlas, tailor) {
  function patch(shape, map, tile, count = 20) {
    const { uv } = shape.attributes
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        ((tile % 3) + clamp(uv.getX(i), 0.013, 0.987)) / 3,
        (2 - Math.floor(tile / 3) + clamp(uv.getY(i), 0.014, 0.986)) / 3,
      )
    return batch(
      shape,
      count,
      new T.MeshStandardMaterial({ map, roughness: 0.93, vertexColors: !!shape.attributes.color }),
    )
  }
  const limb = (rows, cell) => patch(loft(rows, 12, folds), tailor, cell, 36)
  const hair = loft(
    [
      [0, 0.075, 0.09, -0.011, 0.67],
      [0.013, 0.079, 0.097, -0.009],
      [0.054, 0.079, 0.1, -0.008],
      [0.073, 0.072, 0.093, -0.015],
      [0.092, 0.056, 0.079, -0.012],
      [0.107, 0.029, 0.04, -0.01],
      [0.112, 0.007, 0.01],
    ],
    24,
    (v, a, z, x, j) => {
      v.y +=
        0.132 +
        (0.044 * z - 0.082 * Math.max(0, -z) - 0.046 * Math.sin(a) ** 6 + 0.006 * Math.sin(a * 5)) *
          (1 - v.v)
      v.y += 0.003 * Math.sin(4 * a + j * 0.21) + 0.0016 * Math.sin(10 * a) + 0.004 * x * v.v
      v.x += 0.005 * v.v
      v.z += 0.004 * Math.cos(a * 7 + j)
      v.shade *= 0.84 + 0.16 * Math.cos(a * 7 + j * 0.1) + 0.13 * Math.sin(a * 4 + j * 0.2)
    },
  )
  const lock = loft(
    [
      [0, 0.004, 0.01],
      [0.045, 0.013, 0.033],
      [0.119, 0.017, 0.043],
      [0.165, 0.021, 0.063],
      [0.194, 0.016, 0.052],
      [0.219, 0.003, 0.017],
    ],
    14,
    (v, a, z, x, j) => {
      v.x += 0.007 * Math.sin(j * 1.8) + 0.003 * Math.cos(5 * a)
      v.z += 0.035 * Math.cos(v.v * 3.1)
      v.shade *= 0.79 + 0.21 * Math.cos(6 * a + j * 0.45)
    },
  )
  const boot = loft(
    [
      [0.024, 0.059, 0.143, 0.057, 0.38],
      [0.04, 0.062, 0.14, 0.057],
      [0.065, 0.061, 0.134, 0.054],
      [0.078, 0.06, 0.116, 0.043],
      [0.099, 0.057, 0.086, 0.016],
      [0.122, 0.057, 0.064, -0.002],
      [0.159, 0.059, 0.064, -0.004, 0.65],
    ],
    16,
  )
  return {
    head: [0, 1, 2].map((i) => patch(portrait(i), atlas, i)),
    hair: patch(hair, atlas, 7),
    lock: patch(lock, atlas, 7, 36),
    vest: batch(...safetyVest()),
    coats: Array.from({ length: 6 }, (_, i) => patch(jacket(i), tailor, i)),
    thigh: limb(thigh, 6),
    shin: limb(shin, 6),
    upper: limb(upper, 7),
    lower: limb(lower, 7),
    boot: patch(boot, atlas, 8, 36),
    cap: patch(
      loft(
        [
          [0, 0.086, 0.101],
          [0.032, 0.087, 0.104],
          [0.067, 0.077, 0.093, -0.01],
          [0.09, 0.062, 0.079, -0.014],
          [0.107, 0.032, 0.04, -0.02],
          [0.113, 0.014, 0.02, -0.022],
        ],
        20,
        folds,
      ),
      atlas,
      7,
    ),
    knit: patch(
      loft(
        [
          [0, 0.92, 0.93, 0, 0.65],
          [0.13, 1, 1],
          [0.49, 1, 1],
          [0.87, 1, 1],
          [1, 0.9, 0.9, 0, 0.84],
        ],
        16,
        folds,
      ),
      atlas,
      7,
      256,
    ),
    canvas: patch(new RoundedBoxGeometry(1, 1, 1, 2, 0.12), tailor, 8, 64),
    cloth: patch(new RoundedBoxGeometry(1, 1, 1, 1, 0.13), atlas, 6, 120),
  }
}
