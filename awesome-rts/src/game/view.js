import { battleEffects, duration } from './effects.js'
import { drawMarkers, top, troopScale } from './markers.js'
import { rangeOf } from './intel.js'
import * as T from 'three'
import { model } from './models.js'
import { W, H, buildings, maps, times } from './catalog.js'
import { rand, mid, key, dist, near, clamp, cells } from './world.js'
import { visible, canBuild } from './sim.js'

const height = (h) => Math.max(-0.38, (h ?? 0) * 0.57)
const teamColors = ['#128ce9', '#e43b23', '#36ab78', '#efba57']
const color = (s, p, e) =>
  e.p < 0 ? '#ffbb4a' : teamColors[e.p === p ? 0 : s.players[e.p].team === s.players[p].team ? 2 : 1]
const size = (e) => (e.kind === 'building' ? buildings[e.type].size : e.type === 8 ? 1.42 : 1)
export function line(a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    n = Math.max(Math.abs(dx), Math.abs(dz)),
    out = []
  for (let i = 0; i <= n; i++)
    out.push({ x: Math.round(a.x + (dx * i) / (n || 1)), z: Math.round(a.z + (dz * i) / (n || 1)) })
  return out
}
function terrain(s) {
  const positions = [],
    colors = [],
    tiles = [],
    corners = [],
    random = rand(maps[s.map].seed),
    v = []
  for (let z = 0; z <= H; z++)
    for (let x = 0; x <= W; x++) {
      const h = [
        s.land[key(x - 1, z - 1)],
        s.land[key(x, z - 1)],
        s.land[key(x - 1, z)],
        s.land[key(x, z)],
      ]
      v.push([
        x - 0.5,
        h.includes(-1) ? -0.19 : Math.max(0, ...h.map(height)) * 0.92 + random() * 0.09 - 0.063,
        z - 0.5,
      ])
    }
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) {
      const j = z * (W + 1) + x,
        k = key(x, z),
        h = s.land[k]
      const trail =
        (Math.abs(z - 24 - Math.sin(x * 0.35) * 1.3) < 1.34 && Math.abs(x - 32) > 5) ||
        ((Math.hypot(x - 9, z - 24) < 4.5 || Math.hypot(x - 54, z - 24) < 4.5) && s.mode !== 'survival')
      const c = new T.Color(
        h < 0 ? '#347799' : trail ? '#b7cbd7' : h > 0 ? '#e6f5ff' : '#d0e3ed',
      ).multiplyScalar(0.93 + random() * 0.09)
      for (const i of [j, j + W + 1, j + 1, j + 1, j + W + 1, j + W + 2]) {
        const [a, b, d] = v[i]
        positions.push(a, h < 0 ? -0.19 : b, d)
        colors.push(c.r, c.g, c.b)
        tiles.push(k)
        corners.push(i)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.computeVertexNormals()
  const mesh = new T.Mesh(
    g,
    new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 }),
  )
  mesh.receiveShadow = true
  mesh.updateFog = (p, ice) => {
    const attr = g.getAttribute('color')
    const lights = v.map((_, j) => {
      const x = j % (W + 1),
        z = Math.floor(j / (W + 1))
      let n = 0
      for (let i = -2; i <= 1; i++)
        for (let q = -2; q <= 1; q++) {
          const k = clamp(z + q, 0, H - 1) * W + clamp(x + i, 0, W - 1)
          n += (p.fog[k] ? 1 : p.seen[k] ? 0.47 : 0.16) / 16
        }
      return n
    })
    for (let i = 0; i < tiles.length; i++) {
      const k = tiles[i],
        light = lights[corners[i]]
      const j = i * 3
      if (s.land[k] < 0 && ice) attr.setXYZ(i, 0.48 * light, 0.85 * light, light)
      else
        attr.setXYZ(
          i,
          colors[j] * light * light ** 0.25,
          colors[j + 1] * light,
          colors[j + 2] * light + 0.032,
        )
    }
    attr.needsUpdate = true
  }
  return mesh
}
export function battlefield(canvas, overlay, mini, game) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: !game.low,
    powerPreference: 'high-performance',
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio, game.low ? 1 : 1.6))
  renderer.shadowMap.enabled = !game.low
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 220),
    sun = new T.DirectionalLight(0xffefd6, 2.12)
  scene.background = new T.Color('#253f56')
  sun.position.set(13, 49, 11)
  sun.target.position.set(32, 0, 24)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 38, bottom: -38, far: 115 })
  sun.shadow.normalBias = 0.045
  sun.shadow.bias = -0.0004
  sun.shadow.camera.updateProjectionMatrix()
  const hemi = new T.HemisphereLight(0xe2f4ff, 0xb2bbc3, 1.78)
  const ground = terrain(game.s)
  const border = new T.Mesh(
    new T.PlaneGeometry(200, 190),
    new T.MeshStandardMaterial({ color: '#7492ab' }),
  )
  border.rotation.x = -Math.PI / 2
  border.position.set(32, -0.28, 24)
  border.receiveShadow = true
  scene.add(ground, sun, sun.target, hemi, border)
  const mat = new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.78 })
  const marchMat = mat.clone()
  // A per-instance stride only moves vertices below the knee. Keep armored hulls rigid.
  marchMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float stride;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   float strideWeight=1.0-smoothstep(.08,.35,position.y);
   float swing=sign(position.x)*stride*strideWeight;
   transformed.z+=swing*.164;
   transformed.y+=max(0.0,swing)*.096;`,
      )
  }
  const batches = new Map(),
    dummy = new T.Object3D(),
    tint = new T.Color()
  function put(
    name,
    f,
    col,
    x,
    y,
    z,
    scale,
    yaw,
    light,
    up = false,
    bob = 1,
    stride = 0,
    lean = 0,
    flash = 0,
  ) {
    const id = [name, f, col, up].join(':')
    if (!batches.has(id)) {
      const legs =
        typeof name === 'number' && name !== 5 && !(name === 0 && f === 1) && !(f === 2 && name === 3)
      const geo = model(name, f, col, up)
      if (legs) geo.setAttribute('stride', new T.InstancedBufferAttribute(new Float32Array(300), 1))
      const inst = new T.InstancedMesh(
        geo,
        legs ? marchMat : mat,
        name === 'pine' ? 1800 : name === 'rock' ? 512 : 300,
      )
      inst.castShadow = name !== 'rock'
      inst.receiveShadow = true
      inst.frustumCulled = false
      inst.count = 0
      // Draw the parts of known troops hidden by scenery before drawing the
      // troops themselves. Sharing the instance matrix keeps both passes aligned.
      if (typeof name === 'number' && !game.low) {
        const tint = new T.MeshBasicMaterial({
          color: col === teamColors[0] ? '#28bcff' : col === teamColors[1] ? '#ff634b' : '#46ef9a',
          depthFunc: T.GreaterDepth,
          depthWrite: false,
          blending: T.CustomBlending,
          blendSrc: T.SrcAlphaFactor,
          blendDst: T.OneMinusSrcAlphaFactor,
          opacity: 0.54,
        })
        if (legs) tint.onBeforeCompile = marchMat.onBeforeCompile
        const shadow = new T.InstancedMesh(geo, tint, 0)
        shadow.instanceMatrix = inst.instanceMatrix
        shadow.frustumCulled = false
        shadow.renderOrder = 1
        inst.renderOrder = 2
        inst.silhouette = shadow
        scene.add(shadow)
      }
      batches.set(id, inst)
      scene.add(inst)
    }
    const m = batches.get(id)
    if (m.count >= m.instanceMatrix.count) return
    dummy.rotation.set(lean, yaw, 0, 'YXZ')
    m.geometry.attributes.stride?.setX(m.count, stride)
    dummy.position.set(x, y, z)
    dummy.scale.set(scale, scale * bob, scale)
    dummy.updateMatrix()
    m.setMatrixAt(m.count, dummy.matrix)
    m.setColorAt(
      m.count++,
      tint.setRGB(
        light * (1 + flash * 3),
        light * (1 - flash * 0.7),
        light * (1 - flash * 0.65) + 0.018,
      ),
    )
  }
  const ctx = overlay.getContext('2d'),
    map = mini.getContext('2d'),
    v = new T.Vector3()
  let w,
    h,
    unit,
    frame = 0,
    lastFog = -1,
    last = 0
  const random = rand(12),
    rocks = Array.from({ length: 350 }, () => [random() * 63, random() * 47, random() * 0.66 + 0.22])
  const boundary = []
  for (let n = 0; n < 4; n++)
    for (let j = 0; j < 235; j++) {
      const a = random() * (n < 2 ? W + 15 : H + 15) - 7,
        b = 1 + random() ** 1.5 * 10
      boundary.push([
        n < 2 ? a : n === 2 ? -b : W - 1 + b,
        n < 2 ? (n === 0 ? -b : H - 1 + b) : a,
        0.7 + random() * 1.35,
      ])
    }
  const camera = game.camera
  function project(x, z, y = 0) {
    v.set(x, y, z).project(cam)
    return { x: ((v.x + 1) * w) / 2, y: ((1 - v.y) * h) / 2 }
  }
  function world(x, y, snap = false) {
    // Pointer input can arrive just before the first frame.
    const width = w || canvas.clientWidth,
      heightPx = h || canvas.clientHeight
    const scale = unit || heightPx / camera.zoom || 1
    const dx = (x - width * 0.5) / scale,
      dz = (y - heightPx * 0.5) / scale / Math.sin(camera.tilt)
    const c = Math.cos(camera.angle),
      sn = Math.sin(camera.angle)
    function point(d) {
      const a = clamp(camera.x + dx * c + d * sn, 0, W - 1),
        b = clamp(camera.z - dx * sn + d * c, 0, H - 1)
      return { x: snap ? Math.round(a) : a, z: snap ? Math.round(b) : b }
    }
    const a = point(dz)
    return point(dz + height(game.s.land[key(a.x, a.z)]) / Math.tan(camera.tilt))
  }
  const pins = []
  const ghostMat = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: T.FrontSide,
  })
  let ghost,
    ghostKey = '',
    snapshotTime = 0,
    oldTick = -1
  const motion = new Map()
  function pick(x, y) {
    let nearest,
      score = Infinity
    for (const q of pins) {
      const d = Math.hypot(x - q.x, y - q.y)
      if (d < Math.max(11, unit * q.radius) && d / q.priority < score) {
        nearest = q.e
        score = d / q.priority
      }
    }
    return nearest
  }
  function draw(time, effects) {
    // A pending animation frame can run during a screen transition or after
    // unmount. An orthographic projection needs a nonzero viewport.
    if (!canvas.clientWidth || !canvas.clientHeight) return
    const { s, i, ids } = game,
      p = s.players[i]
    const elapsed = Math.min(0.06, (time - last) / 1000)
    last = time
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth
      h = canvas.clientHeight
      overlay.width = w
      overlay.height = h
      renderer.setSize(w, h, false)
    }
    const { angle, tilt, zoom } = camera,
      c = Math.cos(angle),
      sn = Math.sin(angle)
    const dx = game.axis('d', 'a') + game.axis('arrowright', 'arrowleft') + game.edge.x,
      dz = game.axis('s', 'w') + game.axis('arrowdown', 'arrowup') + game.edge.z
    camera.angle += game.axis('e', 'q') * elapsed * 1.65
    camera.x = clamp(camera.x + (dx * c + dz * sn) * elapsed * zoom * 0.72, 0, W - 1)
    camera.z = clamp(camera.z + (-dx * sn + dz * c) * elapsed * zoom * 0.72, 0, H - 1)
    unit = h / zoom
    cam.position.set(
      camera.x + 95 * sn * Math.cos(tilt),
      95 * Math.sin(tilt),
      camera.z + 95 * c * Math.cos(tilt),
    )
    cam.lookAt(camera.x, 0, camera.z)
    cam.left = -w / (2 * unit)
    cam.right = -cam.left
    cam.top = zoom / 2
    cam.bottom = -zoom / 2
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    if (lastFog !== Math.floor(s.tick / 6) || frame % 60 === 0) {
      ground.updateFog(p, s.weather.ice)
      lastFog = Math.floor(s.tick / 6)
    }
    sun.intensity = s.weather.cold ? 1.05 : 2.12
    for (const m of batches.values()) m.count = 0
    const light = (k) => (p.fog[k] ? 1 : p.seen[k] ? 0.46 : 0.18)
    for (const [x, z, r] of boundary) {
      if (Math.abs(x - camera.x) > zoom * 1.45 || Math.abs(z - camera.z) > zoom * 1.45) continue
      put('pine', 0, '', x, -0.28, z, r, z, 0.48)
    }
    for (const [x, z, r] of rocks) {
      const k = key(x, z)
      if (s.land[k] >= 0) put('rock', 0, '', x, height(s.land[k]), z, r, x, light(k))
    }
    ctx.clearRect(0, 0, w, h)
    function ellipse(a, r, stroke, fill, lw = 1.5) {
      ctx.beginPath()
      ctx.ellipse(a.x, a.y, r, r * 0.7, 0, 0, Math.PI * 2)
      if (fill) {
        ctx.fillStyle = fill
        ctx.fill()
      }
      if (stroke) {
        ctx.strokeStyle = stroke
        ctx.lineWidth = lw
        ctx.stroke()
      }
    }
    function glow(x, y, r, c) {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, c)
      g.addColorStop(1, '#ff870000')
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    const seen = s.entities.filter((e) => visible(s, i, e))
    const markers = []
    if (s.tick !== oldTick) {
      oldTick = s.tick
      snapshotTime = time
    }
    const animTime =
      s.t +
      ((game.menu && !s.online) || s.result
        ? 0
        : Math.min(s.online ? 0.094 : 0.045, (time - snapshotTime) / 1000))
    const flash = new Map(),
      loss = new Map()
    for (const hit of effects) {
      if (!hit.amount || hit.kind === 'heal') continue
      const age = animTime - hit.t - duration(hit)
      if (age >= 0 && age < 0.19) flash.set(hit.target, 1 - age / 0.19)
      if (age < 0.32)
        loss.set(hit.target, (loss.get(hit.target) || 0) + hit.amount * (1 - Math.max(0, age) / 0.32))
    }
    const sight = game.mouse && !game.drag ? pick(game.mouse.x, game.mouse.y) : null
    pins.length = 0
    const focus = ids.length === 1 && seen.find((e) => e.id === ids[0])
    if (focus && focus.p === i) {
      const reach = rangeOf(s, focus)
      if (reach > 0) {
        ctx.setLineDash([5, 5])
        ellipse(
          project(focus.x, focus.z, height(s.land[key(focus.x, focus.z)])),
          unit * reach,
          '#194776b8',
          '#0075ae0b',
          1.4,
        )
        ctx.setLineDash([])
      }
    }
    const targetId = focus?.focus ?? focus?.orders?.[0]?.target
    if (ghost) ghost.visible = false
    function route(a, b, shade) {
      if (!a || !b) return
      const points = [a, b].map((pt) => project(pt.x, pt.z, height(s.land[key(pt.x, pt.z)]) + 0.22))
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(points[0].x, points[0].y)
      ctx.lineTo(points[1].x, points[1].y)
      ctx.setLineDash([7, 6])
      ctx.lineDashOffset = -time * 0.015
      ctx.lineWidth = 2.6
      ctx.strokeStyle = shade
      ctx.stroke()
      ctx.restore()
    }
    const bases = seen.filter((e) => e.p === i && ['hq', 'depot'].includes(e.type))
    if (game.supply || (game.panel === 'build' && s.mode !== 'editor')) {
      const links = bases.filter((e) => e.type === 'hq'),
        r = p.f === 2 ? 9 : 12
      for (const e of links) {
        const origin = project(e.x, e.z, height(s.land[key(e.x, e.z)]))
        if (p.f !== 1) ellipse(origin, unit * r, '#1671978c', '#158acc16', 1.6)
        for (const d of bases)
          if (!links.includes(d) && (p.f === 1 || dist(e, d) <= r)) {
            route(e, d, d.offline ? '#9e4935' : p.f === 2 ? '#24895c' : '#125b8a')
            if (!d.offline && !d.work) links.push(d)
          }
      }
      for (const u of seen)
        if (u.type === 0 && u.p === i) {
          const target = u.cargo
            ? near(u, bases, (b) => !b.offline && (p.f === 0 || b.type === 'hq'))
            : seen.find((b) => b.id === u.job)
          if (target) route(u, target, '#b47115')
        }
    }
    for (const e of seen) {
      let b = mid(e)
      if (e.kind === 'troop') {
        const prev = motion.get(e.id)
        if (prev && dist(prev, e) < 1.7) {
          const k = 1 - Math.exp(-elapsed * (s.online ? 16 : 34))
          b = { x: prev.x + (e.x - prev.x) * k, z: prev.z + (e.z - prev.z) * k }
        } else b = { x: e.x, z: e.z }
        motion.set(e.id, b)
      }
      const x = b.x,
        z = b.z,
        k = key(x, z),
        y = height(s.land[k]),
        lit = light(k),
        col = color(s, i, e)
      const tree = e.kind === 'tree',
        unitType = e.kind === 'troop',
        build = e.kind === 'building'
      const a = project(x, z, y)
      if (e.kind !== 'bridge' && (a.x < -160 || a.x > w + 160 || a.y < -110 || a.y > h + unit * 5))
        continue
      if (e.kind === 'bridge') {
        if (e.hp > 0)
          for (const k of e.span) put('bridge', 0, '', k % W, -0.14, Math.floor(k / W), 1, 0, light(k))
        else {
          ellipse(a, unit * 0.65, '#feac6e', '#3b3023bb')
          ctx.fillStyle = 'white'
          ctx.font = 'bold 14px sans-serif'
          ctx.fillText('×', a.x - 4, a.y + 4)
        }
      } else if (tree) put('pine', 0, '', x, y, z, 0.66 + 0.56 * (((e.id * 37) % 100) / 100), x, lit)
      else if (unitType) {
        const moving = e.walk > s.t - 0.11
        const swing = moving ? Math.sin(animTime * 14 + e.id) : 0
        const stride = e.type === 5 || (e.f === 1 && e.type === 0) ? 0 : swing
        const bob =
          e.f === 2 && e.type === 3 ? 0.09 * Math.sin(animTime * 5 + e.id) : Math.abs(stride) * 0.049
        const action =
          e.fired > s.t - 0.32 ? Math.sin(Math.min(1, (animTime - e.fired) / 0.32) * Math.PI) : 0
        const lunge = action * (e.range <= 2 ? 0.21 : -0.064)
        const onFloor = s.land[k] < 0 ? (s.weather.ice ? -0.14 : 0.06) : y
        put(
          e.type,
          e.f,
          col,
          x + lunge * Math.sin(e.face),
          onFloor + bob + 0.045,
          z + lunge * Math.cos(e.face),
          troopScale(e),
          e.face,
          1,
          false,
          1 + 0.012 * Math.sin(animTime * 3 + e.id),
          stride,
          lunge,
          flash.get(e.id) || 0,
        )
      } else
        put(
          build ? e.type : e.kind,
          e.f || 0,
          col,
          x,
          y + 0.04,
          z,
          1,
          0,
          lit,
          e.up,
          e.work ? 1 - (0.78 * e.work) / e.total : 1,
          0,
          0,
          flash.get(e.id) || 0,
        )
      if (a.x < -130 || a.x > w + 130 || a.y < -50 || a.y > h + 165) continue
      const pt = project(x, z, y + (tree ? 1 : build ? size(e) * 0.59 : unitType ? 0.48 : 0.35))
      pins.push({
        ...pt,
        e,
        radius: tree ? 0.44 : build ? size(e) * 0.67 : e.kind === 'bridge' ? 1.4 : 0.57,
        priority: tree ? 0.4 : unitType ? 2 : 1,
      })
      if (build && e.f === 0 && (e.type === 'hq' || e.type === 'works') && !e.work && !e.offline) {
        for (const dir of [-1, 1]) {
          const start = project(
            x + dir * (e.type === 'hq' ? 1 : 0.5),
            z - (e.type === 'hq' ? 1 : 0.44),
            y + (dir === 1 ? 3.2 : 3.5),
          )
          for (let j = 0; j < 12; j++) {
            const t = (time / 3900 + j / 12 + dir * 0.21) % 1
            const radius = unit * (0.11 + 0.28 * t)
            ctx.beginPath()
            ctx.arc(
              start.x + t * t * unit * 1.54,
              start.y - t * unit * 1.69 + Math.sin(j * 5) * unit * 0.064,
              radius,
              0,
              Math.PI * 2,
            )
            ctx.fillStyle = 'rgba(67,86,102,' + 0.19 * (1 - t) + ')'
            ctx.fill()
          }
        }
      }
      if (
        e.burning ||
        (['heater', 'hq', 'relay'].includes(e.type || e.kind) && lit === 1 && !e.work && !e.offline)
      ) {
        const fire = project(
          x,
          z + (e.type === 'hq' && e.f !== 0 ? 1.4 : 0),
          y + (e.type === 'hq' ? (e.f === 0 ? 2.46 : 0.84) : 1.3),
        )
        glow(
          fire.x,
          fire.y,
          unit * (1.38 + Math.sin(time * 0.01 + e.id) * 0.12),
          e.burning ? '#ff5600f5' : '#ffad3678',
        )
        for (let j = 0; j < 5; j++) {
          const t = (time / 1800 + j * 0.2 + e.id) % 1
          ctx.fillStyle = 'rgba(255,191,87,' + (1 - t) + ')'
          ctx.fillRect(fire.x + Math.sin(j * 36 + t * 3) * unit * 0.27, fire.y - t * unit * 1.4, 2, 2)
        }
      }
      const sel = ids.includes(e.id)
      const highlighted = sight?.id === e.id
      if (e.id === targetId && e.p >= 0 && s.players[e.p].team !== p.team) {
        const r = unit * 0.77
        for (let j = 0; j < 4; j++) {
          const t = (j * Math.PI) / 2 + time * 0.002
          ctx.beginPath()
          ctx.ellipse(a.x, a.y, r, r * 0.76, 0, t, t + 0.91)
          ctx.strokeStyle = '#f74524'
          ctx.lineWidth = 3
          ctx.stroke()
        }
      }
      if (unitType && (e.shield > s.t || e.boost > s.t || e.frozen > s.t)) {
        const shade = e.frozen > s.t ? '#cefaff' : e.shield > s.t ? '#45ffe1' : '#ffcf4b'
        ellipse(a, unit * 0.63, shade, shade + '29', 2)
        for (let j = 0; j < 4; j++) {
          const t = (animTime * 1.6 + j * 0.25) % 1
          ctx.fillStyle = shade
          ctx.fillRect(a.x + Math.cos(t * 3 + j * 1.5) * unit * 0.44, a.y - unit * t, 3, 6)
        }
      }
      if (unitType || build || e.kind === 'bridge' || highlighted) {
        const point = project(x, z, y + top(e))
        markers.push({
          e,
          point,
          sel,
          col,
          loss: loss.get(e.id),
          training: e.queue?.length ? 1 - Math.max(0, e.queue[0].time) / times[e.queue[0].type] : 0,
        })
      }
      if (sel && e.p === i) {
        let prev = e
        for (const dest of e.orders || []) {
          const target = dest.target ? seen.find((b) => b.id === dest.target) : dest
          route(prev, target, '#2a768d')
          prev = target
        }
        if (e.rally) route(e, e.rally, '#216583')
      }
      if (sel || highlighted || unitType || e.kind === 'relay') {
        const radius = unit * (build ? size(e) * 0.73 : e.kind === 'relay' ? 1.12 : 0.47 * size(e))
        ellipse(
          a,
          radius,
          sel ? '#f6ee98' : highlighted ? '#ffffff' : col,
          sel ? '#ffdf4b22' : '#0c15251a',
          sel ? 2.4 : 1.5,
        )
        if (sel && ['heater', 'hq', 'relay'].includes(e.type || e.kind))
          ellipse(a, unit * (e.type === 'hq' ? 9 : 6), '#ffd08982', '#ffc03d0c')
      }
      if (e.kind === 'relay' || (e.kind === 'ore' && lit === 1)) {
        const b = project(x, z, y + (e.kind === 'ore' ? 1.36 : 3.6))
        ctx.fillStyle = '#132131e6'
        ctx.strokeStyle = col
        ctx.lineWidth = 1.5
        ctx.beginPath()
        for (const [dx, dz] of [
          [0, -11],
          [10, 0],
          [0, 11],
          [-10, 0],
          [0, -11],
        ])
          ctx.lineTo(b.x + dx, b.y + dz)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = col
        ctx.font = 'bold 12px sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(e.kind === 'ore' ? '◆' : e.capture || '♨', b.x, b.y + 4)
      }
    }
    if (frame % 120 === 0) {
      const current = new Set(seen.map((e) => e.id))
      for (const id of motion.keys()) if (!current.has(id)) motion.delete(id)
    }
    if (game.tool?.type && game.mouse) {
      const { type, id } = game.tool,
        site = world(game.mouse.x, game.mouse.y, true)
      const ok = !canBuild(s, i, type, site.x, site.z, id)
      if (ghostKey !== type) {
        if (ghost) {
          scene.remove(ghost)
          ghost.geometry.dispose()
        }
        ghost = new T.Mesh(model(type, p.f, teamColors[0]), ghostMat)
        scene.add(ghost)
        ghostKey = type
      }
      const off = buildings[type].size === 2 ? 0.5 : 0
      ghost.visible = true
      ghost.position.set(site.x + off, height(s.land[key(site.x, site.z)]) + 0.04, site.z + off)
      ghostMat.color.set(ok ? '#16a987' : '#d43120')
      if (ok) {
        const preview = { ...site, type, p: i, f: p.f }
        const r = rangeOf(s, preview)
        if (r)
          ellipse(
            project(site.x, site.z, height(s.land[key(site.x, site.z)])),
            unit * r,
            '#10605d',
            '#19867a16',
          )
      }
    }
    for (const m of batches.values()) {
      if (m.silhouette) m.silhouette.count = m.count
      if (m.count) {
        if (m.geometry.attributes.stride) m.geometry.attributes.stride.needsUpdate = true
        m.instanceMatrix.needsUpdate = true
        m.instanceColor.needsUpdate = true
      }
    }
    renderer.render(scene, cam)
    const labels = drawMarkers(ctx, s, i, markers, unit, game, sight)
    battleEffects({
      ctx,
      unit,
      effects,
      labels,
      t: animTime,
      allied: (owner) => s.players[owner]?.team === p.team,
      low: game.low,
      width: w,
      height: h,
      at: (x, z, offset) => project(x, z, height(s.land[key(x, z)]) + offset),
    })
    if (game.mark && time - game.mark.time < 720)
      ellipse(
        project(game.mark.x, game.mark.z, 0.2),
        unit * (0.25 + (time - game.mark.time) / 800),
        '#ffde78',
        null,
        2.5,
      )
    const { drag, mouse, tool } = game
    if (tool?.type && mouse) {
      const dest = world(mouse.x, mouse.y, true)
      for (const b of drag && tool.type === 'wall' ? line(drag.tile, dest) : [dest]) {
        const good = !canBuild(s, i, tool.type, b.x, b.z, tool.id)
        for (const c of cells(tool.type, b.x, b.z)) {
          ctx.beginPath()
          for (const [dx, dz] of [
            [-0.5, -0.5],
            [0.5, -0.5],
            [0.5, 0.5],
            [-0.5, 0.5],
            [-0.5, -0.5],
          ]) {
            const v = project(c.x + dx, c.z + dz, height(s.land[key(c.x, c.z)]))
            ctx.lineTo(v.x, v.y)
          }
          ctx.fillStyle = good ? '#48d69499' : '#ff634b99'
          ctx.fill()
          ctx.strokeStyle = '#fcffff'
          ctx.stroke()
        }
      }
    } else if (drag && mouse && !tool) {
      ctx.fillStyle = '#83def728'
      ctx.strokeStyle = '#d5f7ff'
      ctx.lineWidth = 1
      ctx.fillRect(drag.x, drag.y, mouse.x - drag.x, mouse.y - drag.y)
      ctx.strokeRect(drag.x, drag.y, mouse.x - drag.x, mouse.y - drag.y)
    }
    if (s.weather.snow || !game.low) {
      for (let n = 0; n < (s.weather.cold ? 650 : s.weather.snow ? 320 : 55); n++) {
        ctx.fillStyle = 'rgba(255,255,255,' + (0.28 + (n % 6) * 0.09) + ')'
        ctx.fillRect(
          (n * 583.72 + time * (s.weather.cold ? 0.42 : 0.021) * (1 + (n % 4) * 0.1)) % w,
          (n * 219.234 + time * (0.034 + (n % 8) * 0.008)) % h,
          s.weather.cold ? 5 : 2,
          2,
        )
      }
    }
    if (frame++ % 4 === 0) {
      const k = mini.width / W
      for (let j = 0; j < W * H; j++) {
        map.fillStyle =
          s.land[j] < 0
            ? s.weather.ice
              ? '#addced'
              : '#296489'
            : p.fog[j]
              ? '#91a9b0'
              : p.seen[j]
                ? '#52646a'
                : '#253744'
        map.fillRect((j % W) * k, Math.floor(j / W) * k, k, k)
      }
      for (const e of seen) {
        const r =
          e.kind === 'tree'
            ? 1
            : e.kind === 'relay' || e.type === 'hq'
              ? 4
              : e.kind === 'building'
                ? 3
                : 2
        map.fillStyle =
          e.kind === 'tree'
            ? '#224338'
            : e.kind === 'bridge'
              ? '#b29172'
              : e.p === i
                ? '#5ce9fd'
                : color(s, i, e)
        if (e.kind !== 'bridge' || e.hp > 0) map.fillRect(e.x * k - r, e.z * k - r, 2 * r, 2 * r)
      }
      for (const e of effects)
        if (e.amount && e.to === i && e.kind !== 'heal') {
          map.beginPath()
          map.strokeStyle = '#ff734e'
          map.lineWidth = 2
          map.arc(e.x2 * k, e.z2 * k, 4 + 9 * Math.max(0, s.t - e.t), 0, Math.PI * 2)
          map.stroke()
        }
      map.beginPath()
      map.strokeStyle = 'white'
      map.lineWidth = 1.5
      for (const [x, y] of [
        [0, 0],
        [w, 0],
        [w, h],
        [0, h],
        [0, 0],
      ]) {
        const pos = world(x, y)
        map.lineTo(pos.x * k, pos.z * k)
      }
      map.stroke()
    }
  }
  return {
    draw,
    world,
    pick,
    pins,
    dispose() {
      for (const m of batches.values()) {
        m.silhouette?.material.dispose()
        m.silhouette?.dispose()
        m.geometry.dispose()
        m.dispose()
      }
      ghost?.geometry.dispose()
      ghostMat.dispose()
      marchMat.dispose()
      mat.dispose()
      ground.geometry.dispose()
      ground.material.dispose()
      border.geometry.dispose()
      border.material.dispose()
      sun.shadow.dispose()
      renderer.dispose()
    },
  }
}
