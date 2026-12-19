import { Float32BufferAttribute, MathUtils, Vector3 } from 'three'

// Distances for the sculpt and the reference photos are measured in the rest
// pose. Store that pose separately, so the maps stay fixed to the moving skin.
const bell = (d, w) => Math.exp(-((d / w) ** 2))
const smooth = MathUtils.smoothstep
export function sculpt(geometry, eyeY, id) {
  const { position } = geometry.attributes
  geometry.setAttribute('anatomy', new Float32BufferAttribute(position.array.slice(), 3))
  const v = new Vector3()
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i)
    const s = Math.sign(v.x)
    const x = Math.abs(v.x) * 1000
    const y = (v.y - eyeY) * 1000
    const z = v.z * 1000
    let dx = 0,
      dy = 0,
      dz = 0
    if (y > -194) {
      // Square off the mandibular angle and bring the chin, bridge and
      // supraorbital ridge forward, preserving the eyelids and lip boundaries.
      const jaw = bell(y + 81, 37) * smooth(z, 36, 100)
      const nose = bell(x, 16) * bell(y + 32, 17) * smooth(z, 142, 160)
      const brow = bell(x - 29, 27) * bell(y - 13, 11) * smooth(z, 126, 151)
      dx += (id ? 6.5 : 9) * jaw * smooth(x, 15, 54)
      dx += (id ? 1 : 3) * nose * smooth(x, 0, 11)
      dx += 2.7 * bell(y + 24, 20) * bell(x - 58, 17) * smooth(z, 80, 120)
      dz += (id ? 5 : 4) * brow + (id ? 8 : 3) * nose
      dz += (id ? 6 : 9) * bell(y + 102, 16) * smooth(z, 90, 143)
      dy -= (id ? 1 : 5.5) * bell(y + 110, 12) * smooth(z, 76, 142)
      // Neck extensors taper into the trapezius.
      dx += 9 * smooth(x, 26, 66) * bell(y + 129, 35) * (1 - smooth(z, 52, 107))
      dz -= 6 * bell(y + 124, 31) * (1 - smooth(z, 0, 25))
    }
    if (y < -135 && y > -610) {
      const d = -y
      const pec = bell(x - 82, 78) * bell(d - 298, 56)
      const trunk = 1 - smooth(x, 150, 186)
      const front = smooth(z, 58, 130) * trunk
      // Pectorals, central furrow and serratus.
      dz +=
        front *
        (6 * pec - 4 * bell(x, 9) * bell(d - 295, 61) - 3 * bell(d - 351 + (x - 81) ** 2 * 0.003, 11))
      for (const row of [383, 430, 477, 521]) dz += front * bell(x - 44, 42) * bell(d - row, 22) * 5
      dz -= front * bell(x, 9) * bell(d - 436, 97) * 3
      dz -=
        (1 - smooth(z, -40, 12)) *
        trunk *
        (11 * bell(x - 81, 51) * bell(d - 278, 83) - 6 * bell(x, 12) * bell(d - 353, 122))
      dx += trunk * bell(d - 335, 93) * bell(x - 145, 40) * 7
      dy += bell(d - 155, 38) * bell(x - 108, 60) * 12
      // Radial growth about the humerus rather than inflating the whole arm.
      const u = (x - 185) * 0.66 + (d - 229) * 0.75
      const radial = (x - 185) * 0.75 - (d - 229) * 0.66
      const arm = smooth(x, 157, 210) * (1 - smooth(u, 175, 244))
      const cap = bell(u - 21, 60)
      const biceps = bell(u - 136, 62)
      const growth = arm * (cap * 0.17 + biceps * 0.18)
      dx += radial * growth * 0.75
      dy += radial * growth * 0.66
      dz += (z - 15) * growth + arm * (bell(z - 72, 32) - bell(z + 40, 28)) * biceps * 5
    }
    position.setXYZ(i, v.x + s * dx * 0.001, v.y + dy * 0.001, v.z + dz * 0.001)
  }
  geometry.computeVertexNormals()
  // GLTF splits vertices at UV islands. Merge their shading normals without
  // changing any of the vertex indices referenced by the facial shape keys.
  const { normal, anatomy } = geometry.attributes
  const shared = new Map(),
    normals = []
  for (let i = 0; i < position.count; i++) {
    const key = v
      .fromBufferAttribute(anatomy, i)
      .toArray()
      .map((n) => Math.round(n * 100000))
      .join(',')
    if (!shared.has(key)) shared.set(key, new Vector3())
    normals[i] = shared.get(key).add(v.fromBufferAttribute(normal, i))
  }
  normals.forEach((n, i) => normal.setXYZ(i, ...n.normalize().toArray()))
  normal.needsUpdate = true
}
