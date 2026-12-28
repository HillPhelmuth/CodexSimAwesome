import { ground, sunDirection } from './field.js'
import { village } from './village.js'
import * as T from 'three'
import { models, softTexture } from './models'
import { clamp, EYE, randomStream, aperture, optic } from './sim'

const vertexShader = `
 varying vec2 v;
 void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}
`
function quad(uniforms, fragment, transparent = false) {
  const m = new T.ShaderMaterial({
    vertexShader,
    fragmentShader: 'varying vec2 v;\n' + fragment,
    transparent,
    depthTest: false,
    depthWrite: false,
    uniforms,
  })
  const obj = new T.Mesh(new T.PlaneGeometry(2, 2), m)
  obj.frustumCulled = false
  return obj
}
// Distant peaks are projected from the view ray, independent of camera translation.
const backdrop = `
uniform sampler2D plate;
uniform vec4 frame;
uniform float sun,rain,flash;
void main(){
 vec2 slope=(v-.5)*frame.zw;
 float elevation=frame.y+atan(slope.y,length(vec2(1.,slope.x)));
 float heading=frame.x+atan(slope.x);
 vec2 uv=vec2(.5+heading*1.48,.466+elevation*3.04);
 vec3 col=texture2D(plate,vec2(uv.x,clamp(uv.y,.02,.992))).rgb;
 vec3 sky=mix(vec3(.137,.263,.505),vec3(.046,.127,.225),smoothstep(.98,2.1,uv.y));
 col=mix(col,sky,smoothstep(.90,1.012,uv.y));
 col*=mix(vec3(.55,.69,.84),vec3(1.08,1.02,.96),sun);
 col=mix(col,vec3(.29,.36,.42),.54*rain);
 gl_FragColor=vec4(col+flash*.43,1.);
 #include <colorspace_fragment>
}`
// Separate image sampled in lens space. Refraction stays centered on the reticle.
const glass = `
 uniform sampler2D lens;
 uniform vec2 viewport;
 uniform float size,clock,breeze,heat,relief,glint,shade,field;
 uniform vec2 axis;
 uniform vec4 panes[2];
 void main(){
 vec2 p=(v-.5)*viewport/size;
 float r=length(p);
 if(r>.501)discard;
 vec2 q=p*(1.+.086*r*r);
 q.y+=.00093*heat*(sin(55.*p.x-clock*breeze)+sin(83.*p.x-1.5*breeze*clock+7.*p.y))*smoothstep(.0,.32,r);
 // Sample a slightly displaced ray where a standing windbreak intersects the field.
 for(int i=0;i<2;i++){
 vec4 pane=panes[i];
 vec2 local=(axis+q*field-pane.xy)/max(pane.zw,vec2(.00001));
 if(pane.z>0. && max(abs(local.x),abs(local.y))<1.){
 q.x+=(.000051+sin(local.y*6.)*.000012)/field;
 }
 }
 vec2 uv=.5+q*.954;
 vec2 split=p*r*r*.017;
 vec3 c=vec3(texture2D(lens,uv+split).r,texture2D(lens,uv).g,texture2D(lens,uv-split).b);
 float edge=length(p+vec2(relief*.058,relief*.02));
 float rim=smoothstep(.37-relief*.09,.507-relief*.05,edge);
 c=c*vec3(.975,1.014,1.035)*(1.05-.62*r*r);
 c+=vec3(.31,.17,.055)*glint*pow(max(0.,1.-length(p-vec2(-.28,.34))*1.6),2.);
 c*=1.-shade*.55*smoothstep(.23,.5,r);
 c=mix(c,vec3(.009,.015,.018),rim*.98);
 gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
 }
`
const u = (value) => ({ value })
function environment(scene, s) {
  const rand = randomStream(82),
    soft = softTexture(),
    clouds = []
  for (const [x, y] of [
    [-11.9, 12.15],
    [-28.4, 11.1],
    [20.6, 10.6],
  ]) {
    for (let i = 0; i < 16; i++) {
      const puff = new T.Sprite(
        new T.SpriteMaterial({ map: soft, transparent: true, color: 0xe3e1d9, depthWrite: false }),
      )
      scene.add(puff)
      clouds.push({ x, y, puff, phase: i / 16 })
    }
  }
  const flags = []
  for (const [x, d, y] of [
    [-10, 183, 3.9],
    [15.8, 204, 3.35],
    [-9.3, 88, 6.5],
    [6.1, 45, 10.31],
  ]) {
    const pole = new T.Mesh(
      new T.CylinderGeometry(0.018, 0.034, y, 8),
      new T.MeshStandardMaterial({ color: 0x8c8b81 }),
    )
    pole.position.set(x, ground(x, d) + y / 2, -d)
    scene.add(pole)
    const g = new T.PlaneGeometry(1.2, 0.69, 14, 3)
    const flag = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        vertexShader:
          'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 v; uniform float t; void main(){float d=abs(v.x-.5)*1.9; float c=step(abs(v.y+d-.76),.08)*step(d,.42)+step(abs(v.y-.083),.05);gl_FragColor=vec4(mix(vec3(.12,.15,.13),vec3(.98,.64,.18),c)*(.86+.14*sin(v.x*13.-t)),1.);}',
        uniforms: { t: u(0) },
      }),
    )
    flag.position.set(x, ground(x, d) + y - 0.44, -d)
    flag.frustumCulled = false
    scene.add(flag)
    flags.push(flag)
  }
  const screen = Array.from({ length: 50 }, (_, i) => {
    const puff = new T.Sprite(
      new T.SpriteMaterial({
        map: soft,
        color: i % 3 ? 0xe7e7df : 0xb0b4b1,
        depthWrite: false,
        transparent: true,
      }),
    )
    scene.add(puff)
    return { puff, index: Math.floor(i / 25), dx: rand() * 2 - 1, dy: rand(), phase: rand() }
  })
  const trace = new T.Line(
    new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]),
    new T.LineBasicMaterial({ color: 0xffd68a, transparent: true, opacity: 0.75 }),
  )
  trace.frustumCulled = false
  scene.add(trace)
  const fx = new T.Group()
  scene.add(fx)
  const puffs = Array.from({ length: 72 }, (_, i) => {
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: soft, depthWrite: false, transparent: true }))
    fx.add(sprite)
    return {
      sprite,
      index: Math.floor(i / 18),
      vx: rand() * 2 - 1,
      vy: rand() * 2.4,
      size: i % 3 ? 0.06 : 0.42,
    }
  })
  const vapor = new T.BufferGeometry(),
    samples = new T.Float32BufferAttribute(new Float32Array(240 * 3), 3)
  vapor.setAttribute('position', samples)
  const wake = new T.Points(
    vapor,
    new T.PointsMaterial({
      map: soft,
      depthWrite: false,
      transparent: true,
      opacity: 0.22,
      size: 13,
      sizeAttenuation: false,
    }),
  )
  wake.frustumCulled = false
  scene.add(wake)
  const grit = Array.from({ length: 38 }, () => {
    const dust = new T.Sprite(
      new T.SpriteMaterial({ color: 0xffdb9d, map: soft, transparent: true, depthWrite: false }),
    )
    scene.add(dust)
    return { dust, d: 20 + rand() * 42, x: rand(), phase: rand() }
  })
  const line = new T.Line(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ transparent: true, opacity: 0.35, color: 0xf6f5e2, depthWrite: false }),
  )
  const points = new T.Float32BufferAttribute(new Float32Array(256 * 3), 3)
  line.geometry.setAttribute('position', points)
  line.frustumCulled = false
  scene.add(line)
  return () => {
    const w = s.weather.winds[2]
    const shot = s.search.fire.find((f) => f.kind === 'burst' && f.at > s.t)
    trace.visible = !!shot
    if (shot) {
      const vertices = trace.geometry.attributes.position
      for (let i = 0; i < 2; i++) {
        const f = clamp((shot.at - s.t) / 0.29 - 0.072 * i, 0, 1)
        vertices.setXYZ(
          i,
          shot.x * (1 - f) + shot.from * f,
          (ground(shot.x, shot.d) + 0.2) * (1 - f) + 1.4 * f,
          -shot.d * (1 - f) - 196 * f,
        )
      }
      vertices.needsUpdate = true
    }
    for (const { puff, index, dx, dy, phase } of screen) {
      const cloud = s.search.smoke[index]
      puff.visible = !!cloud && s.t >= cloud.at
      if (!puff.visible) continue
      const age = s.t - cloud.at,
        rise = (phase + age * 0.185) % 1
      const radius = Math.min(1, age * 0.64)
      puff.position.set(
        cloud.x + (dx * 3.4 + rise * w * 0.57) * radius,
        0.24 + (dy + rise) * 2.27 * radius,
        -cloud.d + Math.sin(phase * 33) * 2,
      )
      puff.material.opacity = Math.sin(rise * Math.PI) * Math.min(radius, (14 - age) * 0.29) * 0.98
      puff.scale.setScalar((4.5 + rise * 4) * radius)
    }
    for (const { dust, d, x, phase } of grit) {
      const a = (phase + s.t * 0.056) % 1
      dust.material.opacity = (1 - s.weather.wet) * Math.sin(a * Math.PI) * 0.33
      dust.scale.setScalar(0.026 + 0.14 * a)
      dust.position.set(
        (x - 0.5) * d * 0.3 + s.weather.winds[0] * a * 0.35,
        EYE + d * (-0.089 + 0.058 * a),
        -d,
      )
    }
    for (const { puff, x, y, phase } of clouds) {
      const f = (phase + s.t * 0.095) % 1
      puff.position.set(x + f * w * 0.67 + Math.sin(f * 10 + s.t) * 0.12, y + f * 4, -215)
      puff.scale.setScalar(0.69 + f * 3.6)
      puff.material.opacity = (1 - f) * 0.3
    }
    for (const flag of flags) {
      const a = flag.geometry.attributes.position,
        wind = flag.position.z > -120 ? s.weather.winds[1] : w,
        ts = s.t * 5 + wind
      flag.material.uniforms.t.value = ts
      for (let i = 0; i < a.count; i++) {
        const f = (i % 15) / 14
        a.setXYZ(
          i,
          Math.tanh(wind) * 1.23 * f,
          0.33 -
            Math.floor(i / 15) * 0.22 +
            f * (0.074 * Math.sin(f * 13 - ts) - 0.39 / (1 + Math.abs(wind))),
          0.12 * f * Math.sin(f * 11 - ts) + f * 0.18,
        )
      }
      a.needsUpdate = true
    }
    const e = s.effects.at(-1),
      trail = s.bullets.at(-1)?.trail || e?.trail
    wake.visible = line.visible = !!trail
    if (trail) {
      let i = 0
      for (const p of trail.slice(-256)) points.setXYZ(i++, ...p)
      points.needsUpdate = true
      line.geometry.setDrawRange(0, i)
      const age = s.bullets.length ? 0 : e.life
      line.material.opacity = Math.max(0, 0.56 - age * 1.85)
      wake.material.opacity = 0.047 * Math.max(0, 1 - age * 1.9)
      let n = 0
      for (const [x, y, z] of trail.slice(-120)) {
        if (z > -12) continue
        const offset = -z * (0.00008 + 0.00024 * age)
        const shift = age * age * s.weather.winds[1] * 0.11
        samples.setXYZ(
          n++,
          x + shift + offset * Math.sin(z * 1.85),
          y + offset * Math.cos(z * 1.85) + age * 0.075,
          z,
        )
      }
      samples.needsUpdate = true
      vapor.setDrawRange(0, n)
    }
    fx.visible = s.effects.length > 0
    if (fx.visible)
      for (const { sprite: m, index, vx, vy, size } of puffs) {
        const e = s.effects.at(-1 - index)
        m.visible = !!e && e.kind !== 'person'
        if (!m.visible) continue
        const scale = e.kind === 'blast' ? 4.7 : 1
        const t = e.life,
          smoke = size > 0.1 && e.kind !== 'glass'
        m.position.set(
          e.x + vx * scale * t + (smoke ? w * t * 0.22 : 0),
          e.y + t * scale * vy - (smoke ? 0.53 : 4.8) * t * t,
          -e.d + 0.34 + t,
        )
        m.scale.setScalar(scale * (smoke ? size * (0.45 + t * 3) : 0.065))
        m.material.color.set(
          e.kind === 'glass' ? 0xb1ddef : e.kind === 'steel' ? 0xffbc51 : smoke ? 0xe8d4ae : 0x675842,
        )
        m.material.opacity = Math.max(0, (smoke ? 0.4 : 1) * (1 - t / (smoke ? 1.5 : 0.62)))
      }
  }
}
export async function world(renderer, s) {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(),
    screen = new T.Camera()
  cam.position.y = EYE
  const ambient = new T.HemisphereLight(0xe3edff, 0xa88a74, 1.8)
  const sun = new T.DirectionalLight(0xffe5bc, 2.2)
  sun.position.set(-6, 7, 4)
  scene.add(ambient, sun)
  const loader = new T.TextureLoader()
  const [picture, atlas, platform, tailor, alpine, station, spruce] = await Promise.all(
    ['massif', 'cloth', 'platform', 'tailor', 'alpine', 'station', 'spruce'].map(async (name) => {
      const tex = await loader.loadAsync('./art/' + name + '.png')
      tex.colorSpace = T.SRGBColorSpace
      tex.anisotropy = 4
      return tex
    }),
  )
  picture.wrapS = T.MirroredRepeatWrapping
  const bg = { plate: u(picture), frame: u(new T.Vector4()), sun: u(0), rain: u(0), flash: u(0) }
  const sky = quad(bg, backdrop)
  sky.renderOrder = -100
  scene.add(sky)
  scene.fog = new T.FogExp2(0x9aaab0, 0.001)
  const place = village(scene, s, alpine, station, spruce)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  sun.castShadow = true
  sun.target.position.set(0, 0, -141)
  scene.add(sun.target)
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -160, right: 160, top: 134, bottom: -134, near: 1, far: 570 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00018
  sun.shadow.normalBias = 0.083
  sun.shadow.autoUpdate = false
  let stamp = -1
  const vector = new T.Vector3()
  const crowd = models(scene, s, atlas, platform, tailor),
    weather = environment(scene, s)
  const outer = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  const baseLayer = new T.Scene()
  baseLayer.add(
    quad(
      { photo: u(outer.texture) },
      `uniform sampler2D photo;
 void main(){gl_FragColor=texture2D(photo,v);
 #include <colorspace_fragment>
 }`,
    ),
  )
  const target = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  const panes = s.barriers.filter((b) => b.kind === 'glass')
  const post = new T.Scene(),
    fx = {
      field: u(0.1),
      axis: u(new T.Vector2()),
      panes: u(panes.map(() => new T.Vector4())),
      lens: u(target.texture),
      viewport: u(new T.Vector2()),
      size: u(0),
      clock: u(0),
      heat: u(0),
      breeze: u(0),
      relief: u(0),
      glint: u(0),
      shade: u(0),
    }
  post.add(quad(fx, glass, true))
  function view(x, y, w, h) {
    const near = s.tool === 'drone' ? 0.35 : 0.13
    bg.frame.value.set(x, y, w, h)
    cam.rotation.set(y, -x, 0, 'YXZ')
    cam.projectionMatrix.makePerspective(
      -w * near * 0.5,
      w * near * 0.5,
      h * near * 0.5,
      -h * near * 0.5,
      near,
      740,
    )
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    renderer.render(scene, cam)
  }
  const canvas = renderer.domElement
  return {
    scene,
    post,
    target,
    outer,
    baseLayer,

    render(width, height, size, quality) {
      const w = s.weather
      const fly = s.tool === 'drone',
        u = fly ? s.drone : s.player
      cam.position.set(u.x, u.y, -u.d)
      scene.fog.density = 0.00089 + w.wet * 0.0013
      const tick = Math.floor(s.t / 2)
      vector.set(...sunDirection(s.t)).normalize()
      sun.position.copy(sun.target.position).addScaledVector(vector, 280)
      if (stamp !== tick) {
        sun.shadow.needsUpdate = true
        stamp = tick
      }
      s.lightMode = quality >= 0.87 ? 'ray' : 'map'
      if (canvas.dataset.lighting !== s.lightMode) canvas.dataset.lighting = s.lightMode
      place(vector, s.lightMode === 'ray')
      bg.sun.value = w.sun
      bg.rain.value = w.wet
      bg.flash.value = w.flash
      sun.intensity = 0.8 + w.sun * 2.1 + w.flash * 3
      ambient.intensity = 1.67 + w.sun * 0.49
      crowd()
      weather()
      const scoped = optic(s.tool)
      const ratio = width / height
      const h = fly ? 0.85 / s.drone.zoom : Math.min(0.233, 0.39 / ratio) + s.wide * 0.55
      const span = h * ratio
      const cx = fly ? u.yaw : s.ax,
        cy = fly ? u.pitch : s.ay + (scoped || s.tool === 'meter' ? 0 : 0.038)
      const lim = Math.min(1, 1920 / width)
      const rw = Math.round(width * lim),
        rh = Math.round(height * lim)
      if (canvas.width !== rw || canvas.height !== rh) renderer.setSize(rw, rh, false)
      renderer.autoClear = true
      renderer.setRenderTarget(null)
      if (quality < 0.98) {
        const a = Math.round(rw * quality),
          b = Math.round(rh * quality)
        if (outer.width !== a || outer.height !== b) outer.setSize(a, b)
        renderer.setRenderTarget(outer)
        view(cx, cy, span, h)
        renderer.setRenderTarget(null)
        renderer.render(baseLayer, screen)
      } else {
        view(cx, cy, span, h)
      }
      renderer.autoClear = false
      if (scoped) {
        renderer.autoClear = true
        const r = Math.min(1200, Math.max(640, Math.round(size * (quality > 0.89 ? 1.32 : 1))))
        if (target.width !== r) target.setSize(r, r)
        renderer.setRenderTarget(target)
        const fov = aperture(s) / 0.954
        view(s.ax, s.ay, fov, fov)
        renderer.setRenderTarget(null)
        renderer.autoClear = false
        fx.axis.value.set(s.ax, s.ay)
        fx.breeze.value = w.winds[1] * 0.6 + w.winds[2] * 0.82
        fx.field.value = aperture(s)
        panes.forEach((b, i) =>
          fx.panes.value[i].set(
            Math.atan2(b.x - u.x, b.d - u.d),
            Math.atan2(b.h / 2 - u.y, Math.hypot(b.d - u.d, b.x - u.x)),
            b.broken ? 0 : b.w / (2 * (b.d - u.d)),
            b.h / (2 * (b.d - u.d)),
          ),
        )
        fx.viewport.value.set(width, height)
        fx.size.value = size
        fx.clock.value = s.t
        fx.heat.value = clamp((w.temp - 2) / 19, 0.04, 1) * (0.3 + w.sun)
        fx.relief.value =
          s.moving +
          s.shock * 2 +
          s.transition * 1.16 +
          Math.sin(clamp(s.bolt / 0.91, 0, 1) * Math.PI) * 0.29
        fx.glint.value = s.glint
        fx.shade.value = s.shade ? 1 : 0
        renderer.render(post, screen)
      }
    },
  }
}
