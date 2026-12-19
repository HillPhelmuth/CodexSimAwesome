import * as T from 'three'
import { V, mesh, tex } from './car'
import { clamp, mix } from './race'
import { overlays } from './effects'
const { PI, sin, cos, abs } = Math
function centerline({ altitude, bearing, length }) {
  const path = [V(0, 0, 0)]
  for (let i = 1; i <= length + 650; i++) {
    const h = bearing(i - 0.5),
      p = path[i - 1]
    path.push(V(p.x + sin(h), altitude(i), p.z - cos(h)))
  }
  return function at(s, x = 0, y = 0) {
    const i = Math.max(0, Math.floor(s)),
      h = bearing(s)
    const p = path[i]
    return V(p.x + (s - i) * sin(h) + x * cos(h), altitude(s) + y, p.z - (s - i) * cos(h) + x * sin(h))
  }
}
const color = (c) => new T.Color(c)
function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function treeMap(snow) {
  const rand = rng(223)
  return tex(256, 512, (g, w, h) => {
    g.fillStyle = '#161e1c'
    g.fillRect(124, 20, 9, h)
    function branch(x, y, dir, len, size, depth) {
      let u = x + cos(dir) * len,
        v = y + sin(dir) * len
      g.lineWidth = size
      g.strokeStyle = (
        snow
          ? ['#b7d3e5', '#425d70', '#1d394e', '#fafaff']
          : ['#202d2d', '#192627', '#283432', '#1e3035']
      )[Math.floor(rand() * 4)]
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(u, v)
      g.stroke()
      if (!depth) return
      for (let i = 0; i < 9; i++) {
        const f = (i + 1) * 0.1,
          j = rand() > 0.5 ? 1 : -1
        branch(
          mix(x, u, f),
          mix(y, v, f),
          dir + j * (0.4 + rand() * 0.8),
          len * (1 - f * 0.6) * (0.26 + rand() * 0.39),
          size * 0.58,
          depth - 1,
        )
      }
    }
    for (let j = 0; j < 117; j++) {
      let y = 13 + j * 3.5,
        span = 8 + (0.26 + rand() * 0.66) * Math.pow(y / h, 0.75) * 102
      let a = rand() * 0.56 - 0.1
      branch(128, y, j % 2 ? a : PI - a, span, 5.7, 2)
    }
  })
}
function grain() {
  let rand = rng(558)
  const t = tex(512, 512, (g, w, h) => {
    const a = g.createImageData(w, h)
    for (let i = 0; i < a.data.length; i += 4) {
      a.data[i] = rand() * 245
      a.data[i + 1] = rand() * 255
      a.data[i + 2] = rand() * 255
      a.data[i + 3] = 255
    }
    g.putImageData(a, 0, 0)
  })
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.colorSpace = T.NoColorSpace
  return t
}
// The same water depth used by the contact patches is baked into a road
// attribute. The reflection camera mirrors the world about the local grade.
function pavement(uniforms, track) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms,
    vertexShader: `
 attribute float pool;
 varying vec2 road;
 varying float depth;
 varying vec4 projected;
 uniform mat4 projection;
 void main(){
 road=uv;depth=pool;
 projected=projection*vec4(position,1.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
    fragmentShader: `
 varying vec2 road;
 varying vec4 projected;
 varying float depth;
 uniform float wet,night,player,lateral,reflecting;
 uniform vec3 fog;
 uniform sampler2D asphalt,reflection;
 void main(){
 float x=road.x,s=road.y,r=abs(x),d=s-player;
 vec3 n=texture2D(asphalt,road*vec2(.23,.11)).rgb;
 float m=texture2D(asphalt,road*.021).r;
 float dirty=smoothstep(5.72,6.2,r);
 float lane=1.-smoothstep(.058,.095,abs(r-5.47));
 float center=(1.-smoothstep(.04,.092,abs(r-.142)))*step(.004,r);
 float stripes=step(5.78,r)*step(r,6.44);
 vec3 c=mix(vec3(.072,.088,.113),vec3(.152,.135,.12),dirty);
 c*=.35+.78*n.r+.53*m;
 c*=.74+.26*smoothstep(.0,.85,(5.9-r))+.1*sin(x*3.)*m;
 c+=.016*sin(x*2.41)+.01*sin(x*4.9);
 c=mix(c,vec3(.96,.94,.86),lane*.91);
 c=mix(c,vec3(1.,.57,.12),center*.95);
 c=mix(c,mix(vec3(.89,.85,.78),vec3(.73,.085,.026),step(1.6,mod(s,3.2))),stripes*.85);
 if(s>=${track.length}.&&s<${track.length + 2}.)c=vec3(.05+.93*mod(floor(x*2.)+floor(s*2.),2.));
 float roof=${track.tubes.map(([a, b]) => `step(${a}.,s)*step(s,${b}.)`).join('+') || '0.'};
 float water=depth*wet;
 c*=mix(${track.theme === 'glacier' ? 'vec3(.74,.88,1.)' : 'vec3(1.,.82,.74)'},vec3(.095,.12,.22),max(night,roof));
 float hd=abs(x-lateral);
 float beam=smoothstep(0.,2.,d)*(1.-smoothstep(13.,70.,d))*(1.-smoothstep(1.2+d*.095,2.4+d*.177,hd));
 c+=vec3(.23,.266,.31)*beam*(.36+.65*n.r)*(.34+max(night,roof))*(.76+lane+center*.55);
 c+=roof*vec3(.13,.09,.046)*(.64+.36*cos(s*.525));
 vec2 uv=projected.xy/projected.w*.5+.5;
 uv+=vec2(n.r-.5,(n.g-.5)*3.+(m-.5)*.9)*mix(.063,.006,water);
 vec3 refl=texture2D(reflection,clamp(uv,vec2(.002),vec2(.998))).rgb;
 float ok=step(0.,projected.w)*step(.0,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);
 float strength=clamp(.085+water*.78+wet*.19*(1.-roof),0.,.81)*(1.-.55*lane-.45*center)*(1.-dirty);
 c=mix(c,refl*vec3(.89,.936,.99),reflecting*strength*ok);
 c+=vec3(.14,.064,.026)*(1.-night)*(1.-roof)*pow(max(0.,1.-abs(x-2.5)*.18),3.)*(.28+n.g);
 float fade=smoothstep(98.,355.,abs(d));
 gl_FragColor=vec4(mix(c,fog,fade),1.);
 #include <colorspace_fragment>
 }`,
  })
}
function scenery(group, road, track, at) {
  const { slope, bearing, bend, tubes, tunnel, length, water, theme } = track
  const snow = theme === 'glacier',
    desert = theme === 'canyon'
  function strip(g, material, start, end, interval, section) {
    const pos = [],
      uv = [],
      pool = [],
      idx = []
    const count = Math.ceil((end - start) / interval)
    for (let i = 0; i <= count; i++) {
      const s = mix(start, end, i / count),
        row = section(s),
        n = row.length
      for (let j = 0; j < n; j++) {
        const [x, y] = row[j],
          k = pos.length / 3
        pos.push(...at(s, x, y).toArray())
        uv.push(x, s)
        pool.push(water(s, x, 1))
        if (i && j) idx.push(k - n - 1, k - n, k, k - n - 1, k, k - 1)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    geo.setAttribute('pool', new T.Float32BufferAttribute(pool, 1))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return mesh(g, geo, material)
  }
  const rand = rng(92),
    pine = desert ? null : treeMap(snow)
  const mat = (c) => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide })
  const lit = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide })
  const rail = mat(0x909399),
    base = mat(0x2a312a),
    iron = mat(0x393b45),
    stripLight = lit(0xffdfa2),
    red = lit(0xff2d0e),
    yellow = lit(0xffbe19),
    white = lit(0xfff2ca)
  const trees = new T.MeshLambertMaterial({ map: pine, alphaTest: 0.44, side: T.DoubleSide })
  const rock = new T.TextureLoader().load('/cliff.png')
  rock.colorSpace = T.SRGBColorSpace
  rock.wrapS = rock.wrapT = T.RepeatWrapping
  rock.repeat.set(3, 1.8)
  const rockFloor = rock.clone()
  rockFloor.repeat.set(0.084, 0.065)
  const slopeMat = new T.MeshLambertMaterial({
    color: snow ? 0xdcebf4 : desert ? 0xffad70 : 0x6e756d,
    map: snow ? null : rockFloor,
    side: T.DoubleSide,
  })
  const cliffGeo = new T.DodecahedronGeometry(1, 1),
    stone = new T.MeshLambertMaterial({
      color: desert ? 0xff8747 : snow ? 0xc5ddee : 0x989eaa,
      map: rock,
    }),
    cube = new T.BoxGeometry(),
    plane = new T.PlaneGeometry()
  if (desert) {
    stone.color.multiplyScalar(2.5)
    slopeMat.color.multiplyScalar(1.85)
  }
  const pillar = new T.CylinderGeometry(0.78, 1, 1, 9)
  const sandstone = stone.clone()
  const ice = mat(0xeaf7ff)
  const marker = lit(0xff6328)
  const chunks = []
  for (let start = -200; start < length + 400; start += 200) {
    let chunk = new T.Group()
    group.add(chunk)
    chunks.push({ chunk, start })
    let end = start + 200
    const objects = new Map()
    function put(geo, m, s, x, y, w, h, d, angle = 0, tilt = 0) {
      if (!objects.has(m)) objects.set(m, [])
      const q = new T.Quaternion().setFromEuler(
        new T.Euler(geo === cube && d > 3 ? slope(s) : 0, -bearing(s) + angle, tilt, 'YXZ'),
      )
      objects.get(m).push({ geo, matrix: new T.Matrix4().compose(at(s, x, y), q, V(w, h, d)) })
    }
    strip(chunk, road, start, end, 1.5, () =>
      Array.from({ length: 31 }, (_, j) => [-7.4 + (14.8 * j) / 30, 0]),
    )
    for (let sign of [-1, 1]) {
      strip(chunk, slopeMat, start, end, 3, (s) => [
        [sign * 7, -0.035],
        [sign * 9, -0.064],
        [sign * 18, sign < 0 ? 5 : -8],
        [sign * 32, sign < 0 ? 9 : -20],
        [sign * 60, sign < 0 ? 16 + 6 * sin(s * 0.07) + 9 * sin(s * 0.031) : -63],
      ])
      if (snow)
        strip(chunk, ice, start, end, 3, (s) => [
          [sign * 7.1, 0],
          [sign * 8, 0.55 + 0.25 * sin(s * 0.14)],
          [sign * 11, 0.2],
          [sign * 13, -1],
        ])
      strip(chunk, rail, start, end, 3, () => [
        [sign * 7.2, 0.36],
        [sign * 7.18, 0.47],
        [sign * 7.12, 0.505],
        [sign * 7.19, 0.58],
        [sign * 7.12, 0.69],
        [sign * 7.18, 0.748],
      ])
      for (let s = start; s < end; s += 4) {
        put(cube, iron, s, sign * 7.265, 0.4, 0.16, 0.8, 0.16)
        if (s % 12 === 0) put(cube, sign === 1 ? red : white, s, sign * 7.09, 0.691, 0.09, 0.13, 0.13)
        if (tunnel(s)) continue
        if (snow && s % 20 === 0) {
          put(cube, marker, s, sign * 7.45, 1.03, 0.1, 2.06, 0.1)
          put(cube, white, s, sign * 7.45, 1.86, 0.12, 0.19, 0.12)
        }
        if (desert && sign < 0 && s % 56 === 0) {
          const high = 21 + rand() * 28
          for (let level = 0; level < 4; level++) {
            put(
              pillar,
              sandstone,
              s,
              -49,
              (high * (level + 0.5)) / 4,
              29 - level * 4,
              high * 0.28,
              27 - level * 3,
              rand() * 0.22,
            )
          }
        }
        if (!desert)
          for (let i = 0; i < 2; i++) {
            const offset = rand() * 13,
              h = 5 + rand() * 14,
              y = (sign > 0 ? -0.67 : 0.63) * offset
            if (sign < 0 || (rand() < 0.34 && sin(s * 0.023) > -0.15)) {
              for (let a of [0.25, 1.75])
                put(
                  plane,
                  trees,
                  s + rand() * 1.1,
                  sign * (10 + offset),
                  h * 0.42 + y,
                  h * 0.68,
                  h,
                  1,
                  a,
                )
            }
          }
        if (sign < 0) {
          put(
            cliffGeo,
            stone,
            s,
            -20 - rand() * 3,
            5 + rand() * 3,
            7 + rand() * 4,
            7 + rand() * 10,
            6 + rand() * 6,
            rand(),
            rand() * 0.22,
          )
          put(
            cliffGeo,
            stone,
            s,
            -12 - rand() * 2,
            0.65,
            2 + rand() * 2,
            1.6 + rand() * 2.8,
            3 + rand() * 4,
            rand(),
            rand() * 0.22,
          )
        }
        if (s % 20 === 0 && Math.abs(bend(s)) > 0.005 && sign * bend(s) < 0) {
          put(cube, iron, s, sign * 7.56, 1.34, 0.092, 2.64, 0.1)
          put(cube, yellow, s, sign * 7.56, 2.21, 1.08, 1.07, 0.09)
          for (let t of [-1, 1])
            put(
              cube,
              base,
              s - 0.079,
              sign * 7.56,
              2.21 + t * 0.183,
              0.62,
              0.166,
              0.066,
              -0.03,
              t * sign * 0.7,
            )
        }
      }
    }
    for (const [a, b] of tubes) {
      if (start >= b || end <= a) continue
      strip(chunk, iron, Math.max(a, start), Math.min(end, b), 3, () => [
        [-8, -0.1],
        [-8, 4],
        [-5, 7],
        [5, 7],
        [8, 4],
        [8, -0.1],
      ])
      if (a >= start && a < end) {
        put(cube, base, a, 0, 7.8, 19, 1.85, 2.5)
        for (let sign of [-1, 1]) {
          put(cube, base, a, sign * 8.55, 3.7, 1.65, 7.4, 2.5)
          put(cube, stripLight, a - 1.31, sign * 7.84, 3.4, 0.13, 6.8, 0.08)
        }
        put(cube, yellow, a - 1.27, 0, 7, 15.7, 0.16, 0.1)
      }
      for (let sign of [-1, 1])
        strip(chunk, yellow, Math.max(a, start), Math.min(end, b), 3, () => [
          [sign * 7.87, 1.31],
          [sign * 7.87, 1.45],
        ])
      for (let s = Math.max(a, start) + 5; s < Math.min(end, b) - 3; s += 12) {
        for (let sign of [-1, 1]) {
          put(cube, stripLight, s, sign * 4.2, 6.85, 0.42, 0.16, 8.4)

          put(cube, base, s, sign * 7.88, 2.1, 0.18, 4.2, 0.5)
        }
      }
    }
    if (start === length) {
      for (let side of [-1, 1]) put(cube, iron, start, side * 7, 3, 0.42, 6, 0.42)
      put(cube, base, start, 0, 5.9, 14.6, 1.34, 0.42)
      const banner = tex(1024, 96, (g) => {
        g.fillStyle = '#deff32'
        g.fillRect(0, 0, 1024, 96)
        g.fillStyle = '#121722'
        g.textAlign = 'center'
        g.font = 'italic 900 80px Arial'
        g.fillText('///   FINISH   ///', 512, 76)
      })
      put(plane, new T.MeshBasicMaterial({ map: banner }), start - 0.24, 0, 5.9, 14.5, 1.3, 1)
    }
    for (const [mat, arr] of objects) {
      const batch = new T.InstancedMesh(arr[0].geo, mat, arr.length)
      arr.forEach(({ matrix }, i) => batch.setMatrixAt(i, matrix))
      chunk.add(batch)
    }
  }
  return (s) => {
    for (const { start, chunk } of chunks) chunk.visible = start < s + 425 && start > s - 320
  }
}
export function makeWorld({ scene, renderer, sky, key, fill, track }) {
  const { bearing, altitude, slope, tunnel, theme } = track
  const at = centerline(track)
  const group = new T.Group()
  scene.add(group)
  const rt = new T.WebGLRenderTarget(512, 288),
    mirror = new T.PerspectiveCamera()
  const fog = new T.FogExp2(0xef987a, 0.005)
  const uniforms = {
    wet: { value: 0 },
    night: { value: 0 },
    player: { value: 0 },
    lateral: { value: 0 },
    fog: { value: fog.color },
    asphalt: { value: grain() },
    reflection: { value: rt.texture },
    projection: { value: new T.Matrix4() },
    reflecting: { value: 0 },
  }
  const road = pavement(uniforms, track)
  const cull = scenery(group, road, track, at)
  const far = new T.TextureLoader().load(track.image)
  far.colorSpace = T.SRGBColorSpace
  const backdrop = new T.MeshBasicMaterial({ map: far, fog: false, depthWrite: false })
  const darkness = { value: 0 }
  backdrop.onBeforeCompile = (shader) => {
    shader.uniforms.nightAmount = darkness
    shader.fragmentShader =
      'uniform float nightAmount;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
 float lum=dot(diffuseColor.rgb,vec3(.33,.5,.17));
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.08,.22,.55)*lum,nightAmount);
 `,
      )
  }
  const horizon = mesh(group, new T.PlaneGeometry(1, 1), backdrop)
  horizon.renderOrder = -5
  const lights = []
  for (let i = 0; i < 2; i++) {
    const lamp = new T.SpotLight(0xfff4db, 1, 85, 0.42, 0.65, 1.5)
    lights.push(lamp)
    group.add(lamp, lamp.target)
  }
  const probe = new T.WebGLCubeRenderTarget(96)
  const capture = new T.CubeCamera(0.16, 180, probe)
  const over = overlays(renderer.domElement.parentNode, track)
  let count = 0
  function draw(frame, ui, cam, car, rival) {
    const { a, b, t, w } = frame
    const quality = ui.mode === 'photo' ? 1 : ui.quality
    const cockpit = ui.cam === 'cockpit' && ui.mode !== 'photo'
    const dark = tunnel(a.s) ? 1 : w.night
    const flash = theme === 'raven' && w.rain > 0.5 && Math.sin(t * 1.34) > 0.997 ? 0.32 : 0
    const brightness = (1 - 0.86 * w.night) * (1 - w.rain * 0.36) + flash
    scene.fog = fog
    scene.background = fog.color
    fog.color
      .copy(color(theme === 'glacier' ? 0xcbe1fa : theme === 'canyon' ? 0xe9a471 : 0xb78476))
      .lerp(color(0x75869e), w.rain)
      .lerp(color(0x09152b), w.night)
    fog.density = 0.0042 + 0.0031 * w.rain + 0.002 * dark
    scene.environmentIntensity = 0.22 + brightness * 0.87
    sky.intensity = 0.24 + 1.65 * brightness
    key.intensity = 2.68 * brightness
    fill.intensity = 0.24 + 0.75 * brightness
    cull(a.s)
    for (let [i, c, m] of [
      [0, a, car],
      [1, b, rival],
    ]) {
      m.root.visible = i === 0 ? !cockpit : abs(a.s - b.s) < 285
      m.root.position.copy(at(c.s, c.x, 0.025))
      m.root.rotation.set(slope(c.s), -bearing(c.s) - Math.atan2(c.vx, c.v + 4) * 0.51, 0, 'YXZ')
      m.update(c)
      const l = lights[i]
      l.position.copy(at(c.s + 1.8, c.x, 0.7))
      l.target.position.copy(at(c.s + 32, c.x, 0.08))
      l.intensity = 18 + 235 * (tunnel(c.s) ? 1 : w.night)
    }
    cam.fov = clamp(62 + a.v * 0.115 + Math.max(0, 1.42 - cam.aspect) * 23, 55, 86)
    let target
    if (ui.mode === 'photo') {
      const angle = ui.orbit - bearing(a.s)
      cam.position
        .copy(car.root.position)
        .add(
          V(
            sin(angle) * ui.zoom * cos(ui.tilt),
            0.61 + sin(ui.tilt) * ui.zoom,
            cos(angle) * ui.zoom * cos(ui.tilt),
          ),
        )
      target = car.root.position.clone().add(V(0, 0.6, 0))
      cam.fov = 42
      // Keep the lens out of the cliffs and tunnel roof at the road edge.
      const sideMotion = sin(ui.orbit) * ui.zoom * cos(ui.tilt)
      if (abs(a.x + sideMotion) > 7.55) {
        const bound = 7.55 * Math.sign(sideMotion)
        cam.position.lerpVectors(target, cam.position, clamp((bound - a.x) / sideMotion))
      }
      if (tunnel(a.s)) cam.position.y = Math.min(cam.position.y, altitude(a.s) + 5.25)
    } else if (ui.cam === 'broadcast') {
      const base = Math.floor(a.s / 106) * 106
      cam.position.copy(at(base + 83, sin(base) > 0 ? 6.59 : -6.59, 1.6 + 2.4 * abs(cos(base))))
      target = at(a.s, a.x, 0.68)
      cam.fov = clamp(740 / cam.position.distanceTo(target), 16, 57)
    } else if (cockpit) {
      cam.position.copy(at(a.s + 0.13, a.x - 0.33, 1.126 + a.bounce - a.pitch))
      target = at(a.s + 25, a.x + a.vx * 0.37, 1.48 + a.pitch * 14)
      cam.fov = 77
    } else {
      cam.position.copy(at(a.s - 6.35 - a.v * 0.009, a.x * 0.96 - a.vx * 0.14, 2.65 + a.bounce))
      target = at(a.s + 10, a.x * 0.86 + a.vx * 0.17, 0.78)
    }
    cam.lookAt(target)
    cam.rotateZ(-a.roll * (cockpit ? 0.86 : 0.24))
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    for (const [name, c] of [
      ['player', a],
      ['enemy', b],
    ]) {
      const point = at(c.s - 1.9, c.x, 0.28),
        distance = point.distanceTo(cam.position)
      cam.userData[name] = Object.assign(point.project(cam), { distance })
    }
    const half = Math.tan((cam.fov * PI) / 360) * 640
    horizon.quaternion.copy(cam.quaternion)
    horizon.position.copy(cam.position).add(cam.getWorldDirection(V()).multiplyScalar(640))
    horizon.position.y += half * 0.28
    horizon.position.x -= half * 0.52 * sin(bearing(a.s))
    horizon.scale.set(half * Math.max(2 * cam.aspect + 1.4, 5.95), half * 2.58, 1)
    backdrop.color.setScalar(brightness)
    darkness.value = w.night
    for (const obj of [car, rival]) obj.shadow.visible = quality > 0.55
    uniforms.player.value = a.s
    uniforms.lateral.value = a.x
    uniforms.wet.value = w.wet
    uniforms.night.value = w.night
    uniforms.reflecting.value = quality < 0.55 ? 0.65 : 1
    if (
      count % Math.round(14 / quality) === 0 ||
      ui.mode === 'photo' ||
      Math.abs(a.s - capture.userData.s) > 32
    ) {
      capture.userData.s = a.s
      capture.position.copy(at(a.s, a.x, 1.4))
      car.root.visible = false
      rival.root.visible = false
      capture.update(renderer, scene)
      car.root.visible = !cockpit
      rival.root.visible = abs(a.s - b.s) < 285
    }
    for (let m of [car, rival]) {
      m.probe.value = probe.texture
      m.strength.value = dark > 0.65 ? 0.29 : 0.22
    }
    if (count++ % (quality < 0.8 ? 3 : 1) === 0 || ui.mode !== 'race') {
      mirror.copy(cam)
      const normal = V(-sin(bearing(a.s)) * slope(a.s), 1, cos(bearing(a.s)) * slope(a.s)).normalize()
      const center = at(a.s)
      const reflect = (p) => p.addScaledVector(normal, -2 * normal.dot(p.clone().sub(center)))
      mirror.position.copy(reflect(cam.position.clone()))
      mirror.up.set(0, 1, 0).applyQuaternion(cam.quaternion).reflect(normal)
      mirror.lookAt(reflect(target.clone()))
      mirror.updateMatrixWorld()
      uniforms.projection.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
      road.visible = false
      renderer.setRenderTarget(rt)
      renderer.render(scene, mirror)
      renderer.setRenderTarget(null)
      road.visible = true
    }
  }
  return {
    group,
    track,
    draw,
    overlay: over.canvas,
    effects: over.draw,
    dispose() {
      probe.dispose()
      rt.dispose()
      scene.remove(group)
      const resources = new Set([far, uniforms.asphalt.value])
      group.traverse((o) => {
        if (o.isInstancedMesh) o.dispose()
        if (o.geometry) resources.add(o.geometry)
        if (o.material) {
          resources.add(o.material)
          if (o.material.map) resources.add(o.material.map)
        }
      })
      for (const resource of resources) resource.dispose()
      over.dispose()
    },
  }
}
