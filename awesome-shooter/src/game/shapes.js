import * as T from 'three'

const geometry = {
  box: new T.BoxGeometry(),
  round: new T.SphereGeometry(0.5, 9, 6),
  tube: new T.CylinderGeometry(0.5, 0.5, 1, 10),
  cone: new T.CylinderGeometry(0.01, 0.5, 1, 7),
  rock: new T.IcosahedronGeometry(0.56, 0),
  ring: new T.TorusGeometry(0.45, 0.05, 6, 24),
  slab: new T.BoxGeometry(),
}

function iron() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#c9c3c2'
  ctx.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 15000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? '#ffffff21' : '#11070b21'
    ctx.fillRect(Math.random() * 256, Math.random() * 256, Math.random() * 4, Math.random() * 7)
  }
  for (let i = 0; i < 32; i++) {
    ctx.fillStyle = '#2b152014'
    ctx.fillRect(Math.random() * 256, 0, Math.random() * 8, 256)
  }
  for (let i = 0; i < 3; i++) {
    ctx.strokeStyle = ['#281e25', '#6e6266', '#ffffff55'][i]
    ctx.lineWidth = [4, 2, 1][i]
    ctx.strokeRect(i * 2, i * 2, 256 - i * 4, 256 - i * 4)
  }
  const tex = new T.CanvasTexture(c)
  tex.anisotropy = 4
  return tex
}
let texture
const scale = new T.Vector3(),
  pos = new T.Vector3(),
  angles = new T.Euler(),
  q = new T.Quaternion(),
  mat = new T.Matrix4()
const tint = new T.Color()
const Y = new T.Vector3(0, 1, 0),
  vec = new T.Vector3()
export const PI = Math.PI,
  half = PI / 2
// Batch by geometry and lighting mode. Numeric colors receive light, string colors glow.
export class Shapes {
  constructor(scene, dynamic = false) {
    this.scene = scene
    this.batches = {}
    this.frame = new T.Matrix4()
    this.dynamic = dynamic
    this.materials = [
      new T.MeshLambertMaterial({ flatShading: true }),
      new T.MeshBasicMaterial(),
      new T.MeshLambertMaterial({ map: (texture ??= iron()) }),
    ]
  }
  reset() {
    for (const b of Object.values(this.batches)) b.n = 0
  }
  add(shape, c) {
    const mode = typeof c === 'string' ? 1 : shape === 'slab' ? 2 : 0
    const k = shape + mode
    const b = (this.batches[k] ??= { shape, mode, n: 0, transforms: [], colors: [] })
    if (this.dynamic && b.mesh && b.n < b.mesh.instanceMatrix.count) {
      b.mesh.setMatrixAt(b.n, mat)
      b.mesh.setColorAt(b.n, tint.set(c))
    } else {
      b.transforms.push(mat.clone())
      b.colors.push(c)
    }
    b.n++
  }
  part(shape, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    mat
      .compose(pos.set(x, y, z), q.setFromEuler(angles.set(rx, ry, rz, 'YXZ')), scale.set(w, h, d))
      .premultiply(this.frame)
    this.add(shape, c)
  }
  box(...args) {
    this.part('box', ...args)
  }
  slab(...args) {
    this.part('slab', ...args)
  }
  tube(...args) {
    this.part('tube', ...args)
  }
  ball(...args) {
    this.part('round', ...args)
  }
  rock(...args) {
    this.part('rock', ...args)
  }
  cone(...args) {
    this.part('cone', ...args)
  }
  ring(x, y, z, size, c, rx = 0, ry = 0, rz = 0) {
    this.part('ring', x, y, z, size, size, size, c, rx, ry, rz)
  }
  rod(a, b, width, c, shape = 'tube') {
    vec.set(b.x - a.x, b.y - a.y, b.z - a.z)
    const len = vec.length()
    mat
      .compose(
        pos.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
        q.setFromUnitVectors(Y, vec.normalize()),
        scale.set(width, len, width),
      )
      .premultiply(this.frame)
    this.add(shape, c)
  }
  local(x, y, z, yaw, fn, size = 1, rx = 0, rz = 0) {
    const prev = this.frame
    this.frame = mat
      .compose(pos.set(x, y, z), q.setFromEuler(angles.set(rx, yaw, rz, 'YXZ')), scale.setScalar(size))
      .premultiply(prev)
      .clone()
    fn(this)
    this.frame = prev
  }
  flush() {
    for (const b of Object.values(this.batches)) {
      if (!b.mesh || b.n > b.mesh.instanceMatrix.count) {
        const old = b.mesh
        const capacity = this.dynamic ? Math.max(64, 2 * b.n) : b.n
        b.mesh = new T.InstancedMesh(geometry[b.shape], this.materials[b.mode], capacity)
        if (old) {
          b.mesh.instanceMatrix.array.set(old.instanceMatrix.array)
          for (let i = 0; i < old.instanceMatrix.count; i++) {
            old.getColorAt(i, tint)
            b.mesh.setColorAt(i, tint)
          }
          this.scene.remove(old)
          old.dispose()
        }
        const start = b.n - b.transforms.length
        for (let i = 0; i < b.transforms.length; i++) {
          b.mesh.setMatrixAt(i + start, b.transforms[i])
          b.mesh.setColorAt(i + start, tint.set(b.colors[i]))
        }
        b.transforms.length = 0
        b.colors.length = 0
        b.mesh.frustumCulled = false
        this.scene.add(b.mesh)
      }
      b.mesh.count = b.n
      b.mesh.instanceMatrix.needsUpdate = true
      if (b.mesh.instanceColor) b.mesh.instanceColor.needsUpdate = true
    }
  }
  dispose() {
    for (const b of Object.values(this.batches)) {
      b.mesh.dispose()
      this.scene.remove(b.mesh)
    }
    this.materials.forEach((m) => m.dispose())
  }
}
