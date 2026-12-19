import * as T from 'three'
export const mat = (color, roughness = 0.45, metalness = 0.04, opts = {}) =>
  new T.MeshStandardMaterial({ color, roughness, metalness, ...opts })
export function mesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, material)
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
