import * as T from 'three'
import { Shapes, PI, half } from './shapes.js'
import { TILE, ground } from './maps.js'
const dark = 0x282331,
  metal = 0x51414a,
  brass = 0xb57b4a,
  bright = 0xffbc67
function skyDome(map) {
  return new T.Mesh(
    new T.SphereGeometry(235, 32, 20),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { hue: { value: new T.Color(map.sky) } },
      vertexShader: `varying vec3 v;
      void main(){ v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 v;
    uniform vec3 hue;
    float hash(vec2 p){return fract(sin(dot(p,vec2(13.1,78.233)))*43375.54);}
    float noise(vec2 p){
      vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
    }
    void main(){
      vec3 d=normalize(v);
      vec2 uv=d.xz/max(.1,d.y+.18);
      float f=.5*noise(uv*3.)+.25*noise(uv*7.)+.125*noise(uv*17.)+.06*noise(uv*42.);
      vec3 sky=mix(hue*3.+vec3(.3,.068,.03),vec3(.03,.009,.025),smoothstep(.18,1.,d.y*.78+f*.71));
      float sun=distance(d,normalize(vec3(.28,.55,-1.)));
      sky+=vec3(1.,.42,.14)*(.05/max(.02,sun)+1.3*(1.-smoothstep(.149,.15,sun)));
      sky=mix(sky,vec3(.045,.002,.015),1.-smoothstep(.13,.133,sun));
      sky=mix(vec3(.024,.010,.025),sky,smoothstep(-.32,.035,d.y));
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
}
export function lighting(scene, intensity = 1) {
  scene.add(new T.HemisphereLight(0xffe7f1, 0x976778, 1.14 * intensity))
  const sun = new T.DirectionalLight(0xffd39d, 2 * intensity)
  sun.position.set(-12, 16, 9)
  scene.add(sun)
  const rim = new T.DirectionalLight(0xff5733, 2.5 * intensity)
  rim.position.set(5, 4, -6)
  scene.add(rim)
}
function pillar(b, h) {
  b.slab(0, h / 2, 0, 2.5, h, 2.5, dark)
  for (const a of [-1, 1]) for (const c of [-1, 1]) b.tube(a, h / 2, c, 0.58, h, 0.58, metal)
  for (const y of [0.2, 1.4, h - 1, h]) {
    b.box(0, y, 0, 2.9, 0.36, 2.9, metal)
    b.box(0, y + 0.19, 0, 2.8, 0.085, 2.8, brass)
  }
  b.cone(0, h + 2.9, 0, 2.55, 6, 2.55, dark)
  b.cone(0, h + 6, 0, 0.38, 1, 0.38, '#ff9955')
}
function arch(b, h, light, variant, stone) {
  b.slab(0, h / 2, -0.75, 6.02, h, 1.5, stone)
  b.box(0, 1.3, 0.02, 5.9, 2.55, 0.26, dark)
  b.slab(0, 1.22, 0.12, 5.5, 1.95, 0.35, metal)
  b.box(0, 2.55, 0.1, 6, 0.18, 0.4, brass)
  b.slab(-2.78, h / 2, 0.18, 0.8, h + 1, 0.84, dark)
  b.box(-2.75, h / 2, 0.55, 0.31, h, 0.3, metal)
  b.cone(-2.78, h + 1.9, 0.18, 1.2, 3.8, 1.2, dark)
  b.box(0, h - 0.25, 0, 6, 0.54, 0.8, dark)
  if (h < 6) return
  const top = Math.min(h - 1, 9)
  b.box(0, (top + 1.1) / 2, 0.05, 3.8, top - 3.9, 0.24, dark)
  for (const s of [-1, 1]) {
    b.tube(s * 1.96, (top + 1) / 2, 0.18, 0.38, top - 3.6, 0.38, metal)
    b.box(s * 0.98, top - 0.62, 0.2, 2.38, 0.29, 0.55, brass, 0, 0, -s * 0.57)
    b.cone(s * 1.95, top - 0.7, 0.21, 0.44, 1.4, 0.44, brass)
  }
  if (variant === 0) {
    b.box(0, top - 2, 0.26, 2.33, 5.2, 0.08, 0x941627)
    b.box(0, top - 2, 0.34, 0.12, 3.2, 0.06, bright)
    b.box(0, top - 1.5, 0.35, 1.3, 0.13, 0.06, bright)
    b.ring(0, top - 1.8, 0.35, 1.02, brass)
    for (const s of [-1, 1]) b.box(s * 1, top - 2, 0.34, 0.05, 5.2, 0.06, brass)
  } else {
    for (let j = -1; j <= 1; j++) {
      const dh = top - 3.8 - Math.abs(j) * 0.7
      b.box(j * 0.89, 3 + dh / 2, 0.23, 0.5, dh, 0.1, light)
      b.cone(j * 0.89, 3 + dh + 0.33, 0.23, 0.5, 0.73, 0.1, light)
    }
    for (const y of [3.6, 5.2, 6.8]) b.box(0, y, 0.31, 3.7, 0.19, 0.21, metal)
  }
}
function floor(b, t, map) {
  const { x, z, y, sx, sz } = t
  const angleX = -Math.atan(sz),
    angleZ = Math.atan(sx)
  const color = t.hot ? '#' + map.hazard.toString(16).padStart(6, '0') : map.stone
  b.slab(x, y - 0.15, z, TILE * Math.hypot(1, sx), 0.31, TILE * Math.hypot(1, sz), color, angleX, 0, angleZ)
  b.box(x, y - 12.22 - 3 * (Math.abs(sx) + Math.abs(sz)), z, 5.98, 24, 5.98, dark)
  if (!sx && !sz) {
    if (t.hot) {
      for (let i = 0; i < 7; i++) b.box(x + 2.82 - i * 0.94, y + 0.022, z, 0.14, 0.055, 6, dark)
    } else {
      for (const s of [-1, 1]) {
        b.box(x + s * 2.83, y + 0.017, z, 0.19, 0.045, 5.9, dark)
        b.box(x, y + 0.014, z + s * 2.84, 5.98, 0.04, 0.19, metal)
      }
      if ((t.i + t.j) % 3 === 0) {
        b.tube(x, y + 0.016, z, 2.65, 0.085, 2.65, dark)
        b.ring(x, y + 0.05, z, 2.32, brass, half)
        for (let i = -3; i <= 3; i++)
          b.box(x + i * 0.29, y + 0.074, z, 0.105, 0.04, 2.22 - Math.abs(i) * 0.21, metal)
      }
    }
  }
  if (t.pillar) b.local(x, y, z, 0, () => pillar(b, 9))
  for (const neighbor of t.neighbors) {
    const dx = neighbor.i - t.i,
      dz = neighbor.j - t.j
    const gap = ground(t, x + 3 * dx, z + 3 * dz) - ground(neighbor, x + 3 * dx, z + 3 * dz)
    if (gap > 1) {
      b.local(x + dx * 3, y, z + dz * 3, Math.atan2(dx, dz), () => {
        b.slab(0, -gap / 2, 0, 6, gap, 0.18, metal)
        b.box(0, -0.24, 0.09, 6, 0.14, 0.12, brass)
        for (const j of [-2.4, -1.9, 1.9, 2.4]) b.box(j, -gap / 2, 0.1, 0.17, gap, 0.21, dark)
      })
    }
  }
}
export function buildWorld(scene, map) {
  scene.fog = new T.FogExp2(new T.Color(map.sky).multiplyScalar(0.31), 0.028)
  const sky = skyDome(map)
  scene.add(sky)
  const lantern = '#' + map.light.toString(16).padStart(6, '0')
  const groups = map.rooms.map(() => new Shapes(new T.Group()))
  const extra = new Shapes(new T.Group())
  const batch = (t) => groups[t.room] ?? extra
  for (const t of map.tiles.values()) floor(batch(t), t, map)
  for (const t of map.tiles.values()) {
    if (t.room !== undefined || t.secret || t.gate) continue
    const northSouth = t.sz !== 0
    if ((northSouth ? t.i : t.j) % 10 !== 0) continue
    const span = t.bridge || t.neighbors.length === 2 ? 3 : 9
    extra.local(t.x, t.y, t.z, northSouth ? 0 : half, () => {
      for (const side of [-1, 1]) {
        extra.slab(side * (span - 0.03), 3.9, 0, 0.62, 10.2, 0.95, dark)
        extra.cone(side * (span - 0.03), 10, 0, 0.99, 3, 0.99, metal)
        extra.box(side * (span - 0.03), 4.5, 0, 0.67, 0.22, 1.15, brass)
        extra.box(side * span * 0.71, 7.19, 0, span * 0.79, 0.4, 0.54, metal, 0, 0, -side * 0.61)
        extra.box(side * span * 0.71, 7.37, 0.03, span * 0.79, 0.08, 0.54, brass, 0, 0, -side * 0.61)
      }
      extra.box(0, 8.93, 0, 2 * span, 0.46, 1, dark)
      extra.box(0, 8.68, 0, 2 * span, 0.15, 0.94, metal)
      if (!t.bridge) extra.rock(0, 8.56, 0, 1.05, 1.65, 0.91, lantern)
    })
  }
  for (const { t, di, dj } of map.walls) {
    const b = batch(t)
    const v = Math.abs(t.i * 31 + t.j * 17 + di * 7 + dj * 3)
    const y = t.y - 1.5 * (Math.abs(t.sx) + Math.abs(t.sz)) * 2
    b.local(t.x + di * 3, y, t.z + dj * 3, Math.atan2(-di, -dj), () => {
      if (t.room === undefined) {
        b.slab(0, 0, -0.14, 6, 2, 0.58, dark)
        b.box(0, 1, -0.1, 6, 0.16, 0.56, brass)
        b.cone(-2.8, 1.4, -0.15, 0.56, 1.5, 0.56, dark)
        if (t.gate) for (const k of [-1, 1]) b.slab(k * 2.8, 6, 0, 0.6, 12, 0.7, dark)
      } else {
        const h = map.index === 3 && v % 4 !== 0 ? 3.8 : 9 + (v % 4)
        arch(b, h, lantern, v % 4, map.stone)
        if (v % 4 === 0) {
          b.tube(-2.3, 2.4, 0.82, 0.65, 0.65, 0.65, brass)
          b.rock(-2.3, 3, 0.82, 0.6, 1.4, 0.6, '#ff902e')
          b.cone(-2.3, 3.4, 0.82, 0.41, 1.7, 0.41, '#ffe991')
        }
        if (v % 3 === 0) {
          b.tube(0, h + 1, -3, 3, 8, 3, metal)
          b.cone(0, h + 8, -3, 4, 9, 4, dark)
          b.box(0, h + 13, -3, 0.19, 2.4, 0.19, brass)
          b.box(0, h + 13.1, -3, 1.4, 0.16, 0.17, brass)
        }
      }
    })
  }
  for (const room of map.rooms) {
    const { x, z, r, h, id } = room,
      b = groups[id]
    b.local(x, h, z, 0, () => {
      for (const s of [-1, 1]) {
        for (let j = -r; j <= r; j++) {
          b.box(s * 1.56, 0.055, j * 6, 0.13, 0.045, 6, brass)
        }
      }
      b.ring(0, 0.085, 0, 5.5, brass, half)
      b.ring(0, 0.08, 0, 4.7, dark, half)
      for (let j = 0; j < 6; j++) b.box(0, 0.09, 0, 0.12, 0.03, 4.55, brass, 0, (PI * j) / 6)
      // Cantilevered portal, chains and suspended foundry fixtures.
      const span = 6 * r - 1
      for (const side of [-1, 1]) {
        for (let j = 0; j < 29; j++) {
          const f = j / 28
          b.part(
            'ring',
            side * f * span,
            8.6 + f * f * 5,
            -span + f * 4,
            0.46,
            1.03,
            0.53,
            dark,
            (j % 2) * 0.95,
            0,
            -side * (half - f * 0.54),
          )
        }
        b.box(side * span, 7, -span + 4, 0.55, 14, 0.55, dark)
        b.cone(side * span, 15, -span + 4, 0.78, 2.5, 0.78, brass)
        if (map.index === 3 || map.index === 1) {
          b.tube(side * 7, 11, 0, 0.17, 7, 0.17, dark)
          b.box(0, 14.54, 0, span * 2 + 0.4, 0.5, 0.64, dark)
          b.box(side * span, 7.35, 0, 0.41, 14.7, 0.49, metal)
          b.box(side * 7, 14.6, 0, 1.54, 0.8, 0.94, brass)
        }
      }
      if (map.index === 0 || map.index === 2) {
        for (const side of [-1, 1]) {
          for (const y of [5.1, 5.9]) {
            b.tube(side * (span + 0.6), y, 0, 0.64, span * 2 + 4, 0.64, metal, half)
            for (let j = -2; j <= 2; j++) b.tube(side * (span + 0.6), y, j * 5, 0.8, 0.31, 0.8, brass, half)
          }
        }
      }
      if (map.index === 4) {
        for (let j = 0; j < 10; j++)
          b.cone(Math.cos(j * 0.628) * 3.7, 11, Math.sin(j * 0.628) * 3.7, 0.4, 6, 0.4, metal, 0, 0, PI)
      }
      if (room.role === 'exit') {
        b.ring(0, 3, -6 * (r - 1), 6.4, brass)
        b.ring(0, 3, -6 * (r - 1), 7.1, dark)
      }
    })
  }
  for (const b of [...groups, extra]) {
    b.flush()
    scene.add(b.scene)
  }
  return {
    update(p) {
      sky.position.copy(p)
      groups.forEach((b, i) => {
        const room = map.rooms[i]
        b.scene.visible = Math.hypot(room.x - p.x, room.z - p.z) < 86
      })
    },
    dispose() {
      scene.remove(sky)
      sky.geometry.dispose()
      sky.material.dispose()
      for (const b of [...groups, extra]) {
        b.dispose()
        scene.remove(b.scene)
      }
    },
  }
}
