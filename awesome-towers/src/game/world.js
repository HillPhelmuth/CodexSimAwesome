import { decorate } from './frontiers.js'
import { embellish } from './architecture.js'
import * as T from 'three'
import { v } from './arena.js'
import { maps } from './content.js'
import {
  part,
  jewel,
  brushwork,
  bake,
  group,
  rod,
  band,
  halo,
  blue,
  gold,
  brass,
  ink,
  ivory,
} from './models.js'

function illustration(id) {
  const tex = new T.TextureLoader().load(document.getElementById(id).content)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}
// Project a distant panorama by viewing direction. Mirrored repeats close
// the horizon and the ends fade to solid sky and mist at the poles.
function skyDome(scene, map) {
  const valley = illustration(map >= 3 ? 'horizons' : 'valley')
  valley.wrapS = T.MirroredRepeatWrapping
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      valley: { value: valley },
      region: { value: map },
      tint: { value: new T.Color([0xffffff, 0xffcda3, 0xd2adff, 0xffffff, 0xffffff][map]) },
    },
    vertexShader: `
    varying vec3 direction;
    void main(){
      direction=position;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position.z=gl_Position.w;
    }`,
    fragmentShader: `
    varying vec3 direction;
    uniform sampler2D valley;
    uniform float region;
    uniform vec3 tint;
    void main(){
      vec3 d=normalize(direction);
      vec2 uv=vec2(.526+atan(d.x,-d.z)/3.141593,.369+asin(d.y)*.85);
      vec2 sampleUV=uv;
      if(region>2.5){
        sampleUV.y=clamp(uv.y,.02,.98)*.5+(region<3.5?.5:0.);
        sampleUV.x+=region<3.5?.057:.016;
      }
      vec3 paint=texture2D(valley,sampleUV).rgb;
      paint=mix(vec3(.132,.36,.69),paint,smoothstep(0.,.076,uv.y));
      paint=mix(paint,region>3.5?vec3(.402,.066,.067):region>2.5?vec3(.004,.03,.14):vec3(.038,.392,.94),smoothstep(.87,1.,uv.y));
      gl_FragColor=vec4(paint*tint,1.);
      #include <colorspace_fragment>
    }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(1, 40, 24), mat)
  dome.frustumCulled = false
  dome.renderOrder = -15
  dome.onBeforeRender = (_gl, _scene, camera) => {
    dome.material.colorWrite = !camera.isOrthographicCamera
  }
  scene.add(dome)
  return valley
}
function masonry(parent, b, m) {
  const geo = new T.BoxGeometry(b.size.x, b.size.y, b.size.z)
  const { position, normal, uv } = geo.attributes
  for (let i = 0; i < position.count; i++) {
    const x = normal.getX(i) ? position.getZ(i) : position.getX(i)
    const y = normal.getY(i) ? position.getZ(i) : position.getY(i)
    uv.setXY(i, x / 7.8, y / 7.8)
  }
  const mesh = new T.Mesh(geo, m)
  mesh.position.copy(b.p)
  mesh.receiveShadow = true
  mesh.castShadow = true
  parent.add(mesh)
}
function castle(o, x, y, z, h, r, pal, full = false) {
  const { stone, roof, trim, flag } = pal
  part(o, 'cyl', stone, x, y + h * 0.5, z, r, h, r)
  for (const offset of [0.15, 0.83, 0.96])
    part(o, 'cyl', trim, x, y + h * offset, z, r * 1.075, 0.32, r * 1.075)
  part(o, 'cup', stone, x, y + h - 0.42, z, r * 1.22, 1, r * 1.22)
  part(o, 'cone', roof, x, y + h + r * 0.62, z, r * 1.45, r * 1.32, r * 1.45)
  part(o, 'gem', gold, x, y + h + r * 1.28, z, r * 0.15, r * 0.42, r * 0.15)
  if (full) {
    part(o, 'cyl', gold, x, y + h + r * 1.41, z, 0.105, 2.4, 0.105)
    part(o, 'box', flag, x + 0.82, y + h + r * 1.41 + 0.72, z, 1.65, 0.68, 0.09)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      part(
        o,
        'box',
        ink,
        x + r * 0.49 * Math.sin(a),
        y + h * 0.68,
        z + r * 0.49 * Math.cos(a),
        0.44,
        1.52,
        0.14,
        0,
        0,
        a,
      )
      part(
        o,
        'box',
        stone,
        x + r * 0.51 * Math.sin(a),
        y + h,
        z + r * 0.51 * Math.cos(a),
        0.84,
        0.94,
        0.65,
        0,
        0,
        a,
      )
    }
  }
}
function flowingWater() {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 surface;
      void main(){
        surface=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
      }
    `,
    fragmentShader: `
      varying vec3 surface;
      uniform float time;
      void main(){
        vec2 p=surface.xz*vec2(1.75,5.);
        float t=time*2.4;
        p.y+=sin(p.x*.59+t)*1.3+sin(p.x*1.4-t*.45)*.41;
        float wave=sin(p.y+t)+.51*sin(2.1*p.y+p.x*.62+t*1.25)+.39*cos(p.x-t);
        float shine=smoothstep(1.2,1.44,wave);
        float bank=smoothstep(6.6,7.,abs(surface.x)+wave*.13);
        float reflection=pow(1.-abs(normalize(cameraPosition-surface).y),3.);
        vec3 water=mix(vec3(.012,.193,.262),vec3(.069,.544,.608),reflection+wave*.15);
        gl_FragColor=vec4(water+vec3(.35,.43,.39)*(shine+bank),.59+.19*shine);
        #include <colorspace_fragment>
      }
    `,
  })
}
function wheel(parent, x, y, z) {
  const o = group(parent, x, y, z)
  part(o, 'cyl', ink, 0, 0, 0, 1.71, 1.53, 1.71, 0, Math.PI / 2)
  part(o, 'ring', gold, 0, 0, 0.779, 1.52)
  jewel(o, 0xff6820, 0, 0, 0.828, 0.969, 1.29, 0.286)
  part(o, 'ring', brass, 0, 0, 0, 9, 9, 9)
  part(o, 'ring', gold, 0, 0, 0, 7.8, 7.8, 7.8)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    rod(o, brass, v(), v(Math.cos(a) * 4, Math.sin(a) * 4, 0), 0.22)
    part(o, 'orb', gold, Math.cos(a) * 4.35, Math.sin(a) * 4.35, 0.664, 0.271)
    part(o, 'box', ink, Math.cos(a) * 4.35, Math.sin(a) * 4.35, 0, 1, 0.78, 1.32, a)
  }
  bake(o)
  return o
}
function backdrop(scene, pal, map) {
  const sky = group(scene)
  let seed = 1437
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const k of [-1, 1]) {
    for (const z of [-25, 0, 24]) castle(sky, k * 25, -4, z, 13 + rand() * 6, 5, pal, true)
    if (map < 3)
      for (let i = 0; i < 14; i++) {
        const x = k * (23 + rand() * 1.1),
          z = rand() * 50 - 25
        for (let j = 0; j < 3; j++)
          part(
            sky,
            'rock',
            i % 3 === 0 ? 0x41765a : pal.leaf,
            x + rand() * 2,
            4 + j * 0.8,
            z + j,
            4,
            3.7,
            3,
          )
      }
    castle(sky, k * 15, -4, -29, 16, 5, pal, true)
    for (let i = 0; i < 5; i++)
      part(sky, 'box', pal.stone, k * (12 + 2.5 * i), 2, -28.6, 2.6, 9 + (i % 2), 2)
    part(sky, 'box', pal.stone, k * 15, 2, 27, 27, 10, 3)
    if (map === 1) {
      for (let i = 0; i < 5; i++) {
        const x = k * (12 + i * 2.4)
        part(sky, 'cyl', brass, x, 6, -33, 2, 22 + (i % 3) * 4, 2)
        part(sky, 'cyl', ink, x, 17 + (i % 3) * 2, -33, 2.45, 0.7, 2.45)
      }
    }
    if (map === 2)
      for (let j = 0; j < 13; j++)
        part(
          sky,
          'gem',
          0xb38eff,
          k * (8 + rand() * 27),
          9 + rand() * 10,
          -26 + rand() * 46,
          1.5,
          6,
          1.5,
          0.23 * k,
        )
  }

  bake(sky)
}
// Foliage grows in clusters along the outside of the lanes. Bake the leaves
// into the architecture so they don't add a draw call for every sprig.
function garden(low, high, a, pal) {
  let seed = 461
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  const leaf = [pal.leaf, 0x356e56, 0x60933f, 0xb6bd3d]
  for (const k of [-1, 1]) {
    for (let i = 0; i < 39; i++) {
      const z = i * 1.23 - 24
      part(low, 'rock', i % 2 ? 0x719241 : pal.leaf, k * 6.52, -0.32, z, 3.4, 0.97, 3)
      if (i % 4 === 0) part(low, 'rock', pal.trim, k * 5.89, 0.11, z, 0.94, 0.48, 0.89)
      for (let j = 0; j < 8; j++) {
        const x = k * (5.4 + random() * 1.7),
          depth = z + random() * 1.4
        part(
          low,
          'gem',
          leaf[j % 4],
          x,
          0.23,
          depth,
          0.28,
          random() * 0.91 + 0.45,
          0.24,
          (random() - 0.5) * 1.6,
          random() - 0.5,
        )
        if (j % 4 === 1)
          part(low, 'rock', i % 3 ? 0xffab2d : 0xff6669, x, 0.47, depth, 0.23, 0.19, 0.22)
      }
    }
  }
}
function details(low, high, a, pal) {
  const { h, cross: z, side: s } = a
  for (const k of [-1, 1]) {
    for (const d of [-1, 1]) {
      const face = z + 2.13 * d
      if (d === 1)
        for (const l of [-10, z, 10]) {
          const x = k * (s - 1.61)
          part(low, 'cyl', pal.stone, x, (h - 1) / 2, l, 0.89, h - 1, 0.89)
          for (const y of [0.23, 0.5, h - 1.55, h - 1.23])
            part(low, 'cyl', y === 0.5 ? gold : pal.trim, x, y, l, 1.17, 0.24, 1.17)
        }
      if (k === 1) {
        part(high, 'gem', gold, 0, h - 0.48, face + 0.23 * d, 0.98, 1.43, 0.4)
        part(high, 'gem', blue, 0, h - 0.48, face + 0.41 * d, 0.52, 0.74, 0.22)
        for (let i = -4; i <= 4; i++)
          if (i) part(high, 'gem', gold, i * 0.89, h - 0.5, face + 0.21 * d, 0.24, 0.31, 0.12)
      }
    }
    for (let i = -5; i <= 5; i++) {
      const x = k * (s + 2.27)
      part(high, 'box', pal.trim, x, h + 0.36, i * 2, 0.45, 0.72, 0.62)
      part(high, 'box', pal.stone, x, h + 0.78, i * 2, 0.59, 0.23, 0.79)
    }
    for (const l of [-8, 8]) {
      const x = k * 6.58
      part(low, 'cyl', ink, x, 0.69, l, 0.62, 1.4, 0.62)
      part(low, 'cup', brass, x, 1.49, l, 0.94, 0.51, 0.94)
      part(low, 'cyl', gold, x, 1.69, l, 0.99, 0.13, 0.99)
      jewel(low, 0xff6412, x, 2.04, l, 0.688, 1.281)
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5
        part(
          low,
          'gem',
          brass,
          x + 0.377 * Math.cos(a),
          1.814,
          l + 0.377 * Math.sin(a),
          0.141,
          0.607,
          0.159,
        )
      }
      for (const [y, r, c] of [
        [0.15, 0.973, brass],
        [0.314, 0.811, gold],
        [1.197, 0.717, brass],
      ])
        part(low, 'cyl', c, x, y, l, r, 0.133, r)
    }
  }
}
export class World {
  constructor(scene, arena) {
    const map = arena.map,
      pal = maps[map]
    this.arena = arena
    scene.background = new T.Color([0x5689b0, 0x426177, 0x7567b8, 0x19305b, 0x431f36][map])
    this.sky = skyDome(scene, map)
    brushwork(illustration('brush'))
    scene.fog = new T.FogExp2(map === 0 ? 0xb3d3ff : pal.mist, 0.012)
    scene.add(
      new T.HemisphereLight(map === 3 ? 0x96dfff : 0xaacbff, map === 4 ? 0xff5d22 : 0xc291ae, 1.51),
    )
    const sun = new T.DirectionalLight(
      map === 4 ? 0xffbd88 : map === 3 ? 0xb0dfff : map === 2 ? 0xffdbfa : 0xffe9c3,
      map >= 3 ? 3.28 : 3.94,
    )
    sun.position.set(27, 33, 18)
    const rim = new T.DirectionalLight(
      map === 4 ? 0xff3812 : map === 3 ? 0x41ffff : map === 2 ? 0xff95e2 : 0xffce86,
      2.19,
    )
    rim.position.set(-5, 2, -12)
    scene.add(rim)
    sun.castShadow = true
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, far: 99 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.mapSize.set(2048, 2048)
    sun.shadow.bias = -0.0005
    sun.shadow.normalBias = 0.035
    this.sun = sun
    scene.add(sun)
    backdrop(scene, pal, map)
    const tex = illustration('stone')
    tex.wrapS = tex.wrapT = T.RepeatWrapping
    const mat = (color) =>
      new T.MeshStandardMaterial({
        color: new T.Color(color).lerp(new T.Color(0xf1efff), 0.27),
        map: tex,
        bumpMap: tex,
        bumpScale: 0.048,
      })
    const walls = mat(pal.stone),
      road = mat([0xc1c7e4, 0x819bab, 0xd8ceff, 0x9bd5ff, 0x675265][map]),
      trim = mat(pal.trim)
    // Large, cool patches of indirect light break up the tiling across the floor.
    road.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        #include <map_fragment>
        vec2 p=vMapUv*7.8;
        float mottling=sin(p.x*1.37+p.y*.66)+.53*sin(p.y*1.8-p.x*2.3)+.29*sin(p.x*4.4+p.y*3.7);
        float cover=smoothstep(-1.55,.77,mottling+.39)*smoothstep(1.,6.,abs(p.x));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.61,.79),cover);
      `,
      )
    }
    const { cross: z, h, side: s } = arena
    this.bottom = group(scene)
    this.upper = group(scene)
    this.bridge = group(scene, 0, 0, -10)
    this.gates = group(scene)
    this.wheels = []
    this.chandeliers = []
    const low = this.bottom,
      high = this.upper
    for (const b of arena.blocks) {
      if (b.kind === 'bridge' || b.kind === 'snow') continue
      const p = b.p
      if (b.kind === 'gate') {
        for (let i = -5; i <= 5; i++)
          part(this.gates, 'box', ink, p.x + 0.6 * i, p.y, p.z, 0.27, 4.6, 0.24)
        for (const y of [1, 3.8]) part(this.gates, 'box', brass, p.x, y, p.z, 6.5, 0.26, 0.38)
        continue
      }
      const over = ['gallery', 'arch', 'tunnel'].includes(b.kind)
      if (b.kind === 'steps') {
        part(
          low,
          'box',
          p.y % 0.31 > 0.17 ? pal.ground : pal.stone,
          p.x,
          p.y,
          p.z,
          b.size.x,
          b.size.y,
          b.size.z,
        )
      } else
        masonry(
          over ? high : low,
          b,
          b.kind === 'floor' ? road : b.kind === 'pillar' ? trim : walls,
        )
      if (b.kind === 'pillar') {
        for (const y of [0.26, p.y * 2 - 0.23])
          part(low, 'box', pal.stone, p.x, y, p.z, b.size.x + 0.25, 0.43, b.size.z + 0.25)
        for (const k of [-1, 1])
          part(
            low,
            'box',
            gold,
            p.x + k * b.size.x * 0.43,
            p.y,
            p.z + b.size.z * 0.5,
            0.13,
            p.y * 1.6,
            0.11,
          )
      }
    }
    for (let i = -s + 3; i <= s - 3; i++) {
      part(
        this.bridge,
        'box',
        map === 3 ? 0x94deff : map === 4 ? 0x422334 : i % 2 ? 0x994f2f : 0xb87644,
        i,
        h - 0.38,
        0,
        0.98,
        0.72,
        4,
      )
      for (const k of [-1, 1]) part(this.bridge, 'box', brass, i, h - 0.6, k * 1.8, 1, 0.42, 0.4)
    }
    for (const k of [-1, 1]) {
      for (const edge of [-2, 2]) {
        if (k < 0) continue
        part(high, 'box', pal.trim, 0, h - 0.17, z + edge, 2 * s - 4, 0.32, 0.23)
        part(high, 'box', gold, 0, h - 0.34, z + edge, 2 * s - 4, 0.08, 0.18)
      }
      for (let i = -23; i <= 22; i += 2.6)
        part(low, 'box', pal.stone, k * 22.72, 4.4, i, 1.12, 1.14, 1.23)
      const x = k * 4
      // Open rings leave a view out across the valley.
      for (const e of [-1, 1]) {
        part(low, 'box', pal.trim, x + 1.96 * e, 0.74, -26.42, 0.56, 1.48, 0.65)
        part(low, 'box', gold, x + 1.96 * e, 1.38, -26.42, 0.69, 0.22, 0.76)
        part(low, 'gem', brass, x + 1.96 * e, 1.86, -26.42, 0.55, 0.93, 0.57)
      }
      part(low, 'ring', ink, x, 1.78, -26.52, 3.74, 3.74, 3.74)
      part(low, 'ring', brass, x, 1.78, -26.5, 3.26, 3.26, 3.26)
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5
        part(
          low,
          'gem',
          gold,
          x + Math.sin(a) * 1.64,
          1.78 + Math.cos(a) * 1.64,
          -26.33,
          0.27,
          0.62,
          0.28,
          -a,
        )
      }
      part(
        low,
        'disc',
        new T.MeshBasicMaterial({ color: 0x661538, transparent: true, opacity: 0.77 }),
        x,
        1.78,
        -26.48,
        3.18,
      )
      part(low, 'ring', new T.MeshBasicMaterial({ color: 0xff7424 }), x, 1.78, -26.32, 2.99)
      if (map < 3)
        for (const l of [-14, 8, 16]) {
          for (let i = 0; i < 9; i++) {
            part(
              low,
              'rock',
              i % 2 ? pal.leaf : 0x507942,
              k * (21.8 - Math.random()),
              0.34,
              l + i * 0.47,
              1,
              0.85,
              1.05,
            )
            part(low, 'orb', i % 2 ? 0xffb94c : 0xf86055, k * 21.4, 0.77, l + i * 0.48, 0.26)
          }
        }
      if (map === 1) {
        this.wheels.push(wheel(scene, k * 14, 7, -26))
        this.wheels.push(wheel(high, k * 8.9, 3.42, z - 1))
        for (const yy of [h - 0.5, h - 1]) {
          rod(high, brass, v(k * 2, yy, z + 2.1), v(k * s, yy, z + 2.1), 0.41)
          for (let i = 0; i < 5; i++)
            part(high, 'cyl', ink, k * (3 + i * 2), yy, z + 2.1, 0.61, 0.17, 0.61, 1.57)
        }
        for (let i = 0; i < 3; i++) {
          const x = k * (s + 3.3 + i * 1.6)
          part(high, 'cyl', brass, x, h + 1, -9, 1.31, 8 + i * 2, 1.31)
          for (const y of [h + 3 + i, h + 5 + i]) part(high, 'cyl', ink, x, y, -9, 1.58, 0.49, 1.58)
        }
      }
      if (map === 2) {
        for (const l of [-10, z, 10]) {
          const x = k * (s + 2.1)
          part(high, 'cone', pal.roof, x, h + 3.15, l, 1.91, 6, 1.91)
          part(high, 'gem', gold, x, h + 5.89, l, 0.48, 1.77, 0.48)
          part(high, 'gem', 0xad81f7, x, h + 1.1, l + 1.1, 0.78, 2.19, 0.61)
        }
        for (let i = 0; i < 3; i++) {
          const x = k * (6.1 + i * 0.83)
          part(high, 'cyl', ivory, x, 3, z, 0.48, 6, 0.48)
          for (const y of [0.6, 4.7, 5.83]) part(high, 'cyl', gold, x, y, z, 0.71, 0.28, 0.71)
          rod(high, gold, v(x, 4.7, z), v(k * i * 0.34, h + 0.9, z), 0.19)
        }
        for (const l of [-21, -13, -5, 3, 11, 19]) {
          const x = k * 22.8
          part(high, 'box', pal.stone, x, 8, l, 1.3, 10, 8)
          part(high, 'gem', pal.roof, x - k * 0.69, 7.9, l, 0.48, 10, 6)
          part(high, 'gem', 0xf197bc, x - k * 0.93, 7.9, l, 0.25, 7, 3.7)
          part(high, 'ring', gold, x - k * 1.07, 7.9, l, 3.84, 3.84, 3.84, 0, 0, Math.PI / 2)
        }
        const o = group(scene, k * 3, arena.h - 2, z)
        band(o, gold, 0.48, 0.08, 1.66)
        halo(o, gold, 0, 2.4)
        halo(o, brass, 0.166, 1.916)
        halo(o, gold, 0.497, 1.283)
        jewel(o, 0x9651ff, 0, -0.119, 0, 0.887, 1.756)
        for (let i = 0; i < 8; i++) {
          const x = Math.cos((i * Math.PI) / 4),
            z = Math.sin((i * Math.PI) / 4)
          rod(o, gold, v(0, 0.988, 0), v(x, 0, z), 0.061)
          part(o, 'cup', brass, x, 0.08, z, 0.315, 0.31, 0.315)
          jewel(o, i % 2 ? 0xffad32 : 0xff6eab, x, -0.257, z, 0.276, 0.828)
          part(o, 'gem', ivory, x, 0.358, z, 0.139, 0.438, 0.139)
        }
        bake(o)
        this.chandeliers.push(o)
      }
    }
    for (let i = -11; i <= 11; i++) {
      for (const k of [-1, 1]) {
        part(low, 'box', pal.trim, k * 5, 0.009, i * 2, 0.27, 0.017, 1.91)
        part(low, 'box', ivory, k * 5.33, 0.012, i * 2, 0.084, 0.019, 2)
      }
    }
    details(low, high, arena, pal)
    embellish(high, arena, pal)
    if (map === 0) {
      garden(low, high, arena, pal)
    }
    if (arena.gates.length) bake(this.gates)
    decorate(this)
    for (const set of [low, high, this.bridge]) {
      const obj = bake(set)
      obj.castShadow = true
      obj.receiveShadow = true
    }
    const base = group(scene, 0, 0, 19)
    for (const [y, w, c] of [
      [0.15, 4, ink],
      [0.34, 3.6, gold],
      [0.54, 3, pal.trim],
      [0.72, 2.7, ink],
      [0.85, 2.35, gold],
    ])
      band(base, c, y, w, 0.25)
    for (let i = 0; i < 6; i++)
      part(
        base,
        'cone',
        gold,
        Math.sin(i * 1.047) * 1.2,
        1.38,
        Math.cos(i * 1.047) * 1.2,
        0.42,
        1.9,
        0.42,
      )
    bake(base)
    this.crystal = part(
      base,
      'gem',
      new T.MeshStandardMaterial({ color: blue, emissive: 0x0888af, flatShading: true }),
      0,
      2.5,
      0,
      2.05,
      3.5,
      2.05,
    )
    halo(base, gold, 2.4, 3.1).rotation.x = 1.28
    this.water = part(scene, 'box', flowingWater(), 0, 0, 0, 14, 0.16, 51)
    this.water.visible = false
    this.routes = group(scene)
  }
  paths(g) {
    for (const m of [...this.routes.children]) {
      this.routes.remove(m)
      m.geometry.dispose()
      m.material.dispose()
    }
    const lanes = [...new Set(g.arena.lanes()), 'rift']
    if (g.wave > 0) lanes.push('climb')
    for (const lane of lanes)
      for (const sign of [-1, 1]) {
        const pts = g.arena.route(lane, sign).map((p) => p.add(v(0, 0.27, 0)))
        const line = new T.Line(
          new T.BufferGeometry().setFromPoints(pts),
          new T.LineDashedMaterial({
            color: lane === 'climb' ? 0x95ff82 : lane === 'rift' ? 0xffbf3a : 0xff6027,
            dashSize: 0.68,
            gapSize: 0.39,
          }),
        )
        line.computeLineDistances()
        this.routes.add(line)
      }
  }
  update(g, layer) {
    if (this.wave !== g.wave) {
      this.wave = g.wave
      this.paths(g)
    }
    this.routes.visible = g.phase === 'build'
    this.gates.visible = !g.arena.changed
    if (this.snow) this.snow.visible = !g.arena.snowbank.off
    if (this.lava) this.lava.uniforms.time.value = g.time
    const falling = g.map === 0 && g.arena.drop && g.hazardTime > 0.9
    this.bridge.visible = (!g.arena.bridge.off || g.arena.turn || falling) && layer === 'all'
    this.bridge.position.y = falling ? -10 * (1.7 - g.hazardTime) ** 2 : 0
    this.bridge.rotation.x = falling ? (1.7 - g.hazardTime) * 1.55 : 0
    this.bridge.rotation.y = g.arena.turn ? Math.PI / 2 : 0
    this.upper.visible = layer !== 'lower'
    this.crystal.rotation.y = g.time
    this.crystal.position.y = 2.53 + Math.sin(g.time * 2) * 0.19
    this.water.material.uniforms.time.value = g.time
    this.water.visible = g.map === 1 && (g.arena.flooded || g.hazardTime > 0)
    this.water.position.y = (g.hazardTime > 0 ? 1.3 : 0.19) + Math.sin(g.time * 3) * 0.05
    for (const o of this.wheels) o.rotation.z = g.time * 0.27
    for (const o of this.chandeliers) {
      o.visible = !g.arena.drop || g.hazardTime > 1.1
      o.position.y = g.arena.h - 2 - (g.arena.drop ? (1.7 - g.hazardTime) * 10 : 0)
    }
  }
}
