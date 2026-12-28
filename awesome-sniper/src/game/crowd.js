import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp, mix } from './sim'
import { tailoring } from './tailoring'

const vec = (...a) => new T.Vector3(...a)
const up = vec(0, 1, 0)
const tint = (c, n) => new T.Color(c).multiplyScalar(n)
const halfPi = Math.PI / 2
const black = 0x191b1d,
  brass = 0xb09363,
  red = 0xc9211b

// Solve the joint on the circle where two limb lengths meet. A pole
// determines which way the knee or elbow points throughout a gesture.
function joint(from, to, pole, a, b) {
  const line = to.clone().sub(from),
    d = Math.max(0.001, line.length())
  line.divideScalar(d)
  const along = clamp((d * d + a * a - b * b) / (2 * d), -a, a)
  const height = Math.sqrt(Math.max(0, a * a - along * along))
  pole.addScaledVector(line, -line.dot(pole)).normalize()
  return from.clone().addScaledVector(line, along).addScaledVector(pole, height)
}
function timetable() {
  const el = document.createElement('canvas')
  el.width = 384
  el.height = 256
  const c = el.getContext('2d')
  c.fillStyle = '#e7e5cb'
  c.fillRect(0, 0, 384, 256)
  c.fillStyle = '#264454'
  c.fillRect(0, 0, 384, 40)
  c.fillStyle = 'white'
  c.font = 'bold 25px sans-serif'
  c.fillText('VALDEN   /   BAHN', 14, 28)
  for (let i = 0; i < 6; i++) {
    c.strokeStyle = ['#20876c', '#c54025', '#3b749a'][i % 3]
    c.lineWidth = 6
    c.beginPath()
    for (let j = 0; j < 10; j++) c.lineTo(j * 43, 80 + 22 * i + 29 * Math.sin(i + j * 0.9))
    c.stroke()
  }
  for (let i = 0; i < 3; i++) {
    c.fillStyle = i % 2 ? '#876e4421' : '#fff4'
    c.fillRect(128 * i, 0, 128, 256)
  }
  const map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  return map
}
export function crowd(makeBatch, s, shadow, atlas, tailor) {
  const batches = []
  function batch(...args) {
    const b = makeBatch(...args)
    batches.push(b)
    return b
  }
  const parts = tailoring(batch, atlas, tailor)
  const box = batch(new RoundedBoxGeometry(1, 1, 1, 1, 0.1), 880)
  const ball = batch(new T.SphereGeometry(0.5, 10, 8), 500)
  const tube = batch(new T.CylinderGeometry(0.5, 0.5, 1, 14), 285)
  const paperMaterial = new T.MeshStandardMaterial({ map: timetable(), roughness: 1 })
  const sheets = [0, 1].map((i) => {
    const page = new T.BoxGeometry()
    const uv = page.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setX(k, (uv.getX(k) + i) * 0.5)
    return batch(page, 16, paperMaterial)
  })
  const tmp = new T.Object3D()
  function at(parent, x, y, z, rx = 0, ry = 0, rz = 0, scale = 1) {
    tmp.position.set(x, y, z)
    tmp.rotation.set(rx, ry, rz, 'YXZ')
    tmp.scale.setScalar(scale)
    tmp.updateMatrix()
    const m = tmp.matrix.clone()
    return parent ? m.premultiply(parent) : m
  }
  function put(parent, part, c, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    tmp.position.set(x, y, z)
    tmp.rotation.set(rx, ry, rz, 'YXZ')
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    part.place(c, tmp.matrix.premultiply(parent))
  }
  function span(parent, part, c, start, end, length, width = 1, depth = width) {
    const delta = end.clone().sub(start),
      h = delta.length()
    tmp.position.copy(start)
    tmp.quaternion.setFromUnitVectors(up, delta.normalize())
    tmp.scale.set(width, h / length, depth)
    tmp.updateMatrix()
    part.place(c, tmp.matrix.premultiply(parent))
  }
  function actor(a) {
    if (a.active === false || Math.abs(a.x) > (a.flanker ? 36 : 26)) return
    const base = a.base || 0
    const phase = s.t + a.phase,
      t = s.t + a.id * 1.7,
      id = a.identifier?.key,
      action = a.action?.key
    const speed = clamp(Math.abs(a.speed) * 1.35, 0, 1),
      k = a.stride
    const fall = a.fall,
      drop = fall * fall,
      buckle = Math.sin(fall * Math.PI),
      sign = a.hitSide || 1
    const signal = a.signal * Math.max(0, 1 - 3 * fall),
      sway = Math.sin(0.79 * t)
    const time = phase % 9
    const wave = Math.sin(time * 5.24)
    const scan = signal * Math.sin(time * 1.81)
    const exchange = a.exchange || (['give', 'take'].includes(action) ? action : null)
    const turn = exchange ? signal * (a.partner == null ? 1 : -1) : 0
    const rest = ((a.id % 3) - 1) * 0.12 * (1 - speed)
    const yaw =
      a.dir +
      rest * (1 - Math.abs(turn)) +
      turn * 0.21 +
      0.15 * sway * (1 - signal) +
      (action === 'glass' ? 0.19 * scan : 0) +
      a.pose * Math.sin(t * 3) * 0.26 +
      buckle * 0.43 * sign
    const root = at(
      null,
      a.x - 0.54 * drop * sign,
      base + 0.2 * drop,
      -a.d,
      0,
      yaw,
      sign * drop * 1.55,
      a.height / 1.8,
    )
    const weight = (0.022 * sway + rest * 0.14) * (1 - speed),
      bounce = -0.039 * Math.cos(k) ** 2 * speed - 0.265 * buckle
    const breathe = 0.004 * Math.sin(t * 2.2)
    const lean = a.evade * 0.28 + 0.048 * speed + 0.25 * buckle + 0.035 * signal + 0.015 * sway
    const torso = at(
      root,
      weight - sign * buckle * 0.08,
      bounce + breathe + 0.93,
      -buckle * 0.18,
      lean,
      -0.095 * speed * Math.sin(k),
      0.024 * sway,
    )
    torso.multiply(new T.Matrix4().makeTranslation(0, -0.93, 0))
    const build = a.face === 2 ? 0.91 : a.face === 0 ? 1.04 : 0.99
    const pants = a.uniform ? 0x383a2a : [0x323943, 0x353837, 0x425060, 0x615747, 0x313336][a.id % 5]
    const coat =
      id === 'shell'
        ? 0x1c61a8
        : id === 'bands'
          ? 0x2b383b
          : id === 'scarf' || id === 'phones'
            ? a.id % 2
              ? 0x475566
              : 0x484635
            : a.coat
    const skin = [0xba8d70, 0xc29377, 0x98674a, 0xd8ab8f][a.id % 4]
    const hat = id === 'beret' || id === 'cap' || a.hat
    const coatTint = tint(coat, [5.7, 5.2, 4.8, 5.8, 6.2, 5.5][a.cut])
    const scarf = id === 'scarf'
    const sip = signal * clamp(0.51 + 0.69 * Math.cos((time - 1.61) * 2.42), 0, 1)
    const look =
      action === 'watch' || action === 'map'
        ? 0.49
        : action === 'sip'
          ? -0.2 * sip
          : action === 'radio'
            ? 0.1
            : 0
    const head = at(
      torso,
      0,
      1.547,
      0.029,
      0.035 +
        Math.abs(turn) * (0.12 + 0.11 * Math.cos(time * 4)) +
        look * signal +
        0.057 * Math.cos(t * 1.5) * (1 - signal),
      (0.34 * Math.sin(t * 0.8) + 0.17 * Math.cos(t * 1.5)) * (1 - signal) +
        a.pose * 0.24 +
        turn * 0.73 +
        (action === 'map' ? 0.21 : action === 'wave' ? 0.14 : 0) * scan,
      action === 'radio' ? -0.16 * signal : 0.025 * sway,
    )
    shadow.draw(
      0x181714,
      a.x - 0.39 * sign * drop,
      base + 0.024,
      -a.d,
      1.16 + 1.2 * drop,
      2.47,
      0.1,
      -halfPi,
    )
    shadow.draw(0x251c19, a.x + 0.28, base + 0.02, -a.d + 0.51, 1.08, 3.54, 0.1, -halfPi, 0.4)
    put(torso, ball, pants, 0, 0.895, 0, 0.36, 0.29, 0.252)
    for (const j of [-1, 1]) {
      const swing = Math.sin(k) * j * speed,
        forward = Math.max(0, Math.cos(k) * j) * speed
      const lift = forward * (0.092 + 0.14 * a.evade) + 0.102 * buckle
      const z = swing * (0.279 + 0.13 * a.evade) + j * (0.052 + buckle * 0.25)
      const hip = vec(j * 0.094 + weight, 0.94 + bounce, 0)
      const ankle = vec(j * (0.099 + (0.025 + rest * 0.13) * (1 - speed) + 0.085 * drop), 0.112 + lift, z)
      const knee = joint(hip, ankle, vec(j * 0.14, 0, 1), 0.431, 0.428)
      span(root, parts.thigh, tint(pants, 7.1), knee, hip, 0.432, build * 0.912, a.cut === 3 ? 0.84 : 0.93)
      span(root, parts.shin, tint(pants, 6.9), ankle, knee, 0.432, build)
      if (!a.dead)
        shadow.draw(
          0x100d0c,
          a.x + ankle.x * Math.cos(yaw) + z * Math.sin(yaw),
          base + 0.029,
          -a.d + z * Math.cos(yaw) - ankle.x * Math.sin(yaw),
          0.46,
          1.18,
          0.1,
          -halfPi,
          yaw,
        )
      const foot = at(root, ankle.x, lift + 0.005, z, forward * 0.44, 0.119 * j)
      put(foot, parts.boot, tint(a.id % 2 ? 0x452e23 : 0x252422, 5))
      put(foot, ball, 0x181916, 0, 0.024, 0.059, 0.134, 0.055, 0.304)
      for (let l = 0; l < 3; l++)
        put(
          foot,
          box,
          0x4d4537,
          0,
          0.094 + 0.01 * l,
          0.117 - 0.018 * l,
          0.075,
          0.007,
          0.007,
          0,
          l % 2 ? 0.22 : -0.22,
        )
    }
    put(torso, parts.coats[a.cut], coatTint, 0, 0, 0, build, 1, build)
    if ([1, 2].includes(a.cut)) {
      const piping = tint(coat, 0.34)
      const seam = [
        vec(0, 0.867, 0.156),
        vec(0, 0.989, 0.148),
        vec(0, 1.145, 0.141),
        vec(0, 1.319, 0.153),
        vec(0, 1.421, 0.135),
        vec(0, 1.502, 0.093),
      ]
      for (const point of seam) point.z *= build * (a.cut === 2 ? 1.089 : 1)
      for (let n = 1; n < seam.length; n++)
        span(torso, parts.knit, tint(piping, 5), seam[n - 1], seam[n], 1, 0.005)
      put(torso, box, 0x998675, 0.008, 1.39, 0.145 * build, 0.012, 0.045, 0.011, 0, 0, 0.27)
    }
    put(torso, tube, tint(skin, 0.58), 0, 1.521, 0, 0.128, 0.15, 0.131, -0.13)
    put(torso, parts.knit, tint(scarf ? red : coat, 4.7), 0, 1.454, 0, 0.113, 0.075, 0.118, 0.133)
    if ([1, 2].includes(a.cut))
      put(torso, parts.cloth, tint(coat, 4), 0, 1.446, -0.109, 0.298, 0.157, 0.157, -0.32)
    put(
      head,
      parts.head[a.face],
      tint([0xf8f1ee, 0xfff9fa, 0xc8a187, 0xfff9ef][a.id % 4], 1.51),
      0,
      0,
      0,
      1.02,
      1,
      1,
    )
    const hair = [0x513b29, 0x211e1e, 0x785641, 0x9a9285, 0x342422][a.id % 5]
    if (!hat)
      put(
        head,
        parts.hair,
        tint(hair, 4.5),
        0,
        0,
        0,
        1,
        1 + 0.012 * (a.id % 3),
        1,
        0,
        0,
        0.031 * ((a.id % 3) - 1),
      )
    else put(head, ball, hair, 0, 0.125, -0.056, 0.152, 0.176, 0.139)
    for (const j of [-1, 1]) put(head, ball, skin, 0.073 * j, 0.096, -0.009, 0.029, 0.063, 0.04, -0.21)
    if (a.face === 2 && id !== 'phones') {
      put(head, parts.cloth, tint(hair, 5), 0, 0.055, -0.081, 0.166, 0.217, 0.099, 0.14)
      for (const j of [-1, 1])
        put(head, parts.lock, tint(hair, 5.9), j * 0.074, -0.022, 0.003, 1, 1, 1, -0.038, 0, j * 0.019)
    }
    if (id === 'beret') {
      put(head, parts.cap, tint(0xbd1718, 5.1), -0.023, 0.148, -0.002, 1.38, 0.82, 1.23, -0.08, 0, 0.24)
      put(head, parts.knit, tint(black, 4), 0, 0.132, 0, 0.093, 0.023, 0.115, -0.14)
      put(head, ball, brass, 0.043, 0.177, 0.098, 0.033, 0.043, 0.01)
    } else if (a.guard) {
      // Padded helmet shell, edge binding, front bracket and cheek straps.
      put(head, parts.cap, tint(0x636449, 5.4), 0, 0.137, -0.014, 1.285, 1.22, 1.31, -0.094)
      put(head, parts.knit, tint(0x24251e, 5.7), 0, 0.137, -0.012, 0.114, 0.026, 0.144, -0.094)
      put(head, box, 0x272920, 0, 0.188, 0.112, 0.048, 0.061, 0.019, -0.21)
      put(head, box, 0x595847, 0, 0.192, 0.124, 0.035, 0.034, 0.009, -0.21)
      for (const j of [-1, 1]) {
        put(
          head,
          parts.canvas,
          tint(0x515541, 4.6),
          j * 0.091,
          0.101,
          -0.014,
          0.041,
          0.085,
          0.077,
          0,
          0.075 * j,
        )
        span(
          head,
          parts.knit,
          tint(0x30362a, 4.7),
          vec(j * 0.084, 0.123, 0.036),
          vec(j * 0.039, -0.003, 0.061),
          1,
          0.008,
        )
      }
      put(head, ball, 0x343627, 0, -0.006, 0.058, 0.089, 0.019, 0.024)
    } else if (hat) {
      const cap = id === 'cap' ? 0xfff1cd : a.id % 2 ? 0x48403a : 0x2e3337
      put(head, parts.cap, tint(cap, 5.1), 0, 0.15, -0.003, 1.04, 1.08, 1.06, -0.14)
      put(head, parts.knit, tint(cap, 5.4), 0, 0.137, -0.004, 0.093, 0.052, 0.113, -0.17)
      put(head, box, 0x7f5741, 0.037, 0.15, 0.097, 0.031, 0.023, 0.006, 0, 0.42)
    }
    if (a.uniform) {
      put(torso, box, 0x333224, 0, 1.013, 0, 0.409, 0.075, 0.328)
      put(torso, box, 0x807460, 0, 1.013, 0.168, 0.076, 0.046, 0.016)
      for (const j of [-1, 1]) {
        put(
          torso,
          parts.cloth,
          tint(0x373e29, 5),
          j * 0.125,
          1.262,
          0.132,
          0.055,
          0.382,
          0.063,
          0.019,
          0,
          -j * 0.15,
        )
        put(torso, box, 0x22241f, j * 0.124, 1.276, 0.168, 0.068, 0.037, 0.019)
        put(
          torso,
          parts.canvas,
          tint(0x50523b, 5),
          j * 0.185,
          0.983,
          0.103,
          0.096,
          0.143,
          0.095,
          0.09,
          j * 0.42,
        )
        put(torso, box, 0x2f3126, j * 0.122, 1.465, 0.009, 0.119, 0.024, 0.127, 0, 0, -j * 0.22)
      }
      if (!a.guard) put(torso, box, 0x26291c, -0.063, 1.348, 0.16, 0.118, 0.036, 0.021)
    }
    if (a.guard) {
      put(torso, parts.cloth, tint(0x242d34, 5), 0, 1.211, 0.057, 0.371, 0.392, 0.214)
      for (let i = -1; i <= 1; i++)
        put(torso, parts.canvas, tint(0x242d34, 4.3), i * 0.109, 1.12, 0.177, 0.098, 0.141, 0.067)
      put(torso, box, 0xb2aa8e, -0.088, 1.333, 0.165, 0.093, 0.029, 0.009)
    }
    if (a.guard && a.partner == null) {
      const sling = at(torso, 0.012, 1.161, 0.236, 0, 0.07, 0.81 - 0.63 * a.pose)
      put(sling, box, black, 0, 0, 0, 0.341, 0.094, 0.065)
      put(sling, box, 0x32362e, 0.219, 0, 0, 0.157, 0.081, 0.063)
      put(sling, box, black, -0.308, 0.012, 0, 0.29, 0.028, 0.03)
      put(sling, box, black, -0.432, 0.012, 0, 0.085, 0.042, 0.044)
      put(sling, box, black, -0.075, -0.092, 0, 0.071, 0.148, 0.038, 0, 0, -0.14)
      put(sling, box, black, 0.345, 0, 0, 0.106, 0.12, 0.046)
      put(sling, box, black, 0.028, 0.064, 0, 0.101, 0.048, 0.037)
      for (let i = 0; i < 6; i++) put(sling, box, 0x43453b, -0.15 + i * 0.023, 0, 0.032, 0.01, 0.077, 0.01)
    }
    if (id === 'phones') {
      for (const j of [-1, 1]) {
        put(head, box, black, j * 0.082, 0.161, -0.005, 0.018, 0.139, 0.041, -0.08, 0, j * 0.14)
        put(head, tube, black, j * 0.086, 0.101, 0, 0.102, 0.044, 0.09, 0, 0, halfPi)
        put(head, tube, red, j * 0.108, 0.101, 0, 0.095, 0.035, 0.083, 0, 0, halfPi)
        put(head, tube, 0xdc7c58, j * 0.126, 0.101, 0, 0.053, 0.006, 0.053, 0, 0, halfPi)
      }
      put(head, ball, 0xd32e21, 0, 0.248, -0.005, 0.159, 0.029, 0.04)
    }
    if (scarf) {
      put(torso, parts.knit, tint(0xdb2422, 5.1), 0, 1.423, 0.022, 0.141, 0.108, 0.134, 0.18)
      put(torso, parts.cloth, tint(red, 6), -0.069, 1.26, 0.143, 0.104, 0.43, 0.049, -0.066, 0, -0.083)
      put(torso, parts.cloth, tint(0x961315, 6), -0.016, 1.333, 0.155, 0.082, 0.276, 0.038, 0.044, 0, -0.23)
    }
    if (id === 'bag') {
      const bag = at(torso, -0.155, 0.94, 0.189, 0, -0.19, -0.065 + speed * 0.085 * Math.cos(k))
      put(torso, box, 0x32291d, 0.021, 1.232, 0.153, 0.043, 0.602, 0.021, 0.084, 0, -0.541)
      put(bag, parts.canvas, tint(0xffa326, 6.8), 0, 0, 0, 0.339, 0.276, 0.119)
      for (const j of [-1, 1]) {
        put(bag, box, 0x4d3422, 0.081 * j, -0.037, 0.061, 0.026, 0.147, 0.009)
        put(bag, box, brass, 0.081 * j, -0.012, 0.066, 0.041, 0.032, 0.009)
      }
    }
    if (id === 'vest') put(torso, parts.vest, 0xffffff, 0, 0, 0, build * 1.05, 1, build * 1.07)

    // Work in chest space. Both arms reach for the same moving prop.
    const mapY = mix(0.957, 1.286, signal) + 0.009 * scan,
      mapZ = 0.232 + 0.104 * signal
    const fold = mix(1.46, 0.224, signal)
    const opticY = mix(1.154, 1.668, signal),
      opticZ = 0.228 + 0.107 * Math.sin(signal * Math.PI)
    const spread = 0.213 * Math.cos(fold)
    if (action === 'map') {
      const paper = at(torso, 0.008 * scan, mapY, mapZ, -0.43 * signal, 0, 0.043 * Math.sin(t))
      for (const j of [-1, 1])
        put(
          paper,
          sheets[j === 1 ? 1 : 0],
          j === 1 ? 0xf1eadc : 0xd9d9c9,
          j * spread * 0.5,
          0,
          0,
          0.214,
          0.259,
          0.004,
          0,
          -j * fold,
        )
    }
    if (action === 'glass' && fall < 0.35) {
      const optics = at(torso, 0, opticY, opticZ, 1.3 * (1 - signal))
      for (const j of [-1, 1]) {
        const low = vec(j * 0.078, opticY, opticZ)
        const high = vec(j * 0.091, 1.491, 0.093)
        const slack = vec(j * 0.102, 1.194 + signal * 0.11, 0.193 + signal * 0.125)
        span(torso, parts.knit, tint(black, 4), low, slack, 1, 0.007)
        span(torso, parts.knit, tint(black, 4), slack, high, 1, 0.007)
      }
      for (const j of [-1, 1]) {
        put(optics, tube, black, 0.053 * j, 0, 0, 0.086, 0.151, 0.092, halfPi)
        put(optics, tube, 0x424337, 0.053 * j, 0, 0.036, 0.096, 0.058, 0.096, halfPi)
        put(optics, tube, 0x0c161f, 0.053 * j, 0, 0.076, 0.074, 0.009, 0.074, halfPi)
        put(optics, ball, 0x90aac1, 0.053 * j - 0.014, 0.018, 0.08, 0.031, 0.013, 0.011, 0, 0, 0.5)
      }
      put(optics, box, black, 0, 0, 0, 0.153, 0.051, 0.091)
    }
    for (const j of [-1, 1]) {
      const shoulder = vec(0.191 * build * j, 1.399 + 0.008 * j * sway, 0)
      const swing = -Math.sin(k) * j * speed
      const wrist = vec(
        j * (0.248 + 0.014 * sway),
        0.853 + 0.087 * speed + 0.148 * a.evade,
        0.076 + 0.215 * swing + 0.091 * a.evade + 0.029 * j * sway,
      )
      const active =
        action === 'watch' || action === 'map' || action === 'glass' || j === (a.partner == null ? 1 : -1)
      const raise = active ? signal : 0
      const waving = action === 'wave' && active
      const side = action === 'radio' && active
      const drinking = action === 'sip' && active
      let reach
      if (waving) reach = vec(0.34 + 0.109 * wave, 1.847 + 0.024 * Math.cos(time * 10), 0.197)
      if (side) reach = vec(0.144, 1.549 + 0.009 * scan, 0.071)
      if (drinking) reach = vec(0.077, 1.334 + 0.165 * sip, 0.258 - 0.073 * sip)
      if (action === 'glass') wrist.set(0.106 * j, opticY - 0.058, opticZ - 0.018)
      if (action === 'map')
        wrist.set(j * (spread + 0.022) + 0.008 * scan, mapY - 0.052, mapZ - 0.031 + 0.095 * Math.sin(fold))
      if (action === 'watch')
        reach =
          j === -1
            ? vec(0.026, 1.253, 0.331)
            : vec(0.095 + 0.021 * wave, 1.326 + 0.022 * Math.sin(time * 6), 0.316)
      if (exchange && active) {
        const handoff = clamp(1.8 - Math.abs(time - 2.95) * 1.54, 0, 1)
        reach = vec(j * mix(0.095, 0.369, handoff), 1.254, 0.296)
        const gives = (exchange === 'give') === (a.partner == null)
        if (time < 2.95 === gives && signal > 0.05) {
          const file = at(
            torso,
            mix(wrist.x, reach.x, signal),
            mix(wrist.y, reach.y, signal) + 0.061,
            mix(wrist.z, reach.z, signal) + 0.049,
            0,
            0,
            j * (1 - handoff) * 0.22,
          )
          put(file, box, 0xeee2b7, 0, 0, 0, 0.261, 0.185, 0.024)
          put(file, box, 0x8b1614, 0, 0, 0.014, 0.044, 0.184, 0.005)
          put(file, box, 0x51412d, 0.073, 0.046, 0.014, 0.069, 0.023, 0.004)
        }
      }
      if (reach) wrist.lerp(reach, raise)
      if (a.guard && a.partner == null) {
        const grip = vec(j * 0.124, 1.154 + j * 0.12, 0.25)
        grip.y -= j * 0.084 * a.pose
        wrist.lerp(grip, 0.86)
      }
      wrist.y += buckle * 0.14
      wrist.z += (reach ? 0.128 * Math.sin(raise * Math.PI) : 0) + 0.168 * buckle
      const elbow = joint(
        shoulder,
        wrist,
        vec(j * (0.17 + 0.52 * raise), -0.94 * raise, -1 + 1.28 * raise),
        0.316,
        0.269,
      )
      const scale = (a.cut === 2 ? 0.99 : 0.919) * build
      const sleeveTint = tint(coat, 5.16)
      span(torso, parts.upper, sleeveTint, elbow, shoulder, 0.321, scale)
      span(torso, parts.lower, sleeveTint, wrist, elbow, 0.281, scale)
      const edge = wrist.clone().lerp(elbow, 0.117)
      span(torso, parts.knit, tint(coat, 4.1), wrist, edge, 1, 0.057 * scale)
      if (id === 'arm' && j === 1)
        span(
          torso,
          parts.knit,
          tint(0xffa913, 6),
          elbow.clone().lerp(shoulder, 0.33),
          elbow.clone().lerp(shoulder, 0.69),
          1,
          0.089 * scale,
        )
      if (id === 'bands') {
        for (const f of [0.28, 0.53]) {
          const low = elbow.clone().lerp(shoulder, f),
            high = elbow.clone().lerp(shoulder, f + 0.138)
          span(torso, parts.knit, tint(0xfff1cd, 5.9), low, high, 1, 0.086 * scale)
        }
      }
      if (action === 'watch' && j === -1) {
        span(torso, parts.knit, tint(black, 5), wrist, wrist.clone().lerp(elbow, 0.14), 1, 0.062)
        put(
          torso,
          tube,
          0xcbbd9b,
          wrist.x - 0.013,
          wrist.y + 0.039,
          wrist.z + 0.018,
          0.069,
          0.023,
          0.069,
          0.42,
        )
        put(
          torso,
          tube,
          black,
          wrist.x - 0.013,
          wrist.y + 0.046,
          wrist.z + 0.022,
          0.054,
          0.023,
          0.054,
          0.42,
        )
      }
      // Curl the fingers round a handle, or spread the open hand as it waves.
      const open = waving ? raise : 0
      const grip = drinking || side || action === 'glass'
      const palm = at(
        torso,
        wrist.x,
        wrist.y,
        wrist.z,
        action === 'glass'
          ? 0.41
          : action === 'map'
            ? 0.67
            : mix(2.963, grip ? 0.17 : waving ? 0.023 : 0.59, Math.max(raise, a.pose * (j === -1))),
        j * (1 - open) * 0.57,
        action === 'glass'
          ? j * 0.44
          : action === 'map'
            ? j * 1.01
            : mix(j * 0.103, waving ? -wave * 0.49 : action === 'watch' ? j * 1.53 : j * 0.33, raise),
      )
      put(palm, ball, skin, 0, 0.041, 0, 0.083, 0.112, 0.055)
      for (let f = 0; f < 4; f++) {
        const x = (f - 1.5) * 0.018
        put(
          palm,
          ball,
          skin,
          x * (1 + 0.49 * open),
          0.093 + open * 0.017 - (f === 3 ? 0.011 : 0),
          0.014 * (1 - open),
          0.021,
          0.071 + 0.028 * open,
          0.023,
          0.51 * (1 - open),
          0,
          -x * 9 * open,
        )
      }
      put(palm, ball, skin, -j * 0.039, 0.049, 0.017, 0.033, 0.075, 0.034, 0.41, 0, j * 0.42)
      if (side) {
        const radio = at(
          torso,
          wrist.x - 0.024,
          wrist.y + 0.061,
          wrist.z + 0.022,
          -0.31 * raise,
          0,
          0.16 * raise,
        )
        put(radio, box, black, 0, 0, 0, 0.054, 0.173, 0.075)
        put(radio, tube, black, 0.015, 0.147, -0.022, 0.012, 0.14, 0.012)
        put(radio, box, 0x6e8076, 0, 0.02, 0.037, 0.042, 0.041, 0.004)
      }
      if (drinking) {
        const cup = at(torso, wrist.x - 0.055, wrist.y + 0.051, wrist.z + 0.005, -0.62 * sip)
        put(cup, tube, 0xf9eee2, 0, 0, 0, 0.089, 0.137, 0.089)
        put(cup, tube, 0x935929, 0, -0.011, 0, 0.092, 0.061, 0.092)
        put(cup, tube, 0xfef9eb, 0, 0.071, 0, 0.099, 0.015, 0.099)
      }
    }
  }
  return () => {
    for (const person of s.people) actor(person)
    for (const b of batches) b.finish()
  }
}
