import { army } from './armies.js'
import { architecture } from './architecture.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Merge each miniature once, then instance it for the entire battlefield.
export function model(name, f = 0, team = '#1d8ec7', up = false) {
  const parts = []
  function add(g, x, y, z, color, rx = 0, ry = 0, rz = 0) {
    const a = g.index ? g.toNonIndexed() : g
    a.deleteAttribute('uv')
    a.rotateX(rx)
    a.rotateY(ry)
    a.rotateZ(rz)
    a.translate(x, y, z)
    const colors = new Float32Array(a.attributes.position.count * 3),
      c = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    a.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(a)
  }
  const box = (x, y, z, w, h, d, c, ...r) => add(new T.BoxGeometry(w, h, d), x, y, z, c, ...r)
  const round = (x, y, z, rt, rb, h, c, n = 8, ...r) =>
    add(new T.CylinderGeometry(rt, rb, h, n), x, y, z, c, ...r)
  const rock = (x, y, z, r, c) => add(new T.DodecahedronGeometry(r), x, y, z, c)
  const steel = '#324355',
    gold = '#f5b44e',
    snow = '#fafdff',
    stone = '#748698',
    wood = '#603a27',
    fire = '#ff9621',
    body = '#626977'
  function beam(x, y, z, a, b, c, r, color, base = r) {
    const v = new T.Vector3(a - x, b - y, c - z)
    const g = new T.CylinderGeometry(r, base, v.length(), 6)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()))
    add(g, (x + a) / 2, (y + b) / 2, (z + c) / 2, color)
  }
  function ring(x, y, z, r, w, c, ...rot) {
    add(new T.TorusGeometry(r, w, 5, 14), x, y, z, c, ...rot)
  }
  function gem(x, y, z, r, c) {
    add(new T.OctahedronGeometry(r).scale(1, 1.45, 1), x, y, z, c)
  }
  const kit = { box, round, rock, flag, gem, beam, ring }
  function flag(x, y, z, k = 1) {
    round(x, y + 0.52 * k, z, 0.019 * k, 0.036 * k, 1.21 * k, wood, 6)
    gem(x, y + 1.18 * k, z, k * 0.069, gold)
    for (let j = 0; j < 4; j++) {
      const a = (j + 0.5) * 0.146 * k,
        b = y + (0.858 + 0.034 * Math.cos(j * 1.8)) * k,
        c = z + 0.066 * Math.sin(j * 1.79) * k
      box(x + a, b, c, 0.183 * k, (j === 3 ? 0.285 : 0.367) * k, 0.05 * k, team)
      box(x + a, b + 0.157 * k, c, 0.18 * k, 0.032 * k, 0.06 * k, gold)
    }
    box(x + 0.223 * k, y + 0.855 * k, z + 0.064 * k, 0.129 * k, 0.129 * k, 0.124 * k, snow, 0, 0, 0.785)
  }
  function pine(x, y, z, h) {
    round(x, y + h * 0.3, z, 0.067, 0.108, h * 0.65, wood, 5)
    for (let j = 0; j < 4; j++) {
      const w = h * (0.308 - 0.051 * j),
        a = y + h * (0.343 + 0.167 * j)
      round(x, a, z, 0, w, 0.425 * h, j < 2 ? '#0f3844' : '#1a4b53', 8, 0, j)
      round(x, a + 0.048 * h, z, 0, w * 0.915, h * 0.388, j > 1 ? '#e3f7ff' : '#afcfdf', 8, 0, j)
    }
  }
  if (name === 'pine') pine(0, 0, 0, 2.4)
  else if (name === 'rock') rock(0, 0, 0, 0.34, stone)
  else if (name === 'ore' || name === 'scrap') {
    for (let i = 0; i < 7; i++) {
      const x = Math.cos(i * 2.4) * i * 0.095,
        z = Math.sin(i * 2.4) * i * 0.09
      if (name === 'ore') {
        rock(x, 0.12, z, 0.46 - i * 0.028, i % 2 ? steel : stone)
        round(
          x,
          0.43,
          z,
          0.06,
          0.16,
          0.38 + i * 0.04,
          i % 2 ? '#ffc15b' : '#db8544',
          5,
          0.13 * i,
          0,
          0.1 * i,
        )
      } else box(x * 0.6, 0.1, z * 0.6, 0.22, 0.22, 0.26, i % 2 ? steel : gold, i, 0.2, 0.4)
    }
  } else if (name === 'bridge') {
    box(0, 0.02, 0, 1, 0.24, 1, wood)
    for (let j = -1; j <= 1; j++) box(j * 0.33, 0.16, 0, 0.29, 0.08, 1, j === 0 ? '#b58464' : '#95694e')
  } else if (name === 'relay') {
    round(0, 0.17, 0, 0.55, 0.69, 0.33, steel)
    round(0, 0.55, 0, 0.44, 0.34, 0.63, body)
    round(0, 0.92, 0, 0.58, 0.32, 0.25, gold)
    round(0, 1.32, 0, 0, 0.38, 0.83, fire)
    round(0, 1.27, 0.08, 0, 0.23, 0.64, '#fff0aa', 5)
    if (name === 'relay') {
      for (let i = -1; i <= 1; i += 2) {
        box(i * 0.79, 1.1, 0, 0.24, 2.2, 0.3, steel)
        box(i * 0.79, 1.75, 0, 0.27, 0.42, 0.34, team)
      }
      flag(0.79, 2.2, 0)
    }
  } else if (typeof name === 'number') army(name, f, team, kit)
  else architecture(name, f, team, up, kit)
  const result = mergeGeometries(parts)
  result.computeVertexNormals()
  return result
}
