import * as T from 'three'
import { loft } from './tailoring'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { angleStep, unitStep, card, climate, rangeAt, clamp, tau, randomStream, optic } from './sim'
const ink = '#202625'
function canvas(w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')
}
function texture(c) {
  const t = new T.CanvasTexture(c.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function ticks(zoom = false, unit = 'MIL') {
  const c = canvas(2048, 128)
  c.fillStyle = '#232626'
  c.fillRect(0, 0, 2048, 128)
  c.fillStyle = '#dedcd4'
  c.textAlign = 'center'
  c.font = 'bold 42px monospace'
  for (let i = 0; i < 100; i++) {
    const x = (2048 * i) / 100
    c.fillRect(x, 0, i % (zoom ? 6 : 5) ? 2 : 4, i % (zoom ? 6 : 5) ? 29 : 52)
    if (zoom && i % 6 === 0 && i <= 48) c.fillText(4 + i / 6, x, 101)
    if (!zoom && i % 5 === 0) c.fillText(i * unitStep(unit), x, 101)
  }
  return texture(c)
}
// A small panorama gives curved metal and glass the cool sky, gold horizon
// and dark spruce reflections from the hillside behind the player.
function reflection() {
  const c = canvas(512, 256),
    rng = randomStream(77)
  const g = c.createLinearGradient(0, 0, 0, 256)
  ;[
    [0, '#50637b'],
    [0.29, '#a8bed2'],
    [0.46, '#fff0cf'],
    [0.51, '#93896b'],
    [0.62, '#393a30'],
    [1, '#090c0e'],
  ].forEach(([s, color]) => g.addColorStop(s, color))
  c.fillStyle = g
  c.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 160; i++) {
    const x = rng() * 512,
      y = 128 + Math.sin(x * 0.039) * 16 - rng() * 47
    c.fillStyle = i % 3 ? '#101b19' : '#293431'
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x - 12, 164)
    c.lineTo(x + 11, 164)
    c.fill()
  }
  const env = texture(c)
  env.mapping = T.EquirectangularReflectionMapping
  return env
}
function drawCard(c, s) {
  c.fillStyle = '#d5c8a6'
  c.fillRect(0, 0, 780, 530)
  const r = randomStream(81)
  for (let i = 0; i < 36000; i++) {
    c.fillStyle = r() > 0.6 ? '#633f1d18' : '#faf8ed30'
    c.fillRect(r() * 780, r() * 530, r() * 2, 2)
  }
  c.fillStyle = ink
  c.fillRect(28, 34, 724, 66)
  c.fillStyle = '#f3e7ca'
  c.font = 'bold 36px monospace'
  c.fillText('MR–7    /    ' + s.kit.ammo.toUpperCase() + '   •   ' + s.unit, 50, 80)
  c.font = 'bold 26px monospace'
  c.fillStyle = '#4c483c'
  c.fillText('RANGE       UP        RIGHT      TIME', 47, 142)
  c.fillRect(32, 158, 716, 3)
  const digits = s.unit === 'MIL' ? 1 : 2
  for (let i = 0; i < 5; i++) {
    const d = 100 + i * 50,
      ref = climate(0, 14)
    ref.winds = [4, 4, 4]
    ref.air = 1.11
    const sol = card(d, ref, s.kit.ammo),
      val = (a) => (Math.round(a / angleStep(s.unit)) * unitStep(s.unit)).toFixed(digits)
    const y = 204 + i * 54
    if (i === 2) {
      c.fillStyle = '#f5b53580'
      c.fillRect(32, y - 36, 716, 48)
    }
    c.fillStyle = '#323d48'
    c.font = 'bold italic 32px monospace'
    c.fillText(d + ' m', 48, y)
    c.fillText(val(sol.up), 244, y)
    c.fillText(val(sol.right), 437, y)
    c.fillText(sol.time.toFixed(2) + ' s', 610, y)
    c.fillStyle = '#3c312e55'
    c.fillRect(30, y + 10, 720, 1.6)
  }
  c.fillStyle = '#553621'
  c.font = 'bold 25px monospace'
  c.fillText('200 m ZERO   /   4 m/s →   /   12 °C', 43, 482)
}
function drawMeter(c, s) {
  const w = s.weather
  c.fillStyle = '#9aaa80'
  c.fillRect(0, 0, 440, 514)
  c.fillStyle = '#14231c'
  c.fillRect(0, 0, 440, 52)
  c.fillStyle = '#a7b88b'
  c.font = 'bold 27px monospace'
  c.fillText('RANGE     ▰▰▰   98%', 24, 36)
  c.fillStyle = ink
  c.font = 'bold 126px monospace'
  c.fillText(rangeAt(s), 46, 179)
  c.font = 'bold 45px monospace'
  c.fillText('m', 312, 178)
  c.fillRect(20, 205, 400, 4)
  c.font = 'bold 26px monospace'
  c.fillText('LOCAL WIND  /  m/s', 26, 246)
  c.font = 'bold 68px monospace'
  c.fillText((w.winds[0] > 0 ? '→ ' : '← ') + Math.abs(w.winds[0]).toFixed(1), 49, 324)
  c.fillRect(20, 355, 400, 3)
  c.font = 'bold 35px monospace'
  c.fillText(w.temp.toFixed(1) + ' °C', 22, 411)
  c.fillText(w.air.toFixed(2) + ' kg/m³', 22, 472)
  for (let i = 0; i < 514; i += 4) {
    c.fillStyle = '#15271a0e'
    c.fillRect(0, i, 440, 2)
  }
}
export async function gear(s) {
  const materials = await new T.TextureLoader().loadAsync('./art/materials.png')
  materials.colorSpace = T.SRGBColorSpace
  materials.anisotropy = 4
  const [grain, composite, sleeve, leather] = Array.from({ length: 4 }, (_, i) => {
    const tile = i ? materials.clone() : materials
    tile.offset.set((i % 2) * 0.5 + 0.007, i < 2 ? 0.507 : 0.007)
    tile.repeat.set(0.486, 0.486)
    return tile
  })
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(48, 1, 0.01, 8)
  scene.add(new T.HemisphereLight(0xdfebff, 0x85807b, 1.9))
  const sun = new T.DirectionalLight(0xffe2a7, 3.65)
  sun.position.set(-3, 5, -2)
  scene.add(sun)
  const fill = new T.DirectionalLight(0xf6faff, 1.1)
  fill.position.set(3, 1, 3)
  scene.add(fill)
  const root = new T.Group()
  scene.add(root)

  scene.environment = reflection()
  scene.environmentIntensity = 0.83
  const mat = (color, m = 0.22, r = 0.61, map = grain, bump = 0.00011) =>
    new T.MeshStandardMaterial({
      color,
      roughness: r,
      metalness: m,
      map,
      bumpMap: map,
      bumpScale: bump,
    })
  const edge = mat(0xe6e4dd, 0.58, 0.32)
  const black = mat(0x878c90, 0.57, 0.46),
    steel = mat(0xc3c2bc, 0.64, 0.37),
    rubber = mat(0x41454a, 0.02, 0.78),
    stock = mat(0xfdf1e3, 0.08, 0.72, composite, 0.00019),
    olive = mat(0xc1baac, 0.03, 0.77, composite)
  function add(parent, shape, material, x, y, z) {
    const mesh = new T.Mesh(shape, material)
    parent.add(mesh)
    mesh.position.set(x, y, z)
    return mesh
  }
  const box = (group, m, x, y, z, a, b, c, r = 0.003) =>
    add(group, new RoundedBoxGeometry(a, b, c, 1, r), m, x, y, z)
  function cylinder(group, m, x, y, z, r, len, axis = 'z', end = r) {
    const geo = new T.CylinderGeometry(end, r, len, 64)
    // Align the grain on shallow rings along the lathe axis.
    if (m.map === grain) {
      const uv = geo.attributes.uv
      const crop = Math.min(1, len / (r * 3))
      for (let i = 0; i < 130; i++) {
        uv.setY(i, 0.5 + (uv.getY(i) - 0.5) * crop)
      }
    }
    const obj = add(group, geo, m, x, y, z)
    if (axis === 'z') obj.rotation.x = Math.PI / 2
    if (axis === 'x') obj.rotation.z = -Math.PI / 2
    return obj
  }
  function ribs(group, m, x, y, z, r, h, axis, n) {
    const obj = new T.InstancedMesh(new T.BoxGeometry(0.003, h, 0.0019), m, n),
      tmp = new T.Object3D()
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n
      tmp.position.set(r * Math.sin(a), 0, r * Math.cos(a))
      tmp.rotation.y = a
      tmp.updateMatrix()
      obj.setMatrixAt(i, tmp.matrix)
    }
    obj.position.set(x, y, z)
    if (axis === 'z') obj.rotation.x = Math.PI / 2
    if (axis === 'x') obj.rotation.z = -Math.PI / 2
    group.add(obj)
  }
  box(root, stock, 0, -0.092, -0.113, 0.081, 0.078, 0.76, 0.016)
  box(root, olive, 0, -0.143, 0.076, 0.083, 0.054, 0.34, 0.018)
  box(root, black, 0, -0.062, -0.123, 0.067, 0.044, 0.45)
  cylinder(root, steel, 0, -0.063, -0.601, 0.019, 0.63)
  cylinder(root, black, 0, -0.063, -0.985, 0.028, 0.25)
  for (let i = 0; i < 15; i++) box(root, steel, 0, -0.037, -0.32 + i * 0.024, 0.065, 0.01, 0.012, 0.001)
  for (let i = 0; i < 7; i++) box(root, rubber, -0.04, -0.087, -0.448 + i * 0.044, 0.004, 0.018, 0.026)
  for (let i = 0; i < 4; i++) box(root, black, 0, -0.064, -0.834 - i * 0.015, 0.049, 0.046, 0.006)
  cylinder(root, black, 0, 0.016, -0.12, 0.037, 0.356)
  for (const z of [-0.236, -0.07]) {
    box(root, black, 0, -0.023, z, 0.075, 0.047, 0.038)
    cylinder(root, steel, 0, 0.016, z, 0.046, 0.045)
    box(root, steel, 0, 0.012, z, 0.113, 0.011, 0.046)
    for (let j = 0; j < 2; j++)
      cylinder(root, edge, -0.045, 0.019, z + (j - 0.5) * 0.023, 0.006, 0.005, 'y')
  }
  for (const [z, r, h, m, end] of [
    [-0.329, 0.065, 0.088, steel, 0.037],
    [-0.416, 0.065, 0.089, black],
    [-0.464, 0.067, 0.013, steel],
    [0.052, 0.037, 0.06, black, 0.061],
    [0.112, 0.061, 0.105, black],
    [0.163, 0.063, 0.009, edge],
    [0.18, 0.064, 0.03, rubber],
    [0.199, 0.063, 0.012, black],
    [0.204, 0.059, 0.007, steel],
  ])
    cylinder(root, m, 0, 0.016, z, r, h, 'z', end)
  ribs(root, steel, 0, 0.016, 0.116, 0.061, 0.064, 'z', 84)
  const band = new T.MeshStandardMaterial({ map: ticks(true), roughness: 0.55 })
  const zoomRing = cylinder(root, band, 0, 0.016, 0.074, 0.0613, 0.019)
  box(
    root,
    new T.MeshStandardMaterial({ color: 0xd4c6af }),
    -0.061,
    0.016,
    0.088,
    0.002,
    0.0019,
    0.007,
    0.0006,
  )
  for (const [z, r] of [
    [0.063, 0.0617],
    [0.084, 0.062],
    [0.149, 0.062],
    [0.184, 0.064],
    [-0.39, 0.066],
    [-0.343, 0.058],
    [-0.93, 0.029],
    [-0.947, 0.029],
    [-1.086, 0.029],
  ]) {
    cylinder(root, rubber, 0, z < -0.7 ? -0.063 : 0.016, z, r, 0.0026)
  }
  // Shallow arc of the objective housing catches the sky as the rifle tilts.
  const rifleLens = cylinder(
    root,
    new T.MeshPhysicalMaterial({
      color: 0x101e25,
      roughness: 0.105,
      metalness: 0.38,
      clearcoat: 1,
      envMapIntensity: 0.8,
      envMap: scene.environment,
    }),
    0,
    0.016,
    0.209,
    0.054,
    0.008,
  )
  const gleam = canvas(320, 320),
    gradient = gleam.createLinearGradient(0, 0, 55, 320)
  ;['#a1b0ba', '#314859', '#0a1114', '#0f1821', '#293131'].forEach((c, i) =>
    gradient.addColorStop(i / 4, c),
  )
  gleam.fillStyle = gradient
  gleam.fillRect(0, 0, 320, 320)
  gleam.fillStyle = '#ccf3ff24'
  gleam.beginPath()
  gleam.ellipse(69, 59, 67, 5, -0.6, 0, tau)
  gleam.fill()
  rifleLens.material.color.set(0xffffff)
  rifleLens.material.map = texture(gleam)
  let dialUnit = s.unit
  const dialMat = new T.MeshStandardMaterial({ map: ticks(false, s.unit), roughness: 0.5 }),
    knobs = []
  const brass = mat(0xffcf89, 0.49, 0.32)
  cylinder(root, brass, 0, 0.016, -0.45, 0.0654, 0.004)
  cylinder(root, rubber, 0, 0.016, -0.437, 0.0658, 0.006)
  cylinder(root, steel, 0, 0.016, -0.384, 0.067, 0.012)
  cylinder(root, brass, 0, 0.016, 0.153, 0.0614, 0.002)
  ribs(root, black, 0, 0.016, -0.414, 0.065, 0.022, 'z', 88)
  for (const z of [-0.236, -0.07]) {
    for (const dz of [-0.012, 0.012]) {
      cylinder(root, edge, -0.052, 0.009, z + dz, 0.007, 0.013, 'x')
      cylinder(root, rubber, -0.059, 0.009, z + dz, 0.004, 0.002, 'x')
    }
  }
  const felt = mat(0xe9eadc, 0.01, 0.87, sleeve, 0.00026)
  const glove = mat(0xb7b1a5, 0.04, 0.75, leather, 0.00021)
  const patch = mat(0xe1dfce, 0.02, 0.81, leather, 0.00025)
  const support = new T.Group()
  support.position.set(0, -0.107, -0.387)
  root.add(support)
  function pad(m, x, y, z, a, b, c, ry = 0, rx = 0, rz = 0) {
    const obj = add(support, new T.SphereGeometry(1, 21, 18), m, x, y, z)
    obj.scale.set(a, b, c)
    obj.rotation.set(rx, ry, rz)
    return obj
  }

  const arm = new T.Group()
  arm.position.set(-0.066, -0.079, 0.061)
  arm.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-0.72, -0.93, 1).normalize())
  support.add(arm)
  const coat = loft(
    [
      [0, 0.058],
      [0.023, 0.062],
      [0.036, 0.068],
      [0.05, 0.082],
      [0.069, 0.084],
      [0.085, 0.07],
      [0.109, 0.088],
      [0.13, 0.083],
      [0.147, 0.086],
      [0.167, 0.091],
      [0.201, 0.099],
      [0.225, 0.092],
      [0.286, 0.099],
      [0.47, 0.12],
    ],
    32,
    (v, a, z, x, j) => {
      const fold = 0.003 * Math.cos(6 * a + j * 0.7)
      v.x += fold * x
      v.z += fold * z
      v.y += 0.012 * Math.sin(a * 3 + j * 0.54)
      v.u = 0.5 + 0.492 * x
    },
  )
  const outer = felt.clone()
  outer.vertexColors = true
  add(arm, coat, outer, 0, 0, 0)
  if (s.kit.ghillie) {
    const fabric = mat(0xa9b195, 0, 0.96, sleeve, 0.0004)
    fabric.side = T.DoubleSide
    const ties = new T.InstancedMesh(new T.PlaneGeometry(), fabric, 155)
    const tuft = new T.Object3D()
    for (let i = 0; i < ties.count; i++) {
      const theta = i * 2.39996,
        r = 0.08 + 0.008 * Math.sin(i)
      tuft.position.set(Math.sin(theta) * r, 0.063 + (i % 11) * 0.012, Math.cos(theta) * r)
      tuft.rotation.set(0.37, theta, 0.48 * Math.cos(i * 2))
      tuft.scale.set(0.009 + 0.004 * Math.sin(i), 0.055 + 0.024 * Math.sin(i * 9), 1)
      tuft.updateMatrix()
      ties.setMatrixAt(i, tuft.matrix)
      ties.setColorAt(i, new T.Color([0xc4ac80, 0x899051, 0x434f30, 0xb6ba8e][i % 4]))
    }
    arm.add(ties)
  }
  cylinder(arm, glove, 0, 0.025, 0, 0.07, 0.036, 'y')
  for (const y of [0.008, 0.043]) cylinder(arm, patch, 0, y, 0, 0.071, 0.0035, 'y')
  box(arm, patch, 0, 0.024, 0.067, 0.066, 0.026, 0.008)
  pad(glove, -0.071, -0.084, 0.066, 0.062, 0.063, 0.052, -0.69, 0.69)
  pad(glove, -0.024, -0.031, 0, 0.055, 0.048, 0.084)
  pad(patch, -0.049, -0.024, 0.014, 0.031, 0.028, 0.064)
  pad(glove, -0.057, 0.001, 0.005, 0.017, 0.021, 0.066, -0.085, 0.46)
  pad(patch, -0.06, 0.02, -0.034, 0.018, 0.02, 0.039, -0.08, 0.32)
  for (let i = 0; i < 4; i++) {
    const z = -0.054 + 0.03 * i
    pad(glove, 0.035, -0.022, z, 0.026, 0.029, 0.019)
    pad(patch, 0.052, 0.002, z, 0.015, 0.028, 0.017)
  }

  // Recessed receiver fasteners and split scope rings.
  const socket = new T.CylinderGeometry(0.0037, 0.0037, 0.002, 6)
  for (const z of [-0.476, -0.149, 0.053, 0.183]) {
    cylinder(root, rubber, -0.04, -0.092, z, 0.012, 0.003, 'x')
    cylinder(root, steel, -0.042, -0.092, z, 0.009, 0.003, 'x')
    add(root, socket, rubber, -0.043, -0.092, z).rotation.z = Math.PI / 2
  }
  for (const z of [-0.236, -0.07]) {
    for (const side of [-1, 1]) {
      const depth = z + side * 0.021
      cylinder(root, black, 0, 0.016, depth, 0.047, 0.004)
      box(root, rubber, -0.046, 0.012, depth - side * 0.02, 0.022, 0.003, 0.047)
    }
  }
  const can = cylinder(root, black, 0, -0.063, -1.2, 0.042, 0.232)
  can.visible = s.kit.suppressor
  if (s.kit.suppressor)
    for (let i = 0; i < 7; i++) cylinder(root, rubber, 0, -0.063, -1.23 + i * 0.014, 0.043, 0.005)
  const tag = canvas(440, 80)
  tag.font = 'bold 33px monospace'
  tag.fillStyle = '#bdbcae'
  tag.fillText('MR–7    ALPINE', 13, 32)
  tag.font = '21px monospace'
  tag.fillText('VALDEN  ·  04  2261  08', 13, 62)
  add(
    root,
    new T.PlaneGeometry(0.163, 0.025),
    new T.MeshBasicMaterial({ map: texture(tag), transparent: true }),
    -0.041,
    -0.089,
    -0.04,
  ).rotation.y = -Math.PI / 2
  for (const a of ['x', 'y']) {
    const isX = a === 'x',
      knob = (m, r, len, pos) =>
        cylinder(root, m, isX ? pos : 0, 0.016 + (isX ? 0 : pos), -0.158, r, len, a)
    knob(steel, 0.038, 0.046, 0.043)
    knob(black, 0.039, 0.008, 0.061)
    knob(edge, 0.038, 0.002, 0.065)
    knob(rubber, 0.0385, 0.003, 0.079)
    knobs.push(knob(dialMat, 0.035, 0.017, 0.071))
    knob(black, 0.038, 0.02, 0.089)
    ribs(root, steel, isX ? 0.089 : 0, 0.016 + (isX ? 0 : 0.089), -0.158, 0.037, 0.018, a, 44)
    knob(edge, 0.031, 0.003, 0.1)
    knob(black, 0.029, 0.003, 0.102)
    knob(steel, 0.008, 0.002, 0.104)
    knob(rubber, 0.005, 0.002, 0.105)
  }
  const rest = new T.Group(),
    legs = []
  root.add(rest)
  const tripod = s.kit.support === 'tripod'
  if (s.kit.support !== 'none') {
    rest.position.set(0, -0.112, tripod ? -0.47 : -0.674)
    rest.rotation.x = tripod ? 0 : 1.55
    cylinder(rest, black, 0, 0, 0, 0.029, 0.112, 'x')
    for (const j of tripod ? [-1, 0, 1] : [-1, 1]) {
      const leg = new T.Group()
      rest.add(leg)
      legs.push({ leg, j })
      leg.rotation.set(j === 0 ? 0.66 : -0.18, 0, j * 0.52)
      leg.position.set(j * 0.042, 0, 0)
      cylinder(leg, steel, 0, -0.095, 0, 0.016, 0.19, 'y')
      cylinder(leg, black, 0, -0.195, 0, 0.019, 0.039, 'y')
      cylinder(leg, edge, 0, -0.279, 0, 0.011, 0.15, 'y')
      cylinder(leg, rubber, 0, -0.35, 0, 0.025, 0.032, 'y')
      for (let k = 0; k < 5; k++) cylinder(leg, rubber, 0, -0.053 - k * 0.011, 0, 0.018, 0.005, 'y')
    }
  }
  const bolt = new T.Group()
  root.add(bolt)
  cylinder(bolt, edge, 0.038, -0.067, 0.06, 0.016, 0.127)
  cylinder(bolt, steel, 0.08, -0.061, 0.074, 0.009, 0.095, 'x')
  cylinder(bolt, black, 0.139, -0.061, 0.074, 0.021, 0.051, 'x')
  ribs(bolt, steel, 0.142, -0.061, 0.074, 0.02, 0.032, 'x', 20)
  // Stock with taped reference card rotates toward the eye for inspection.
  const cheek = new T.Group()
  scene.add(cheek)
  box(cheek, stock, 0, 0, 0, 0.58, 0.34, 0.182, 0.052)
  box(cheek, olive, -0.02, 0.13, 0, 0.526, 0.088, 0.202, 0.024)
  box(cheek, rubber, 0.288, 0, 0, 0.05, 0.375, 0.174, 0.02)
  for (const sign of [-1, 1]) box(cheek, black, sign * 0.224, 0, 0.015, 0.03, 0.32, 0.178)
  const paper = canvas(780, 530),
    label = texture(paper)
  add(cheek, new T.PlaneGeometry(0.408, 0.274), new T.MeshBasicMaterial({ map: label }), 0, 0, 0.111)
  const tape = new T.MeshStandardMaterial({ color: 0x918968, transparent: true, opacity: 0.82, map: grain })
  for (const j of [-1, 1])
    box(cheek, tape, 0.116 * j, 0.135 * j, 0.114, 0.148, 0.031, 0.002).rotation.z = j * 0.091
  const meter = new T.Group()
  scene.add(meter)
  box(meter, rubber, 0, -0.051, 0, 0.246, 0.54, 0.109, 0.036)
  box(meter, olive, 0, 0, 0.026, 0.23, 0.426, 0.087, 0.03)
  box(meter, black, 0, 0.005, 0.067, 0.2, 0.253, 0.02, 0.014)
  const lcd = canvas(440, 514),
    lcdMap = texture(lcd)
  add(meter, new T.PlaneGeometry(0.182, 0.216), new T.MeshBasicMaterial({ map: lcdMap }), 0, 0.005, 0.079)
  cylinder(meter, black, 0, 0.166, 0.067, 0.042, 0.015)
  const spinner = new T.Group()
  meter.add(spinner)
  spinner.position.set(0, 0.166, 0.08)
  for (let i = 0; i < 4; i++)
    box(spinner, steel, 0, 0, 0, 0.007, 0.074, 0.008).rotation.z = (i * Math.PI) / 4
  for (const x of [-0.097, 0.097])
    for (const y of [-0.19, 0.19]) {
      cylinder(meter, steel, x, y, 0.072, 0.007, 0.005)
      box(meter, rubber, x, y, 0.075, 0.008, 0.002, 0.001, 0.0004).rotation.z = 0.78
    }
  for (let i = -1; i <= 1; i++) cylinder(meter, i ? steel : stock, i * 0.058, -0.16, 0.069, 0.021, 0.018)
  const screenLabel = canvas(440, 68)
  screenLabel.font = 'bold 40px monospace'
  screenLabel.fillStyle = '#efe8d9'
  screenLabel.fillText('NORTH  /  WX–4', 45, 50)
  add(
    meter,
    new T.PlaneGeometry(0.174, 0.028),
    new T.MeshBasicMaterial({ map: texture(screenLabel), transparent: true }),
    0,
    -0.238,
    0.058,
  )
  let last = '',
    update = -1
  return {
    scene,
    draw(renderer, w, h) {
      if (optic(s.tool) || s.tool === 'drone' || s.tool === 'map') return
      cam.aspect = w / h
      cam.updateProjectionMatrix()
      const rise = s.transition ** 3
      const deployed = s.player.support === s.kit.support
      rest.visible = !tripod || deployed
      rest.rotation.x += ((deployed ? 0 : 1.55) - rest.rotation.x) * 0.23
      if (!tripod)
        for (const { leg, j } of legs) {
          leg.rotation.z = j * 0.52 * Math.cos(rest.rotation.x)
          leg.rotation.x = -0.16 * Math.cos(rest.rotation.x)
        }
      const wave =
        Math.cos(s.breath) * 0.005 + Math.sin(s.player.gait) * s.player.speed * 0.004 - rise * 0.33
      sun.intensity = 0.98 + s.weather.sun * 2.18
      scene.environmentIntensity = 0.58 + s.weather.sun * 0.47
      root.visible = s.tool !== 'card'
      zoomRing.rotation.y = -Math.PI / 2 - (s.zoom - 4) * 0.06 * tau
      if (dialUnit !== s.unit) {
        dialMat.map.dispose()
        dialMat.map = ticks(false, s.unit)
        dialUnit = s.unit
      }
      knobs[1].rotation.y = (-s.up * tau) / 100
      knobs[0].rotation.y = (-s.right * tau) / 100
      root.position.set(
        0.212 + Math.sin(s.breath * 0.6) * 0.004,
        -0.26 + wave - (s.tool === 'meter' ? 0.12 : 0),
        -0.724,
      )
      root.rotation.set(
        0.061 + s.recoil * 0.12 - rise * 0.08,
        0.409 - Math.sin(s.ax) * 0.047,
        -0.086 + s.cant + rise * 0.055,
        'YXZ',
      )
      bolt.position.z = Math.sin((clamp(s.bolt - 0.12, 0, 0.88) * Math.PI) / 0.88) * 0.14
      bolt.rotation.z = bolt.position.z * 2.6
      cheek.visible = s.tool === 'card'
      if (cheek.visible) {
        if (last !== s.unit) {
          drawCard(paper, s)
          last = s.unit
          label.needsUpdate = true
        }
        cheek.position.set(0.01, wave, -Math.max(0.75, 0.81 / cam.aspect))
        cheek.rotation.set(0.099, -0.17, -0.065 - rise * 0.27)
      }
      meter.visible = s.tool === 'meter'
      if (meter.visible) {
        if (Math.abs(s.t - update) > 0.09) {
          drawMeter(lcd, s)
          lcdMap.needsUpdate = true
          update = s.t
        }
        meter.position.set(-Math.min(0.195, Math.max(0, cam.aspect * 0.255 - 0.14)), 0.009 + wave, -0.688)
        meter.rotation.set(-0.105, 0.16, 0.052 + rise * 0.2)
        spinner.rotation.z += s.weather.winds[0] * 0.12
      }
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(scene, cam)
    },
  }
}
