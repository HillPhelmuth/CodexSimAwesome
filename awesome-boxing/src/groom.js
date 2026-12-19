import * as T from 'three'

// Short fibres along the cheek and crown break up the perfectly smooth
// silhouette. Anchor to the head, retaining the jaw's morph displacement.
export function groom(body, bone, eyeY, id) {
  const g = body.geometry,
    { position, normal } = g.attributes
  const jaw = g.morphAttributes.position[body.morphTargetDictionary.jawOpen]
  const positions = [],
    colors = [],
    movement = []
  let seed = 91401
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const v = () => new T.Vector3()
  const a = v(),
    b = v(),
    c = v(),
    p = v(),
    n = v(),
    delta = v(),
    mid = v(),
    tip = v()
  const smooth = T.MathUtils.smoothstep
  const emit = (vec, tone) => {
    positions.push(vec.x, vec.y, vec.z)
    colors.push(tone, tone * 0.865, tone * 0.765)
    movement.push(delta.x, delta.y, delta.z)
  }
  for (let i = 0; i < g.index.count; i += 3) {
    const j = g.index.getX(i),
      k = g.index.getX(i + 1),
      l = g.index.getX(i + 2)
    const h = position.getY(j) - eyeY
    if (h < -0.13 || (h < 0.027 && (id || h > -0.014))) continue
    a.fromBufferAttribute(position, j)
    b.fromBufferAttribute(position, k).sub(a)
    c.fromBufferAttribute(position, l).sub(a)
    const area = v().crossVectors(b, c).length() * 0.5
    const count = Math.floor(area * (id ? 125000 : 357000) + random())
    for (let f = 0; f < count; f++) {
      const u = Math.sqrt(random()),
        w = random() * u
      p.copy(a)
        .addScaledVector(b, u - w)
        .addScaledVector(c, w)
      const x = Math.abs(p.x),
        y = p.y - eyeY
      const beard = y < 0
      const shade = beard
        ? smooth(-y, 0.088 - 0.97 * x, 0.119 - 0.97 * x) *
          smooth(p.z, 0.055, 0.096) *
          (1 - smooth(-y, 0.111, 0.123))
        : smooth(y, 0.003 + 0.056 * smooth(p.z, 0.085, 0.132), 0.067 + 0.023 * smooth(p.z, 0.086, 0.136))
      if (shade < random() || x > 0.082) continue
      const interpolate = (v, attr) => {
        v.set(0, 0, 0)
        for (const [idx, weight] of [
          [j, 1 - u],
          [k, u - w],
          [l, w],
        ])
          v.addScaledVector(tip.fromBufferAttribute(attr, idx), weight)
      }
      interpolate(n, normal)
      n.normalize()
      interpolate(delta, jaw)
      const len = beard ? 0.00075 + 0.0034 * random() : 0.00075 + 0.002 * random()
      const value = 0.001 + random() ** 8 * 0.026
      mid.copy(p).addScaledVector(n, len * 0.66)
      mid.x += (random() - 0.5) * 0.002
      tip.copy(p).addScaledVector(n, len)
      tip.x += (random() - 0.5) * 0.003
      tip.y += beard ? -0.003 : 0.001
      tip.z -= 0.001
      emit(p, 0.001)
      emit(mid, value)
      emit(mid, value)
      emit(tip, random() > 0.965 ? 0.17 : value)
    }
  }
  const geometry = new T.BufferGeometry()
  for (const [key, array] of [
    ['position', positions],
    ['color', colors],
    ['delta', movement],
  ])
    geometry.setAttribute(key, new T.Float32BufferAttribute(array, 3))
  const opened = { value: 0 }
  const material = new T.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.247,
    depthWrite: false,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.opened = opened
    shader.vertexShader =
      'attribute vec3 delta; uniform float opened;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed+=opened*delta;',
      )
  }
  const bristles = new T.LineSegments(geometry, material)
  bristles.matrixAutoUpdate = false
  bristles.matrix.copy(bone.matrixWorld).invert().multiply(body.matrixWorld)
  bone.add(bristles)
  return (hide, jawOpen) => {
    bristles.visible = !hide
    opened.value = jawOpen
  }
}

export function croppedHair(map, eyeY) {
  // Fade out the lower cards to reveal the closely shaved temples on the skin.
  const hair = new T.MeshStandardMaterial({
    color: 0x816958,
    map,
    roughness: 0.67,
    side: T.DoubleSide,
    alphaTest: 0.5,
  })
  hair.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 scalp;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      scalp=position-vec3(0.,${eyeY.toFixed(6)},0.);
    `,
      )
    shader.fragmentShader =
      'varying vec3 scalp;\n' +
      shader.fragmentShader
        .replace(
          '#include <alphatest_fragment>',
          `
      float lock=fract(sin(dot(floor(scalp*1480.),vec3(19.7,15.8,124.5)))*2193.);
      float line=.023+.018*smoothstep(.01,.125,scalp.z)+.01*(1.-smoothstep(.02,.073,abs(scalp.x)));
      if(scalp.y < line+.008*lock)discard;
      float fade=smoothstep(line,line+.026,scalp.y);
      diffuseColor.rgb+=vec3(.004,.003,.002);
      diffuseColor.rgb*=.49+.75*lock;
      diffuseColor.rgb=mix(vec3(.044,.024,.018),diffuseColor.rgb,fade);
      #include <alphatest_fragment>
    `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
      #include <roughnessmap_fragment>
      roughnessFactor=.59+.24*lock;
    `,
        )
  }
  return hair
}
