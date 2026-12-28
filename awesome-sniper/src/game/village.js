import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { houses, cover, ground, exitX, shadeBounds } from './field.js'
import { randomStream } from './sim.js'

function label(text, color = '#f1e9cf', base = '#262f2b') {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 112
  const ctx = c.getContext('2d')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 512, 112)
  ctx.strokeStyle = color
  ctx.lineWidth = 3
  ctx.strokeRect(6, 6, 500, 100)
  ctx.fillStyle = color
  ctx.font = 'bold 53px monospace'
  ctx.textAlign = 'center'
  ctx.fillText(text, 256, 76, 465)
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshStandardMaterial({ map, side: T.DoubleSide })
}
// Keep UV derivatives in tile space. Wrapping in the shader avoids seams at repeats.
function surface(map, cell, options = {}) {
  const m = new T.MeshStandardMaterial({ map, roughness: 0.93, vertexColors: true, ...options })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
  vec2 sheetUV=(vec2(${cell % 3}.0,${2 - Math.floor(cell / 3)}.0)+.012+.976*fract(vMapUv))/3.;
  diffuseColor*=textureGrad(map,sheetUV,dFdx(vMapUv)*.326,dFdy(vMapUv)*.326);`,
    )
  }
  m.customProgramCacheKey = () => 'tile' + cell
  return m
}
function meadow(scene, atlas) {
  const g = new T.PlaneGeometry(370, 424, 260, 366)
  g.rotateX(-Math.PI / 2)
  g.translate(0, 0, -131)
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      d = -pos.getZ(i)
    pos.setY(i, ground(x, d) - 0.045)
  }
  g.computeVertexNormals()
  const geoLight = { value: 1 },
    dir = { value: new T.Vector3() },
    wet = { value: 0 }
  const lower = shadeBounds.map(([lo]) => new T.Vector3(...lo))
  const upper = shadeBounds.map(([, hi]) => new T.Vector3(...hi))
  const mat = new T.MeshStandardMaterial({ map: atlas, roughness: 1 })
  // Trace the sun ray against the local grove and barriers for extra contact shade.
  // Dynamic shadow maps supply the wider village and the lower cost fallback.
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      terrainMap: { value: atlas },
      geoLight,
      solar: dir,
      wet,
      lower: { value: lower },
      upper: { value: upper },
    })
    sh.vertexShader =
      'varying vec3 terrain;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nterrain=position;')
    sh.fragmentShader =
      `
   varying vec3 terrain;
   uniform sampler2D terrainMap; uniform float geoLight,wet;
   uniform vec3 solar,lower[${cover.length}],upper[${cover.length}];
   vec3 tile(vec2 uv,vec2 offset){
    return textureGrad(terrainMap,(offset+.014+.972*fract(uv))/3.,dFdx(uv)*.324,dFdy(uv)*.324).rgb;
   }
   float traceSun(vec3 p){
     vec3 inv=1./solar;
     float result=1.;
     for(int i=0;i<${cover.length};i++){
       vec3 a=(lower[i]-p)*inv,b=(upper[i]-p)*inv;
       vec3 lo=min(a,b),hi=max(a,b);
       float enter=max(max(lo.x,lo.y),max(.02,lo.z));
       float leave=min(min(hi.x,hi.y),hi.z);
       result=min(result,1.-.43*smoothstep(0.,.78,leave-enter));
     }
     return result;
   }
   ` +
      sh.fragmentShader.replace(
        '#include <map_fragment>',
        `
    vec2 p=terrain.xz;
    vec3 grass=tile(p*.238,vec2(0,2)), stone=tile(p*.174,vec2(1,2));
    mat2 rot=mat2(.6,.8,-.8,.6);
    vec3 large=tile(rot*p*.065,vec2(0,2));
    grass=mix(grass,tile(rot*p*.144,vec2(0,2)),.38);
    grass*=.81+.35*smoothstep(-1.4,1.,sin(p.y*.83+cos(p.x*.66))+sin(p.x*.93+p.y*.44));
    float path=1.-smoothstep(.42,1.75,abs(p.y-1.5-.33*sin(p.x*.69))+large.r);
    float alpine=.85+.34*sin(p.x*.31+p.y*.38)+.22*sin(p.x*.58-p.y*.34);
    vec3 ground=mix(grass*(.76+large*1.4)*alpine,stone*.92,path);
    if(geoLight>.5&&abs(p.x)<41.&&abs(p.y)<22.)ground*=traceSun(terrain);
    diffuseColor.rgb*=ground*(1.-.26*wet);
   `,
      )
  }
  const m = new T.Mesh(g, mat)
  m.receiveShadow = true
  scene.add(m)
  return (sun, rain, trace) => {
    dir.value.copy(sun).normalize()
    wet.value = rain
    geoLight.value = +trace
  }
}

export function village(scene, s, atlas, station, spruce) {
  const rng = randomStream(307),
    batches = new Map(),
    terrain = meadow(scene, atlas)
  const surfaces = Array.from({ length: 9 }, (_, i) => surface(atlas, i))
  const solid = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.73 })
  const facade = new T.MeshStandardMaterial({ map: station, roughness: 0.87 })
  const c = new T.Color()
  function piece(mat, g, color, x, y, d, rx = 0, ry = 0, rz = 0, repeat = 1, vrepeat = 1) {
    const count = g.attributes.position.count
    if (mat.vertexColors) {
      c.set(color)
      const a = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) c.toArray(a, i * 3)
      g.setAttribute('color', new T.BufferAttribute(a, 3))
    }
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * repeat, uv.getY(i) * vrepeat)
    g.rotateZ(rz)
    g.rotateX(rx)
    g.rotateY(ry)
    g.translate(x, y, -d)
    if (!batches.has(mat)) batches.set(mat, [])
    batches.get(mat).push(g.index ? g.toNonIndexed() : g)
  }
  const box = (tile, color, x, y, d, w, h, l, rx = 0, ry = 0, u = 1, v = 1) =>
    piece(surfaces[tile] || solid, new T.BoxGeometry(w, h, l), color, x, y, d, rx, ry, 0, u, v)
  const plaque = (mat, x, y, d, w, h, ry = 0) =>
    piece(mat, new T.PlaneGeometry(w, h), 0xffffff, x, y, d, 0, ry)
  const ivory = 0xe0dbcc,
    dark = 0x353532,
    iron = 0x403e34
  const sign = label('V A L D E N'),
    check = label('HALT   /   03', '#f5cd73', '#252722')
  const timber = [0xa7a599, 0xb4b6b0, 0xc7bfad, 0x99968d]
  for (const b of houses) {
    const { x, d, w, h, l, type } = b,
      front = d - l / 2,
      main = !!type
    box(5, ivory, x, h * 0.25 - 0.05, d, w, h * 0.5 + 0.1, l, 0, 0, w / 5, 1)
    box(4, timber[Math.floor(rng() * 4)], x, h * 0.75, d, w, h * 0.5, l, 0, 0, w / 6, 1)
    const rise = main ? 2.8 : 2.05
    const slope = Math.atan2(rise, l * 0.5),
      len = Math.hypot(l * 0.5, rise)
    for (const j of [-1, 1]) {
      box(
        3,
        0xf6f6fa,
        x,
        h + rise * 0.5,
        d + j * l * 0.25,
        w + 1.42,
        0.18,
        len + 1,
        -j * slope,
        0,
        w / 4,
        l / 6,
      )
      box(4, 0x887f73, x, h - 0.14, d + j * (l / 2 + 0.36), w + 1.42, 0.29, 0.18, 0, 0, w / 4)
      for (let a = 0; a < 2; a++)
        for (let k = 0; k < 2; k++) {
          plaque(
            surfaces[8],
            x + j * (w / 2 + 0.019),
            1.83 + k * h * 0.49,
            d + (a - 0.5) * l * 0.48,
            2,
            2.2,
            (j * Math.PI) / 2,
          )
        }
      const geo = new T.BufferGeometry()
      geo.setAttribute(
        'position',
        new T.Float32BufferAttribute([0, 0, (l / 2) * j, 0, 0, (-l / 2) * j, 0, rise, 0], 3),
      )
      geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2))
      geo.computeVertexNormals()
      piece(surfaces[4], geo, 0xccbda8, x + (j * w) / 2, h, d)
    }
    box(3, 0xb6b7bd, x, h + rise, d, w + 1.4, 0.2, 0.27, 0, 0, w / 4)
    box(5, 0xa3a094, x - w * 0.34, h + rise, d - 1.35, 0.78, 2, 0.92)
    box(-1, iron, x - w * 0.34, h + rise + 1, d - 1.35, 0.92, 0.2, 1.05)
    if (main) {
      plaque(facade, x, h / 2, front - 0.025, w, h)
      plaque(sign, 0, h - 0.44, front - 0.17, 3.34, 0.68)
      plaque(label('ARKADE'), -11.4, 3.63, front - 0.23, 2.54, 0.48)
      plaque(label('CAFÉ'), 11.4, 3.63, front - 0.23, 2.25, 0.48)
      for (let i = -4; i <= 4; i++) {
        box(-1, iron, i * 4.29, h - 0.32, front - 0.4, 0.149, 0.29, 1.28, 0.17)
        if (Math.abs(i) === 4) box(-1, iron, i * 4.32, h * 0.5, front - 0.14, 0.14, h, 0.14)
      }
      for (const j of [-1, 1]) {
        box(4, 0x635548, 10 * j, 3.94, front - 0.88, 14, 0.18, 1.93, -0.09, 0, 4)
        for (let i = 0; i < 4; i++) box(-1, iron, (3.79 + i * 4.29) * j, 2.0, front - 1.61, 0.13, 4, 0.14)
      }
    }
    for (const j of [-1, 1]) {
      if (main && j < 0) continue
      const face = d + j * (l / 2 + 0.028)
      for (let k = -1; k <= 1; k++) {
        const fx = x + k * w * 0.301
        plaque(surfaces[8], fx, h * 0.745, face, 2.37, 2.19, j < 0 ? 0 : Math.PI)
        if (k) plaque(surfaces[8], fx, h * 0.243, face, 2.29, 2.26, j < 0 ? 0 : Math.PI)
      }
      box(4, dark, x, 1.28, face, 1.58, 2.56, 0.08)
      box(4, 0xc9bcad, x, h * 0.538, face + j * 0.56, w * 0.88, 0.18, 1.25, 0, 0, 3)
      box(4, 0xb2a59a, x, h * 0.538 + 0.82, face + j * 1.12, w * 0.88, 0.12, 0.12, 0, 0, 3)
      for (let i = -7; i <= 7; i++)
        box(4, 0xaf9d8b, x + w * i * 0.06, h * 0.538 + 0.39, face + j * 1.12, 0.16, 0.86, 0.1)
    }
  }
  // Stone plaza, tramway, sleepers and service road.
  box(2, 0xbfc4ca, 0, -0.28, 216, 140, 0.55, 70, 0, 0, 33, 17)
  box(6, 0xd1cdbe, 0, -0.41, 181.3, 141, 0.79, 0.7, 0, 0, 58)
  box(1, 0x978b80, 0, -0.67, 175, 260, 0.14, 12, 0, 0, 56, 4)
  for (let i = -121; i <= 121; i++) box(4, 0x6e6c69, i * 0.83, -0.515, 174, 0.245, 0.18, 3.4)
  for (const j of [-1, 1]) {
    box(-1, 0x706e68, 0, -0.317, 174 + j * 0.83, 260, 0.21, 0.112)
    box(1, 0xb1a595, j * 25, -0.04, 188, 6, 0.08, 120, 0, 0, 2, 24)
  }
  // Military occupation: checkpoint barriers, field cars and stacked supply cases.
  for (const j of [-1, 1]) {
    const x = j * 23.3
    for (let i = 0; i < 3; i++) {
      box(7, 0x888d74, x, 0.49 + i * 0.47, 187, 2.1 - i * 0.24, 0.5, 0.96)
      for (const side of [-1, 1]) box(-1, dark, x + side * 0.49, 0.49 + i * 0.47, 187, 0.047, 0.514, 0.98)
    }
    box(-1, dark, x + 0.6, 1.3, 187, 0.12, 2.6, 0.12)
    plaque(check, x + 0.6, 2.35, 186.89, 1.83, 0.43)
    const p = 21.9 * j,
      d = 201
    box(7, 0x838369, p, 0.86, d, 5.36, 0.85, 2.31)
    box(7, 0x797d62, p + 0.27, 1.65, d, 3.9, 1, 2.18)
    for (let k = -1; k <= 1; k++) box(-1, 0x203238, p + 0.25 + k * 1.2, 1.77, d - 1.1, 1.04, 0.57, 0.06)
    box(-1, 0x363b30, p, 2.19, d, 4.73, 0.14, 2.33)
    for (const k of [-1, 1])
      for (const r of [-1, 1]) {
        piece(
          solid,
          new T.CylinderGeometry(0.55, 0.55, 0.39, 18),
          0x1d1e1d,
          p + 1.79 * k,
          0.58,
          d + 1.09 * r,
          Math.PI / 2,
        )
        piece(
          solid,
          new T.CylinderGeometry(0.29, 0.29, 0.41, 14),
          iron,
          p + 1.79 * k,
          0.58,
          d + 1.09 * r,
          Math.PI / 2,
        )
      }
    for (let i = 0; i < 4; i++)
      box(7, 0x988e78, 18.75 * j + 0.22 * (i % 2), 0.32 + i * 0.56, 206, 1.65, 0.57, 1.27)
    for (let k = 0; k < 2; k++) {
      const bx = j * (6.8 + 6 * k)
      box(4, 0xb28f6e, bx, 0.53, 208, 3.58, 0.11, 0.62)
      box(4, 0xb28f6e, bx, 0.91, 208.29, 3.58, 0.52, 0.085)
      for (const f of [-1, 1]) box(-1, dark, bx + f * 1.31, 0.32, 208, 0.13, 0.67, 0.52)
    }
  }
  const trees = []
  function tree(x, d, h, close = false) {
    const y = ground(x, d)
    trees.push({ x, d, h, y, close })
    if (close)
      piece(surfaces[4], new T.CylinderGeometry(0.089, 0.196, h * 0.72, 9), 0x736951, x, y + h * 0.355, d)
  }
  for (const b of cover) {
    const { x, d, y, h, r } = b
    if (b.type === 'pine') tree(x, d, 10.8, true)
    else if (b.type === 'wall') {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 5; j++) {
          const sandbag = new RoundedBoxGeometry(r * 0.516, h * 0.237, 0.82, 2, 0.102)
          piece(
            surfaces[7],
            sandbag,
            [0xadab8a, 0xbbac82, 0x979171][(i + j) % 3],
            x + (i - 1.5) * r * 0.49 + 0.112 * (j % 2),
            y + (h * (j + 0.5)) / 5,
            d + 0.035 * Math.cos(i + j * 1.408),
            0.022,
            rng() * 0.105,
            0.026 * Math.sin(i * 4 + j),
            0.52,
            0.46,
          )
        }
    } else {
      const rock = new T.IcosahedronGeometry(1, 1)
      rock.scale(r * 1.07, h * 1.02, b.depth)
      piece(surfaces[6], rock, 0xb4ae9d, x, y, d, 0.06, rng() * 0.35)
    }
  }
  // Broken granite, heather and scree along the trail.
  const rubble = randomStream(54)
  for (let i = 0; i < 740; i++) {
    const x = (rubble() - 0.5) * 68,
      d = rubble() * 17 - 10
    const r = 0.042 + rubble() ** 3 * 0.145
    const stone = new T.IcosahedronGeometry(1, 0)
    stone.scale(r, r * (0.42 + 0.21 * rubble()), r * 0.82)
    piece(surfaces[6], stone, i % 3 ? 0xb8a99b : 0x7d7a73, x, ground(x, d) - 0.037, d, 0.26, rubble() * 6)
  }
  const exitSign = label('EXTRACT  /  07', '#101b18', '#feb845')
  for (const j of [-1, 1]) {
    const x = exitX * j,
      y = ground(x, 2.7)
    box(4, dark, x, y + 1, 2.7, 0.15, 2.4, 0.12)
    plaque(exitSign, x, y + 1.78, 2.59, 1.73, 0.39)
    box(-1, 0xf9a233, x, y + 1, 2.7, 0.16, 0.15, 0.13)
    for (let i = 0; i < 3; i++) tree(x + j * (5 + i * 2), -2 + i * 5, 10 + i, true)
  }
  for (let i = 0; i < 1050; i++) {
    const x = (rng() - 0.5) * 300,
      d = rng() * 362 - 65
    if ((d < 12 && Math.abs(x) < 36 && d > -12) || (d > 165 && d < 258 && Math.abs(x) < 68)) continue
    if (d > 8 && d < 168 && Math.abs(x) < 18 + d * 0.1) continue
    tree(x, d, 6 + rng() * 11)
  }
  for (let i = 0; i < 50; i++) tree((rng() - 0.5) * 174, 257 + rng() * 27, 7 + rng() * 13)
  for (const j of [-1, 1]) {
    for (let i = 0; i < 6; i++) tree((44 + i * 4.9) * j, 177, 10 + rng() * 7)
    tree(j * 4.68, 16, 10.35, true)
  }
  for (const [mat, list] of batches) {
    const merged = mergeGeometries(list)
    const mesh = new T.Mesh(merged, mat)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
    for (const geo of list) geo.dispose()
  }
  const card = new T.MeshLambertMaterial({ map: spruce, alphaTest: 0.39, side: T.DoubleSide })
  const wind = { value: new T.Vector4() }
  card.onBeforeCompile = (shader) => {
    shader.uniforms.wind = wind
    shader.vertexShader =
      'uniform vec4 wind;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     vec3 transformed=position;
     vec2 stem=instanceMatrix[3].xz;
     float touch=1.-smoothstep(.1,2.8,length(stem-wind.xy));
     transformed.x+=uv.y*(wind.z*.0027+.008*sin(wind.w*1.4+stem.y*.71))+
       touch*.052*sin(wind.w*3.+position.x*7.)*(1.-uv.y);
   `,
      )
  }
  const firs = new T.InstancedMesh(new T.PlaneGeometry(), card, trees.length * 3)
  const o = new T.Object3D()
  let index = 0
  for (const b of trees)
    for (let j = 0; j < 3; j++) {
      o.scale.set(b.h * 0.52, b.h, 1)
      o.position.set(b.x, b.y + b.h * 0.481, -b.d)
      o.rotation.y = (j * Math.PI) / 3 + (b.x % 1)
      o.updateMatrix()
      firs.setMatrixAt(index, o.matrix)
      firs.setColorAt(index++, c.setRGB(0.48 + rng() * 0.43, 0.63 + rng() * 0.36, 0.71 + rng() * 0.44))
    }
  firs.castShadow = true
  scene.add(firs)
  const foliage = undergrowth(scene, s, rng)
  return (light, trace) => {
    terrain(light, s.weather.wet, trace)
    foliage()
    wind.value.set(s.player.x, -s.player.d, s.weather.winds[0], s.t)
  }
}
function undergrowth(scene, s, rng) {
  const grass = [],
    colors = []
  for (let i = 0; i < 48300; i++) {
    const x = (rng() - 0.5) * 72,
      d = rng() * 23 - 12
    if (Math.abs(d + 1.5) < 1.4 && rng() > 0.065) continue
    const h =
        (0.077 + rng() ** 2 * 0.37) * (Math.abs(x) < 1.8 ? 0.64 : 1) * (0.72 + 0.38 * Math.sin(x + d)),
      w = 0.004 + rng() * 0.011,
      y = ground(x, d) - 0.077
    const a = i * 2.3999,
      dx = w * Math.sin(a),
      dz = w * Math.cos(a)
    grass.push(
      x - dx,
      y,
      -d + dz,
      x + dx,
      y,
      -d - dz,
      x + 0.07 * Math.sin(d + x) + 5 * dx,
      y + h,
      -d - 5 * dz,
    )
    const c = new T.Color([0x6c6e2c, 0x4c551d, 0x8d813f, 0x445328][i % 4])
    colors.push(...c.toArray(), ...c.toArray(), ...c.multiplyScalar(2.25).toArray())
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(grass, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const flex = { value: new T.Vector4() }
  const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  g.computeVertexNormals()
  m.onBeforeCompile = (shader) => {
    shader.uniforms.flex = flex
    shader.vertexShader =
      'uniform vec4 flex;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
     vec3 transformed=position;
     if(gl_VertexID%3==2){
       vec2 delta=position.xz-flex.xy;
       float bend=1.-smoothstep(.0,.9,length(delta));
       transformed.xz+=bend*delta*.59;
       transformed.y-=bend*.22;
       transformed.x+=.015*flex.z+.053*sin(flex.w*3.+position.z+position.x*.78);
     }`,
      )
  }
  const group = new T.Mesh(g, m)
  group.receiveShadow = true
  scene.add(group)
  return () => flex.value.set(s.player.x, -s.player.d, s.weather.winds[0], s.t)
}
