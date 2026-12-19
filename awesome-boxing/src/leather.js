import * as T from 'three'
import { mesh, mat } from './mesh.js'

// Sections from cuff to metacarpals to the rolled knuckle pad. The last
// column shifts the centre toward the palm where the fingers fold under.
const shell = [
  [-211, 0, 0, 0],
  [-215, 32, 30, 0],
  [-223, 48, 48, 0],
  [-222, 54, 54, 0],
  [-220, 63, 60, 0],
  [-215, 65, 61, 0],
  [-211, 65, 61, 0],
  [-207, 66, 61, 0],
  [-190, 64, 59, 0],
  [-171, 64, 59, 0],
  [-166, 64, 60, 0],
  [-161, 63, 60, 0],
  [-142, 65, 61, 0],
  [-119, 68, 63, 0],
  [-105, 68, 63, 0],
  [-101, 67, 62, 0],
  [-98, 69, 64, 0],
  [-93, 68, 64, 0],
  [-90, 70, 65, 0],
  [-79, 72, 66, 1],
  [-64, 76, 67, 2],
  [-46, 78, 69, 3],
  [-20, 84, 73, 4],
  [4, 88, 77, 3],
  [16, 90, 79, 3],
  [22, 91, 80, 2],
  [28, 93, 84, 0],
  [39, 94, 85, -2],
  [52, 94, 84, -3],
  [69, 91, 78, -4],
  [81, 82, 68, -5],
  [91, 66, 53, -5],
  [98, 46, 36, -5],
  [102, 22, 16, -5],
  [103, 0, 0, -5],
]

function material(atlas, id, s, thumb) {
  const leather = mat(0xffffff, 0.38, 0.018)
  leather.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      hideMap: { value: atlas },
      blue: { value: id },
      handed: { value: s },
      thumb: { value: +thumb },
    })
    shader.vertexShader =
      'varying vec3 leatherP; varying vec2 pattern;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        leatherP=position;
        pattern=uv;
      `,
      )
    shader.fragmentShader =
      `
      uniform sampler2D hideMap;
      uniform float blue,handed,thumb;
      varying vec3 leatherP;
      varying vec2 pattern;
    ` +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float angle=pattern.x*6.2831853;
      float palm=1.-smoothstep(-.27,.27,cos(angle));
      float h=leatherP.y;
      float scale=mix(196.,249.,smoothstep(-.096,.04,h));
      float across=handed*sin(angle);
      float y=mix(691.,23.,(h+.096)/.199);
      if(h<-.096) y=691.-(h+.096)*3305.;
      y+=cos(angle)*14.*smoothstep(.04,.105,h);

      float a=clamp(380.+across*scale,137.,635.);
      float b=clamp(1006.-across*scale*.91,785.,1208.);
      vec2 outer=vec2(a,y);
      vec2 inner=vec2(b,y);
      if(thumb>.5) {
        outer=vec2(75.+sin(angle)*42.,mix(513.,223.,pattern.y));
        inner=vec2(1301.+sin(angle)*39.,mix(532.,249.,pattern.y));

      }
      vec2 dimensions=vec2(1402.,1122.);
      vec3 hide=mix(texture2D(hideMap,outer/dimensions).rgb,texture2D(hideMap,inner/dimensions).rgb,palm);
      // A planar knuckle patch avoids a radial pinch at the cap of the glove.
      vec2 cap=vec2(383.+leatherP.x*2050.,226.-leatherP.z*1410.);
      vec3 pad=texture2D(hideMap,cap/dimensions).rgb;
      if(thumb<.5)hide=mix(hide,pad,smoothstep(.034,.077,h));
      float colorMask=smoothstep(.03,.125,hide.r-hide.g);
      vec3 redLeather=hide*vec3(.91,.68,.59);
      vec3 navy=vec3(hide.g*.57+.002,hide.r*.072+hide.g*.48,hide.r*.31+hide.g*.3);
      vec3 tape=hide*.74;
      diffuseColor.rgb=mix(tape,mix(redLeather,navy,blue),colorMask);
      vec3 cell=fract(floor(leatherP*1190.)*.1031);
      cell+=dot(cell,cell.yzx+33.33);
      float pore=fract((cell.x+cell.y)*cell.z);
      diffuseColor.rgb*=.946+.108*pore;
      float grain=log(.025+hide.r);
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.69,.373,colorMask)+.067*(pore-.5)-.07*hide.r;
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec2 relief=vec2(-dFdx(grain),dFdy(grain));
      normal=normalize(normal+vec3(clamp(relief,vec2(-.32),vec2(.32))*.28,0.));
    `,
        )
  }
  return leather
}

export function glove(scene, atlas, id, sign) {
  const group = new T.Group()
  scene.add(group)
  const n = 80,
    points = [],
    uvs = [],
    indices = []
  const outer = [],
    inner = []
  for (let j = 0; j < shell.length; j++) {
    const [y, w, d, z0] = shell[j]
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI * 2
      const lateral = Math.sin(t),
        facing = Math.cos(t)
      const rounded = (v) => Math.sign(v) * Math.abs(v) ** 0.83
      // Run puckers into the side seams and fan creases around the folded fingers.
      const pinch = Math.exp(-(((y - 19) / 17) ** 2)) * (0.2 + 0.8 * lateral ** 4)
      const roll = Math.exp(-(((y - 22) / 8) ** 2)) * Math.max(0, -facing)
      const fan =
        Math.cos(28 * t + 0.023 * y) +
        0.48 * Math.cos(43 * t + 0.037 * y) +
        0.27 * Math.sin(71 * t - 0.06 * y)
      const wrinkle = 1 + fan * (0.002 + 0.017 * pinch + 0.015 * roll) - 0.055 * pinch - 0.135 * roll
      const x = rounded(lateral) * w * wrinkle
      const z = rounded(facing) * d * wrinkle + z0
      const yy =
        y +
        (Math.sin(4 * t + 0.029 * y) * 0.85 + Math.sin(9 * t + 0.042 * y) * 0.58) * Math.min(1, w / 55)
      points.push(x * 0.001, yy * 0.001, z * 0.001)
      uvs.push(i / n, j / (shell.length - 1))
      if (i === 20 || i === 60)
        (i === 20 ? outer : inner).push(new T.Vector3(x * 0.001, yy * 0.001, z * 0.001))
      if (j && i < n) {
        const k = j * (n + 1) + i
        indices.push(k - n - 1, k - n, k, k - n, k + 1, k)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setIndex(indices)
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.computeVertexNormals()
  const normal = g.attributes.normal
  for (let i = 0; i < points.length / 3; i += n + 1) {
    const v = new T.Vector3()
      .fromBufferAttribute(normal, i)
      .add(new T.Vector3().fromBufferAttribute(normal, i + n))
      .normalize()
    for (const k of [i, i + n]) normal.setXYZ(k, v.x, v.y, v.z)
  }
  // At the rounded crown all longitudinal seams share the same normal.
  for (let i = 0; i < normal.count; i++) {
    const h = points[i * 3 + 1]
    if (h < 0.054) continue
    const top = new T.Vector3(
      points[i * 3] * 0.65,
      (h - 0.052) * 2,
      points[i * 3 + 2] + 0.005,
    ).normalize()
    const v = new T.Vector3()
      .fromBufferAttribute(normal, i)
      .lerp(top, T.MathUtils.smoothstep(h, 0.062, 0.099))
      .normalize()
    normal.setXYZ(i, v.x, v.y, v.z)
  }
  const pad = mesh(group, g, material(atlas, id, sign, false))
  pad.castShadow = pad.receiveShadow = true
  const piping = mat(id ? 0x0b142d : 0x560c10, 0.37)
  for (const edge of [outer, inner]) {
    const line = new T.CatmullRomCurve3(edge.slice(17, -4))
    mesh(group, new T.TubeGeometry(line, 34, 0.00105, 6, false), piping)
  }
  const thumb = mesh(
    group,
    new T.SphereGeometry(1, 40, 26),
    material(atlas, id, sign, true),
    -sign * 0.066,
    -0.025,
    -0.042,
  )
  thumb.scale.set(0.036, 0.077, 0.044)
  thumb.rotation.order = 'YXZ'
  thumb.rotation.y = -sign * 0.27
  thumb.rotation.x = -0.36
  thumb.rotation.z = sign * 0.08
  thumb.castShadow = thumb.receiveShadow = true
  const binding = mat(0xbbafa1, 0.86)
  for (let i = 0; i < 4; i++) {
    const edge = mesh(group, new T.TorusGeometry(0.062, 0.0017, 5, 52), binding, 0, -0.206 + i * 0.01, 0)
    edge.rotation.x = 1.57 + (i % 2 ? 0.019 : -0.013)
    edge.scale.set(1.05, 0.99, 1)
  }
  return group
}
