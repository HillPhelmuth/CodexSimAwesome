import * as T from 'three'
import { fabric } from './fabric.js'
import { glove as buildGlove } from './leather.js'
import { mat, mesh } from './mesh.js'
const sphere = new T.SphereGeometry(1, 24, 16)
export function oval(parent, material, x, y, z, w, h, d) {
  const o = mesh(parent, sphere, material, x, y, z)
  o.scale.set(w, h, d)
  return o
}
// Elliptical cross sections with face groups for trim, seams and folded fabric.
export function stitch(parent, mats, sections, wrinkle = 0, stripe = false) {
  const pos = [],
    index = [],
    uv = [],
    g = new T.BufferGeometry(),
    N = 64
  for (let j = 0; j < sections.length; j++) {
    const [y, x, z, offset = 0, material = 0] = sections[j]
    for (let i = 0; i <= N; i++) {
      const t = (i / N) * 2 * Math.PI,
        frac = j / (sections.length - 1)
      const fold =
        1 +
        wrinkle *
          (Math.sin(t * 23 + 0.3 * j) +
            Math.cos(t * 17 - j * 0.38) * 0.52 +
            Math.sin(33 * t + j * 0.6) * 0.23)
      pos.push(Math.sin(t) * x * fold, y, Math.cos(t) * z * fold + offset)
      uv.push(i / N, frac)
      if (j && i < N) {
        const k = j * (N + 1) + i
        const m = stripe && ((i >= 14 && i < 18) || (i >= 46 && i < 50)) ? 1 : material
        const prev = g.groups.at(-1)
        if (prev?.materialIndex === m) prev.count += 6
        else g.addGroup(index.length, 6, m)
        index.push(k - N - 1, k - N, k, k - N, k + 1, k)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const obj = mesh(parent, g, mats)
  obj.castShadow = true
  obj.receiveShadow = true
  return obj
}
export const kits = ['#9b0e1a', '#143469']
export function equipment(scene, id, maps) {
  const white = mat(0xb7b1a6, 0.58)
  const textile = fabric(maps.kit, id, 'leg')
  const elastic = fabric(maps.kit, id, 'belt')
  const upper = fabric(maps.kit, id, 'shoe')
  const trim = mat(kits[id], 0.47)
  const waist = stitch(
    scene,
    elastic,
    [
      [0.093, 0.127, 0.102],
      [0.093, 0.177, 0.141],
      [0.097, 0.185, 0.147],
      [0.108, 0.179, 0.14, 0, 1],
      [0.114, 0.184, 0.146, 0, 1],
      [0.161, 0.177, 0.135, 0, 1],
      [0.178, 0.162, 0.123, 0, 1],
      [0.191, 0.156, 0.12, 0, 1],
      [0.193, 0.119, 0.094, 0, 1],
    ],
    0.009,
  )
  const ctx = document.createElement('canvas').getContext('2d')
  ctx.canvas.width = 384
  ctx.canvas.height = 112
  ctx.fillStyle = '#09090e'
  ctx.fillRect(0, 0, 384, 112)
  ctx.setLineDash([5, 4])
  ctx.lineWidth = 2
  ctx.strokeStyle = '#897968'
  ctx.strokeRect(5, 5, 374, 102)
  ctx.font = 'italic 78px Anton'
  ctx.fillStyle = 'white'
  ctx.textAlign = 'center'
  ctx.fillText(id ? 'VEGA' : 'COLE', 192, 89)
  const tag = new T.CanvasTexture(ctx.canvas)
  tag.colorSpace = T.SRGBColorSpace
  const curved = new T.PlaneGeometry(0.161, 0.051, 24, 1)
  const label = curved.attributes.position
  for (let i = 0; i < label.count; i++) label.setZ(i, -2.6 * label.getX(i) ** 2)
  curved.computeVertexNormals()
  const patch = mesh(waist, curved, mat(0xd0ccb7, 0.8, 0, { map: tag }), 0, 0.145, 0.15)
  patch.rotation.x = -0.21
  const kit = { waist }
  for (const k of ['l', 'r']) {
    const sign = k === 'l' ? 1 : -1
    kit['glove' + k] = buildGlove(scene, maps.leather, id, sign)
    const leg = stitch(
      scene,
      textile,
      [
        [-0.318, 0.13, 0.134],
        [-0.311, 0.139, 0.143, 0, 1],
        [-0.29, 0.137, 0.142, 0, 1],
        [-0.25, 0.136, 0.146],
        [-0.21, 0.142, 0.148],
        [-0.17, 0.147, 0.151],
        [-0.127, 0.146, 0.153],
        [-0.08, 0.14, 0.154],
        [-0.01, 0.123, 0.143],
        [0.046, 0.102, 0.12],
        [0.106, 0.1, 0.12],
      ],
      0.021,
    )
    // Sew the two leg panels to the same elliptical waist. Gradually blend
    // thigh motion into the belt transform to keep the crotch seam continuous.
    const attr = leg.geometry.attributes.position,
      rest = attr.array.slice()
    const v = new T.Vector3(),
      b = new T.Vector3()
    kit['leg' + k] = (anchor, q) => {
      const inverse = q.clone().invert()
      leg.quaternion.copy(q)
      leg.position.copy(anchor)
      for (let n = 0; n < attr.count; n++) {
        const y = rest[3 * n + 1]
        if (y < -0.215) continue
        const t = ((n % 65) * Math.PI) / 32
        const w = T.MathUtils.smoothstep(y, -0.199, 0.059)
        const radius = 0.186 + Math.max(0, 0.105 - y) * 0.29
        const depth = 0.165 + Math.max(0, 0.105 - y) * 0.068
        b.set(sign * Math.max(0, sign * Math.sin(t)) * radius, y, Math.cos(t) * depth)
        if (y < 0.07) b.multiplyScalar(1 + 0.018 * Math.sin(21 * t + y * 12))
        b.applyQuaternion(waist.quaternion).add(waist.position).sub(anchor).applyQuaternion(inverse)
        v.fromArray(rest, n * 3).lerp(b, w)
        attr.setXYZ(n, v.x, v.y, v.z)
      }
      attr.needsUpdate = true
      leg.geometry.computeVertexNormals()
    }
    const shoe = new T.Group()
    scene.add(shoe)
    kit['shoe' + k] = shoe
    const boot = stitch(
      shoe,
      [upper, white, trim],
      [
        [-0.086, 0, 0, 0.075],
        [-0.086, 0.047, 0.135, 0.075],
        [-0.083, 0.062, 0.151, 0.075, 1],
        [-0.07, 0.066, 0.153, 0.075, 1],
        [-0.046, 0.067, 0.151, 0.075],
        [-0.015, 0.067, 0.14, 0.064],
        [0.004, 0.066, 0.117, 0.047],
        [0.026, 0.063, 0.094, 0.023],
        [0.08, 0.063, 0.071, 0],
        [0.15, 0.071, 0.076, 0],
        [0.159, 0.071, 0.076, 0, 2],
        [0.16, 0.049, 0.05],
        [0.145, 0.024, 0.024],
        [0.145, 0, 0],
      ],
    )
    // Flex only the shaft so the calf stays inside a planted boot.
    const cuff = boot.geometry.attributes.position
    const neutral = cuff.array.slice()
    const angle = new T.Quaternion()
    const vertical = new T.Vector3(0, 1, 0)
    const axis = new T.Vector3(),
      tip = new T.Vector3()
    kit['lace' + k] = (shin) => {
      axis.copy(shin).negate().normalize().applyQuaternion(inverseBoot.copy(shoe.quaternion).invert())
      angle.setFromUnitVectors(vertical, axis)
      for (let i = 0; i < cuff.count; i++) {
        if (neutral[i * 3 + 1] < 0.01) continue
        v.fromArray(neutral, i * 3)
        tip.copy(v).applyQuaternion(angle)
        v.lerp(tip, T.MathUtils.smoothstep(v.y, 0.01, 0.1))
        cuff.setXYZ(i, v.x, v.y, v.z)
      }
      cuff.needsUpdate = true
      boot.geometry.computeVertexNormals()
    }
    const inverseBoot = new T.Quaternion()
  }
  return kit
}
