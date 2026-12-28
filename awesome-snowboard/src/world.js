import * as T from 'three'
import { clamp, mix, rand, height } from './mountain.js'
import { cameraRig } from './camera.js'
import { powder } from './spray.js'
import { slideAt } from './sim.js'
import { terrain, scenery } from './terrain.js'
import { makeRider, box, beam, ball, dispose } from './rider.js'

export const cameras = ['Follow', 'Helmet', 'Chest', 'Drone', 'Orbit']
function helicopter(scene) {
  const h = new T.Group()
  scene.add(h)
  const orange = 0xfe4d18,
    dark = 0x1c2a39
  ball(h, orange, 1.25, 1.15, 2.39, 0, 0, 0)
  ball(h, 0x183452, 1.22, 0.86, 1.55, 0, 0.21, -1.02)
  beam(h, orange, 0.22, [0, 0.2, 1], [0, 1, 6.2])
  box(h, orange, 0.14, 1.65, 0.69, 0, 1.45, 5.97)
  for (const i of [-1, 1]) {
    box(h, dark, 0.101, 1, 1.58, i * 1.18, 0.14, -0.17)
    beam(h, dark, 0.07, [i, -1.33, -1.84], [i, -1.33, 1.72])
    for (const s of [-1, 1]) beam(h, dark, 0.067, [i * 0.55, -0.41, s], [i, -1.33, s])
  }
  beam(h, dark, 0.108, [0, 0.8, 0], [0, 1.71, 0])
  const rotor = box(h, dark, 11, 0.043, 0.14, 0, 1.7, 0)
  return (p, t) => {
    h.visible = (p.drop === 0 || p.drop === 2) && p.age < 7
    h.position.set(p.x - 4.5 - p.age * 1.5, height(p.x, p.s) + 10 + p.age * 2, -p.s - 3 + p.age * 1.6)
    h.rotation.y = 0.75
    rotor.rotation.y = t * 32
  }
}
function vapor() {
  const can = document.createElement('canvas')
  can.width = can.height = 64
  const ctx = can.getContext('2d'),
    g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,.96)')
  g.addColorStop(0.32, 'rgba(255,255,255,.6)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(can)
}
function storm(scene) {
  const count = 4200,
    g = new T.BufferGeometry(),
    a = new T.BufferAttribute(new Float32Array(3 * count), 3)
  g.setAttribute('position', a)
  const m = new T.PointsMaterial({
    map: vapor(),
    color: 0xffffff,
    size: 0.088,
    opacity: 0.86,
    transparent: true,
    depthWrite: false,
  })
  const flakes = new T.Points(g, m)
  flakes.frustumCulled = false
  scene.add(flakes)
  const geometry = new T.IcosahedronGeometry(1, 1),
    snow = new T.MeshLambertMaterial({ color: 0xeaf5ff, flatShading: true })
  const plume = new T.InstancedMesh(geometry, snow, 440)
  scene.add(plume)
  plume.frustumCulled = false
  const dummy = new T.Object3D()
  return (p, t, events, white) => {
    flakes.visible = white > 0.01
    if (flakes.visible) {
      flakes.position.set(p.x, p.y, -p.s)
      m.opacity = white * 0.95
      for (let i = 0; i < count; i++) {
        const x = ((i * 7.323 + t * 13) % 46) - 23,
          y = 13 - ((i * 3.384911 + t * 4) % 30),
          z = ((i * 13.635 + t * 12) % 40) - 30
        a.setXYZ(i, x, y, z)
      }
      a.needsUpdate = true
    }
    plume.count = 0
    for (const event of events) {
      const f = slideAt(event, t)
      if (!f.active || Math.abs(f.s - p.s) > 390) continue
      for (let i = 0; i < 215 && plume.count < 440; i++) {
        const x = f.x + f.r * (rand(i) * 2 - 1),
          s = f.s - 55 * rand(i + 633)
        const radius = 3 + 5 * rand(i + 99)
        dummy.position.set(x, height(x, s) + radius * (0.74 + Math.sin(t * 5 + i) * 0.3), -s)
        dummy.scale.setScalar(radius)
        dummy.rotation.set(t * 2, i, t)
        dummy.updateMatrix()
        plume.setMatrixAt(plume.count++, dummy.matrix)
      }
    }
    plume.instanceMatrix.needsUpdate = true
  }
}
// Camera-local sleeves keep the two close perspectives outside the rider mesh.
function sleeves(camera) {
  const rig = new T.Group()
  camera.add(rig)
  const arms = []
  for (const side of [-1, 1]) {
    const a = new T.Group()
    rig.add(a)
    arms.push(a)
    const shell = beam(a, 0xf45113, 0.075, [0, -0.23, 0.14], [0, 0, -0.03])
    shell.scale.y = 1.2
    beam(a, 0x212531, 0.075, [0, -0.042, 0.006], [0, 0, -0.04])
    const glove = ball(a, 0x10131a, 0.066, 0.101, 0.059, 0, 0.033, -0.074)
    glove.rotation.x = -0.74
    ball(a, 0x252d3a, 0.032, 0.024, 0.047, -side * 0.051, 0.058, -0.105)
    a.rotation.z = -side * 0.45
    a.traverse((o) => {
      o.castShadow = false
    })
  }
  return (p, v) => {
    rig.visible = v === 1 || v === 2
    if (!rig.visible) return
    arms.forEach((a, i) => {
      const side = i ? 1 : -1
      const load = p.load ?? p.edge,
        lag = p.shoulders ?? p.lean,
        reach = p.reach || 0
      const pump = clamp((p.flexRate || 0) * 0.018, -0.12, 0.12)
      const grab = side === (p.trick === 'Nose grab' ? -1 : 1) ? reach : 0
      a.position.set(
        side * (0.56 + 0.09 * Math.abs(load) - 0.15 * grab) - 0.14 * lag,
        -(v === 2 ? 0.55 : 0.665) -
          side * (0.109 * load + 0.098 * lag) +
          0.081 * Math.abs(load) +
          0.065 * p.charge +
          pump -
          0.18 * grab +
          0.07 * reach +
          0.015 * Math.sin(p.age * 8 + i),
        -0.54 - side * 0.092 * (load - lag) - 0.065 * p.weight,
      )
      a.rotation.x = -p.charge * 0.31 - 0.19 * load + 0.34 * grab
      a.rotation.z = -side * 0.45 - 0.24 * lag
    })
  }
}
function winch(scene) {
  const line = beam(scene, 0xd77f2c, 0.012, [0, 0, 0], [0, 1, 0])
  const anchor = box(scene, 0xff7836, 0.43, 1.12, 0.43, 0, 0, 0)
  const up = new T.Vector3(0, 1, 0)
  return (p) => {
    line.visible = anchor.visible = p.winch > 0
    if (!line.visible) return
    const from = new T.Vector3(p.x + 0.16, p.y + 0.87, -p.s)
    const s = p.anchor
    anchor.position.set(0, height(0, s) + 0.52, -s)
    const v = anchor.position.clone().sub(from)
    line.position.copy(from).lerp(anchor.position, 0.5)
    line.scale.y = v.length()
    line.quaternion.setFromUnitVectors(up, v.normalize())
  }
}
function atmosphere(scene, tex) {
  tex.wrapS = T.MirroredRepeatWrapping
  const uniforms = { pano: { value: tex }, dusk: { value: 0 }, snowy: { value: 0 } }
  const sky = new T.Mesh(
    new T.SphereGeometry(1200, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
 uniform sampler2D pano;uniform float dusk,snowy;varying vec3 v;
 void main(){
 vec3 d=normalize(v);
 vec2 uv=vec2(.49+atan(d.x,-d.z)*.31830988618,.608+asin(d.y)*1.02);
 vec3 c=texture2D(pano,uv).rgb;
 c=mix(c,vec3(.028,.16,.38),smoothstep(.89,1.47,uv.y));
 c=mix(c,vec3(.51,.68,.84),1.-smoothstep(-.13,.12,uv.y));
 vec3 amber=c*vec3(1.46,.67,.57)+vec3(.29,.043,.024)*pow(max(0.,1.-abs(d.y-.12)),6.);
 c=mix(c,amber,dusk);
 float sun=distance(d,normalize(vec3(-.62,.26,-1.)));
 c+=vec3(1.,.84,.56)*(.044/max(.011,sun)-.017);
 gl_FragColor=vec4(mix(c,vec3(.77,.83,.88),snowy*.99),1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  sky.renderOrder = -8
  scene.add(sky)
  return (cam, dusk, snowy) => {
    sky.position.copy(cam.position)
    uniforms.dusk.value = dusk
    uniforms.snowy.value = snowy
  }
}
function postprocess(renderer) {
  const target = new T.WebGLRenderTarget(1, 1, { samples: 0 })
  const screen = new T.Scene(),
    cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    img: { value: target.texture },
    fish: { value: 0 },
    sun: { value: new T.Vector2() },
    storm: { value: 0 },
    frost: { value: 0 },
  }
  const quad = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
 varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,
      fragmentShader: `
 varying vec2 v; uniform sampler2D img;uniform float fish,storm,frost;uniform vec2 sun;
 void main(){
  vec2 u=v-.5;float r=dot(u,u);
  vec2 q=u*(1.+fish*(1.55*r-.35))+.5;
  vec3 col=texture2D(img,clamp(q,vec2(.001),vec2(.999))).rgb;
  float shade=1.-r*.52;
  float noise=fract(sin(dot(floor(v*700.),vec2(12.73,73.54)))*43758.13);
  col=mix(col,vec3(.78,.87,.92),smoothstep(.18,.49,r)*frost*noise);
  col*=shade;
  vec2 l=sun-.5;
  float halo=pow(max(0.,1.-length(u-l)*1.5),6.);
  float ghost=max(0.,1.-distance(u,-.46*l)*20.)+max(0.,1.-distance(u,-.86*l)*31.);
  col+=max(0.,1.-storm)*vec3(1.,.7,.42)*(halo*.45+ghost*.104)*clamp(1.2-length(l),0.,1.);
  if(any(greaterThan(abs(q-.5),vec2(.5))))col=vec3(.002);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`,
    }),
  )
  screen.add(quad)
  return {
    resize: (w, h) => target.setSize(w, h),
    render(scene, camera, fish, snow, frost) {
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      const s = camera.position
        .clone()
        .add(new T.Vector3(-62, 26, -100))
        .project(camera)
      uniforms.sun.value.set(s.x * 0.5 + 0.5, s.z > 1 ? 8 : s.y * 0.5 + 0.5)
      uniforms.fish.value = fish
      uniforms.storm.value = snow
      uniforms.frost.value = frost
      renderer.render(screen, cam)
    },
  }
}
export function createWorld(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const post = postprocess(renderer),
    scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.045, 1650)
  const loader = new T.TextureLoader()
  const range = loader.load(import.meta.env.BASE_URL + 'range.png'),
    trees = loader.load(import.meta.env.BASE_URL + 'tree.png')
  range.colorSpace = trees.colorSpace = T.SRGBColorSpace
  const env = loader.load(import.meta.env.BASE_URL + 'range.png')
  env.colorSpace = T.SRGBColorSpace
  env.mapping = T.EquirectangularReflectionMapping
  const hemi = new T.HemisphereLight(0xc2e1ff, 0xaac3e6, 1.7),
    sun = new T.DirectionalLight(0xffefd3, 1.86)
  scene.add(hemi, sun, sun.target)
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, { left: -37, right: 37, top: 37, bottom: -37, near: 0.2, far: 210 })
  sun.shadow.bias = -0.00022
  sun.shadow.normalBias = 0.014
  scene.fog = new T.FogExp2(0xbad3e9, 0.004)
  const focus = new T.Vector4()
  const aim = cameraRig(camera, focus)
  const land = terrain(scene),
    props = scenery(scene, trees, focus),
    sky = atmosphere(scene, range),
    chopper = helicopter(scene),
    wind = storm(scene),
    spray = powder(scene, focus)
  scene.add(camera)
  const hands = sleeves(camera),
    tow = winch(scene)
  const actors = new Map()
  let lastSky = -1,
    white = 0,
    dusk = 0,
    previous = -5,
    lastWidth = 0,
    lastHeight = 0
  const fog = new T.Color(0xbad3e9),
    pink = new T.Color(0xf8b096),
    cloud = new T.Color(0xe7f0f6)
  const day = new T.Color(0xfff5db),
    evening = new T.Color(0xff9b65)
  function draw({ p, snow, time, people, events, view, scale = 1, locked = false }) {
    const v = view.mode
    const dt = clamp(time - previous, 0, 0.1)
    const snap = previous < 0 || Math.abs(time - previous) > 0.3 || lastSky < 0
    previous = time
    const sw = locked && lastWidth ? lastWidth : Math.round((canvas.clientWidth * scale) / 2) * 2,
      sh = locked && lastHeight ? lastHeight : Math.round((canvas.clientHeight * scale) / 2) * 2
    if (sw !== lastWidth || sh !== lastHeight) {
      renderer.setSize(sw, sh, false)
      post.resize(sw, sh)
      lastWidth = sw
      lastHeight = sh
    }
    camera.aspect = sw / sh
    camera.fov = (view.fov || [61, 86, 88, 54, 58][v]) + p.speed * 0.14
    camera.updateProjectionMatrix()
    const cond = snow.sky
    const transition = snap ? 1 : 1 - Math.exp(-dt * 2.9)
    white = mix(white, cond === 2 ? 1 : 0, transition)
    dusk = mix(dusk, cond === 1 ? 1 : 0, transition)
    lastSky = cond
    sun.color.copy(day).lerp(evening, dusk)
    sun.intensity = (1.95 + dusk * 0.39) * (1 - white * 0.88)
    hemi.intensity = 1.78 - 0.55 * dusk + 0.57 * white
    scene.fog.color.copy(fog).lerp(pink, dusk).lerp(cloud, white)
    scene.fog.density = 0.0034 + white * 0.052
    sun.target.position.set(p.x, p.y, -p.s)
    sun.position.set(p.x - 60 + Math.sin(time * 0.009) * 38, p.y + 68 - 36 * dusk, -p.s - 38)
    land(p, snow)
    props(p, time)
    chopper(p, time)
    wind(p, time, events, white)
    spray(p, sh, dusk, snap)
    hands(p, v)
    tow(p)
    for (const [id, obj] of actors)
      if (id !== 'self' && !people.some((e) => e.id === id)) {
        dispose(obj.root)
        actors.delete(id)
      }
    for (const { id, p: a } of [{ id: 'self', p }, ...people]) {
      const pov = id === 'self' && (v === 1 || v === 2)
      let r = actors.get(id)
      if (!r || r.index !== a.board) {
        if (r) dispose(r.root)
        r = makeRider(a.board, env, id !== 'self')
        scene.add(r.root)
        actors.set(id, r)
      }
      r.root.visible = id === 'self' || Math.hypot(a.x - p.x, a.s - p.s) > 0.7
      const pose = r.pose(a, time, pov)
      if (id === 'self') aim(p, pose, view, snap)
    }
    sky(camera, dusk, white)
    post.render(scene, camera, view.fish, white, v === 1 || v === 2 ? p.frost : 0)
  }
  return { draw, renderer }
}
