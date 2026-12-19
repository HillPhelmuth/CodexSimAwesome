import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { clamp, mix, paints } from './race.js'

const { sin, cos, PI, abs } = Math
const tau = PI * 2
export const V = (...p) => new T.Vector3(...p)
export function tex(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
export function lightMap() {
  const t = tex(1024, 512, (g, w, h) => {
    const grad = g.createLinearGradient(0, 0, 0, h)
    for (let [v, c] of [
      [0, '#4f668c'],
      [0.28, '#94c6fc'],
      [0.41, '#fff8ed'],
      [0.47, '#ffb87e'],
      [0.48, '#151824'],
      [0.58, '#050609'],
      [0.61, '#505765'],
      [0.67, '#181a22'],
      [1, '#030409'],
    ])
      grad.addColorStop(v, c)
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 34; i++) {
      g.fillStyle = i % 3 ? '#0c1828' : '#203044'
      g.fillRect(i * 31, 220 + sin(i * 7) * 16, 36, 60)
    }
    for (let x of [43, 420, 710]) {
      g.fillStyle = '#ffffff'
      g.fillRect(x, 90, 155, 24)
      g.fillRect(x + 20, 192, 206, 6)
      g.fillStyle = '#050c17'
      g.fillRect(x + 50, 129, 72, 49)
    }
  })
  t.mapping = T.EquirectangularReflectionMapping
  return t
}
export function glowMap() {
  return tex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    r.addColorStop(0, 'white')
    r.addColorStop(0.13, '#ffffff88')
    r.addColorStop(0.45, '#ffffff30')
    r.addColorStop(1, '#ffffff00')
    g.fillStyle = r
    g.fillRect(0, 0, 128, 128)
  })
}
export function mesh(group, geometry, material, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geometry, material)
  m.position.set(x, y, z)
  group.add(m)
  return m
}
const basic = (color) => new T.MeshBasicMaterial({ color, side: T.DoubleSide })
const finish = (color, metalness = 0.5, roughness = 0.32) =>
  new T.MeshStandardMaterial({ color, metalness, roughness, side: T.DoubleSide })
function surface(parent, mat, n, m, point) {
  const pts = [],
    index = []
  for (let i = 0; i <= n; i++)
    for (let j = 0; j <= m; j++) {
      pts.push(...point(i / n, j / m))
      const k = i * (m + 1) + j
      if (i < n && j < m) index.push(k, k + 1, k + m + 1, k + 1, k + m + 2, k + m + 1)
    }
  let geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return mesh(parent, geo, mat)
}
function panel(p, m, ...points) {
  const pos = []
  for (let i = 1; i < points.length - 1; i++) pos.push(...points[0], ...points[i], ...points[i + 1])
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.computeVertexNormals()
  mesh(p, geo, m)
}
function line(p, m, r, ...points) {
  const curve = new T.CatmullRomCurve3(points.map((a) => V(...a)))
  return mesh(p, new T.TubeGeometry(curve, points.length * 4, r, 6, false), m)
}
function box(p, m, x, y, z, w, h, d) {
  return mesh(p, new T.BoxGeometry(w, h, d), m, x, y, z)
}
// Collapse small pieces into one draw per finish. Wheels remain separate.
export function batch(group) {
  const sets = new Map()
  for (let o of [...group.children]) {
    if (!o.isMesh) continue
    o.updateMatrix()
    const geo = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    geo.applyMatrix4(o.matrix)
    geo.deleteAttribute('uv')
    if (!sets.has(o.material)) sets.set(o.material, [])
    sets.get(o.material).push(geo)
    group.remove(o)
  }
  for (const [mat, list] of sets) mesh(group, mergeGeometries(list), mat)
}
function profile(table, z) {
  let i = 0
  while (i < table.length - 2 && table[i + 1][0] < z) i++
  let a = table[i],
    b = table[i + 1]
  const f = clamp((z - a[0]) / (b[0] - a[0]))
  return a.map((v, k) => {
    const prev = table[Math.max(0, i - 1)],
      next = table[Math.min(table.length - 1, i + 2)]
    const u = ((b[k] - prev[k]) / (b[0] - prev[0])) * (b[0] - a[0])
    const w = ((next[k] - a[k]) / (next[0] - a[0])) * (b[0] - a[0])
    return mix(v, b[k], f * f * (3 - 2 * f)) + f * (1 - f) * ((1 - f) * u - f * w)
  })
}
export function makeCar(id, glow) {
  const vortex = id === 1,
    gt = id === 2,
    ion = id === 3
  const root = new T.Group(),
    shell = new T.Group()
  root.add(shell)
  const paint = new T.MeshPhysicalMaterial({
    color: paints[id],
    metalness: 0.58,
    roughness: 0.24,
    clearcoat: 1,
    clearcoatRoughness: 0.095,
    side: T.DoubleSide,
  })
  // Add a view-dependent sample of the actual road, trees and tunnel lights.
  const probe = { value: null },
    strength = { value: 0 },
    grime = { value: 0 }
  paint.onBeforeCompile = (shader) => {
    shader.uniforms.grime = grime
    shader.uniforms.passProbe = probe
    shader.uniforms.passStrength = strength
    shader.vertexShader =
      'varying vec3 passPosition;varying vec3 panelPoint;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\npanelPoint=position;passPosition=(modelMatrix*vec4(transformed,1.)).xyz;',
      )
    shader.fragmentShader =
      'varying vec3 passPosition; varying vec3 panelPoint; uniform float grime; uniform samplerCube passProbe; uniform float passStrength;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
 if(passStrength>0.0){
 vec3 incident=normalize(passPosition-cameraPosition);
 vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
 vec3 sampled=textureCube(passProbe,reflect(incident,worldNormal)).rgb;
 outgoingLight+=sampled*passStrength*(.25+pow(1.-abs(dot(incident,worldNormal)),2.));
 }
 float grit=fract(sin(dot(floor(panelPoint*220.),vec3(32.134,12.877,55.3)))*41563.87);
 outgoingLight=mix(outgoingLight,vec3(.074,.054,.039),grime*(1.-smoothstep(.15,.69,panelPoint.y))*(.34+grit*.65));
 #include <opaque_fragment>`,
      )
  }
  const black = finish(0x10141b, 0.52, 0.31),
    rubber = finish(0x101115, 0.08, 0.68),
    silver = finish(0xb1b6c0, 0.88, 0.26),
    dark = basic(0x05070a),
    rim = finish(0x424954, 0.89, 0.2)
  const glass = finish(0x0a1522, 0.82, 0.135),
    red = basic(0xff1930),
    white = basic(0xeaffff),
    amber = basic(0xff990c)
  const brake = finish(0x676467, 0.74, 0.41),
    caliper = finish(0xff4b08, 0.35)
  const carbon = finish(0x454958, 0.58, 0.31)
  carbon.map = tex(64, 64, (g) => {
    g.fillStyle = '#34343a'
    g.fillRect(0, 0, 64, 64)
    for (let x = 0; x < 64; x += 4)
      for (let y = 0; y < 64; y += 4) {
        g.fillStyle = (x + y) % 16 < 8 ? '#9c9ca6' : '#484848'
        g.fillRect(x, y, 4, 3)
      }
  })
  carbon.map.wrapS = carbon.map.wrapT = T.RepeatWrapping
  carbon.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      '#include <uv_vertex>\n vMapUv=vec2(position.x+position.y,position.z+position.y)*4.;',
    )
  }
  const flare = new T.SpriteMaterial({
    map: glow,
    color: 0x82caff,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const tail = flare.clone()
  tail.color.set(0xff1120)
  const lamps = []
  function halo(m, x, y, z, w, h) {
    const l = new T.Sprite(m)
    l.position.set(x, y, z)
    l.scale.set(w, h, 1)
    shell.add(l)
    lamps.push(l)
  }
  // Longitudinal stations specify shoulder width, hood height and arch crown.
  const body = [
    [-2.32, 0.77, 0.424, 0.45],
    [-2.22, 0.916, 0.485, 0.53],
    [-1.94, 0.993, 0.55, 0.669],
    [-1.56, 1.02, 0.605, 0.84],
    [-1.31, 1.018, 0.64, 0.855],
    [-0.96, 0.99, 0.687, 0.78],
    [-0.55, 0.966, 0.722, 0.75],
    [0.23, 0.961, 0.74, 0.778],
    [0.81, 1.025, 0.76, 0.87],
    [1.35, 1.064, 0.779, 0.94],
    [1.74, 1.041, 0.805, 0.901],
    [2.08, 0.984, 0.815, 0.84],
    [2.24, 0.935, 0.816, 0.802],
  ]
  if (gt) {
    for (const station of body) {
      const hood = Math.exp(-(((station[0] + 1.35) / 0.95) ** 2))
      station[2] += hood * 0.179
      station[3] += hood * 0.065
    }
  } else if (ion) {
    for (const station of body) {
      station[1] *= 1 + 0.028 * Math.max(0, 1 - Math.abs(station[0] - 1.36))
      station[2] -= 0.028 * Math.cos(station[0] * 0.95)
    }
  }
  if (vortex)
    for (const row of body) {
      row[2] += 0.046
      row[3] += 0.045
      row[1] *= 1.015
    }
  const roof = [
    [-1.04, 0.69, 0.74],
    [-0.83, 0.784, 0.78],
    [-0.13, 1.147, 0.681],
    [0.15, 1.21, 0.653],
    [0.63, 1.208, 0.67],
    [0.92, 1.151, 0.69],
    [1.6, 0.875, 0.759],
    [1.9, 0.805, 0.8],
  ]
  if (gt)
    roof.splice(
      0,
      roof.length,
      [-0.84, 0.792, 0.77],
      [-0.57, 0.92, 0.76],
      [-0.07, 1.31, 0.684],
      [0.22, 1.39, 0.69],
      [0.82, 1.375, 0.675],
      [1.08, 1.31, 0.693],
      [1.72, 0.887, 0.776],
      [1.94, 0.81, 0.79],
    )
  if (ion)
    roof.splice(
      0,
      roof.length,
      [-1.28, 0.655, 0.708],
      [-1.01, 0.738, 0.755],
      [-0.36, 1.034, 0.588],
      [0.05, 1.107, 0.551],
      [0.43, 1.083, 0.525],
      [0.83, 0.99, 0.54],
      [1.45, 0.83, 0.67],
      [1.81, 0.8, 0.74],
    )
  if (vortex)
    for (const row of roof) {
      row[1] += 0.083
      row[0] -= 0.072
      row[2] *= 1.045
    }
  const arch = (z) => Math.min(abs(z + 1.37), abs(z - 1.37))
  const base = (z) =>
    0.143 + 0.236 * clamp((0.452 - arch(z)) / 0.042) + Math.sqrt(Math.max(0, 0.415 ** 2 - arch(z) ** 2))
  const coords = (z, t, side) => {
    const [, w, c, h] = profile(body, z)
    const r = profile(
      [
        [0, 0, c],
        [0.45, 0.45, c - 0.009],
        [0.59, 0.59, c + 0.003],
        [0.69, 0.69, mix(c, h, 0.42)],
        [0.83, 0.83, h],
        [0.933, 0.934, h - 0.045],
        [1, 1, h - 0.142],
      ],
      t,
    )
    return [side * w * r[1], r[2], z]
  }
  const canopy = (z, t, side) => {
    let [, h, w] = profile(roof, z),
      [, bw, , sh] = profile(body, z)
    let f = clamp((t - 0.73) / 0.27)
    return [side * mix(t * w, bw * 0.868, f ** 1.45), mix(h - 0.065 * t * t, sh - 0.016, f ** 1.5), z]
  }
  const tires = []
  for (let side of [-1, 1]) {
    const P = (x, y, z) => [side * x, y, z]
    const poly = (mat, ...pts) => panel(shell, mat, ...pts.map((p) => P(...p)))
    const trim = (mat, r, ...pts) => line(shell, mat, r, ...pts.map((p) => P(...p)))
    surface(shell, paint, 130, 28, (a, b) => coords(-2.32 + a * 4.56, b, side))
    surface(shell, paint, 200, 14, (a, b) => {
      const z = -2.32 + a * 4.56,
        [x, y] = coords(z, 1, 1),
        floor = base(z)
      const f = clamp((arch(z) - 0.38) / 0.38)
      return P(x + 0.012 * sin(b * PI) - 0.075 * f * sin(b * 2.4) - 0.012 * b, mix(y, floor, b), z)
    })
    for (let z of [-1.37, 1.37]) {
      const pts = Array.from({ length: 31 }, (_, i) => {
        let u = (PI * i) / 30,
          zz = z + 0.418 * cos(u)
        return [profile(body, zz)[1] - 0.006, 0.377 + 0.418 * sin(u), zz]
      })
      trim(black, 0.013, ...pts)
      trim(paint, 0.017, ...pts.map(([x, y, z]) => [x + 0.006, y + 0.023, z]))
    }
    let f = roof[0][0],
      l = roof.at(-1)[0],
      ra = gt ? 0.015 : ion ? -0.25 : vortex ? -0.15 : -0.065,
      rb = gt ? 0.94 : ion ? 0.46 : vortex ? 0.79 : 0.68
    surface(shell, glass, 72, 28, (a, b) => canopy(mix(f, l, a), b, side))
    surface(shell, vortex || ion ? carbon : paint, 24, 16, (a, b) => {
      let [x, y, z] = canopy(mix(ra - 0.07 * b * b, rb + 0.089 * b * b, a), b * 0.818, side)
      return [x, y + 0.003, z]
    })
    for (const t of [0.815, 0.99]) {
      const pts = Array.from({ length: 27 }, (_, i) => canopy(mix(f + 0.04, l - 0.04, i / 26), t, side))
      line(shell, t < 0.9 ? paint : black, t < 0.9 ? 0.022 : 0.014, ...pts)
    }
    surface(shell, paint, 24, 12, (a, b) => {
      let [x, y, z] = canopy(mix(rb + 0.085 + 0.22 * b, l, a), 0.8 + 0.2 * b, side)
      return [x + side * 0.011, y + 0.01, z]
    })
    line(
      shell,
      black,
      0.03,
      ...Array.from({ length: 12 }, (_, i) => canopy(rb + 0.074 + i * 0.018, 0.81 + i * 0.016, side)),
    )
    // Side skirts, scoops, mirror housings and door shut lines
    poly(carbon, [0.96, 0.123, -0.99], [1.04, 0.105, 0.99], [1.075, 0.185, 0.97], [0.974, 0.19, -1.04])
    poly(paint, [0.967, 0.193, -0.95], [1.05, 0.196, 0.96], [1.05, 0.38, 0.86], [0.96, 0.24, 0.1])
    if (gt) {
      // Twin charcoal racing stripes follow the hood, roof and rear deck.
      const stripe = (z, t) => {
        const [x, y] = coords(z, t, side)
        return [x, y + 0.007, z]
      }
      surface(shell, black, 48, 3, (a, b) => stripe(mix(-2.32, -0.84, a), 0.025 + 0.17 * b))
      surface(shell, black, 20, 3, (a, b) => {
        const [x, y, z] = canopy(mix(0.015, 0.94, a), 0.036 + 0.236 * b, side)
        return [x, y + 0.012, z]
      })
      surface(shell, black, 12, 3, (a, b) => stripe(mix(1.93, 2.24, a), 0.025 + 0.17 * b))
      for (let k = 0; k < 3; k++)
        trim(black, 0.016, [0.975, 0.65, -0.845 + k * 0.088], [0.95, 0.493, -0.785 + k * 0.088])
      trim(black, 0.028, [0.963, 0.29, -0.87], [0.963, 0.29, 0.27], [1.026, 0.29, 0.88])
    } else {
      poly(dark, [1.025, 0.689, 0.91], [0.993, 0.61, 0.22], [0.963, 0.31, 0.5], [1.025, 0.285, 0.83])
      trim(paint, 0.022, [0.94, 0.232, -0.55], [0.98, 0.33, 0.28], [1.025, 0.674, 0.86])
      if (ion) {
        poly(
          carbon,
          [1.071, 0.145, 0.89],
          [1.126, 0.169, 1.15],
          [1.089, 0.706, 0.82],
          [1.053, 0.48, 0.58],
        )
        trim(silver, 0.009, [0.993, 0.245, -0.83], [1.032, 0.249, 0.51], [1.079, 0.67, 0.84])
      }
    }
    trim(
      black,
      0.005,
      [0.978, 0.68, -0.76],
      [0.955, 0.5, -0.72],
      [0.934, 0.37, -0.65],
      [0.932, 0.23, -0.47],
      [0.937, 0.223, 0.32],
      [0.963, 0.45, 0.55],
      [0.991, 0.688, 0.63],
    )
    trim(silver, 0.011, [0.977, 0.66, 0.24], [0.988, 0.66, 0.397])
    trim(black, 0.028, [0.826, 0.782, -0.654], [0.963, 0.84, -0.667], [1.094, 0.86, -0.661])
    let mirror = mesh(shell, new T.SphereGeometry(1, 20, 10), paint, ...P(1.071, 0.867, -0.667))
    mirror.scale.set(0.148, 0.062, 0.087)
    trim(white, 0.006, [1.185, 0.855, -0.709], [1.1, 0.855, -0.748], [1.022, 0.855, -0.748])
    for (const t of [0.57, 0.71])
      line(
        shell,
        t < 0.6 ? black : paint,
        t < 0.6 ? 0.004 : 0.01,
        ...Array.from({ length: 20 }, (_, i) => coords(-2.24 + i * 0.067, t + i * 0.002, side)),
      )
    // Recessed lamps on top of the front fenders
    const light = (u, v) => {
      const z = -2.206 + u * 0.36 + v * 0.084
      let [x, y] = coords(z, mix(0.66 + 0.116 * u, 0.91, v), 1)
      return P(x, y + 0.005, z)
    }
    if (gt) {
      // Round running lamps in a full-width black fascia.
      box(shell, black, side * 0.399, 0.412, -2.338, 0.8, 0.228, 0.047)
      for (const x of [0.534, 0.724]) {
        mesh(shell, new T.TorusGeometry(0.074, 0.012, 8, 40), white, ...P(x, 0.421, -2.37))
        mesh(shell, new T.CircleGeometry(0.061, 32), glass, ...P(x, 0.421, -2.372))
        halo(flare, ...P(x, 0.421, -2.395), 0.39, 0.31)
      }
    } else if (ion) {
      for (let u of [0.05, 0.32, 0.59])
        line(shell, white, 0.014, ...Array.from({ length: 12 }, (_, i) => light(u + i * 0.028, i / 12)))
      trim(white, 0.009, [0, 0.395, -2.345], [0.32, 0.399, -2.35], [0.55, 0.422, -2.346])
    } else {
      surface(shell, dark, 15, 16, light)
      for (let u of id ? [0.19, 0.49, 0.78] : [0.17, 0.37])
        line(
          shell,
          white,
          0.008,
          ...Array.from({ length: 15 }, (_, i) => {
            const [x, y, z] = light(u, i / 15)
            return [x, y + 0.009, z]
          }),
        )
      line(shell, white, 0.009, ...Array.from({ length: 16 }, (_, i) => light(i / 16, 0.952)))
      halo(flare, ...P(0.748, 0.543 + (id ? 0.045 : 0), -2.162), 0.98, 0.34)
    }
    trim(amber, 0.009, [0.947, 0.42, -2.129], [0.99, 0.48, -1.975])
    // Front grille and splitter
    poly(
      paint,
      [0, 0.424, -2.32],
      [0.77, 0.45, -2.32],
      [0.913, 0.48, -2.217],
      [0.933, 0.138, -2.18],
      [0, 0.119, -2.33],
    )
    poly(dark, [0, 0.146, -2.356], [0.38, 0.155, -2.35], [0.495, 0.364, -2.342], [0, 0.325, -2.353])
    poly(
      black,
      [0.445, 0.136, -2.347],
      [0.569, 0.397, -2.341],
      [0.807, 0.413, -2.315],
      [0.916, 0.203, -2.245],
      [0.89, 0.151, -2.277],
    )
    for (let j = 0; j < 4; j++) {
      let h = 0.182 + j * 0.053
      trim(rim, 0.009, [0.543, h, -2.347], [0.729, h + 0.008, -2.34], [0.842, h + 0.02, -2.303])
      trim(rim, 0.005, [0, h - 0.034, -2.36], [0.38, h - 0.025, -2.36])
    }
    trim(paint, 0.024, [0.41, 0.141, -2.35], [0.537, 0.38, -2.35], [0.8, 0.433, -2.31])
    trim(
      carbon,
      0.032,
      [0, 0.115, -2.395],
      [0.48, 0.11, -2.39],
      [0.942, 0.127, -2.27],
      [0.985, 0.12, -1.79],
    )
    if (!gt) trim(white, 0.011, [0.551, 0.415, -2.336], [0.754, 0.438, -2.331], [0.846, 0.452, -2.281])
    halo(flare, ...P(0.68, 0.439, -2.37), 0.8, 0.24)
    // Rear vents, exhaust, LED signature
    poly(paint, [0, 0.815, 2.24], [0.94, 0.81, 2.24], [0.957, 0.156, 2.18], [0, 0.148, 2.239])
    poly(dark, [0, 0.711, 2.256], [0.946, 0.742, 2.251], [0.925, 0.46, 2.25], [0, 0.501, 2.26])
    for (let j = 0; j < 4; j++)
      trim(rim, 0.006, [0.015, 0.514 + j * 0.031, 2.267], [0.87, 0.49 + j * 0.039, 2.26])
    if (gt) {
      for (const x of [0.51, 0.66, 0.81]) trim(red, 0.031, [x, 0.543, 2.29], [x + 0.042, 0.704, 2.29])
    } else if (ion) {
      trim(red, 0.02, [0, 0.532, 2.288], [0.535, 0.715, 2.288], [0.935, 0.673, 2.276])
      trim(red, 0.012, [0, 0.477, 2.286], [0.535, 0.659, 2.286], [0.944, 0.621, 2.273])
    } else {
      trim(red, 0.016, [0, 0.67, 2.278], [0.54, 0.68, 2.278], [0.928, 0.713, 2.27], [1.001, 0.731, 2.07])
      trim(red, 0.013, [0.45, 0.616, 2.276], [0.76, 0.621, 2.27], [0.923, 0.68, 2.27])
    }
    halo(tail, ...P(0.686, 0.672, 2.306), 1.36, 0.46)
    poly(carbon, [0, 0.119, 2.245], [0.952, 0.113, 2.19], [0.904, 0.36, 2.25], [0, 0.31, 2.265])
    for (let j = 0; j < 2; j++) {
      let x = side * (0.62 + j * 0.161)
      mesh(shell, new T.CylinderGeometry(0.083, 0.083, 0.21, 24), silver, x, 0.255, 2.243).rotation.x =
        PI / 2
      mesh(shell, new T.CircleGeometry(0.068, 24), dark, x, 0.255, 2.35)
    }
    for (let j = 0; j < 4; j++)
      box(shell, carbon, side * (0.071 + j * 0.136), 0.134, 2.184, 0.022, 0.155, 0.368)
    trim(black, 0.025, [0, 0.854, 2.23], [0.87, 0.866, 2.23], [0.993, 0.872, 2.159])
    if (ion) {
      box(shell, carbon, side * 0.842, 1.01, 2.05, 0.055, 0.406, 0.262).rotation.x = 0.24
      box(shell, paint, side * 1.04, 1.201, 2.02, 0.042, 0.21, 0.48).rotation.x = -0.18
    }
    if (vortex) box(shell, black, side * 0.55, 0.987, 2.025, 0.055, 0.31, 0.175)
    // Wheels turn about the steering knuckle, while calipers stay fixed.
    for (let z of [-1.37, 1.37]) {
      const carrier = new T.Group(),
        roll = new T.Group()
      carrier.position.set(side * (z < 0 ? 0.891 : 0.928), 0.368, z)
      carrier.rotation.y = (side * PI) / 2
      root.add(carrier)
      carrier.add(roll)
      const tire = mesh(roll, new T.CylinderGeometry(0.364, 0.364, 0.257, 48), rubber)
      tire.rotation.x = PI / 2
      function ring(p, m, r, d, h) {
        mesh(p, new T.TorusGeometry(r, d, 8, 48), m, 0, 0, h)
      }
      ring(roll, rubber, 0.321, 0.047, 0.105)
      ring(roll, black, 0.283, 0.016, 0.145)
      ring(roll, silver, 0.276, 0.006, 0.158)
      ring(roll, rubber, 0.34, 0.004, 0.15)
      mesh(roll, new T.CircleGeometry(0.271, 48), black, 0, 0, 0.129)
      mesh(roll, new T.CircleGeometry(0.235, 48), brake, 0, 0, 0.132)
      for (let j = 0; j < 34; j++) {
        let a = (j * tau) / 34
        mesh(roll, new T.CircleGeometry(0.007, 6), dark, cos(a) * 0.209, sin(a) * 0.209, 0.133)
      }
      box(carrier, caliper, 0.187, 0, 0.141, 0.078, 0.236, 0.035)
      mesh(roll, new T.CircleGeometry(0.079, 24), rim, 0, 0, 0.175)
      mesh(roll, new T.CircleGeometry(0.04, 24), silver, 0, 0, 0.177)
      for (let j = 0; j < 5; j++) {
        let a = (j * tau) / 5
        mesh(roll, new T.CircleGeometry(0.009, 6), silver, cos(a) * 0.058, sin(a) * 0.058, 0.178)
      }
      batch(roll)
      const styles = []
      for (let style = 0; style < 3; style++) {
        let g = new T.Group(),
          num = [5, 12, 6][style]
        roll.add(g)
        for (let j = 0; j < num; j++)
          for (let sign of style === 0 ? [-1, 1] : [1]) {
            let a = (j * tau) / num,
              theta = a + [sign * 0.196, 0.221, 0][style]
            let u = V(cos(a) * 0.064, sin(a) * 0.064, 0.163),
              v = V(cos(theta) * 0.274, sin(theta) * 0.274, 0.155)
            const spoke = box(
              g,
              style === 2 ? silver : rim,
              ...u.clone().lerp(v, 0.5).toArray(),
              u.distanceTo(v),
              [0.026, 0.036, 0.056][style],
              0.026,
            )
            spoke.rotation.z = Math.atan2(v.y - u.y, v.x - u.x)
            if (style !== 2) line(g, silver, 0.0035, [u.x, u.y, 0.178], [v.x, v.y, 0.171])
          }
        batch(g)
        styles.push(g)
      }
      tires.push({ roll, carrier, styles, side, z })
    }
  }
  if (gt) {
    box(shell, paint, 0, 0.879, 2.144, 1.98, 0.103, 0.202).rotation.x = -0.23
    box(shell, black, 0, 0.941, 2.2, 1.99, 0.026, 0.124)
    box(shell, carbon, 0, 0.812, -1.532, 0.556, 0.076, 0.571).rotation.x = -0.083
    box(shell, dark, 0, 0.819, -1.821, 0.475, 0.061, 0.018)
  }
  if (ion) {
    box(shell, carbon, 0, 1.218, 2.022, 2.08, 0.044, 0.341).rotation.x = -0.14
    for (let sign of [-1, 1])
      panel(
        shell,
        paint,
        [sign * 0.03, 1.083, 0.37],
        [sign * 0.025, 1.258, 0.54],
        [sign * 0.016, 1.073, 1.764],
        [sign * 0.019, 0.818, 1.98],
        [sign * 0.027, 0.929, 0.72],
      )
    const scoop = mesh(shell, new T.SphereGeometry(1, 22, 10), paint, 0, 1.093, 0.5)
    scoop.scale.set(0.175, 0.147, 0.435)
    const inlet = mesh(shell, new T.SphereGeometry(1, 22, 10), black, 0, 1.123, 0.189)
    inlet.scale.set(0.134, 0.079, 0.159)
  }
  if (vortex) box(shell, carbon, 0, 1.135, 2.02, 2.12, 0.045, 0.293).rotation.x = -0.09
  box(shell, dark, 0, 0.206, 0, 1.71, 0.161, 4.23)
  box(shell, black, 0, 0.43, 2.262, 0.532, 0.14, 0.04)
  for (const z of [-2.33, 2.29])
    panel(shell, silver, [-0.065, 0.427, z], [0.065, 0.427, z], [0, 0.377, z])
  if (!gt)
    for (let j = 0; j < 6; j++)
      box(shell, black, 0, 0.944 - j * 0.022, 1.51 + j * 0.094, 1.21, 0.025, 0.063)
  batch(shell)
  const bodyMesh = shell.children.find((o) => o.material === paint)
  const positions = bodyMesh.geometry.attributes.position,
    original = positions.array.slice()
  const scratches = new T.Group()
  shell.add(scratches)
  const shadow = mesh(
    root,
    new T.PlaneGeometry(3.58, 7.24),
    new T.MeshBasicMaterial({
      map: glow,
      transparent: true,
      opacity: 1,
      depthWrite: false,
      color: 0x000000,
    }),
    0,
    0.016,
    0,
  )
  shadow.rotation.x = -PI / 2
  const foot = mesh(
    root,
    new T.PlaneGeometry(2.64, 5.82),
    new T.MeshBasicMaterial({
      map: tex(128, 128, (g) => {
        g.filter = 'blur(7px)'
        g.fillStyle = 'white'
        g.fillRect(14, 14, 100, 100)
      }),
      transparent: true,
      color: 0x010105,
      opacity: 0.98,
      depthWrite: false,
    }),
    0,
    0.019,
    0,
  )
  foot.rotation.x = -PI / 2
  let lastHits = null
  function damage(hits) {
    if (hits === lastHits) return
    lastHits = hits
    for (let o of scratches.children) o.geometry.dispose()
    scratches.clear()
    positions.array.set(original)
    for (const hit of hits) {
      for (let i = 0; i < positions.count; i++) {
        let x = positions.getX(i),
          y = positions.getY(i),
          z = positions.getZ(i)
        let f = clamp(1 - ((x - hit.side) ** 2 + (y - 0.55) ** 2 + (z - hit.z) ** 2) * 4.7)
        positions.setX(i, x - hit.side * f * f * Math.min(0.17, 0.01 * hit.strength))
      }
      for (let j = 0; j < 6; j++) {
        let y = 0.45 + j * 0.036
        line(
          scratches,
          j % 3 ? silver : dark,
          0.004,
          [hit.side * 0.975, y, hit.z - 0.3],
          [hit.side * 1.006, y + 0.044, hit.z],
          [hit.side * 1.018, y + 0.03, hit.z + 0.24],
        )
      }
    }
    positions.needsUpdate = true
  }
  return {
    root,
    shell,
    paint,
    probe,
    strength,
    shadow,
    foot,
    lamps,
    style(color, wheel) {
      paint.color.set(paints[color])
      for (let t of tires) t.styles.forEach((v, i) => (v.visible = i === wheel))
    },
    update(c) {
      damage(c.hits)
      grime.value = c.dirt
      paint.roughness = 0.21 + c.dirt * 0.38
      shell.rotation.z = -c.roll
      shell.rotation.x = c.pitch
      shell.position.y = c.bounce
      tail.opacity = c.brake > 0.1 ? 1 : 0.44
      red.color.set(c.brake > 0.1 ? 0xff6467 : 0xff0921)
      brake.emissive.setRGB(c.heat * c.heat * 1.9, c.heat ** 3 * 0.25, 0.005)
      for (const t of tires) {
        t.roll.rotation.z = (c.s / 0.364) * t.side
        t.carrier.rotation.y = (t.side * PI) / 2 - (t.z < 0 ? c.steer * 0.28 : 0)
      }
    },
  }
}
