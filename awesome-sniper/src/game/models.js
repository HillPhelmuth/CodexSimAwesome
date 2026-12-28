import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { crowd } from './crowd'
import { trainAt, randomStream } from './sim'

// A small number of shared batches for the articulated crowd and rolling stock.
function batch(scene, geo, n, mat = new T.MeshStandardMaterial({ roughness: 0.83 })) {
  const mesh = new T.InstancedMesh(geo, mat, n),
    color = new T.Color(),
    o = new T.Object3D()
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  scene.add(mesh)
  let count = 0
  return {
    draw(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
      o.position.set(x, y, z)
      o.scale.set(w, h, d)
      o.rotation.set(rx, ry, rz, 'YXZ')
      o.updateMatrix()
      mesh.setMatrixAt(count, o.matrix)
      mesh.setColorAt(count++, color.set(c))
    },
    place(c, matrix) {
      mesh.setMatrixAt(count, matrix)
      mesh.setColorAt(count++, color.set(c))
    },
    finish() {
      mesh.count = count
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      count = 0
    },
    mesh,
  }
}
function radial() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d'),
    g = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, '#fff')
  g.addColorStop(0.45, '#ffffff88')
  g.addColorStop(1, '#ffffff00')
  c.fillStyle = g
  c.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(canvas)
}
export const softTexture = radial
export function models(scene, s, atlas, platform, tailor) {
  const [coach, masonry, lumber] = [0, 1, 2].map((i) => {
    const shape = new RoundedBoxGeometry(1, 1, 1, 1, 0.017)
    const { uv } = shape.attributes
    for (let j = 0; j < uv.count; j++) {
      uv.setXY(j, 0.004 + 0.992 * uv.getX(j), (2 - i + 0.022 + 0.949 * uv.getY(j)) / 3)
    }
    return batch(scene, shape, 6, new T.MeshStandardMaterial({ map: platform, roughness: i ? 0.87 : 0.36 }))
  })
  const sphere = batch(scene, new T.SphereGeometry(0.5, 12, 10), 1200)
  const block = batch(scene, new T.BoxGeometry(), 1100)
  const shadow = batch(
    scene,
    new T.PlaneGeometry(),
    92,
    new T.MeshBasicMaterial({ map: radial(), transparent: true, opacity: 0.68, depthWrite: false }),
  )
  const glass = batch(
    scene,
    new T.BoxGeometry(),
    4,
    new T.MeshPhongMaterial({ transparent: true, opacity: 0.23, shininess: 90, depthWrite: false }),
  )
  const people = crowd((...args) => batch(scene, ...args), s, shadow, atlas, tailor)
  function train() {
    const head = trainAt(s.t)
    if (head < -35 || head > 88) return
    for (let i = 0; i < 3; i++) {
      const x = head - 8.8 - i * 17.66
      const car = (c, u, y, z, w, h, d) => block.draw(c, x + u, y, -175 + z, w, h, d)
      coach.draw(0xffffff, x, 1.386, -175, 17.46, 3.084, 2.57)
      car(0xb2b5b5, 0, 2.999, 0, 17.23, 0.21, 2.48)
      car(0x353a3f, 0, -0.25, 0, 17.4, 0.56, 2.23)
      car(0x464a4a, 0, 3.143, 0, 5.65, 0.127, 1.67)
      for (let j = -5; j <= 5; j++) car(0x6a7070, j * 0.46, 3.223, 0, 0.04, 0.06, 1.65)
      for (const j of [-1, 1]) {
        car(0x1b1e20, 8.72 * j, 1.26, 0, 0.17, 2.89, 2.32)
        for (let k = 0; k < 2; k++)
          sphere.draw(0x232728, x + j * (5.64 + k * 1.57), -0.286, -173.98, 0.87, 0.87, 0.41)
        car(0xebebdc, j * 2, 0.601, 1.312, 0.58, 0.135, 0.03)
        car(0xebebdc, j * 2, 0.601, 1.312, 0.135, 0.574, 0.03)
      }
    }
  }
  const rand = randomStream(387)
  const plants = Array.from({ length: 84 }, () => [rand(), rand(), rand()])
  function props() {
    for (const b of s.barriers) {
      const { kind, x, d, w, h } = b
      shadow.draw(0x211b17, x, 0.01, -d, w * 1.6, 1.8, 1, -Math.PI / 2)
      if (kind === 'glass') {
        if (!b.broken) glass.draw(0x75c6df, x, h / 2, -d, w, h, 0.035)
        for (const j of [-1, 1]) block.draw(0x3a474a, x + (j * w) / 2, h / 2, -d, 0.049, h, 0.06)
        block.draw(0x363d43, x, h, -d, w + 0.14, 0.078, 0.19)
        if (!b.broken)
          for (let i = 0; i < 22; i++)
            block.draw(0xecdfad, x - w / 2 + 0.06 + i * 0.103, 1.24, -d + 0.03, 0.039, 0.038, 0.01)
      } else {
        const wood = kind === 'wood'
        const surface = wood ? lumber : masonry
        surface.draw(0xece8de, x, h / 2, -d, w, h, 0.55)
        if (wood) block.draw(0x785434, x, h, -d, w + 0.1, 0.048, 0.65)
        if (!wood)
          for (let i = 0; i < 21; i++) {
            const [a, c, e] = plants[(i + Math.round(d + x) * 13) % plants.length]
            sphere.draw(
              i % 4 === 1 ? 0xbc3730 : i % 2 ? 0x42602c : 0x3b492a,
              x + w * (a - 0.5),
              h - 0.015 + e * 0.058,
              -d + c * 0.4 - 0.2,
              0.126,
              0.068,
              0.123,
            )
          }
      }
    }
    for (const x of [-19.5, 18.6, -4.58]) {
      const d = 206
      block.draw(0x282d2b, x, 1.8, -d, 0.074, 3.6, 0.074)
      block.draw(0x292828, x, 3.57, -d, 0.52, 0.08, 0.21)
      block.draw(0xffe19b, x, 3.505, -d, 0.45, 0.094, 0.196)
      block.draw(0x292b2a, x, 0.33, -d, 0.16, 0.66, 0.16)
    }
  }
  return () => {
    people()
    train()
    props()
    for (const m of [sphere, block, glass, shadow, coach, masonry, lumber]) m.finish()
  }
}
