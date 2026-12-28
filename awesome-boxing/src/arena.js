import * as T from 'three'
import { eyeTime } from './presentation.js'
import { drawHands, eyeView, isEyeView } from './firstPerson.js'
import { auditorium, lightBanks } from './optics.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gallery } from './gallery.js'
import { mat, mesh } from './mesh.js'
import { oval, kits, stitch } from './equipment.js'
import { texture, loadActor } from './actor.js'
import { clamp, V, up, relative } from './pose.js'

function paint(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function fade(ctx, w, h) {
  const c = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5)
  c.addColorStop(0, '#fff')
  c.addColorStop(0.18, '#ffffff77')
  c.addColorStop(1, '#ffffff00')
  ctx.fillStyle = c
  ctx.fillRect(0, 0, w, h)
}
function canvas(ctx, w, h) {
  ctx.fillStyle = '#323d4d'
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = '#c6ced866'
  ctx.lineWidth = 6
  ctx.strokeRect(108, 108, w - 216, h - 216)
  ctx.translate(w / 2, h / 2)
  ctx.rotate(-0.29)
  ctx.beginPath()
  ctx.arc(0, 0, 414, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = '#d8dae38c'
  ctx.font = '248px Anton'
  ctx.textAlign = 'center'
  ctx.transform(1, 0, -0.12, 1, 0, 0)
  ctx.fillText('RINGSIDE', 0, 98)
  ctx.fillStyle = '#0f1c2db0'
  ctx.font = 'bold 58px "Barlow Condensed"'
  ctx.fillText('P R I M E   B O X I N G', 0, 196)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  for (let i = 0; i < 40000; i++) {
    const l = Math.random()
    ctx.fillStyle = l > 0.6 ? '#fff1' : '#0001'
    ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 7, 1)
  }
  for (let i = 0; i < 900; i++) {
    ctx.save()
    ctx.translate(Math.random() * w, Math.random() * h)
    ctx.rotate(Math.random() * 6.28)
    ctx.fillStyle = '#0c0c1619'
    for (let k = 0; k < 8; k++) ctx.fillRect(k * 2, Math.random() * 6, 1, Math.random() * 57)
    ctx.restore()
  }
}
const flat = (color, options) => new T.MeshBasicMaterial({ color, ...options })
function ropes(scene) {
  const lines = []
  const mats = [mat(0x102858), mat(0x928e87), mat(0x928e87), mat(0x931622)]
  // Tape wrap, scuffs and the fine raised overlap on the padded ropes.
  const binding = paint(1024, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d6d3d1'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 21000; i++) {
      ctx.fillStyle = Math.random() > 0.4 ? '#29242b19' : '#fff2'
      ctx.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 12, 1)
    }
    for (let i = -32; i < w; i += 32) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + 32, h)
      ctx.strokeStyle = '#25262d50'
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
  })
  binding.wrapS = T.RepeatWrapping
  binding.repeat.set(4, 1)
  for (const m of mats) {
    m.map = binding
    m.bumpMap = binding
    m.bumpScale = 0.008
    m.roughness = 0.62
  }
  const cushion = paint(96, 512, (ctx, w) => {
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.font = '62px Anton'
    for (const [i, c] of [...'RINGSIDE'].entries()) ctx.fillText(c, w * 0.5, 62 + i * 57)
  })
  for (let k = 0; k < 4; k++) {
    const group = new T.Group()
    group.rotation.y = k * Math.PI * 0.5
    scene.add(group)
    const cornerPost = new T.Group()
    cornerPost.rotation.y = group.rotation.y
    scene.add(cornerPost)
    const post = mat([kits[1], '#a09f9a', kits[0], '#9c9a97'][k], 0.48)
    mesh(cornerPost, new T.CylinderGeometry(0.07, 0.085, 1.56), mat(0x22262c), 3.18, 0.72, 3.18)
    post.bumpMap = binding
    post.bumpScale = 0.02
    const pad = stitch(
      cornerPost,
      post,
      [
        [-0.68, 0, 0],
        [-0.68, 0.118, 0.118],
        [-0.66, 0.13, 0.13],
        [-0.644, 0.126, 0.126],
        [-0.54, 0.133, 0.133],
        [-0.31, 0.128, 0.128],
        [-0.12, 0.132, 0.132],
        [0.12, 0.131, 0.131],
        [0.31, 0.129, 0.129],
        [0.58, 0.133, 0.133],
        [0.665, 0.129, 0.129],
        [0.676, 0.12, 0.12],
        [0.676, 0, 0],
      ],
      0.009,
    )
    pad.position.set(3.02, 0.82, 3.02)
    pad.castShadow = pad.receiveShadow = true
    for (const y of [-0.663, 0.666]) {
      const trim = mesh(pad, new T.TorusGeometry(0.13, 0.005, 6, 36), mat(0x15171c), 0, y, 0)
      trim.rotation.x = Math.PI / 2
    }
    const tag = mesh(
      pad,
      new T.PlaneGeometry(0.175, 1.04),
      flat(k % 2 ? 0x222226 : 0xb8b4b0, { map: cushion, transparent: true }),
      -0.096,
      0,
      -0.096,
    )
    tag.rotation.y = -2.356
    for (let n = 0; n < 4; n++) {
      const y = 0.36 + n * 0.305
      const points = Array.from({ length: 25 }, (_, i) =>
        V(i * 0.25 - 3, y - 0.019 * Math.sin((i * Math.PI) / 24), 3.03),
      )
      const geo = new T.TubeGeometry(new T.CatmullRomCurve3(points), 24, 0.019, 12, false)
      const strand = mesh(group, geo, mats[n])
      strand.receiveShadow = true
      const attr = geo.attributes.position
      const home = attr.array.slice()
      const bands = [-1.54, 0, 1.54].map((x) =>
        mesh(group, new T.BoxGeometry(0.042, 0.32, 0.043), mats[1], x, y + 0.15, 3.03),
      )
      if (n === 3) bands.forEach((b) => (b.visible = false))
      const vel = new Float32Array(25),
        pull = new Float32Array(25)
      lines.push((fighters, camera, dt, entering) => {
        const local = camera.position.clone().applyAxisAngle(up, -group.rotation.y)
        // Cull the camera-side rope and its adjoining corner independently.
        // A deformed rope can extend more than 30 cm past the unladen position.
        group.visible = !entering && local.z < 2.64
        cornerPost.visible = !entering && (local.x < 2.64 || local.z < 2.64)
        const near = fighters.map((f) => f.pose.chest.clone().applyAxisAngle(up, -group.rotation.y))
        for (let i = 1; i < 24; i++) {
          let force = 0
          for (const v of near)
            force = Math.max(
              force,
              clamp(v.z - 2.67, 0, 0.42) * Math.exp(-((i * 0.25 - 3 - v.x) ** 2) * 0.94),
            )
          vel[i] +=
            ((force - pull[i]) * 120 + 180 * (pull[i - 1] + pull[i + 1] - 2 * pull[i]) - vel[i] * 9) * dt
          pull[i] += dt * vel[i]
        }
        bands.forEach((b, j) => {
          b.position.z = 3.03 + pull[6 + j * 6]
          b.position.y = points[6 + j * 6].y + 0.15
        })
        for (let i = 0; i < attr.count; i++) attr.setZ(i, home[3 * i + 2] + pull[Math.floor(i / 13)])
        attr.needsUpdate = true
      })
    }
  }
  return (...args) => lines.forEach((fn) => fn(...args))
}
function corner(scene, hand) {
  const g = new T.Group()
  scene.add(g)
  const dark = mat(0x151820),
    silver = mat(0xcbd4d9, 0.22, 0.73),
    ice = mat(0x557183, 0.73, 0.01),
    cloth = mat(0xdde0e2)
  const stool = mesh(g, new T.CylinderGeometry(0.23, 0.23, 0.46, 18), dark)
  const wrist = new T.Group()
  g.add(wrist)
  const glove = hand.scene.getObjectByName('CornerHand')
  glove.material = mat(0x202637, 0.48)
  const grip = new T.Group()
  wrist.add(grip)
  grip.add(glove)
  grip.position.set(0.11, -0.012, 0.118)
  const sleeve = stitch(
    grip,
    [cloth, dark],
    [
      [-0.86, 0.11, 0.104],
      [-0.27, 0.068, 0.063],
      [-0.09, 0.05, 0.051],
      [-0.05, 0.044, 0.045],
      [-0.044, 0.045, 0.046, 0, 1],
      [-0.036, 0.047, 0.046, 0, 1],
      [-0.032, 0.038, 0.04, 0, 1],
      [-0.025, 0.038, 0.038, 0, 1],
      [-0.024, 0, 0, 0, 1],
    ],
    0.03,
  )
  sleeve.rotation.z = 1.57
  const bag = new T.Group(),
    pad = new T.Group(),
    cotton = new T.Group()
  wrist.add(bag, pad, cotton)
  stitch(
    bag,
    [ice, silver, cloth],
    [
      [-0.047, 0, 0],
      [-0.041, 0.055, 0.042],
      [-0.017, 0.069, 0.048],
      [0.012, 0.064, 0.043],
      [0.038, 0.035, 0.021],
      [0.042, 0.023, 0.022],
      [0.047, 0.023, 0.022, 0, 1],
      [0.05, 0.024, 0.023, 0, 2],
      [0.059, 0.024, 0.023, 0, 2],
      [0.06, 0, 0, 0, 2],
    ],
    0.049,
  )
  bag.position.set(0, -0.018, 0.029)
  oval(pad, silver, 0, 0, 0.013, 0.028, 0.016, 0.011)
  mesh(pad, new T.CylinderGeometry(0.005, 0.005, 0.087), silver, 0.009, 0, 0.044).rotation.x =
    Math.PI / 2
  mesh(pad, new T.CylinderGeometry(0.009, 0.009, 0.061), silver, 0.029, -0.01, 0.066)
  oval(cotton, cloth, 0, 0.004, 0.007, 0.009, 0.006, 0.012)
  mesh(cotton, new T.CylinderGeometry(0.002, 0.002, 0.128), cloth, 0, 0.004, 0.065).rotation.x =
    Math.PI / 2
  return (game, f, eyeCenter) => {
    g.visible = game.phase === 'corner'
    if (!g.visible) return
    stool.position.copy(f.pos)
    stool.position.y = 0.229
    const t = game.elapsed - (game.choice ? game.careTime : 0)
    const work = game.choice === 'Bleeding' ? 2 : game.choice === 'Swelling' ? 1 : 0
    const tool = !game.choice ? 0 : t < 4 ? work : Math.floor(t / 4 + work) % 3
    bag.visible = !!game.choice && !tool
    wrist.visible = !!game.choice
    pad.visible = tool === 1
    cotton.visible = tool === 2
    const injury = tool === 2 ? 'flow' : 'swelling'
    const side = f.eyes[0][injury] >= f.eyes[1][injury] ? 1 : -1
    wrist.rotation.y = f.yaw
    wrist.scale.set(side * 0.84, 0.84, 0.84)
    grip.rotation.set(0.06, -0.44, -0.21 + Math.sin(t * 2.9) * 0.074)
    grip.position.y = tool === 0 ? 0.014 : -0.027
    wrist.position.copy(
      relative(
        eyeCenter,
        f.yaw,
        side * (0.046 + Math.sin(t * 4) * 0.006),
        tool === 2 ? 0.012 : tool ? -0.013 : -0.064,
        0.004 + 0.07 * Math.pow(Math.cos(t * 1.5), 12),
      ),
    )
  }
}
function stadium(scene, tex, soft) {
  tex.flipY = true
  tex.wrapS = T.MirroredRepeatWrapping
  tex.repeat.x = 6
  const crowd = mesh(
    scene,
    new T.CylinderGeometry(14, 10.5, 5.76, 96, 1, true),
    flat(0xb7bfdd, { map: tex, side: T.BackSide }),
    0,
    1.78,
  )
  const metal = flat(0x1e2228)
  const flashes = []
  const bulbs = new T.InstancedMesh(
    new T.SphereGeometry(0.078, 12, 7),
    flat(new T.Color(2.9, 3.1, 3.55)),
    80,
  )
  scene.add(bulbs)
  const glow = (x, y, z, size, opacity) => {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color: 0xd9ebff,
        depthWrite: false,
        opacity,
        blending: T.AdditiveBlending,
      }),
    )
    light.position.set(x, y, z)
    light.scale.setScalar(size)
    scene.add(light)
    return light
  }
  const beamMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    vertexShader: `varying vec2 v;varying float plane;
     void main(){
       v=uv;
       vec4 eye=modelViewMatrix*vec4(position,1.);
       plane=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
       gl_Position=projectionMatrix*eye;
     }`,
    fragmentShader: `varying vec2 v;varying float plane;
    void main(){
      float ray=smoothstep(.16,.99,v.y)*pow(plane,1.75)*.091;
      gl_FragColor=vec4(.67,.80,1.,ray);
    }`,
  })
  const beams = []
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      x = Math.sin(a) * 7.15,
      z = Math.cos(a) * 7.15,
      y = 3.74 + 0.61 * Math.cos(a * 4)
    const row = mesh(scene, new T.BoxGeometry(1.44, 0.225, 0.13), metal, x, y, z)
    row.lookAt(0, 0, 0)
    row.updateMatrixWorld()
    for (let j = -2; j <= 2; j++)
      bulbs.setMatrixAt(
        i * 5 + j + 2,
        row.matrixWorld.clone().multiply(new T.Matrix4().makeTranslation(j * 0.281, 0, 0.185)),
      )
    glow(x * 0.956, y - 0.158, z * 0.956, 5.6, 0.079)
    glow(x * 0.951, y - 0.164, z * 0.951, 2.11, 0.28)
    glow(x * 0.944, y - 0.178, z * 0.944, 1.29, 0.33)
    // Lens scatter above the ring. Keep the lamp hardware behind the halos.
    glow(x * 0.916, y - 0.27, z * 0.916, 1.13, 0.38)
    if (i % 2 === 0) {
      const b = mesh(
        scene,
        new T.CylinderGeometry(0.22, 1.61, 7.83, 22, 1, true),
        beamMaterial,
        x * 0.51,
        y * 0.5,
        z * 0.51,
      )
      b.quaternion.setFromUnitVectors(up, V(x, y, z).normalize())
      beams.push(b)
    }
  }
  for (let i = 0; i < 82; i++) {
    const a = i * 2.4,
      h = Math.random() * 5,
      r = 10.78 + h * 0.45
    flashes.push(glow(Math.cos(a) * r, h + 0.22, Math.sin(a) * r, 1.38, 0))
  }
  // Ringside photographers, the upper gallery fascia and banks of practical lights.
  const fascia = new T.InstancedMesh(new T.BoxGeometry(1.495, 0.224, 0.13), flat(0xffffff), 48)
  const strip = new T.InstancedMesh(new T.BoxGeometry(1.46, 0.019, 0.026), flat(0xffffff), 48)
  const dots = []
  scene.add(fascia, strip)
  for (let i = 0; i < 48; i++) {
    const theta = (i * Math.PI) / 24
    const transform = new T.Matrix4().makeRotationY(theta)
    transform.setPosition(Math.sin(theta) * 11.35, 2.28, Math.cos(theta) * 11.35)
    fascia.setMatrixAt(i, transform)
    fascia.setColorAt(i, new T.Color(i % 4 === 0 ? 0x233354 : 0x101728))
    strip.setMatrixAt(i, transform.multiply(new T.Matrix4().makeTranslation(0, 0.114, -0.094)))
    strip.setColorAt(i, new T.Color(i % 6 >= 3 ? 0x99232c : 0x224dac))
    for (let j = -1; j < 2; j++) {
      const x = Math.sin(theta + 0.036 * j) * 11.18,
        z = Math.cos(theta + 0.036 * j) * 11.18
      if ((i * 5 + j) % 4 !== 0) dots.push(x, 2.04, z)
    }
  }
  const lamps = new T.BufferGeometry()
  lamps.setAttribute('position', new T.Float32BufferAttribute(dots, 3))
  const led = new T.Points(
    lamps,
    new T.PointsMaterial({
      map: soft,
      size: 0.139,
      transparent: true,
      depthWrite: false,
      color: 0xbadaff,
      sizeAttenuation: true,
      opacity: 0.38,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(led)
  return (game, dt, settings, quality) => {
    led.visible = quality > 0.65
    const sine = Math.sin(game.time * 3.6)
    crowd.material.color.setScalar(0.315 + game.energy * (0.26 + sine * 0.029))
    beams.forEach((b, i) => (b.visible = quality > 0.74 || i % 2 === 0))
    flashes.forEach((s, i) => {
      s.visible = s.material.opacity > 0.001 && (quality > 0.69 || i % 2 === 0)
      s.material.opacity = clamp(s.material.opacity - dt * 7)
      if (Math.random() < dt * (0.006 + 0.21 * game.energy ** 3))
        s.material.opacity = settings.flash * 0.69
    })
  }
}
function debris(scene, soft) {
  const max = 580,
    spots = [],
    points = new Float32Array(3 * max),
    colors = new Float32Array(3 * max)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const spray = new T.Points(
    geo,
    new T.PointsMaterial({
      map: soft,
      size: 0.022,
      transparent: true,
      opacity: 0.93,
      vertexColors: true,
      depthWrite: false,
    }),
  )
  scene.add(spray)
  spray.frustumCulled = false
  const stains = []
  function stain(x, z, size, color, opacity) {
    const s = mesh(
      scene,
      new T.PlaneGeometry(size, size * 1.7),
      flat(color, { map: soft, transparent: true, opacity, depthWrite: false }),
      x,
      0.004,
      z,
    )
    s.rotation.set(-Math.PI / 2, 0, Math.random() * 6)
    stains.push(s)
    if (stains.length > 110) {
      const old = stains.shift()
      scene.remove(old)
      old.material.dispose()
      old.geometry.dispose()
    }
  }
  return {
    reset() {
      spots.length = 0
      for (const s of stains) {
        scene.remove(s)
        s.material.dispose()
        s.geometry.dispose()
      }
      stains.length = 0
    },
    emit(e, blood) {
      if (e.type === 'step') stain(e.at.x, e.at.z, 0.16, 0x130e0e, 0.36)
      if (e.type !== 'impact' || e.blocked) return
      for (let j = 0; j < e.weight * (e.body ? 3 : 6) && spots.length < max; j++) {
        const red = blood && Math.random() < e.blood * 0.73
        const velocity = e.dir
          .clone()
          .multiplyScalar(0.16 + Math.random() * 0.64)
          .add(
            V()
              .randomDirection()
              .multiplyScalar(0.25 + Math.random() * 1.91),
          )
        velocity.y += 0.43
        spots.push({ pos: e.contact.clone(), velocity, red })
      }
    },
    update(dt) {
      for (let i = spots.length - 1; i >= 0; i--) {
        const s = spots[i]
        s.velocity.y -= dt * 9.81
        s.pos.addScaledVector(s.velocity, dt)
        if (s.pos.y < 0) {
          if (s.red && Math.random() < 0.19) stain(s.pos.x, s.pos.z, 0.046, 0x730000, 0.88)
          spots.splice(i, 1)
        }
      }
      spots.forEach((s, i) => {
        s.pos.toArray(points, i * 3)
        colors.set(s.red ? [0.49, 0.002, 0.001] : [1, 1, 1], i * 3)
      })
      geo.setDrawRange(0, spots.length)
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true
    },
  }
}
export async function stage(element) {
  await Promise.all([
    document.fonts.load('48px Anton'),
    document.fonts.load('bold 20px "Barlow Condensed"'),
  ])
  const renderer = new T.WebGLRenderer({
    canvas: element,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.03
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(40, 1, 0.032, 70)
  const lens = auditorium(renderer, scene)
  const reflections = renderer.extensions.has('EXT_color_buffer_float') ? lightBanks(renderer) : null
  scene.environment = reflections?.texture ?? null
  scene.environmentIntensity = 0.68
  scene.fog = new T.FogExp2(0x111823, 0.045)
  const [faces, physiques, leather, kit] = await Promise.all(
    ['faces.png', 'physiques.png', 'leather.png', 'kit.png'].map((file) => texture(file)),
  )
  const maps = { faces, physiques, leather, kit }
  const [red, blue, stands, hand] = await Promise.all([
    loadActor(scene, 0, maps),
    loadActor(scene, 1, maps),
    texture('crowd.png'),
    new GLTFLoader().loadAsync('/media/hand.glb'),
  ])
  const spectators = await gallery(lens.background, [red, blue])
  const light = new T.DirectionalLight(0xfff2e7, 2.22)
  light.position.set(2.3, 5.1, 3.4)
  light.castShadow = true
  Object.assign(light.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 0.3, far: 14 })
  light.shadow.mapSize.set(1536, 1536)
  light.shadow.normalBias = 0.013
  light.shadow.bias = -0.0005
  light.shadow.radius = 2
  const rim = new T.DirectionalLight(0xc6daff, 5.35)
  rim.position.set(-2.5, 3, -3)
  const fill = new T.DirectionalLight(0xffecd8, 0.8)
  scene.add(light, rim, fill, new T.HemisphereLight(0xf6f7ff, 0xc8c2ce, 1.08))
  scene.traverse((obj) => {
    if (obj.isLight) obj.layers.enable(1)
  })
  const soft = paint(128, 128, fade)
  const crowd = stadium(lens.background, stands, soft),
    spray = debris(scene, soft),
    rope = ropes(scene),
    work = corner(scene, hand)
  const canvasMat = mat(0x939696, 0.89, 0, { map: paint(2048, 2048, canvas) })
  canvasMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      vec2 center=vMapUv-.5;
      float falloff=smoothstep(.06,.34,dot(center,center));
      diffuseColor.rgb*=1.-.76*falloff;
    `,
    )
  }
  const ring = mesh(scene, new T.PlaneGeometry(7, 7), canvasMat)
  ring.receiveShadow = true
  ring.rotation.x = -Math.PI * 0.5
  const runway = mesh(scene, new T.BoxGeometry(14, 0.32, 1.7), mat(0x282b33), 0, -0.17, 0)
  for (let i = -7; i <= 7; i++)
    for (const s of [-1, 1])
      mesh(
        runway,
        new T.BoxGeometry(0.95, 0.021, 0.033),
        flat(i < 0 ? 0xff273b : 0x6c98fd),
        i,
        0.139,
        s * 0.8,
      )
  const shades = [0, 1, 2, 3].map(() => {
    const d = mesh(
      scene,
      new T.PlaneGeometry(0.54, 0.58),
      flat(0x080614, { map: soft, transparent: true, opacity: 0.93, depthWrite: false }),
    )
    d.rotation.x = -Math.PI / 2
    return d
  })
  const target = V()
  const kick = V()
  let last = '',
    kickAge = 1,
    moving = 0,
    quality = 1,
    avg = 0.016,
    n = 0
  return {
    reset() {
      spray.reset()
      last = ''
      kickAge = 1
      moving = 0
    },
    emit(e, s) {
      spray.emit(e, s.blood)
      if (e.type === 'impact') {
        kick
          .copy(e.dir)
          .normalize()
          .multiplyScalar(clamp(e.weight * 0.0026, 0, 0.043) * (e.blocked ? 0.22 : 1))
        kickAge = 0
      }
    },
    draw(game, s, seconds) {
      const dt = clamp(seconds, 0, 0.034)
      if (s.graphics === 'Auto') {
        avg = avg * 0.955 + seconds * 0.045
        if (++n % 75 === 0) {
          quality = clamp(quality + (avg > 0.021 ? -0.1 : avg < 0.017 ? 0.05 : 0), 0.58, 1)
        }
      } else quality = s.graphics === 'High' ? 1 : 0.65
      const w = element.clientWidth,
        h = element.clientHeight,
        scale = Math.min(1.5, window.devicePixelRatio) * quality
      if (element.width !== Math.floor(w * scale) || element.height !== Math.floor(h * scale)) {
        renderer.setSize(w * scale, h * scale, false)
      }
      cam.aspect = w / h
      light.castShadow = quality > 0.62
      const { phase, f, elapsed: t, player } = game
      runway.visible = phase === 'walk' && t < 6.3
      const me = f[player]
      const fp = isEyeView(game, s.camera)
      const view = fp ? eyeView(game, cam.aspect) : null
      let to, from, angle
      const mid = f[0].pose.chest.clone().lerp(f[1].pose.chest, 0.5)
      const dist = f[0].pos.distanceTo(f[1].pos)
      if (phase === 'walk' && t < 6.3) {
        const who = f[t > 3.15 ? 1 : 0]
        to = who.pose.chest.clone()
        to.y += 0.095
        from = relative(to, who.yaw, 0.46, 0.025, 1.57)
        angle = 33
      } else if (phase === 'corner') {
        to = relative(me.pose.head, me.yaw, -0.118, -0.085, 0)
        from = relative(to, me.yaw, -0.17 + 0.047 * Math.sin(t * 0.49), 0.045, 0.73)
        angle = 40
      } else if (fp) {
        from = view.from
        to = view.to
        angle = view.angle
      } else if (phase === 'count' || phase === 'replay') {
        const down = f[game.down]
        to = down.pose.head.clone().lerp(down.pose.hip, 0.68)
        const replay = phase === 'replay'
        from = relative(to, (replay ? -0.54 : 0.35) + t * 0.153, 0.25, replay ? 0.47 : 1.42, 2.85)
        // Hold the elevated angle, then reveal the neutral corner as the boxer rises.
        const wide =
          !replay && !game.out && !game.stop
            ? T.MathUtils.smoothstep(t, game.getUp - 1.42, game.getUp)
            : 0
        if (wide > 0) {
          to.lerp(mid, wide)
          const radius = Math.max(3.4, ((dist + 2.35) / cam.aspect) * 1.27)
          const angle = 0.35 + t * 0.153 + Math.atan2(0.25, 2.85)
          const endAngle = 0.35 + game.getUp * 0.153 + Math.atan2(0.25, 2.85)
          const turn = f[0].yaw - Math.PI / 2 + 0.14 - endAngle
          const pan = angle + wide * (endAngle - angle + Math.atan2(Math.sin(turn), Math.cos(turn)))
          from = relative(to, pan, 0, 1.42 + 0.3 * wide, 2.86 + (radius - 2.86) * wide)
        }
        angle = 44
      } else {
        // Tight ringside lens at punching distance, widening to keep both
        // fighters and their feet in frame as they step out of range.
        // Ease out to show the footwork when the fighters circle or step in.
        const travel = clamp(Math.max(f[0].speed, f[1].speed) * 1.21)
        moving += (travel - moving) * (1 - Math.exp(-dt * (travel > moving ? 7 : 2)))
        const wide = Math.max(moving, T.MathUtils.smoothstep(dist, 1.21, 1.85))
        const tight = 1 - wide
        to = mid
        to.y = 0.982 + 0.319 * tight
        // At infighting range a more side-on view keeps the near glove
        // from masking the other boxer's face.
        const offset =
          (0.34 * Math.sin(game.time * 0.26 + 0.58) + 0.08) *
          (0.69 + 0.31 * tight) *
          (0.26 + 0.74 * T.MathUtils.smoothstep(dist, 0.98, 1.25))
        const span = Math.max(1.51 + 1.01 * wide, (dist + 1.28) / cam.aspect)
        const range = Math.max(3.54, 0.86 * dist + 2.56)
        angle = (2 * Math.atan(span / (2 * range)) * 180) / Math.PI
        from = relative(to, f[0].yaw - Math.PI / 2 + offset, 0, -0.083 + 0.22 * wide, range)
      }
      const key =
        (phase === 'ready' ? 'fight' : phase) +
        fp +
        (phase === 'walk' && t >= 3.15) +
        (phase === 'walk' && t > 6.3)
      const blend = last !== key || fp ? 1 : 1 - Math.exp(-dt * 10)
      last = key
      cam.position.lerp(from, blend)
      target.lerp(to, blend)
      cam.near = fp ? 0.012 : phase === 'fight' ? 1.12 : 0.032
      cam.fov += (angle - cam.fov) * blend
      cam.updateProjectionMatrix()
      cam.lookAt(target)
      if (fp) cam.rotateZ(view.roll)
      const azimuth = Math.atan2(cam.position.x - target.x, cam.position.z - target.z)
      fill.position.set(Math.sin(azimuth - 0.43) * 4, 1.2, Math.cos(azimuth - 0.43) * 4)
      rim.position.set(-Math.sin(azimuth + 0.46) * 4, 3.62, -Math.cos(azimuth + 0.46) * 4)
      // Short directional kick with a single damped rebound.
      if (kickAge < 0.32 && s.shake) {
        const local = kick.clone().applyQuaternion(cam.quaternion.clone().invert())
        const pulse = Math.cos(27 * kickAge) * Math.exp(-14 * kickAge) * s.shake
        cam.rotateX((local.y * 0.84 + 0.32 * kick.length()) * pulse)
        cam.rotateY(-local.x * 0.61 * pulse)
        cam.rotateZ((local.x * 0.26 + local.z * 0.14) * pulse)
      }
      kickAge += seconds
      cam.updateMatrixWorld()
      for (const [i, actor] of [red, blue].entries()) {
        actor.update(
          f[i],
          game.time,
          fp && i === player,
          s.blood,
          fp ? cam : null,
          phase === 'count' ? T.MathUtils.smoothstep(t, 0.12, eyeTime) : 0,
        )
        for (const [j, k] of ['l', 'r'].entries()) {
          const foot = f[i].pose['foot' + k],
            blob = shades[i * 2 + j]
          blob.position.set(foot.x, 0.005, foot.z)
          blob.material.opacity = clamp(1.23 - foot.y * 4)
        }
      }
      spectators(game, quality)
      crowd(game, dt, s, quality)
      spray.update(dt)
      work(game, me, (player ? blue : red).eyeCenter)
      rope(f, cam, dt, phase === 'walk' && t < 6.3)
      lens.render(cam, quality, phase === 'corner' || fp ? 0.016 : phase === 'walk' ? 0.013 : 0.0105)
      renderer.render(scene, cam)
      if (fp) drawHands(renderer, scene, cam)
    },
    dispose() {
      lens.dispose()
      reflections?.dispose()
      for (const group of [scene, lens.background])
        group.traverse((o) => {
          o.geometry?.dispose()
          for (const m of [o.material].flat())
            if (m) {
              m.map?.dispose()
              m.normalMap?.dispose()
              m.dispose()
            }
        })
      for (const t of Object.values(maps)) t.dispose()
      renderer.dispose()
    },
  }
}
