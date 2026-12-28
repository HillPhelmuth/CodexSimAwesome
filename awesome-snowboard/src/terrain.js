import * as T from 'three'
import { height, mix, surface, nearby, rand, chair, lifts, seatAt } from './mountain.js'
import { coords } from './sim.js'

// Nonuniform world grid. Near the board the spacing resolves the actual snow cut.
export function terrain(scene) {
  const extra = [...Array(30)]
    .map((_, i) => 19 + i * 1.25)
    .concat([...Array(30)].map((_, i) => 57 + i * i * 0.8))
  const axis = [
    ...extra.map((i) => -i).reverse(),
    ...Array.from({ length: 121 }, (_, i) => (i - 60) * 0.3),
    ...extra,
  ]
  const size = axis.length
  const grid = new T.PlaneGeometry(1, 1, size - 1, size - 1)
  const pos = grid.attributes.position
  const rgb = new T.BufferAttribute(new Float32Array(pos.count * 3), 3)
  grid.setAttribute('color', rgb)
  const dim = 512,
    data = new Uint8Array(dim * dim),
    tex = new T.DataTexture(data, dim, dim, T.RedFormat)
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  const offset = { value: new T.Vector2() },
    cuts = { value: tex }
  const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { offsetSnow: offset, cuts })
    const header = `
   uniform sampler2D cuts;
   uniform vec2 offsetSnow;
   varying vec2 tile;
   varying vec2 world;
   float track(vec2 v){return texture2D(cuts,v).r*step(max(abs(v.x-.5),abs(v.y-.5)),.498);}
  `
    shader.vertexShader =
      header +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
   #include <begin_vertex>
   world=vec2(position.x,-position.z);
   tile=(world-offsetSnow)/128.+.5009765625;
   transformed.y-=track(tile)*mix(.067,.292,step(.95,color.r));
  `,
      )
    shader.fragmentShader =
      header +
      `
   float hash(vec2 p) {vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   float v=track(tile),ridge=track(tile+vec2(.002,0.))-track(tile-vec2(.002,0.));
   float grain=noise(world*vec2(6.,2.))*.055+noise(world*17.)*.04;
   float n=noise(world*vec2(.65,.19))*.07+noise(world*.09)*.09;
   float lines=sin(world.x*102.)*.041*(1.-smoothstep(2.,16.,length(vViewPosition)))*smoothstep(.62,.96,diffuseColor.r)*step(diffuseColor.r,.94);
   diffuseColor.rgb*= .831+grain*1.21+n*1.23+lines-.6*v+.42*ridge;
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float sunScatter=pow(max(0.,dot(normalize(vViewPosition),vec3(.48,.0,.84))),5.);
    outgoingLight+=vec3(.10,.14,.17)*sunScatter*(1.-v)*(.45+n);
    outgoingLight+=vec3(.34,.4,.47)*step(.997,hash(floor(world*51.)))*(1.-smoothstep(2.,15.,length(vViewPosition)));
    #include <opaque_fragment>
  `,
        )
  }
  const plane = new T.Mesh(grid, material)
  plane.receiveShadow = true
  plane.frustumCulled = false
  scene.add(plane)
  const colors = [0xdeeaf5, 0x80b7da, 0xc0ced1, 0xfafcff].map((h) => new T.Color(h))
  let gx, gs, previous, rev
  function update(p, w) {
    const x = Math.round(p.x / 6) * 6,
      s = Math.round(p.s / 6) * 6
    const move = x !== gx || s !== gs
    if (move) {
      gx = x
      gs = s
      let k = 0
      for (const j of axis)
        for (const i of axis) {
          const a = x + i,
            b = s - j,
            c = colors[surface(a, b)]
          pos.setXYZ(k, a, height(a, b), -b)
          rgb.setXYZ(k++, c.r, c.g, c.b)
        }
      grid.computeVertexNormals()
      rgb.needsUpdate = pos.needsUpdate = true
      offset.value.set(x, s)
    }
    if (move || previous !== w || w.rev !== rev) {
      data.fill(0)
      for (const [key, value] of w.cells) {
        const [a, b] = coords(key)
        if (Math.abs(a - x) > 63 || Math.abs(b - s) > 63 || value < w.cover) continue
        const at = (256 + (b - s) * 4) * dim + 256 + (a - x) * 4
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const l = at + j * dim + i
            data[l] = Math.max(
              data[l],
              Math.min(255, (value - w.cover) * (i === 0 ? 255 : 103) * (j === 0 ? 1 : 0.88)),
            )
          }
      }
      tex.needsUpdate = true
      previous = w
      rev = w.rev
    }
  }
  return update
}

// Fragment coverage changes only on the colour pass. The shadow map and
// physical obstacles stay in place as the camera passes behind a tree.
function clearSightline(mat, focus) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.riderFocus = { value: focus }
    shader.vertexShader =
      'uniform vec4 riderFocus; varying vec3 sightPos; varying float treeCover;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         sightPos=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
         treeCover=1.;
         #ifdef USE_MAP
           // Dissolve both planes of a foreground fir together as its trunk
           // passes the boom. Leave approaching hazards visible down the line.
           vec2 path=riderFocus.xz-cameraPosition.xz;
           vec2 stem=instanceMatrix[3].xz-cameraPosition.xz;
           float progress=dot(stem,path)/max(.01,dot(path,path));
           float width=.47*length(instanceMatrix[0].xyz);
           float gap=length(stem-path*clamp(progress,0.,1.));
           treeCover=1.-riderFocus.w*(1.-smoothstep(.84,1.1,progress))*
              (1.-smoothstep(width*.47,width+.54,gap));
         #endif`,
      )
    shader.fragmentShader =
      'uniform vec4 riderFocus; varying vec3 sightPos; varying float treeCover;\n' +
      shader.fragmentShader.replace(
        '#include <clipping_planes_fragment>',
        `
      #include <clipping_planes_fragment>
      vec3 ray = riderFocus.xyz-cameraPosition;
      vec3 rel = sightPos-cameraPosition;
      float f = dot(ray,rel)/max(.01,dot(ray,ray));
      float keep = treeCover*smoothstep(.33,.91,length(rel));
      if(riderFocus.w>.5 && f>0. && f<1.12){
        float radial=length(rel-ray*f);
        float opening=1.-smoothstep(.9+f*.29,1.87+f*.45,radial);
        keep *= 1.-opening*(1.-smoothstep(1.,1.12,f));
      }
      if(keep < 1. && keep <= fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
      `,
      )
  }
}
export function scenery(scene, tree, focus) {
  const dummy = new T.Object3D(),
    col = new T.Color(),
    batches = []
  function instances(geometry, mat, max, shadow = true) {
    clearSightline(mat, focus)
    const set = new T.InstancedMesh(geometry, mat, max)
    set.frustumCulled = false
    set.castShadow = shadow
    set.receiveShadow = true
    set.count = 0
    scene.add(set)
    batches.push(set)
    return (x, y, s, w, h, d, color, rx = 0, ry = 0, rz = 0) => {
      if (set.count >= max) return
      dummy.position.set(x, y, -s)
      dummy.rotation.set(rx, ry, rz)
      dummy.scale.set(w, h, d)
      dummy.updateMatrix()
      set.setMatrixAt(set.count, dummy.matrix)
      set.setColorAt(set.count++, col.set(color))
    }
  }
  const box = instances(new T.BoxGeometry(), new T.MeshLambertMaterial(), 2400)
  const stone = instances(
    new T.DodecahedronGeometry(1, 0),
    new T.MeshStandardMaterial({ flatShading: true }),
    1500,
  )
  const fir = instances(
    new T.PlaneGeometry(),
    new T.MeshLambertMaterial({ map: tree, alphaTest: 0.42, side: T.DoubleSide }),
    5000,
  )
  const chairs = instances(new T.BoxGeometry(), new T.MeshLambertMaterial(), 420)
  const steel = 0x273440,
    red = 0xf4491d,
    yellow = 0xffbc3e,
    white = 0xf6fbff
  function cable(x, s1, s2, y1, y2, width, color) {
    box(
      x,
      (y1 + y2) / 2,
      (s1 + s2) / 2,
      width,
      width,
      Math.hypot(y2 - y1, s2 - s1),
      color,
      Math.atan2(y2 - y1, s2 - s1),
    )
  }
  let cx, cs
  return function draw(p, t) {
    const x = Math.floor(p.x / 28) * 28,
      s = Math.floor(p.s / 28) * 28
    if (cx !== x || cs !== s) {
      cx = x
      cs = s
      for (const b of batches) b.count = 0
      nearby(s, 335, 415, (o) => {
        if (Math.abs(o.x - x) > 365) return
        const { x: a, y, s: b, size: h, seed } = o
        if (o.kind === 'pine') {
          const r = rand(seed + 44)
          for (let i = 0; i < (Math.abs(b - s) > 155 ? 1 : 2); i++)
            fir(
              a,
              y + h * 0.44,
              b,
              h * (0.52 + r * 0.2),
              h,
              1,
              0xffffff,
              0,
              (i - 0.5) * 1.57 + (r - 0.5) * 1.25,
            )
          if (Math.abs(b - s) < 100) box(a, y + 0.46, b, 0.25, 1.5, 0.25, 0x392b23)
        }
        if (o.kind === 'rock') {
          stone(a, y, b, h, h * 0.73, h * 0.85, 0x505764, 0.24, seed)
          stone(a, y + h * 0.31, b, h * 0.86, h * 0.49, h * 0.8, white, 0.16, seed)
        }
        if (o.kind === 'pole') {
          box(a, y + 0.77, b, 0.074, 2.1, 0.074, steel)
          box(a, y + 1.43, b, 0.092, 0.72, 0.092, b > 2800 ? red : 0x1683d2)
          box(a, y + 1.19, b, 0.098, 0.12, 0.098, white)
        }
        if (o.kind === 'danger' || o.kind === 'jump') {
          const danger = o.kind === 'danger'
          for (const sign of danger ? [0] : [-1, 1]) {
            const xx = a + sign * 5,
              yy = height(xx, b)
            box(xx, yy + 1.32, b, 0.08, 3, 0.08, steel)
            box(
              xx,
              yy + 2.22,
              b,
              danger ? 1.1 : 1.05,
              danger ? 1.1 : 0.58,
              0.056,
              danger ? yellow : red,
              0,
              0,
              danger ? 0.785 : 0,
            )
            box(xx, yy + 2.25, b - 0.031, 0.14, 0.42, 0.06, danger ? steel : white)
          }
        }
        if (o.kind === 'house') {
          box(a, y + h * 0.2, b, h * 1.15, h * 0.93, 11, rand(seed) > 0.55 ? 0x984432 : 0x5a4c46)
          for (const side of [-1, 1]) {
            box(a + side * h * 0.315, y + h * 0.807, b, h * 0.74, 0.52, 12.6, white, 0, 0, -side * 0.48)
            for (let i = -1; i <= 1; i++) {
              box(a + i * h * 0.341, y + h * 0.39, b + side * 5.55, h * 0.18, 1.47, 0.12, 0xffd699)
              box(a + side * h * 0.58, y + h * 0.39, b + 3 * i, 0.12, 1.6, 1.9, 0x385570)
            }
          }
          box(a + h * 0.28, y + h * 0.9, b + 2, 0.85, h * 0.49, 1, 0x3b3b43)
        }
        if (o.kind === 'rail') {
          for (let d = 0; d < h; d++) {
            const y1 = height(a, b + d),
              y2 = height(a, b + d + 1)
            cable(a, b + d, b + d + 1, y1 + 0.675, y2 + 0.675, 0.18, red)
            cable(a, b + d, b + d + 1, y1 + 0.765, y2 + 0.765, 0.125, steel)
            if (d % 4 === 0) box(a, y1 + 0.29, b + d, 0.12, 0.8, 0.15, steel)
          }
        }
        if (o.kind === 'tower') {
          box(a + 2.4, y + 4, b, 0.32, 9, 0.32, steel)
          box(a + 2.4, y + 8.35, b, 6.4, 0.29, 0.36, steel)
          box(a + 2.4, y + 0.74, b, 0.61, 2, 0.61, red)
        }
        if (o.kind === 'station') {
          box(a, y + 4.52, b, 12, 2.32, 9, red)
          box(a, y + 5.84, b, 13, 0.48, 10, white)
          for (const side of [-1, 1]) box(a + side * 5, y + 1, b, 1, 6.3, 2, steel)
          box(a, y + 0.51, b, 10, 0.48, 6, steel)
        }
      })
      for (const lift of lifts) {
        for (let j = lift.top; j < lift.bottom; j += 10) {
          if (Math.abs(j - s) > 375) continue
          for (const x of [24, 28.8])
            cable(x, j, j + 10, height(24, j) + 8.35, height(24, j + 10) + 8.35, 0.054, steel)
        }
      }
      for (const b of batches) {
        b.instanceMatrix.needsUpdate = true
        if (b.instanceColor) b.instanceColor.needsUpdate = true
      }
    }
    const ch = batches.at(-1)
    ch.count = 0
    for (const l of lifts) {
      const first = seatAt(l, t, Math.min(l.bottom, Math.max(l.top, p.s)))
      for (let i = first - 10; i <= first + 10; i++) {
        const c = chair(l, t, i)
        // The simulation and render clocks can be a fraction of a tick
        // apart. Keep the occupied seat locked to the recorded rider.
        if (l === lifts[p.ride - 1] && i === first && p.x === l.x && p.s < l.bottom) {
          c.s = p.s
          c.y = p.y + 0.76
        }
        if (Math.abs(c.s - p.s) > 272) continue
        chairs(c.x, c.y - 0.26, c.s, 2.74, 0.156, 0.72, steel)
        chairs(c.x, c.y + 0.14, c.s + 0.32, 2.74, 0.74, 0.12, red)
        const hanger = c.s + 0.32
        // The cable is straight between its ten-metre samples.
        const start = Math.floor(hanger / 10) * 10
        const top = mix(height(c.x, start), height(c.x, start + 10), (hanger - start) / 10) + 8.35
        const span = top - (c.y + 0.73)
        chairs(c.x, top - span / 2, hanger, 0.084, span, 0.08, steel)
        chairs(c.x, top, hanger, 0.16, 0.14, 0.28, steel)
        chairs(c.x, c.y + 0.73, c.s + 0.32, 2.76, 0.08, 0.08, steel)
        for (const side of [-1, 1])
          chairs(c.x + side * 1.33, c.y + 0.23, c.s + 0.32, 0.08, 1.04, 0.08, steel)
      }
    }
    ch.instanceMatrix.needsUpdate = true
    if (ch.instanceColor) ch.instanceColor.needsUpdate = true
  }
}
