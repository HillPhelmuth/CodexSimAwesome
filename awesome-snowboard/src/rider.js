import * as T from 'three'
import { solvePose } from './pose.js'
import { boards, clamp, rand } from './mountain.js'

const black = 0x141b26
const unit = new T.Vector3(0, 1, 0)
export function mat(color, roughness = 0.74) {
  return new T.MeshStandardMaterial({ color, roughness })
}
export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geometry, material.isMaterial ? material : mat(material))
  o.position.set(x, y, z)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}
export function box(parent, m, w, h, d, x, y, z) {
  return mesh(parent, new T.BoxGeometry(w, h, d), m, x, y, z)
}
export function ball(parent, m, w, h, d, x, y, z) {
  const o = mesh(parent, new T.SphereGeometry(1, 20, 14), m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function beam(parent, m, r, a, b) {
  const v = new T.Vector3(...a),
    end = new T.Vector3(...b)
  const o = mesh(parent, new T.CylinderGeometry(r, r, v.distanceTo(end), 9), m)
  o.position.copy(v).lerp(end, 0.5)
  o.quaternion.setFromUnitVectors(unit, end.sub(v).normalize())
  return o
}
function boardMesh(parent, m, index) {
  const points = [],
    uv = [],
    idx = []
  const len = [0.795, 0.76, 0.82][index]
  for (let i = 0; i <= 64; i++) {
    const f = i / 32 - 1,
      q = Math.abs(f),
      nose = index === 2 && f < 0
    const radius =
      (0.126 + 0.024 * q * q + (nose ? 0.025 : 0)) * Math.sqrt(1 - clamp((q - 0.84) / 0.16) ** 2)
    const y = Math.max(0, q - 0.68) ** 2 * (nose ? 1.1 : 0.65) + 0.012 * (1 - q * q)
    for (const side of [-1, 1]) {
      points.push(side * radius, y, len * f)
      uv.push(side * 0.5 + 0.5, (f + 1) / 2)
    }
    if (i) {
      const a = 2 * i
      idx.push(a - 2, a, a - 1, a, a + 1, a - 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  m.side = T.DoubleSide
  return mesh(parent, g, m)
}
function printBoard(board, wear) {
  const can = document.createElement('canvas')
  can.width = 192
  can.height = 1024
  const ctx = can.getContext('2d')
  ctx.fillStyle = board.color
  ctx.fillRect(0, 0, 192, 1024)
  ctx.fillStyle = board.ink
  for (let i = 0; i < 13; i++) {
    ctx.fillRect(0, 38 + i * 12, 192, 2 + i * 0.6)
  }
  ctx.fillRect(12, 730, 168, 249)
  ctx.translate(96, 512)
  ctx.rotate(-Math.PI / 2)
  ctx.textAlign = 'center'
  ctx.font = '96px Anton, sans-serif'
  ctx.fillText(board.brand, 50, 33)
  ctx.strokeStyle = '#e0e3e5'
  ctx.lineWidth = 1.4
  for (let i = 0; i < 360 * wear; i++) {
    const x = rand(i + 53) * 1024 - 512,
      y = rand(i + 100) * 192 - 96
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + 30 + rand(i) * 120, y + rand(i + 44) * 50 - 25)
    ctx.stroke()
  }
  const tex = new T.CanvasTexture(can)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
function cloth(radius, top, seed) {
  const g = new T.CylinderGeometry(top, radius, 1, 19, 22)
  const a = g.attributes.position
  for (let i = 0; i < a.count; i++) {
    const x = a.getX(i),
      y = a.getY(i),
      z = a.getZ(i)
    const f =
      1 +
      0.05 * Math.sin(33 * y + seed + 8 * x) * Math.cos(y * 14 + 15 * z) +
      0.03 * Math.sin(53 * y + seed + 13 * z) +
      0.09 * Math.cos(3 * y)
    a.setXYZ(i, x * f, y, z * f)
  }
  g.computeVertexNormals()
  return g
}
function segment(parent, m, r, top, seed) {
  const limb = mesh(parent, cloth(r, top, seed), m)
  return (a, b) => {
    const v = a,
      e = b.clone()
    limb.position.copy(v).lerp(e, 0.5)
    limb.scale.y = v.distanceTo(e) + 0.072
    limb.quaternion.setFromUnitVectors(unit, e.sub(v).normalize())
  }
}
export function dispose(group) {
  const materials = new Set()
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose()
    if (o.material) materials.add(o.material)
  })
  for (const m of materials) {
    if (m.map?.isCanvasTexture) m.map.dispose()
    m.dispose()
  }
  group.removeFromParent()
}
export function makeRider(index, env, remote = false) {
  const root = new T.Group(),
    body = new T.Group(),
    deck = new T.Group()
  root.add(body, deck)
  const ink = mat(black),
    shell = mat(remote ? 0x18afc4 : 0xf34b0e),
    pants = mat(0x242c39),
    trim = mat(0x8995a3),
    boot = mat(0x101319)
  const shader = { value: 0 },
    wind = { value: 0 },
    hem = { value: 0 }
  shell.onBeforeCompile = (s) => {
    s.uniforms.clock = shader
    s.uniforms.gust = wind
    s.uniforms.hem = hem
    s.vertexShader =
      'uniform float clock, gust, hem;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n transformed.z+=gust*sin(position.y*26.+clock*19.+position.x*6.)*cos(position.x*16.+clock*7.)*.013+hem*pow(.5-position.y,3.)*.065;',
      )
  }
  const base = mat(0xffffff, 0.41)
  boardMesh(deck, base, index)
  boardMesh(deck, ink, index).position.y = -0.023
  const coat = mesh(body, cloth(0.221, 0.234, 14), shell)
  coat.scale.set(0.75, 0.58, 1)
  const hood = ball(body, shell, 0.16, 0.124, 0.22, -0.105, 0, 0.04)
  const shoulder = ball(body, ink, 0.166, 0.129, 0.24, 0, 0, 0)
  const hip = ball(body, pants, 0.179, 0.149, 0.205, 0, 0, 0)
  const band = box(body, ink, 0.35, 0.057, 0.45, 0, 0, 0)
  const zip = box(body, ink, 0.018, 0.48, 0.011, 0, 0, 0)
  const patch = box(body, trim, 0.02, 0.08, 0.08, 0, 0, 0)
  const pack = ball(body, ink, 0.11, 0.244, 0.19, 0, 0, 0),
    pocket = ball(body, pants, 0.066, 0.136, 0.157, 0, 0, 0)
  const straps = [-1, 1].map((sign) => box(body, boot, 0.39, 0.045, 0.05, 0, 0, sign * 0.138))
  const reflector = box(body, trim, 0.015, 0.026, 0.19, 0, 0, 0)

  const head = new T.Group()
  body.add(head)
  box(head, mat(0xff6822), 0.068, 0.028, 0.014, -0.017, 0.073, 0.139)
  ball(head, ink, 0.14, 0.154, 0.144, 0, 0.034, 0)
  ball(head, boot, 0.121, 0.128, 0.118, 0, -0.051, -0.024)
  ball(head, trim, 0.145, 0.039, 0.146, 0, 0.025, 0)
  ball(head, boot, 0.153, 0.076, 0.082, 0, 0, -0.095)
  const lens = mat(0xffb349, 0.09)
  lens.metalness = 0.83
  lens.envMap = env
  lens.envMapIntensity = 2.4
  ball(head, lens, 0.145, 0.062, 0.071, 0, 0, -0.116)
  ball(head, ink, 0.153, 0.024, 0.158, 0, 0.084, -0.025)
  for (const side of [-1, 1]) box(head, boot, 0.05, 0.093, 0.087, 0.125 * side, -0.042, 0.01)
  const legs = [],
    arms = []
  for (const sign of [-1, 1]) {
    const x = 0.026,
      z = sign * 0.294
    const shoe = box(deck, boot, 0.295, 0.132, 0.131, x, 0.112, z)
    shoe.rotation.y = -sign * 0.27
    box(deck, ink, 0.305, 0.038, 0.15, x, 0.054, z).rotation.y = -sign * 0.27
    box(deck, trim, 0.045, 0.086, 0.153, x + 0.044, 0.125, z)
    box(deck, boot, 0.065, 0.209, 0.165, -0.11, 0.144, z).rotation.z = 0.17
    const thigh = segment(body, pants, 0.093, 0.119, 1 + sign),
      calf = segment(body, pants, 0.115, 0.098, 7 + sign)
    const knee = ball(body, pants, 0.102, 0.108, 0.101, 0, 0, 0)
    const upper = segment(body, shell, 0.082, 0.101, 19 + sign),
      lower = segment(body, shell, 0.067, 0.086, 4 + sign)
    const glove = ball(body, boot, 0.065, 0.098, 0.065, 0, 0, 0)
    const elbow = ball(body, shell, 0.087, 0.087, 0.087, 0, 0, 0)
    legs.push(({ ankle, knee: k, hip }) => {
      knee.position.copy(k)
      calf(ankle, k)
      thigh(k, hip)
    })
    arms.push(({ shoulder, elbow: e, hand }) => {
      upper(e, shoulder)
      lower(hand, e)
      elbow.position.copy(e)
      glove.position.copy(hand)
      glove.quaternion.setFromUnitVectors(unit, e.clone().sub(hand).normalize())
    })
  }
  const spine = new T.Group()
  body.add(spine)
  spine.add(coat, hood, shoulder, zip, pack, pocket, reflector, patch, ...straps)
  coat.position.set(0, 0.22, 0)
  shoulder.position.set(0, 0.423, 0)
  hood.position.set(-0.105, 0.484, 0.01)
  zip.position.set(0.182, 0.236, 0)
  pack.position.set(-0.178, 0.27, 0)
  pocket.position.set(-0.255, 0.205, 0)
  reflector.position.set(-0.309, 0.204, 0)
  for (const strap of straps) strap.position.y = 0.478
  patch.position.set(0.177, 0.341, 0.069)
  let wear = -1
  const frost = mat(0xeaf8ff)
  frost.transparent = true
  const dust = ball(head, frost, 0.142, 0.12, 0.143, 0, 0.078, 0)
  const baseCol = shell.color.clone()
  function pose(p, t, pov = false) {
    const v = Math.floor(p.wear * 36)
    if (v !== wear) {
      wear = v
      base.map?.dispose()
      base.map = printBoard(boards[index], p.wear)
      base.needsUpdate = true
    }
    const pose = solvePose(p)
    root.position.set(p.x, pose.base, -p.s + (p.ride ? 0.43 : 0))
    root.quaternion.copy(pose.board)
    // A tumbling board can cross the stabilised first-person near plane.
    deck.visible = !pov || !p.fall
    spine.position.copy(pose.hips)
    spine.quaternion.copy(pose.chest)
    hip.position.copy(pose.hips)
    band.position.copy(pose.hips)
    band.position.y += 0.024
    head.position.copy(pose.head)
    head.quaternion.copy(pose.gaze)
    legs.forEach((draw, i) => draw(pose.legs[i]))
    arms.forEach((draw, i) => draw(pose.arms[i]))
    body.visible = !pov
    hem.value = p.cloth
    shader.value = t % 1000
    wind.value = clamp(p.speed / 18 + 0.25)
    shell.color.copy(baseCol).lerp(frost.color, p.frost * 0.34)
    frost.opacity = p.frost * 0.91
    dust.visible = p.frost > 0.01
    return pose
  }
  return { root, pose, index, head }
}
